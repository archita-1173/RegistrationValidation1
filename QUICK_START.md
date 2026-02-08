# 🚀 Quick Start Guide - HichMN API Integration

## Step-by-Step Setup (5 minutes)

### 1️⃣ Install Dependencies

```bash
# Install backend dependencies
cd RegistrationValidation1/backend
npm install

# Install frontend dependencies
cd ../frontend
npm install
```

### 2️⃣ Configure API Key

```bash
# Go to backend folder
cd ../backend

# Copy environment template
copy .env.example .env

# Edit .env file and add your HichMN API key
notepad .env
```

In the `.env` file, replace `your_hichm_api_key_here` with your actual API key:
```env
HICHM_API_KEY=sk-your-actual-key-here
```

### 3️⃣ Start the Application

**Terminal 1 - Backend:**
```bash
cd RegistrationValidation1/backend
npm run dev
```

**Terminal 2 - Frontend:**
```bash
cd RegistrationValidation1/frontend
npm start
```

### 4️⃣ Test the Integration

1. **Test API Connection:**
   - Open browser: http://localhost:5000/api/test-hichm
   - Should see: `{"success": true, ...}`

2. **Test Registration:**
   - Open browser: http://localhost:3000
   - Fill out registration form
   - Upload test documents
   - Submit

3. **Trigger Validation:**
   ```bash
   curl -X POST http://localhost:5000/api/validate-now
   ```

4. **View Results:**
   - Click "View Registrations" tab
   - See verification status (Verified/FAKE badges)

---

## 🎯 What to Expect

### Admin View Display:

| Status | Display |
|--------|---------|
| **Verified** | ✅ Green badge "✓ Verified" |
| **Fake** | ❌ Red pulsing badge "❌ FAKE" |
| **Pending** | ⏳ "Pending" (awaiting validation) |
| **Unknown** | ❓ Gray badge "? Unknown" |

### Console Output:

```
✓ Server running on port 5000
✓ HichMN API URL: https://document-validation-hichmnapi-test.hichappet.com
✓ HichMN API Key: Configured
✓ Cron job scheduled: Every 1 hour
✓ Cron job started
```

When validation runs:
```
Found 1 registration(s) to validate (from last 60 minutes)
Validating registration 1 for John Doe
  - Validating license document...
  - Validating insurance document...
✓ Registration 1 validation completed: validated
```

If fake document detected:
```
✓ Registration 2 validation completed: failed
  ⚠️  FAKE DOCUMENT DETECTED!
     - License: FAKE
```

---

## ⚠️ Important Notes

### Before You Start:

1. **Get API Key**: You need a valid HichMN API key
2. **Check API Docs**: Review https://document-validation-hichmnapi-test.hichappet.com/api-docs
3. **Adjust Code**: You may need to update `backend/hichmnValidation.js` based on actual API format

### Common Issues:

**"HichMN API key not configured"**
- Add `HICHM_API_KEY` to `backend/.env`

**"No response from validation API"**
- Check internet connection
- Verify API URL is correct
- Check API key is valid

**Validation always fails**
- Review API documentation
- Check request/response format in `hichmnValidation.js`
- Add console.log to see actual API responses

---

## 🔧 Customization Needed

The integration code in `backend/hichmnValidation.js` uses placeholder values. You need to update:

### Line 145-160: API Request
```javascript
const response = await axios.post(
  `${HICHM_API_BASE_URL}/api/validate`, // ← Update endpoint
  formData,
  {
    headers: {
      'Authorization': `Bearer ${HICHM_API_KEY}`, // ← Update auth method
      // ... adjust headers
    }
  }
);
```

### Line 170-180: Response Parsing
```javascript
return {
  isValid: result.isValid !== false && result.isFake !== true,
  isFake: result.isFake || false,
  reason: result.reason || result.message,
  // ... adjust based on actual API response
};
```

---

## 📋 Verification Checklist

- [ ] Backend dependencies installed
- [ ] Frontend dependencies installed
- [ ] `.env` file created with API key
- [ ] Backend server starts without errors
- [ ] Frontend opens at http://localhost:3000
- [ ] API test endpoint returns success
- [ ] Can submit registration form
- [ ] Validation runs (manually or via cron)
- [ ] Results display in Admin View
- [ ] Fake/Verified badges show correctly

---

## 🎓 Next Steps

1. **Test with Real Documents**: Upload actual license/insurance documents
2. **Monitor Validation**: Check console logs during validation
3. **Review Results**: Verify fake detection works correctly
4. **Adjust Confidence**: Tune validation logic if needed
5. **Production Setup**: Configure for production environment

---

## 📞 Need Help?

1. Check `HICHM_API_INTEGRATION.md` for detailed documentation
2. Review server console logs for error messages
3. Test API connection: http://localhost:5000/api/test-hichm
4. Check database: http://localhost:5000/api/registrations

---

**Ready to go!** 🎉

Start the servers and test your first validation!
