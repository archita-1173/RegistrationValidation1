# HichMN Document Validation API Integration Guide

## 🎯 Overview

This project has been updated to use the **HichMN Document Validation API** instead of OpenAI for document verification. The API validates driver license and insurance documents to detect fake/fraudulent documents.

---

## 🔄 What Changed

### Files Modified:
1. **`backend/hichmnValidation.js`** - NEW: HichMN API integration
2. **`backend/server.js`** - Updated to use HichMN validation
3. **`backend/database.js`** - Added columns for fake detection
4. **`backend/.env.example`** - Updated with HichMN API config
5. **`backend/package.json`** - Added `axios` and `form-data` dependencies
6. **`frontend/src/components/AdminView.js`** - Display fake/verified status
7. **`frontend/src/components/AdminView.css`** - Styling for verification badges

### Database Schema Updates:
New columns added to `drivers` table:
- `license_is_fake` (INTEGER) - 0 = verified, 1 = fake, NULL = unknown
- `insurance_is_fake` (INTEGER) - 0 = verified, 1 = fake, NULL = unknown
- `validation_confidence` (REAL) - Confidence score (0.0 to 1.0)

---

## 🚀 Setup Instructions

### 1. Install Dependencies

```bash
cd RegistrationValidation1/backend
npm install
```

This will install the new dependencies:
- `axios` - For HTTP requests to HichMN API
- `form-data` - For multipart/form-data file uploads

### 2. Configure Environment Variables

Copy the example environment file:
```bash
cd backend
copy .env.example .env
```

Edit `backend/.env` and add your HichMN API credentials:
```env
PORT=5000

# HichMN Document Validation API Configuration
HICHM_API_URL=https://document-validation-hichmnapi-test.hichappet.com
HICHM_API_KEY=your_actual_api_key_here
```

### 3. Get Your HichMN API Key

**⚠️ IMPORTANT**: You need to obtain the actual API key and endpoint details from the HichMN API documentation.

Visit: https://document-validation-hichmnapi-test.hichappet.com/api-docs

Look for:
- Authentication method (Bearer token, API key header, etc.)
- Endpoint paths (e.g., `/api/validate`, `/api/verify`, etc.)
- Request format (form fields, JSON structure)
- Response format (how results are returned)

### 4. Update API Integration (if needed)

The file `backend/hichmnValidation.js` contains placeholder code that may need adjustment based on the actual API documentation:

```javascript
// Line 145-160: Adjust endpoint and request format
const response = await axios.post(
  `${HICHM_API_BASE_URL}/api/validate`, // ← Update endpoint path
  formData,
  {
    headers: {
      ...formData.getHeaders(),
      'Authorization': `Bearer ${HICHM_API_KEY}`, // ← Update auth method
      'Accept': 'application/json'
    }
  }
);

// Line 170-180: Adjust response parsing
const result = response.data;
return {
  isValid: result.isValid !== false && result.isFake !== true,
  isFake: result.isFake || false,
  reason: result.reason || result.message || 'Validation completed',
  // ... adjust based on actual API response
};
```

---

## 🧪 Testing the Integration

### 1. Test API Connection

Start the backend server:
```bash
cd backend
npm run dev
```

Test the HichMN API connection:
```bash
# Using curl:
curl http://localhost:5000/api/test-hichm

# Using PowerShell:
Invoke-RestMethod -Uri http://localhost:5000/api/test-hichm
```

Expected response if configured correctly:
```json
{
  "success": true,
  "message": "HichMN API connection successful",
  "data": { ... }
}
```

### 2. Test Document Validation

1. Start both backend and frontend:
   ```bash
   # Terminal 1 - Backend:
   cd backend
   npm run dev

   # Terminal 2 - Frontend:
   cd frontend
   npm start
   ```

2. Open browser: `http://localhost:3000`

3. Register a test driver with documents

4. Trigger validation manually:
   ```bash
   curl -X POST http://localhost:5000/api/validate-now
   ```

5. Check the "View Registrations" page to see verification results

---

## 📊 How It Works

### Validation Flow:

