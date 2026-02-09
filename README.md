# Driver Registration Validation System

A full-stack application for driver registration with automated document validation using OpenAI Vision API.

## 🎯 Features

- 📝 **Driver Registration** - Complete registration form with document upload
- 🤖 **AI-Powered Validation** - OpenAI Vision API (GPT-4o) extracts and validates document data
- 🔍 **Data Extraction** - Automatically extracts all fields from licenses and insurance documents
- ✅ **Real-time Status** - Live validation status tracking with visual badges
- 📊 **Admin Dashboard** - Comprehensive view with extracted data and missing field analysis
- ⏰ **Automated Processing** - Cron job validates documents every 10 seconds
- 💾 **Complete Audit Trail** - All extracted data stored in database
- ❌ **Detailed Error Reporting** - Missing data table shows exactly what's wrong

## 🚀 Quick Start

### Prerequisites
- Node.js (v14+)
- OpenAI API key ([Get one here](https://platform.openai.com/api-keys))

### Installation & Setup

1. **Clone the repository:**
```bash
git clone https://github.com/archita-1173/RegistrationValidation1.git
cd RegistrationValidation1
```

2. **Install dependencies:**
```bash
cd backend && npm install
cd ../frontend && npm install
```

3. **Configure OpenAI API key:**
```bash
cd backend
cp .env.example .env
```

Edit `.env` and add your OpenAI API key:
```env
PORT=5000
OPENAI_API_KEY=your-openai-api-key-here
```

4. **Start the application:**

**Terminal 1 - Backend:**
```bash
cd backend
npm start
```

**Terminal 2 - Frontend:**
```bash
cd frontend
npm start
```

5. **Access the application:**
- Frontend: http://localhost:3000
- Backend API: http://localhost:5000

## 📋 How It Works

### 1. Registration Flow
1. User fills registration form with personal details
2. Uploads driving license and insurance documents
3. Registration saved with status "pending"

### 2. Automatic Validation (Every 10 seconds)
1. Cron job fetches all pending registrations
2. Converts local file paths to accessible URLs
3. Calls OpenAI Vision API to extract license data
4. Calls OpenAI Vision API to extract insurance data
5. Validates extracted data against requirements
6. Updates database with results and all extracted fields

### 3. Admin Dashboard
- View all registrations with status badges
- See extracted data (name, DOB, VIN, mileage)
- Expand failed validations to see missing data table
- Download original documents

## 🎨 Visual Features

### Verification Badges
- ✓ **Verified** (green) - All checks passed
- ❌ **FAKE** (red, pulsing) - Validation failed
- ? **Unknown** (gray) - Status unclear
- ⏳ **Pending** (yellow) - Awaiting validation

### Missing Data Table
When validation fails, an expandable section shows:
- **License Issues:** Name, DOB, Issue Date, Expiration
- **Insurance Issues:** VIN, Expiration, Mileage
- Color-coded rows (green=valid, red=invalid)
- Clear indicators for missing fields

## 🔌 API Endpoints

### Validation Endpoints
```
POST /validator/driving-license    - Validate driving license
POST /validator/vehicle-insurance  - Validate vehicle insurance
```

### Registration Endpoints
```
POST /api/register                 - Register new driver
GET  /api/registrations            - Get all registrations
GET  /api/registrations/:id        - Get single registration
GET  /api/stats                    - Get validation statistics
GET  /api/files/:type/:filename    - Get document file
POST /api/validate-now             - Manually trigger validation
GET  /api/health                   - Health check
```

See [API_DOCUMENTATION.md](API_DOCUMENTATION.md) for detailed documentation.

## 💾 Database Schema

### Core Fields
- Registration details (name, email, phone)
- Document paths and expiry dates
- Validation status and notes

### Extracted License Data
- `extracted_license_name` - Full name from image
- `extracted_license_dob` - Date of birth
- `extracted_license_issue_date` - Issue date
- `extracted_license_expiry_date` - Expiration date
- `extracted_license_name_match` - Match category
- `extracted_license_age_valid` - Age check (0/1)
- `extracted_license_issue_valid` - Issue date check (0/1)
- `extracted_license_not_expired` - Expiration check (0/1)

### Extracted Insurance Data
- `extracted_insurance_vin` - VIN number
- `extracted_insurance_expiry_date` - Expiration date
- `extracted_insurance_mileage` - Vehicle mileage
- `extracted_insurance_expired` - Expiration check (0/1)
- `extracted_insurance_mileage_valid` - Mileage check (0/1)

### Validation Metadata
- `license_is_fake` - 0 (verified), 1 (fake), NULL (unknown)
- `insurance_is_fake` - 0 (verified), 1 (fake), NULL (unknown)
- `validation_confidence` - Score (0.0-1.0)

## ✅ Validation Rules

### Driving License
- ✓ Must be a valid driving license image
- ✓ Name must match (Exact/Potential/NoMatch)
- ✓ Driver must be 18+ years old
- ✓ License issued more than 1 year ago
- ✓ License not expired
- ✓ All required fields present

### Vehicle Insurance
- ✓ Must be valid insurance/inspection report
- ✓ Not expired
- ✓ Expiration date present
- ✓ Mileage under 200,000 miles
- ✓ VIN present

## 🚨 Error Handling

### Detailed Rejection Reasons

**License Rejections:**
- Image is not a driving license
- Name mismatch with category
- Driver under 18 years old
- License issued less than 1 year ago
- License expired
- Missing required fields

**Insurance Rejections:**
- Image is not insurance/inspection report
- Insurance expired
- Expiration date not found
- Mileage exceeds 200,000 miles
- Missing VIN or expiration date

All rejection reasons are:
- Stored in `validation_notes` field
- Displayed in admin panel
- Shown in missing data table

## 📁 Project Structure

```
RegistrationValidation1/
├── backend/
│   ├── server.js                 # Express server + routes + cron
│   ├── openaiValidation.js       # OpenAI Vision API integration
│   ├── database.js               # SQLite database setup
│   ├── .env                      # Environment variables
│   ├── package.json
│   └── uploads/                  # Uploaded documents
│       ├── licenses/
│       └── insurance/
├── frontend/
│   ├── src/
│   │   ├── App.js
│   │   ├── components/
│   │   │   ├── DriverRegistrationForm.js
│   │   │   ├── DriverRegistrationForm.css
│   │   │   ├── AdminView.js
│   │   │   └── AdminView.css
│   │   └── index.js
│   └── package.json
├── API_DOCUMENTATION.md          # Complete API docs
├── IMPLEMENTATION_SUMMARY.md     # Implementation details
├── QUICK_START.md               # Quick start guide
└── README.md                    # This file
```

## 🧪 Testing

### Test Validation Endpoints
```bash
# Test license validation
curl -X POST http://localhost:5000/validator/driving-license \
  -H "Content-Type: application/json" \
  -d '{"driverName":"John Doe","imageUrl":"http://localhost:5000/api/files/licenses/file.png"}'

# Test insurance validation
curl -X POST http://localhost:5000/validator/vehicle-insurance \
  -H "Content-Type: application/json" \
  -d '{"imageUrl":"http://localhost:5000/api/files/insurance/file.png"}'

# Get all registrations
curl http://localhost:5000/api/registrations

# Get statistics
curl http://localhost:5000/api/stats

# Manual validation trigger
curl -X POST http://localhost:5000/api/validate-now
```

## ⚙️ Configuration

### Cron Job Frequency
Edit `backend/server.js` to change validation frequency:
```javascript
// Every 10 seconds (testing)
cron.schedule('*/10 * * * * *', ...)

// Every hour (production)
cron.schedule('0 * * * *', ...)
```

### Validation Rules
Edit `backend/openaiValidation.js` to customize:
- Minimum age (default: 18)
- License issue age (default: 1 year)
- Maximum mileage (default: 200,000)

## 🛠️ Development

### Backend Development
```bash
cd backend
npm run dev  # Uses nodemon for auto-restart
```

### Frontend Development
```bash
cd frontend
npm start  # React dev server with hot-reload
```

## 📚 Documentation

- **README.md** - This file (overview and setup)
- **API_DOCUMENTATION.md** - Complete API reference
- **IMPLEMENTATION_SUMMARY.md** - Technical implementation details
- **QUICK_START.md** - Quick setup guide

## 🐛 Troubleshooting

**OpenAI API Key Issues:**
- Verify key in `.env` file
- Check OpenAI account has credits
- Ensure key has GPT-4o access

**Images Not Validating:**
- Check image URLs are accessible
- Verify image quality and clarity
- Check OpenAI API response in logs

**Cron Job Not Running:**
- Check backend console for errors
- Verify cron schedule syntax
- Ensure pending registrations exist

**Frontend Not Showing Data:**
- Check browser console for errors
- Verify backend is running on port 5000
- Check API_URL in frontend code

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Commit your changes
4. Push to the branch
5. Create a Pull Request

## 📄 License

MIT License

## 👤 Author

**Archita Gupta**
- GitHub: [@archita-1173](https://github.com/archita-1173)
- Email: architagupta1173@gmail.com

## 🙏 Acknowledgments

- OpenAI for Vision API (GPT-4o)
- React team for frontend framework
- Express.js for backend framework
- SQLite for database

---

**Status:** ✅ Fully Operational
**Last Updated:** February 9, 2026
