# Driver Registration Validation API Documentation

## Overview
This API provides document validation services for driver registration using OpenAI Vision API to extract and validate data from driving licenses and vehicle insurance documents.

## Base URL
```
http://localhost:5000
```

## Authentication
No authentication required for local development.

## Endpoints

### 1. Validate Driving License

**Endpoint:** `POST /validator/driving-license`

**Description:** Validates a driving license image using OpenAI Vision API to extract and verify document data.

**Request Body:**
```json
{
  "driverName": "John Doe",
  "imageUrl": "https://example.com/driving-license.jpg",
  "expectedExpiryDate": "2025-12-31"
}
```

**Request Parameters:**
- `driverName` (string, required): Expected driver name; extracted name from the document is checked against this parameter
- `imageUrl` (string, required): Public URL of the driving license image, or a base64 data URL (e.g. `data:image/jpeg;base64,...`)
- `expectedExpiryDate` (string, optional): Expected license expiry (YYYY-MM-DD); document expiry is checked against this parameter

**Success Response (200 OK):**
```json
{
  "isValid": true,
  "details": {
    "nameMatch": "Exact",
    "isAgeOverMinRequired": true,
    "isIssueDateOverOneYear": true,
    "isNotExpired": true,
    "parameterChecks": {
      "nameMatchesExpected": true,
      "expiryMatchesExpected": true
    },
    "extractedData": {
      "isImageOfDrivingLicense": true,
      "fullNameFromImage": "John Doe",
      "dateOfBirth": "1990-01-01",
      "issueDate": "2020-01-01",
      "expirationDate": "2025-01-01",
      "nameMatchCategory": "Exact",
      "reasonsForPotentialMatch": "None"
    }
  }
}
```

**Parameter checks:** The API extracts data from the document and verifies it against the supplied parameters. `parameterChecks` indicates whether the document matches what was submitted: `nameMatchesExpected` (name on document vs `driverName`), `expiryMatchesExpected` (document expiry vs `expectedExpiryDate` if provided).

**Error Response (400 Bad Request):**
```json
{
  "statusCode": 400,
  "message": "Failed to validate driving license: Invalid file format",
  "error": "Bad Request"
}
```

**Validation Rules:**
- Image must be a valid driving license
- Name must match (Exact, Potential, or NoMatch)
- Driver must be at least 18 years old
- License must be issued more than 1 year ago
- License must not be expired

**Name Match Categories:**
- `Exact`: Name matches exactly
- `Potential`: Name parts match but format differs
- `NoMatch`: Name does not match

---

### 2. Validate Vehicle Insurance

**Endpoint:** `POST /validator/vehicle-insurance`

**Description:** Validates a vehicle insurance/inspection report image using OpenAI Vision API.

**Request Body:**
```json
{
  "imageUrl": "https://example.com/insurance.jpg",
  "ownerName": "John Doe",
  "vinNumber": "1HGCM82633A123456",
  "expectedExpiryDate": "2024-12-31"
}
```

**Request Parameters:**
- `imageUrl` (string, required): Public URL of the insurance document image, or a base64 data URL (e.g. `data:image/jpeg;base64,...`)
- `ownerName` (string, optional): Expected owner name
- `vinNumber` (string, optional): Expected VIN; extracted VIN from the document is checked against this parameter
- `expectedExpiryDate` (string, optional): Expected insurance expiry (YYYY-MM-DD); document expiry is checked against this parameter

**Success Response (200 OK):**
```json
{
  "isValid": true,
  "details": {
    "isExpired": false,
    "parameterChecks": {
      "vinMatchesExpected": true,
      "expiryMatchesExpected": true
    },
    "extractedData": {
      "isImageOfVehicleInspectionReport": true,
      "vin": "1HGCM82633A123456",
      "expirationDate": "2024-12-31",
      "mileage": 50000,
      "isMileageUnderMaxAllowed": true,
      "inspectionExpirationDateExists": true
    }
  }
}
```

**Parameter checks:** The API extracts data from the document and verifies it against the supplied parameters. `parameterChecks` indicates whether the document matches: `vinMatchesExpected` (document VIN vs `vinNumber` if provided), `expiryMatchesExpected` (document expiry vs `expectedExpiryDate` if provided).

