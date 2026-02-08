const axios = require('axios');
const FormData = require('form-data');
const fs = require('fs-extra');
const path = require('path');
const db = require('./database');

// HichMN API Configuration
const HICHM_API_BASE_URL = process.env.HICHM_API_URL || 'https://document-validation-hichmnapi-test.hichappet.com';
const HICHM_API_KEY = process.env.HICHM_API_KEY || ''; // Add your API key in .env

/**
 * Validate registrations using HichMN Document Validation API
 */
async function validateRegistrations() {
  if (!HICHM_API_KEY) {
    console.log('HichMN API key not configured. Skipping validation.');
    return;
  }

  return new Promise((resolve, reject) => {
    try {
      // Get registrations from the last 60 minutes
      const sixtyMinutesAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
      
      db.all(
        `SELECT * FROM drivers 
         WHERE created_at >= ? AND validation_status = 'pending'
         ORDER BY created_at DESC`,
        [sixtyMinutesAgo],
        async (err, rows) => {
          if (err) {
            console.error('Error fetching registrations:', err);
            reject(err);
            return;
          }

          // If no recent registrations, check for ALL pending registrations
          if (rows.length === 0) {
            console.log('No pending registrations found in the last 60 minutes, checking all pending...');
            db.all(
              `SELECT * FROM drivers 
               WHERE validation_status = 'pending'
               ORDER BY created_at DESC`,
              [],
              async (err, allRows) => {
                if (err) {
                  console.error('Error fetching all pending registrations:', err);
                  reject(err);
                  return;
                }
                
                if (allRows.length === 0) {
                  console.log('No pending registrations found');
                  resolve();
                  return;
                }
                
                console.log(`Found ${allRows.length} pending registration(s) to validate (from all time)`);
                await processValidations(allRows);
                resolve();
              }
            );
            return;
          }

          console.log(`Found ${rows.length} registration(s) to validate (from last 60 minutes)`);
          await processValidations(rows);
          resolve();
        }
      );
    } catch (error) {
      console.error('Error in validateRegistrations:', error);
      reject(error);
    }
  });
}

/**
 * Process validations for multiple registrations
 */
async function processValidations(rows) {
  const validationPromises = rows.map(registration => 
    validateRegistration(registration).catch(error => {
      console.error(`Error validating registration ${registration.id}:`, error);
      return null;
    })
  );

  await Promise.all(validationPromises);
  console.log('Validation job completed');
}

/**
 * Validate a single registration (both license and insurance documents)
 */
