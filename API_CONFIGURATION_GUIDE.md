# 🔧 HichMN API Configuration Guide

## 📋 Prerequisites

Before configuring the HichMN API integration, you need:

1. ✅ HichMN API Key
2. ✅ API Base URL (default: https://document-validation-hichmnapi-test.hichappet.com)
3. ✅ Access to API documentation
4. ✅ Node.js and npm installed

---

## 🚀 Configuration Steps

### Step 1: Review API Documentation

Visit the HichMN API documentation:
```
https://document-validation-hichmnapi-test.hichappet.com/api-docs
```

Look for the following information:

#### 1.1 Authentication Method
- [ ] Bearer Token: `Authorization: Bearer YOUR_API_KEY`
- [ ] API Key Header: `X-API-Key: YOUR_API_KEY`
- [ ] Basic Auth: `Authorization: Basic base64(username:password)`
- [ ] Other: _______________

#### 1.2 Validation Endpoint
- [ ] Path: `/api/validate`
- [ ] Path: `/api/verify`
- [ ] Path: `/validate-document`
- [ ] Other: _______________

#### 1.3 Request Method
- [ ] POST
- [ ] PUT
- [ ] Other: _______________

#### 1.4 Request Format
- [ ] multipart/form-data (file upload)
- [ ] application/json (base64 encoded)
- [ ] Other: _______________

#### 1.5 Required Fields
Document what fields the API expects:
```
Example:
- document (file)
- documentType (string)
- metadata (object)
  - name (string)
  - expiryDate (string)
```

#### 1.6 Response Format
Document the response structure:
```json
Example:
{
  "isValid": true,
  "isFake": false,
  "confidence": 0.95,
  "reason": "Document appears authentic",
  "details": {
    "nameMatch": true,
    "expiryDateMatch": true
  }
}
```

---

### Step 2: Configure Environment Variables

1. Navigate to backend folder:
   ```bash
   cd RegistrationValidation1/backend
   ```

2. Copy the example environment file:
   ```bash
   copy .env.example .env
   ```

3. Edit `.env` file:
   ```bash
   notepad .env
   ```

4. Add your configuration:
   ```env
   PORT=5000

   # HichMN Document Validation API Configuration
   HICHM_API_URL=https://document-validation-hichmnapi-test.hichappet.com
   HICHM_API_KEY=your_actual_api_key_here
   ```

5. Save and close the file

---

### Step 3: Update API Integration Code

Based on the API documentation, you may need to update `backend/hichmnValidation.js`:

#### 3.1 Update Authentication (Line 145-160)

**Current code:**
```javascript
const response = await axios.post(
  `${HICHM_API_BASE_URL}/api/validate`,
  formData,
  {
    headers: {
      ...formData.getHeaders(),
      'Authorization': `Bearer ${HICHM_API_KEY}`,
      'Accept': 'application/json'
    }
  }
);
```

**If API uses different auth method, update to:**

**Option A: API Key Header**
```javascript
headers: {
  ...formData.getHeaders(),
  'X-API-Key': HICHM_API_KEY,
  'Accept': 'application/json'
}
```

**Option B: Basic Auth**
```javascript
headers: {
  ...formData.getHeaders(),
  'Authorization': `Basic ${Buffer.from(`${username}:${password}`).toString('base64')}`,
  'Accept': 'application/json'
}
```

#### 3.2 Update Endpoint Path (Line 145)

**Current:**
```javascript
`${HICHM_API_BASE_URL}/api/validate`
```

**Update to match API docs:**
```javascript
`${HICHM_API_BASE_URL}/your-actual-endpoint-path`
```

#### 3.3 Update Request Fields (Line 130-145)

**Current code:**
```javascript
formData.append('document', fileBuffer, {
  filename: fileName,
  contentType: mimeType
});
formData.append('documentType', documentType);
formData.append('expectedName', metadata.expectedName);
formData.append('expiryDate', metadata.expiryDate);
formData.append('email', metadata.email);
```

**Update field names to match API requirements:**
```javascript
// Example: If API expects different field names
formData.append('file', fileBuffer, { filename: fileName });
formData.append('type', documentType);
formData.append('name', metadata.expectedName);
// ... adjust as needed
```

#### 3.4 Update Response Parsing (Line 170-180)

**Current code:**
```javascript
return {
  isValid: result.isValid !== false && result.isFake !== true,
  isFake: result.isFake || false,
  reason: result.reason || result.message || 'Validation completed',
  confidence: result.confidence || null,
  details: result.details || result,
  rawResponse: result
};
```

**Update to match actual API response:**
```javascript
// Example: If API returns different field names
return {
  isValid: result.valid === true && result.fake !== true,
  isFake: result.fake === true,
  reason: result.message || 'Validation completed',
  confidence: result.score || null,
  details: result.data || result,
  rawResponse: result
};
```

---

### Step 4: Test the Configuration

#### 4.1 Install Dependencies
```bash
cd RegistrationValidation1/backend
npm install
```

#### 4.2 Start the Server
```bash
npm run dev
```

Expected output:
```
✓ Server running on port 5000
✓ HichMN API URL: https://document-validation-hichmnapi-test.hichappet.com
✓ HichMN API Key: Configured
✓ Cron job scheduled: Every 1 hour
✓ Cron job started
```

#### 4.3 Test API Connection

**Using Browser:**
```
http://localhost:5000/api/test-hichm
```

**Using curl:**
```bash
curl http://localhost:5000/api/test-hichm
```

**Using PowerShell:**
```powershell
Invoke-RestMethod -Uri http://localhost:5000/api/test-hichm
```

**Expected Success Response:**
```json
{
  "success": true,
  "message": "HichMN API connection successful",
  "data": { ... }
}
```

**If Failed:**
```json
{
  "success": false,
  "message": "HichMN API connection failed: ...",
  "error": { ... }
}
```

---

### Step 5: Test Document Validation

#### 5.1 Submit Test Registration

1. Start frontend:
   ```bash
   cd RegistrationValidation1/frontend
   npm start
   ```

2. Open browser: http://localhost:3000

3. Fill registration form with test data

4. Upload sample documents (use real or test images)

5. Submit form

#### 5.2 Trigger Validation

**Manual trigger:**
```bash
curl -X POST http://localhost:5000/api/validate-now
```

**Or wait for hourly cron job**

#### 5.3 Check Results

**View in browser:**
```
http://localhost:3000
Click "View Registrations" tab
```

**View via API:**
```bash
curl http://localhost:5000/api/registrations
```

**Check console logs:**
Look for validation output in backend terminal:
```
Found 1 registration(s) to validate
Validating registration 1 for John Doe
  - Validating license document...
  - Validating insurance document...
✓ Registration 1 validation completed: validated
```

---

## 🐛 Troubleshooting

### Issue 1: "HichMN API key not configured"

**Cause**: API key not set in `.env` file

**Solution**:
1. Check `.env` file exists in `backend/` folder
2. Verify `HICHM_API_KEY` is set
3. Restart server after changing `.env`

---

### Issue 2: API returns 401 Unauthorized

**Cause**: Invalid API key or wrong authentication method

**Solution**:
1. Verify API key is correct
2. Check authentication method in API docs
3. Update `hichmnValidation.js` line 145-160 with correct auth header
4. Test with curl:
   ```bash
   curl -H "Authorization: Bearer YOUR_KEY" \
        https://document-validation-hichmnapi-test.hichappet.com/api/validate
   ```

---

### Issue 3: API returns 404 Not Found

**Cause**: Wrong endpoint path

**Solution**:
1. Check API documentation for correct endpoint
2. Update `HICHM_API_BASE_URL` in `.env` if base URL is wrong
3. Update endpoint path in `hichmnValidation.js` line 145
4. Test endpoint with curl

---

### Issue 4: API returns 400 Bad Request

**Cause**: Wrong request format or missing required fields

**Solution**:
1. Check API documentation for required fields
2. Update `hichmnValidation.js` line 130-145 to match required fields
3. Add console.log to see what's being sent:
   ```javascript
   console.log('Sending to API:', {
     url: `${HICHM_API_BASE_URL}/api/validate`,
     fields: formData.getHeaders()
   });
   ```
4. Compare with API documentation

---

### Issue 5: Validation always fails

**Cause**: Response parsing doesn't match actual API response

**Solution**:
1. Add console.log to see actual response:
   ```javascript
   console.log('API Response:', JSON.stringify(response.data, null, 2));
   ```
2. Compare with expected format
3. Update response parsing in `hichmnValidation.js` line 170-180
4. Restart server and test again

---

### Issue 6: Documents not showing as fake/verified

**Cause**: Database columns not created or frontend not reading them

**Solution**:
1. Check database has new columns:
   ```bash
   cd backend
   sqlite3 database.sqlite
   .schema drivers
   ```
   Should show: `license_is_fake`, `insurance_is_fake`, `validation_confidence`

2. If missing, delete database and restart server:
   ```bash
   del database.sqlite
   npm run dev
   ```

3. Check frontend is reading new fields in `AdminView.js`

---

## 📝 Configuration Checklist

- [ ] Reviewed HichMN API documentation
- [ ] Documented authentication method
- [ ] Documented endpoint path
- [ ] Documented request format
- [ ] Documented response format
- [ ] Created `.env` file
- [ ] Added API key to `.env`
- [ ] Updated authentication in `hichmnValidation.js`
- [ ] Updated endpoint path
- [ ] Updated request fields
- [ ] Updated response parsing
- [ ] Installed dependencies
- [ ] Started server successfully
- [ ] Tested API connection (`/api/test-hichm`)
- [ ] Submitted test registration
- [ ] Triggered validation
- [ ] Verified results display correctly
- [ ] Checked fake/verified badges show
- [ ] Tested with multiple documents

---

## 📞 Getting Help

If you're stuck:

1. **Check Server Logs**: Look for detailed error messages in backend console

2. **Enable Debug Logging**: Add console.log statements:
   ```javascript
   console.log('Request:', formData);
   console.log('Response:', response.data);
   ```

3. **Test API Directly**: Use curl or Postman to test API outside of application

4. **Review Documentation**: Double-check API docs for any missed requirements

5. **Check Network**: Ensure server can reach HichMN API (firewall, proxy, etc.)

---

## ✅ Success Indicators

You'll know the integration is working when:

1. ✅ Server starts without errors
2. ✅ `/api/test-hichm` returns success
3. ✅ Registrations can be submitted
4. ✅ Validation runs without errors
5. ✅ Database shows `license_is_fake` and `insurance_is_fake` values
6. ✅ Admin View displays verification badges
7. ✅ Fake documents show red pulsing badge
8. ✅ Verified documents show green badge
9. ✅ Confidence scores display correctly
10. ✅ Console logs show validation completion

---

**Configuration complete!** 🎉

Your system is now integrated with the HichMN Document Validation API.