**Error Response (400 Bad Request):**
```json
{
  "statusCode": 400,
  "message": "Failed to validate vehicle insurance report: Invalid file format",
  "error": "Bad Request"
}
```

**Validation Rules:**
- Image must be a valid vehicle insurance/inspection report
- Document must not be expired
- Expiration date must be present
- Mileage must be under 200,000 miles (if present)
- VIN must match if provided

---

### 3. Register Driver

**Endpoint:** `POST /api/register`

**Description:** Register a new driver with documents. Documents will be automatically validated by the cron job.

**Request:** Multipart form data

**Form Fields:**
- `firstName` (string, required)
- `lastName` (string, required)
- `email` (string, required, unique)
- `phone` (string, required)
- `licenseExpiryDate` (string, required, YYYY-MM-DD)
- `insuranceExpiryDate` (string, required, YYYY-MM-DD)
- `licenseDoc` (file, required): License document image
- `insuranceDoc` (file, required): Insurance document image

**Success Response (201 Created):**
```json
{
  "message": "Registration successful",
  "id": 1
}
```

**Error Response (400 Bad Request):**
```json
{
  "error": "All fields are required"
}
```

---

### 4. Get All Registrations

**Endpoint:** `GET /api/registrations`

**Description:** Retrieve all driver registrations with validation status and extracted data.

**Success Response (200 OK):**
```json
[
  {
    "id": 1,
    "first_name": "John",
    "last_name": "Doe",
    "email": "john@example.com",
    "phone": "1234567890",
    "license_doc_path": "/path/to/license.jpg",
    "license_expiry_date": "2025-12-31",
    "insurance_doc_path": "/path/to/insurance.jpg",
    "insurance_expiry_date": "2024-12-31",
    "created_at": "2024-01-01T00:00:00.000Z",
    "validated_at": "2024-01-01T00:05:00.000Z",
    "validation_status": "validated",
    "validation_notes": "LICENSE VERIFIED: All checks passed\nINSURANCE VERIFIED: All checks passed",
    "license_is_fake": 0,
    "insurance_is_fake": 0,
    "validation_confidence": 0.95,
    "extracted_license_name": "John Doe",
    "extracted_license_dob": "1990-01-01",
    "extracted_license_issue_date": "2020-01-01",
    "extracted_license_expiry_date": "2025-01-01",
    "extracted_license_name_match": "Exact",
    "extracted_license_age_valid": 1,
    "extracted_license_issue_valid": 1,
    "extracted_license_not_expired": 1,
    "extracted_insurance_vin": "1HGCM82633A123456",
    "extracted_insurance_expiry_date": "2024-12-31",
    "extracted_insurance_mileage": 50000,
    "extracted_insurance_expired": 0,
    "extracted_insurance_mileage_valid": 1
  }
]
```

---

### 5. Get Document File

**Endpoint:** `GET /api/files/:type/:filename`

**Description:** Retrieve uploaded document files.

**Parameters:**
- `type`: Either `licenses` or `insurance`
- `filename`: The filename of the document

**Example:**
```
GET /api/files/licenses/licenseDoc-1234567890-123456789.png
```

---

### 6. Get Validation Stats

**Endpoint:** `GET /api/stats`

**Description:** Get counts of registrations by validation status.

**Success Response (200 OK):**
```json
{
  "total": 10,
  "pending": 2,
  "validated": 6,
  "failed": 2
}
```

---

### 7. Manual Validation Trigger

**Endpoint:** `POST /api/validate-now`

**Description:** Manually trigger validation of all pending registrations.

**Success Response (200 OK):**
```json
{
  "message": "Validation job triggered successfully"
}
```

---

### 8. Health Check

**Endpoint:** `GET /api/health`

**Description:** Check if the API is running.

**Success Response (200 OK):**
```json
{
  "status": "ok"
}
```

---

## Automatic Validation

The system includes a cron job that runs **every 1 second** (for testing; adjust for production) to automatically validate pending registrations.

**Validation Process:**
1. Fetches all registrations with `validation_status = 'pending'`
2. For each registration:
   - Reads uploaded document files from disk and sends them to OpenAI as base64 (so the API analyzes the actual uploaded content)
   - Calls OpenAI Vision API to extract and validate data from the license image
   - Calls OpenAI Vision API to extract and validate data from the insurance image
   - Validates extracted data against requirements
   - Updates database with:
     - Validation status (validated/failed)
     - Detailed validation notes
     - Fake detection flags
     - All extracted data fields
     - Confidence score

