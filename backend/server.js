require('dotenv').config();
const express = require('express');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs-extra');
const db = require('./database');
const cron = require('node-cron');
// Use OpenAI validation
const { validateDrivingLicense, validateVehicleInsurance } = require('./openaiValidation');

// Handle uncaught errors
process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', err);
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Ensure upload directories exist
const uploadsDir = path.join(__dirname, 'uploads');
const licensesDir = path.join(uploadsDir, 'licenses');
const insuranceDir = path.join(uploadsDir, 'insurance');

fs.ensureDirSync(licensesDir);
fs.ensureDirSync(insuranceDir);

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    if (file.fieldname === 'licenseDoc') {
      cb(null, licensesDir);
    } else if (file.fieldname === 'insuranceDoc') {
      cb(null, insuranceDir);
    } else {
      cb(new Error('Invalid field name'));
    }
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname);
    cb(null, file.fieldname + '-' + uniqueSuffix + ext);
  }
});

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB limit
  },
  fileFilter: (req, file, cb) => {
    const allowedMimes = ['image/jpeg', 'image/png', 'image/jpg', 'application/pdf'];
    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only JPEG, PNG, and PDF are allowed.'));
    }
  }
});

// API Routes
app.post('/api/register', upload.fields([
  { name: 'licenseDoc', maxCount: 1 },
  { name: 'insuranceDoc', maxCount: 1 }
]), async (req, res) => {
  try {
    const { firstName, lastName, email, phone, licenseExpiryDate, insuranceExpiryDate } = req.body;

    // Validate required fields
    if (!firstName || !lastName || !email || !phone || !licenseExpiryDate || !insuranceExpiryDate) {
      return res.status(400).json({ error: 'All fields are required' });
    }

    if (!req.files || !req.files.licenseDoc || !req.files.insuranceDoc) {
      return res.status(400).json({ error: 'Both documents are required' });
    }

    const licenseDocPath = req.files.licenseDoc[0].path;
    const insuranceDocPath = req.files.insuranceDoc[0].path;

    // Insert into database
    db.run(
      `INSERT INTO drivers (first_name, last_name, email, phone, license_doc_path, license_expiry_date, insurance_doc_path, insurance_expiry_date)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [firstName, lastName, email, phone, licenseDocPath, licenseExpiryDate, insuranceDocPath, insuranceExpiryDate],
      function(err) {
        if (err) {
          // Clean up uploaded files if DB insert fails
          fs.removeSync(licenseDocPath);
          fs.removeSync(insuranceDocPath);
          
          if (err.message.includes('UNIQUE constraint')) {
            return res.status(400).json({ error: 'Email already registered' });
          }
          return res.status(500).json({ error: 'Database error: ' + err.message });
        }

        res.status(201).json({
          message: 'Registration successful',
          id: this.lastID
        });
      }
    );
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get all registrations (for testing/admin)
app.get('/api/registrations', (req, res) => {
  db.all('SELECT * FROM drivers ORDER BY created_at DESC', (err, rows) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json(rows);
  });
});

// Get single registration with full details
app.get('/api/registrations/:id', (req, res) => {
  const { id } = req.params;
  
  db.get('SELECT * FROM drivers WHERE id = ?', [id], (err, row) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    
    if (!row) {
      return res.status(404).json({ error: 'Registration not found' });
    }
    
    res.json(row);
  });
});

// Get validation statistics
app.get('/api/stats', (req, res) => {
  db.all('SELECT validation_status, COUNT(*) as count FROM drivers GROUP BY validation_status', (err, rows) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    
    const stats = {
      total: 0,
      pending: 0,
      validated: 0,
      failed: 0
    };
    
    rows.forEach(row => {
      stats.total += row.count;
      if (row.validation_status === 'pending') stats.pending = row.count;
      if (row.validation_status === 'validated') stats.validated = row.count;
      if (row.validation_status === 'failed') stats.failed = row.count;
    });
    
    res.json(stats);
  });
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

// Serve uploaded files
app.get('/api/files/:type/:filename', (req, res) => {
  const { type, filename } = req.params;
  
  // Validate file type
  if (type !== 'licenses' && type !== 'insurance') {
    return res.status(400).json({ error: 'Invalid file type' });
  }
  
  // Security: prevent directory traversal
  if (filename.includes('..') || filename.includes('/') || filename.includes('\\')) {
    return res.status(400).json({ error: 'Invalid filename' });
  }
  
  const filePath = path.join(uploadsDir, type, filename);
  
  // Check if file exists
  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ error: 'File not found' });
  }
  
  // Send file with appropriate headers
  res.sendFile(path.resolve(filePath));
});

// Validation API Routes

/**
 * Process validation job - validate all pending registrations
 */
async function processValidationJob() {
  return new Promise((resolve, reject) => {
    try {
      // Get all pending registrations
      db.all(
        `SELECT * FROM drivers 
         WHERE validation_status = 'pending'
         ORDER BY created_at DESC`,
        [],
        async (err, rows) => {
          if (err) {
            console.error('Error fetching registrations:', err);
            reject(err);
            return;
          }

          if (rows.length === 0) {
            console.log('No pending registrations found');
            resolve();
            return;
          }

          console.log(`Found ${rows.length} pending registration(s) to validate`);

          // Process each registration
          for (const registration of rows) {
            try {
              await validateSingleRegistration(registration);
            } catch (error) {
              console.error(`Error validating registration ${registration.id}:`, error);
            }
          }

          console.log('Validation job completed');
          resolve();
        }
      );
    } catch (error) {
      console.error('Error in processValidationJob:', error);
      reject(error);
    }
  });
}

/**
 * Validate a single registration
 */
async function validateSingleRegistration(registration) {
  try {
    console.log(`Validating registration ${registration.id} for ${registration.first_name} ${registration.last_name}`);

    const driverName = `${registration.first_name} ${registration.last_name}`;
    
    // Get file URLs (convert local paths to accessible URLs)
    const baseUrl = `http://localhost:${PORT}`;
    const licenseFilename = path.basename(registration.license_doc_path);
    const insuranceFilename = path.basename(registration.insurance_doc_path);
    
    const licenseUrl = `${baseUrl}/api/files/licenses/${licenseFilename}`;
    const insuranceUrl = `${baseUrl}/api/files/insurance/${insuranceFilename}`;

    console.log(`  - License URL: ${licenseUrl}`);
    console.log(`  - Insurance URL: ${insuranceUrl}`);

    // Validate license
    let licenseResult;
    try {
      licenseResult = await validateDrivingLicense(driverName, licenseUrl);
      console.log(`  - License validation: ${licenseResult.isValid ? 'VALID' : 'INVALID'}`);
    } catch (error) {
      console.error(`  - License validation error: ${error.message}`);
      licenseResult = {
        isValid: false,
        details: {
          nameMatch: "NoMatch",
          isAgeOverMinRequired: false,
          isIssueDateOverOneYear: false,
          isNotExpired: false,
          extractedData: {
            error: error.message
          }
        }
      };
    }

    // Validate insurance
    let insuranceResult;
    try {
      insuranceResult = await validateVehicleInsurance(insuranceUrl);
      console.log(`  - Insurance validation: ${insuranceResult.isValid ? 'VALID' : 'INVALID'}`);
    } catch (error) {
      console.error(`  - Insurance validation error: ${error.message}`);
      insuranceResult = {
        isValid: false,
        details: {
          isExpired: true,
          extractedData: {
            error: error.message
          }
        }
      };
    }

    // Determine overall status
    const isValid = licenseResult.isValid && insuranceResult.isValid;
    const status = isValid ? 'validated' : 'failed';

    // Build detailed notes
    const notes = buildValidationNotes(licenseResult, insuranceResult);

    // Extract data for database storage
    const licenseData = licenseResult.details?.extractedData || {};
    const insuranceData = insuranceResult.details?.extractedData || {};

    // Update database with all extracted data
    db.run(
      `UPDATE drivers 
       SET validation_status = ?, 
           validation_notes = ?, 
           validated_at = CURRENT_TIMESTAMP,
           license_is_fake = ?,
           insurance_is_fake = ?,
           validation_confidence = ?,
           extracted_license_name = ?,
           extracted_license_dob = ?,
           extracted_license_issue_date = ?,
           extracted_license_expiry_date = ?,
           extracted_license_name_match = ?,
           extracted_license_age_valid = ?,
           extracted_license_issue_valid = ?,
           extracted_license_not_expired = ?,
           extracted_insurance_vin = ?,
           extracted_insurance_expiry_date = ?,
           extracted_insurance_mileage = ?,
           extracted_insurance_expired = ?,
           extracted_insurance_mileage_valid = ?
       WHERE id = ?`,
      [
        status,
        notes,
        licenseResult.isValid ? 0 : 1,
        insuranceResult.isValid ? 0 : 1,
        isValid ? 0.95 : 0.3,
        licenseData.fullNameFromImage || null,
        licenseData.dateOfBirth || null,
        licenseData.issueDate || null,
        licenseData.expirationDate || null,
        licenseResult.details?.nameMatch || null,
        licenseResult.details?.isAgeOverMinRequired ? 1 : 0,
        licenseResult.details?.isIssueDateOverOneYear ? 1 : 0,
        licenseResult.details?.isNotExpired ? 1 : 0,
        insuranceData.vin || null,
        insuranceData.expirationDate || null,
        insuranceData.mileage || null,
        insuranceResult.details?.isExpired ? 1 : 0,
        insuranceData.isMileageUnderMaxAllowed ? 1 : 0,
        registration.id
      ],
      (err) => {
        if (err) {
          console.error(`Error updating registration ${registration.id}:`, err);
        } else {
          console.log(`✓ Registration ${registration.id} validation completed: ${status}`);
        }
      }
    );

  } catch (error) {
    console.error(`Error in validateSingleRegistration:`, error);
    throw error;
  }
}

/**
 * Build detailed validation notes from results
 */
function buildValidationNotes(licenseResult, insuranceResult) {
  const notes = [];

  // License notes
  if (!licenseResult.isValid) {
    const details = licenseResult.details;
    notes.push('LICENSE REJECTED:');
    
    if (details.extractedData?.error) {
      notes.push(`  - Error: ${details.extractedData.error}`);
    } else {
      if (!details.extractedData?.isImageOfDrivingLicense) {
        notes.push('  - Image is not a driving license');
      }
      if (details.nameMatch !== 'Exact') {
        notes.push(`  - Name mismatch: ${details.nameMatch} (${details.extractedData?.reasonsForPotentialMatch || 'Unknown'})`);
      }
      if (!details.isAgeOverMinRequired) {
        notes.push('  - Driver does not meet minimum age requirement (18 years)');
      }
      if (!details.isIssueDateOverOneYear) {
        notes.push('  - License issued less than one year ago');
      }
      if (!details.isNotExpired) {
        notes.push('  - License is expired');
      }
    }
  } else {
    notes.push('LICENSE VERIFIED: All checks passed');
  }

  // Insurance notes
  if (!insuranceResult.isValid) {
    const details = insuranceResult.details;
    notes.push('INSURANCE REJECTED:');
    
    if (details.extractedData?.error) {
      notes.push(`  - Error: ${details.extractedData.error}`);
    } else {
      if (!details.extractedData?.isImageOfVehicleInspectionReport) {
        notes.push('  - Image is not a vehicle insurance/inspection report');
      }
      if (details.isExpired) {
        notes.push('  - Insurance is expired');
      }
      if (!details.extractedData?.inspectionExpirationDateExists) {
        notes.push('  - Expiration date not found on document');
      }
      if (details.extractedData?.isMileageUnderMaxAllowed === false) {
        notes.push('  - Vehicle mileage exceeds maximum allowed (200,000 miles)');
      }
    }
  } else {
    notes.push('INSURANCE VERIFIED: All checks passed');
  }

  return notes.join('\n');
}

/**
 * POST /validator/driving-license
 * Validate driving license using OpenAI Vision API
 */
app.post('/validator/driving-license', async (req, res) => {
  try {
    const { driverName, imageUrl } = req.body;

    // Validate input
    if (!driverName || !imageUrl) {
      return res.status(400).json({
        statusCode: 400,
        message: 'Failed to validate driving license: Missing required fields (driverName, imageUrl)',
        error: 'Bad Request'
      });
    }

    // Validate the driving license
    const result = await validateDrivingLicense(driverName, imageUrl);

    res.json(result);

  } catch (error) {
    console.error('Driving license validation error:', error);
    res.status(400).json({
      statusCode: 400,
      message: `Failed to validate driving license: ${error.message}`,
      error: 'Bad Request'
    });
  }
});

/**
 * POST /validator/vehicle-insurance
 * Validate vehicle insurance using OpenAI Vision API
 */
app.post('/validator/vehicle-insurance', async (req, res) => {
  try {
    const { imageUrl, ownerName, vinNumber } = req.body;

    // Validate input
    if (!imageUrl) {
      return res.status(400).json({
        statusCode: 400,
        message: 'Failed to validate vehicle insurance report: Missing required field (imageUrl)',
        error: 'Bad Request'
      });
    }

    // Validate the vehicle insurance
    const result = await validateVehicleInsurance(imageUrl, ownerName, vinNumber);

    res.json(result);

  } catch (error) {
    console.error('Vehicle insurance validation error:', error);
    res.status(400).json({
      statusCode: 400,
      message: `Failed to validate vehicle insurance report: ${error.message}`,
      error: 'Bad Request'
    });
  }
});

// Manual trigger for validation (for testing)
app.post('/api/validate-now', async (req, res) => {
  try {
    console.log('Manual validation triggered via API');
    await processValidationJob();
    res.json({ message: 'Validation job triggered successfully' });
  } catch (error) {
    console.error('Manual validation error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Start cron job to validate registrations every 10 seconds (for testing)
const cronJob = cron.schedule('*/10 * * * * *', () => {
  const timestamp = new Date().toLocaleString();
  console.log(`[${timestamp}] Running validation job (every 10 seconds)...`);
  processValidationJob().catch(err => {
    console.error('Error in validation job:', err);
  });
}, {
  scheduled: false
});

// Start server with error handling
app.listen(PORT, (err) => {
  if (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
  
  console.log(`✓ Server running on port ${PORT}`);
  console.log(`✓ OpenAI API Key: ${process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY !== 'your-openai-api-key-here' ? 'Configured' : 'NOT CONFIGURED - Please set OPENAI_API_KEY in .env'}`);
  console.log(`✓ Cron job scheduled: Every 10 seconds (for testing)`);
  console.log(`✓ Validation endpoints:`);
  console.log(`  - POST /validator/driving-license`);
  console.log(`  - POST /validator/vehicle-insurance`);
  
  // Start the cron job
  cronJob.start();
  console.log(`✓ Cron job started`);
});

