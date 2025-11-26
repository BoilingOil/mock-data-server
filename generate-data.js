const fs = require('fs');
const yaml = require('js-yaml');
const { faker } = require('@faker-js/faker');

// Read and parse OpenAPI spec
const spec = yaml.load(fs.readFileSync('./openapi.yaml', 'utf8'));

// Helper function to generate data based on schema
function generateDataForSchema(schema, count = 10) {
  const items = [];
  for (let i = 1; i <= count; i++) {
    items.push(generateObjectFromSchema(schema, i));
  }
  return items;
}

function generateObjectFromSchema(schema, id = 1, ignoreExample = true) {
  if (schema.$ref) {
    const refPath = schema.$ref.replace('#/components/schemas/', '');
    return generateObjectFromSchema(spec.components.schemas[refPath], id, ignoreExample);
  }

  if (schema.type === 'object') {
    const obj = {};
    for (const [propName, propSchema] of Object.entries(schema.properties || {})) {
      if (propName === 'id') {
        obj.id = id;
      } else {
        obj[propName] = generateValue(propName, propSchema, ignoreExample);
      }
    }

    return obj;
  }

  return generateValue('', schema, ignoreExample);
}

function generateValue(propName, schema, ignoreExample = false) {
  if (schema.$ref) {
    const refPath = schema.$ref.replace('#/components/schemas/', '');
    return generateObjectFromSchema(spec.components.schemas[refPath], faker.number.int({ min: 1, max: 100 }), ignoreExample);
  }

  if (schema.type === 'array') {
    const length = faker.number.int({ min: 1, max: 5 });
    const items = [];
    const usedValues = new Set();

    // Generate unique items for arrays
    for (let i = 0; i < length; i++) {
      let attempts = 0;
      let value;

      // Try to generate a unique value, with max attempts to avoid infinite loops
      do {
        value = generateValue(propName, schema.items, ignoreExample);
        attempts++;

        // For uniqueness: if object has enum fields, use those for comparison
        // Otherwise use full object serialization
        let uniqueKey;
        if (typeof value === 'object' && value !== null) {
          // Find first enum-based field value in the object
          const enumValue = Object.values(value).find(v => typeof v === 'string' && v.length > 0);
          uniqueKey = enumValue || JSON.stringify(value);
        } else {
          uniqueKey = JSON.stringify(value);
        }

        if (!usedValues.has(uniqueKey)) {
          items.push(value);
          usedValues.add(uniqueKey);
          break;
        }
      } while (attempts < 20);
    }

    return items;
  }

  if (schema.type === 'object') {
    return generateObjectFromSchema(schema, faker.number.int({ min: 1, max: 100 }), ignoreExample);
  }

  // Skip examples when generating varied data
  if (!ignoreExample && schema.example !== undefined) {
    return schema.example;
  }

  // Generate based on type and format
  switch (schema.type) {
    case 'integer':
      if (schema.minimum !== undefined && schema.maximum !== undefined) {
        return faker.number.int({ min: schema.minimum, max: schema.maximum });
      }
      return faker.number.int({ min: 1, max: 100 });

    case 'number':
      return faker.number.float({ min: 0, max: 100 });

    case 'boolean':
      return faker.datatype.boolean();

    case 'string':
      if (schema.format === 'email') {
        return faker.internet.email();
      }
      if (schema.format === 'date-time') {
        return faker.date.recent().toISOString();
      }
      if (schema.format === 'uri' || schema.format === 'url') {
        return faker.internet.url();
      }
      if (schema.enum) {
        return faker.helpers.arrayElement(schema.enum);
      }

      // Generate contextual data based on property name
      const lowerProp = propName.toLowerCase();

      // Common field patterns
      if (lowerProp.includes('name') && !lowerProp.includes('username')) {
        return faker.person.fullName();
      }
      if (lowerProp.includes('email')) {
        return faker.internet.email();
      }
      if (lowerProp.includes('phone')) {
        return faker.phone.number();
      }
      if (lowerProp.includes('title')) {
        return faker.company.catchPhrase();
      }
      if (lowerProp.includes('description')) {
        return faker.commerce.productDescription();
      }
      if (lowerProp.includes('body') || lowerProp.includes('content') || lowerProp.includes('text')) {
        return faker.company.catchPhrase() + '. ' + faker.commerce.productDescription();
      }
      if (lowerProp.includes('url') || lowerProp.includes('website')) {
        return faker.internet.url();
      }
      if (lowerProp.includes('address')) {
        return faker.location.streetAddress();
      }
      if (lowerProp.includes('city')) {
        return faker.location.city();
      }
      if (lowerProp.includes('country')) {
        return faker.location.country();
      }
      if (lowerProp.includes('company')) {
        return faker.company.name();
      }
      if (lowerProp.includes('status')) {
        return faker.helpers.arrayElement(['active', 'inactive', 'pending']);
      }
      if (lowerProp.includes('type') || lowerProp.includes('category')) {
        return faker.commerce.department();
      }

      // Default to a readable word instead of lorem
      return faker.commerce.productAdjective();

    default:
      return null;
  }
}

// Extract collection names from paths
function getCollectionNameFromPath(path) {
  // Remove leading slash and get first segment
  const segments = path.split('/').filter(Boolean);
  if (segments.length > 0) {
    // Remove path parameters
    return segments[0].replace(/\{.*\}/g, '');
  }
  return null;
}

// Generate data for all collections
const db = {};
const collections = new Set();

// Find all collections from paths
for (const path of Object.keys(spec.paths)) {
  const collectionName = getCollectionNameFromPath(path);
  if (collectionName) {
    collections.add(collectionName);
  }
}

// Generate data for each collection
for (const collectionName of collections) {
  // Find the schema for this collection from GET responses
  const getPath = `/${collectionName}`;
  if (spec.paths[getPath]) {
    const getOperation = spec.paths[getPath].get;
    if (getOperation && getOperation.responses && getOperation.responses['200']) {
      const response = getOperation.responses['200'];
      if (response.content && response.content['application/json']) {
        const schema = response.content['application/json'].schema;
        if (schema.type === 'array' && schema.items) {
          db[collectionName] = generateDataForSchema(schema.items);
        }
      }
    }
  }
}

// Write to db.json
fs.writeFileSync('./db.json', JSON.stringify(db, null, 2));
console.log('Generated db.json with collections:', Object.keys(db));
console.log('Each collection has sample data items.');