**Database Fields Updated:**
- `validation_status`: 'validated' or 'failed'
- `validation_notes`: Detailed reasons for validation result
- `validated_at`: Timestamp of validation
- `license_is_fake`: 0 (verified), 1 (fake), NULL (unknown)
- `insurance_is_fake`: 0 (verified), 1 (fake), NULL (unknown)
- `validation_confidence`: 0.0 to 1.0
- `extracted_license_name`: Full name from license
- `extracted_license_dob`: Date of birth
- `extracted_license_issue_date`: License issue date
- `extracted_license_expiry_date`: License expiration date
- `extracted_license_name_match`: Name match category
- `extracted_license_age_valid`: Age requirement met (0/1)
- `extracted_license_issue_valid`: Issue date valid (0/1)
- `extracted_license_not_expired`: Not expired (0/1)
- `extracted_insurance_vin`: Vehicle VIN
- `extracted_insurance_expiry_date`: Insurance expiration
- `extracted_insurance_mileage`: Vehicle mileage
- `extracted_insurance_expired`: Is expired (0/1)
- `extracted_insurance_mileage_valid`: Mileage under limit (0/1)

---

## Validation Rejection Reasons

When a document is rejected, the `validation_notes` field contains detailed reasons:

**License Rejection Reasons:**
- Image is not a driving license
- Name mismatch (with match category and reason)
- Driver does not meet minimum age requirement (18 years)
- License issued less than one year ago
- License is expired
- Missing required fields (name, DOB, issue date, expiration date)

**Insurance Rejection Reasons:**
- Image is not a vehicle insurance/inspection report
- Insurance is expired
- Expiration date not found on document
- Vehicle mileage exceeds maximum allowed (200,000 miles)
- Missing required fields (VIN, expiration date)

---

## Configuration

### Environment Variables

Create a `.env` file in the project root (or backend directory):

```env
PORT=5000

# OpenAI API Configuration
OPENAI_API_KEY=your-openai-api-key-here
```

**Get your OpenAI API key from:** https://platform.openai.com/api-keys

---

## Error Handling

All endpoints return appropriate HTTP status codes:
- `200 OK`: Successful request
- `201 Created`: Resource created successfully
- `400 Bad Request`: Invalid input or validation failed
- `404 Not Found`: Resource not found
- `500 Internal Server Error`: Server error

Error responses include:
```json
{
  "statusCode": 400,
  "message": "Descriptive error message",
  "error": "Error type"
}
```

---

## Frontend Integration

The admin panel displays:
- ✓ Verified badge (green) - Document passed all checks
- ❌ FAKE badge (red, pulsing) - Document failed validation
- ? Unknown badge (gray) - Validation status unclear
- ⏳ Pending badge (yellow) - Awaiting validation

Extracted data shown:
- License: Name, Date of Birth
- Insurance: VIN, Mileage
- Confidence score percentage
- Detailed validation notes

---

## Testing

### Test Driving License Validation
```bash
curl -X POST http://localhost:5000/validator/driving-license \
  -H "Content-Type: application/json" \
  -d '{
    "driverName": "John Doe",
    "imageUrl": "https://example.com/license.jpg"
  }'
```

### Test Vehicle Insurance Validation
```bash
curl -X POST http://localhost:5000/validator/vehicle-insurance \
  -H "Content-Type: application/json" \
  -d '{
    "imageUrl": "https://example.com/insurance.jpg"
  }'
```

### Trigger Manual Validation
```bash
curl -X POST http://localhost:5000/api/validate-now
```

---

## Notes

- **Image input:** Validator endpoints accept either a public image URL or a base64 data URL (`data:image/jpeg;base64,...`). For registrations, uploaded files are read from disk and sent to OpenAI as base64 so validation uses the actual uploaded content.
- **API Documentation:** Served at `GET /api/docs` (HTML) and `GET /api/docs.json` (raw markdown + baseUrl). Open from the app nav or at `http://localhost:5000/api/docs`.
- The cron job runs every 1 second for testing (adjust for production).
- All extracted data is stored in the database for audit purposes.
- Validation confidence is 0.95 for valid documents, 0.3 for invalid.
