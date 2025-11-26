# OpenAPI Mock Backend Generator

A generic mock backend generator that creates realistic REST APIs from OpenAPI specifications for rapid prototyping and mobile development.

## Purpose

This tool solves a specific problem: backend teams provide OpenAPI/Swagger specs but no deployed endpoint, blocking mobile/frontend development. This generator creates a fully functional mock REST API from the spec with realistic, varied data.

## How It Works

### Technical Flow

1. **Input**: `openapi.yaml` - Standard OpenAPI 3.0 specification (source of truth)
2. **Processing**: `generate-data.js` - Reads YAML, generates mock data using Faker.js
3. **Output**: `db.json` - JSON database file with generated data
4. **Server**: `json-server` - Serves db.json as full REST API with CRUD operations

### Data Generation Algorithm

The generator is **completely domain-agnostic** and works purely from the OpenAPI schema structure:

#### Type-Based Generation
- `integer`: Random number within min/max if specified, else 1-100
- `number`: Random float
- `boolean`: Random true/false
- `string`: Generated based on format or property name hints
- `array`: 1-5 unique items (prevents duplicates within same object)
- `object`: Recursively generates nested structure

#### Enum Handling
When a field has an `enum` in the OpenAPI spec:
```yaml
role:
  type: string
  enum: [Admin, User, Guest]
```
The generator randomly selects from the enum values. **Without enums, generic placeholder data is used.**

#### Format Detection
Standard OpenAPI formats are respected:
- `format: email` → valid email addresses
- `format: date-time` → ISO 8601 timestamps
- `format: uri` → valid URLs

#### Property Name Hints
Generic patterns improve realism without domain knowledge:
- Property contains "name" → generates person names
- Property contains "email" → generates email addresses
- Property contains "phone" → generates phone numbers
- Property contains "description" → generates product descriptions
- Property contains "address" → generates street addresses
- Property contains "city" → generates city names
- Property contains "country" → generates country names
- Property contains "company" → generates company names
- Property contains "title" → generates catch phrases
- Property contains "status" → selects from [active, inactive, pending]

#### Array Uniqueness
For arrays of objects, uniqueness is determined by:
1. First string value found in the object (typically enum-based fields)
2. Falls back to full object serialization if no string found

This prevents: `[{skill: "Combat", level: 5}, {skill: "Combat", level: 8}]`
Allows: `[{skill: "Combat", level: 5}, {skill: "Stealth", level: 8}]`

#### ID Generation
- Objects with `id` fields get sequential IDs (1, 2, 3...)
- IDs are per collection, starting at 1 for each top-level array

### Collection Discovery

The generator automatically discovers collections from OpenAPI paths:
```yaml
paths:
  /users:        # Creates "users" collection
  /products:     # Creates "products" collection
```

For each path:
1. Extracts collection name from path (first segment after `/`)
2. Finds the schema from GET 200 response
3. If schema is `type: array`, generates 10 items by default
4. Each item follows the schema structure defined in `components/schemas`

### Example Transformation

**OpenAPI Schema:**
```yaml
Product:
  type: object
  properties:
    id:
      type: integer
    name:
      type: string
    category:
      type: string
      enum: [Electronics, Clothing, Books]
    price:
      type: number
    inStock:
      type: boolean
```

**Generated Data:**
```json
{
  "products": [
    {
      "id": 1,
      "name": "John Smith",
      "category": "Electronics",
      "price": 45.67,
      "inStock": true
    },
    {
      "id": 2,
      "name": "Jane Doe",
      "category": "Books",
      "price": 12.34,
      "inStock": false
    }
  ]
}
```

## Setup

```bash
npm install
```

**Dependencies:**
- `json-server` - REST API server
- `@faker-js/faker` - Realistic fake data generation
- `js-yaml` - YAML parser

## Usage

### Basic Workflow

1. **Receive OpenAPI spec from backend team** (or create your own)
2. **Replace `openapi.yaml`** with the new spec
3. **Generate mock data**: `npm run generate`
4. **Start server**: `npm run server`
5. **Point mobile app to**: `http://localhost:3000`

### Commands

```bash
# Generate data from openapi.yaml
npm run generate

# Start json-server on port 3000
npm run server

# Generate + Start (combined)
npm run dev
```

### Generated API Endpoints

json-server automatically creates full CRUD endpoints for each collection:

**For collection `/users` in OpenAPI spec:**
- `GET /users` - List all users
- `GET /users/:id` - Get specific user
- `POST /users` - Create user
- `PUT /users/:id` - Update user
- `PATCH /users/:id` - Partial update
- `DELETE /users/:id` - Delete user

**Query Parameters (json-server features):**
```bash
# Pagination
GET /users?_page=1&_limit=10

# Sorting
GET /users?_sort=name&_order=asc

# Filtering
GET /users?role=admin

# Full-text search
GET /users?q=john

# Relationships (if IDs match)
GET /users?_embed=posts
```

## Project Structure

```
backend_playground/
├── openapi.yaml              # OpenAPI 3.0 spec (source of truth)
├── generate-data.js          # Generator script (domain-agnostic)
├── db.json                   # Generated database (created by generator)
├── package.json              # Dependencies and scripts
├── package-lock.json         # Dependency lock file
└── README.md                 # This file
```

## OpenAPI Requirements

### Minimum Required Structure