1. **Cron Job** runs every hour (or manual trigger via `/api/validate-now`)

2. **Fetch Pending Registrations** from last 60 minutes

3. **For Each Registration**:
   - Read license document file
   - Send to HichMN API with metadata (name, expiry date)
   - Parse response for fake/verified status
   - Read insurance document file
   - Send to HichMN API with metadata
   - Parse response for fake/verified status

4. **Update Database**:
   - Set `validation_status` to 'validated' or 'failed'
   - Set `license_is_fake` (0 or 1)
   - Set `insurance_is_fake` (0 or 1)
   - Set `validation_confidence` (average confidence score)
   - Add `validation_notes` with details

5. **Display Results** in Admin View with color-coded badges

---

## 🎨 UI Features

### Admin View Enhancements:

**New "Document Verification" Column** shows:
- ✅ **Verified Badge** (green) - Document is authentic
- ❌ **FAKE Badge** (red, pulsing) - Document is fraudulent
- ❓ **Unknown Badge** (gray) - Validation incomplete
- ⏳ **Pending** - Awaiting validation

**Visual Indicators**:
- Rows with fake documents have a light red background
- Fake badges pulse to draw attention
- Confidence score displayed when available

---

## 🔧 API Integration Details

### Request Format (Adjust as needed):

```javascript
// FormData sent to HichMN API
{
  document: <file buffer>,
  documentType: 'license' | 'insurance',
  expectedName: 'John Doe',
  expiryDate: '2025-12-31',
  email: 'john@example.com'
}
```

### Expected Response Format (Adjust as needed):

```json
{
  "isValid": true,
  "isFake": false,
  "confidence": 0.95,
  "reason": "Document appears authentic",
  "details": {
    "nameMatch": true,
    "expiryDateMatch": true,
    "documentType": "license"
  }
}
```

---

## 📝 Configuration Checklist

- [ ] Install backend dependencies (`npm install`)
- [ ] Create `.env` file from `.env.example`
- [ ] Add HichMN API key to `.env`
- [ ] Verify API endpoint URL in `.env`
- [ ] Review `hichmnValidation.js` and adjust for actual API format
- [ ] Test API connection (`/api/test-hichm`)
- [ ] Test document validation with sample data
- [ ] Verify results display correctly in Admin View

---

## 🐛 Troubleshooting

### Issue: "HichMN API key not configured"
**Solution**: Add `HICHM_API_KEY` to `backend/.env`

### Issue: API returns 401 Unauthorized
**Solution**: Check API key is correct and authorization header format matches API requirements

### Issue: API returns 404 Not Found
**Solution**: Verify endpoint path in `hichmnValidation.js` matches actual API documentation

### Issue: Validation always fails
**Solution**: 
1. Check API response format matches expected format
2. Add console.log to see actual API response
3. Adjust response parsing in `validateDocumentWithHichMN()`

### Issue: Documents not showing as fake/verified
**Solution**: 
1. Check database columns exist (`license_is_fake`, `insurance_is_fake`)
2. Verify API returns `isFake` field
3. Check frontend is reading new database columns

---

## 📚 API Documentation Reference

**Base URL**: https://document-validation-hichmnapi-test.hichappet.com

**API Docs**: https://document-validation-hichmnapi-test.hichappet.com/api-docs

**⚠️ TODO**: Review the actual API documentation and update:
1. Authentication method in `hichmnValidation.js`
2. Endpoint paths
3. Request field names
4. Response field names
5. Error handling

---

## 🔐 Security Notes

- Never commit `.env` file with actual API keys
- API key is stored server-side only (not exposed to frontend)
- File uploads are validated for type and size
- Directory traversal protection on file serving
- SQL injection protection with parameterized queries

---

## 📞 Support

If you encounter issues:
1. Check server console logs for detailed error messages
2. Test API connection with `/api/test-hichm` endpoint
3. Verify API documentation matches implementation
4. Check network connectivity to HichMN API

---

**Last Updated**: February 8, 2026
**Integration Status**: ⚠️ Requires API key and endpoint verification