async function validateRegistration(registration) {
  const validationResults = {
    isValid: true,
    notes: [],
    licenseResult: null,
    insuranceResult: null
  };

  try {
    console.log(`Validating registration ${registration.id} for ${registration.first_name} ${registration.last_name}`);

    // Validate license document
    console.log(`  - Validating license document...`);
    const licenseValidation = await validateDocumentWithHichMN(
      registration.license_doc_path,
      'license',
      {
        expectedName: `${registration.first_name} ${registration.last_name}`,
        expiryDate: registration.license_expiry_date,
        email: registration.email
      }
    );

    validationResults.licenseResult = licenseValidation;

    if (!licenseValidation.isValid) {
      validationResults.isValid = false;
      validationResults.notes.push(`License: ${licenseValidation.reason || 'Validation failed'}`);
    } else {
      validationResults.notes.push(`License: ${licenseValidation.reason || 'Verified'}`);
    }

    // Validate insurance document
    console.log(`  - Validating insurance document...`);
    const insuranceValidation = await validateDocumentWithHichMN(
      registration.insurance_doc_path,
      'insurance',
      {
        expectedName: `${registration.first_name} ${registration.last_name}`,
        expiryDate: registration.insurance_expiry_date,
        email: registration.email
      }
    );

    validationResults.insuranceResult = insuranceValidation;

    if (!insuranceValidation.isValid) {
      validationResults.isValid = false;
      validationResults.notes.push(`Insurance: ${insuranceValidation.reason || 'Validation failed'}`);
    } else {
      validationResults.notes.push(`Insurance: ${insuranceValidation.reason || 'Verified'}`);
    }

    // Update database with validation results
    const status = validationResults.isValid ? 'validated' : 'failed';
    const notes = validationResults.notes.join('; ');

    // Extract fake status and confidence
    const licenseIsFake = licenseValidation.isFake ? 1 : 0;
    const insuranceIsFake = insuranceValidation.isFake ? 1 : 0;
    const avgConfidence = (
      (licenseValidation.confidence || 0) + 
      (insuranceValidation.confidence || 0)
    ) / 2;

    db.run(
      `UPDATE drivers 
       SET validation_status = ?, 
           validation_notes = ?, 
           validated_at = CURRENT_TIMESTAMP,
           license_is_fake = ?,
           insurance_is_fake = ?,
           validation_confidence = ?
       WHERE id = ?`,
      [status, notes, licenseIsFake, insuranceIsFake, avgConfidence || null, registration.id],
      (err) => {
        if (err) {
          console.error(`Error updating validation status for registration ${registration.id}:`, err);
        } else {
          console.log(`✓ Registration ${registration.id} validation completed: ${status}`);
          if (licenseIsFake || insuranceIsFake) {
            console.log(`  ⚠️  FAKE DOCUMENT DETECTED!`);
            if (licenseIsFake) console.log(`     - License: FAKE`);
            if (insuranceIsFake) console.log(`     - Insurance: FAKE`);
          }
        }
      }
    );

    return validationResults;

  } catch (error) {
    console.error(`Error validating registration ${registration.id}:`, error);
    
    // Update database with error
    db.run(
      `UPDATE drivers 
       SET validation_status = 'failed', 
           validation_notes = ?, 
           validated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [`Validation error: ${error.message}`, registration.id]
    );
    
    throw error;
  }
}

/**
 * Validate a document using HichMN API
 * 
 * @param {string} documentPath - Path to the document file
 * @param {string} documentType - Type of document ('license' or 'insurance')
 * @param {object} metadata - Additional metadata (expectedName, expiryDate, etc.)
 * @returns {Promise<object>} Validation result
 */
async function validateDocumentWithHichMN(documentPath, documentType, metadata = {}) {
  try {
    // Check if file exists
    if (!await fs.pathExists(documentPath)) {
      return {
        isValid: false,
        reason: 'Document file not found',
        isFake: null
      };
    }

    // Read the file
    const fileBuffer = await fs.readFile(documentPath);
    const fileName = path.basename(documentPath);
    const fileExt = path.extname(documentPath).toLowerCase();

    // Determine MIME type
    let mimeType;
    if (fileExt === '.pdf') {
      mimeType = 'application/pdf';
    } else if (fileExt === '.png') {
      mimeType = 'image/png';
    } else if (fileExt === '.jpg' || fileExt === '.jpeg') {
      mimeType = 'image/jpeg';
    } else {
      return {
        isValid: false,
        reason: 'Unsupported file type',
        isFake: null
      };
    }

    // Create FormData for multipart/form-data request
    const formData = new FormData();
    formData.append('document', fileBuffer, {
      filename: fileName,
      contentType: mimeType
    });

    // Add metadata fields (adjust based on actual API requirements)
    formData.append('documentType', documentType);
    if (metadata.expectedName) {
      formData.append('expectedName', metadata.expectedName);
    }
    if (metadata.expiryDate) {
      formData.append('expiryDate', metadata.expiryDate);
    }
    if (metadata.email) {
      formData.append('email', metadata.email);
    }

    // Make API request to HichMN
    // NOTE: Adjust the endpoint path based on actual API documentation
    const response = await axios.post(
      `${HICHM_API_BASE_URL}/api/validate`, // Adjust endpoint as needed
      formData,
      {
        headers: {
          ...formData.getHeaders(),
          'Authorization': `Bearer ${HICHM_API_KEY}`, // Adjust auth header as needed
          'Accept': 'application/json'
        },
        timeout: 30000 // 30 second timeout
      }
    );

    // Parse response (adjust based on actual API response format)
    const result = response.data;

    // Example response format - adjust based on actual API:
    // {
    //   "isValid": true/false,
    //   "isFake": true/false,
    //   "confidence": 0.95,
    //   "reason": "Document appears authentic",
    //   "details": { ... }
    // }

    return {
      isValid: result.isValid !== false && result.isFake !== true,
      isFake: result.isFake || false,
      reason: result.reason || result.message || 'Validation completed',
      confidence: result.confidence || null,
      details: result.details || result,
      rawResponse: result
    };

  } catch (error) {
    console.error(`HichMN API error for ${documentType}:`, error.message);

    // Handle different error types
    if (error.response) {
      // API returned an error response
      const status = error.response.status;
      const errorData = error.response.data;

      return {
        isValid: false,
        isFake: null,
        reason: `API Error (${status}): ${errorData.message || errorData.error || 'Unknown error'}`,
        error: errorData
      };
    } else if (error.request) {
      // Request was made but no response received
      return {
        isValid: false,
        isFake: null,
        reason: 'No response from validation API',
        error: error.message
      };
    } else {
      // Error in request setup
      return {
        isValid: false,
        isFake: null,
        reason: `Validation error: ${error.message}`,
        error: error.message
      };
    }
  }
}

/**
 * Test HichMN API connection
 */
async function testHichMNConnection() {
  try {
    if (!HICHM_API_KEY) {
      return {
        success: false,
        message: 'HichMN API key not configured'
      };
    }

    // Test endpoint - adjust based on actual API
    const response = await axios.get(
      `${HICHM_API_BASE_URL}/api/health`, // or /api/status, adjust as needed
      {
        headers: {
          'Authorization': `Bearer ${HICHM_API_KEY}`,
          'Accept': 'application/json'
        },
        timeout: 10000
      }
    );

    return {
      success: true,
      message: 'HichMN API connection successful',
      data: response.data
    };
  } catch (error) {
    return {
      success: false,
      message: `HichMN API connection failed: ${error.message}`,
      error: error.response?.data || error.message
    };
  }
}

module.exports = {
  validateRegistrations,
  validateRegistration,
  validateDocumentWithHichMN,
  testHichMNConnection
};