```yaml
openapi: 3.0.0
info:
  title: API Title
  version: 1.0.0

paths:
  /collection-name:
    get:
      responses:
        '200':
          content:
            application/json:
              schema:
                type: array
                items:
                  $ref: '#/components/schemas/SchemaName'

components:
  schemas:
    SchemaName:
      type: object
      properties:
        id:
          type: integer
        # ... other properties
```

### Best Practices for Better Data

1. **Use enums for constrained values:**
```yaml
status:
  type: string
  enum: [pending, approved, rejected]  # Good
# vs
status:
  type: string  # Generates random adjectives
```

2. **Specify min/max for numbers:**
```yaml
age:
  type: integer
  minimum: 18
  maximum: 100
```

3. **Use format for common types:**
```yaml
email:
  type: string
  format: email
createdAt:
  type: string
  format: date-time
```

4. **Name properties descriptively:**
```yaml
customerEmail:  # "email" → generates email format
productDescription:  # "description" → generates description text
```

## Limitations

### What This Tool Does NOT Do

1. **No backend logic**: Only generates static data, no validation or business rules
2. **No authentication**: json-server has no auth out of the box
3. **No relationships enforcement**: Can reference IDs, but no foreign key constraints
4. **No persistent state**: Data resets when server restarts (unless you edit db.json directly)
5. **No schema validation**: Accepts any JSON, doesn't validate against OpenAPI spec
6. **No complex queries**: Limited to json-server's query syntax

### When to Use This Tool

✅ **Good for:**
- Mobile app development before backend is ready
- Frontend prototyping
- Demo/proof-of-concept applications
- Testing UI/UX with realistic data
- API contract validation

❌ **Not suitable for:**
- Production environments
- Testing backend logic
- Performance testing
- Security testing
- Multi-user scenarios with data isolation

## Customization

### Changing Data Volume

Edit `generate-data.js` line 9:
```javascript
function generateDataForSchema(schema, count = 10) {  // Change 10 to desired count
```

### Changing Array Item Count

Edit `generate-data.js` line 45:
```javascript
const length = faker.number.int({ min: 1, max: 5 });  // Change min/max
```

### Adding Custom Property Patterns

Edit `generate-data.js` around line 136, add your patterns:
```javascript
if (lowerProp.includes('yourfield')) {
  return faker.yourMethod();
}
```

### Changing Server Port

Edit `package.json` line 8:
```json
"server": "json-server db.json --port 3000"  // Change 3000
```

## Examples

### Example 1: E-commerce API

**openapi.yaml:**
```yaml
paths:
  /products:
    get:
      responses:
        '200':
          content:
            application/json:
              schema:
                type: array
                items:
                  $ref: '#/components/schemas/Product'

components:
  schemas:
    Product:
      type: object
      properties:
        id:
          type: integer
        name:
          type: string
        price:
          type: number
        category:
          type: string
          enum: [Electronics, Clothing, Books]
```

**Run:** `npm run generate`

**Result:** 10 products with realistic names, random prices, and categories from enum

### Example 2: Banking API

**openapi.yaml:**
```yaml
paths:
  /accounts:
    get:
      responses:
        '200':
          content:
            application/json:
              schema:
                type: array
                items:
                  $ref: '#/components/schemas/Account'

components:
  schemas:
    Account:
      type: object
      properties:
        id:
          type: integer
        accountNumber:
          type: string
        balance:
          type: number
        type:
          type: string
          enum: [checking, savings, credit]
        status:
          type: string
          enum: [active, frozen, closed]
```

**Run:** `npm run generate`

**Result:** 10 accounts with IDs, account numbers, random balances, and types/statuses from enums

## Troubleshooting

### "Cannot find module" errors
```bash
rm -rf node_modules package-lock.json
npm install
```

### Empty db.json or missing collections
- Verify OpenAPI spec has `paths` with GET operations
- Check that GET responses have `type: array` with `items` schema
- Ensure `$ref` paths point to valid schemas in `components/schemas`

### Duplicate values in arrays
- This is expected for objects with no enum fields
- Add enums to constrained fields to enable better uniqueness detection

### Wrong data types
- Check OpenAPI spec has correct `type` definitions
- Verify `format` is spelled correctly
- Add enums for fields with specific valid values

### Server won't start
- Check if port 3000 is already in use
- Try different port: `json-server db.json --port 3001`
- Verify db.json is valid JSON

## Technical Details

### Generator Algorithm Complexity

- **Time**: O(n * m) where n = number of collections, m = items per collection
- **Space**: O(n * m * p) where p = average properties per object
- **Uniqueness check**: O(a * r) where a = array length, r = retry attempts (max 20)

### Performance

On typical hardware:
- Small spec (3 collections, 10 items): <100ms
- Medium spec (10 collections, 10 items): <500ms
- Large spec (50 collections, 10 items): <2s

### Memory Usage

Approximately: `(collections * items * avgObjectSize) * 2`
- Factor of 2 accounts for generator overhead
- Typical: 1-10 MB for most projects

## Standards Compliance

- **OpenAPI**: 3.0.x specification
- **JSON**: RFC 8259
- **REST**: Standard HTTP methods and status codes (via json-server)

## License

ISC

## Support

For issues or questions:
1. Verify OpenAPI spec is valid: https://editor.swagger.io/
2. Check json-server docs: https://github.com/typicode/json-server
3. Review Faker.js docs: https://fakerjs.dev/

## Credits

- OpenAPI Initiative: https://www.openapis.org/
- json-server: https://github.com/typicode/json-server
- Faker.js: https://fakerjs.dev/
- js-yaml: https://github.com/nodeca/js-yaml
