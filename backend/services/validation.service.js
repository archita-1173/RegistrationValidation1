const path = require('path');
const fs = require('fs-extra');
const db = require('../database');
const { validateDrivingLicense, validateVehicleInsurance } = require('../openaiValidation');

const PORT = process.env.PORT || 5000;

function getFileDataUrlOrUrl(filePath, baseUrl) {
  try {
    if (!fs.existsSync(filePath)) return null;
    const buffer = fs.readFileSync(filePath);
    const base64 = buffer.toString('base64');
    const ext = path.extname(filePath).toLowerCase();
    const mimeTypes = {
      '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png',
      '.gif': 'image/gif', '.webp': 'image/webp', '.pdf': 'application/pdf'
    };
    const mime = mimeTypes[ext] || 'image/jpeg';
    return `data:${mime};base64,${base64}`;
  } catch (e) {
    console.warn('Could not read file as base64, using URL:', e.message);
    const filename = path.basename(filePath);
    const type = filePath.includes('licenses') ? 'licenses' : 'insurance';
    return `${baseUrl}/api/files/${type}/${filename}`;
  }
}

function buildValidationNotes(licenseResult, insuranceResult) {
  const notes = [];
  if (!licenseResult.isValid) {
    const details = licenseResult.details;
    notes.push('LICENSE REJECTED:');
    if (details.failureReasons && details.failureReasons.length) {
      details.failureReasons.forEach(r => notes.push(`  - ${r}`));
    } else if (details.extractedData?.error) {
      notes.push(`  - Error: ${details.extractedData.error}`);
    } else {
      if (!details.extractedData?.isImageOfDrivingLicense) notes.push('  - Image is not a driving license');
      if (details.nameMatch !== 'Exact') notes.push(`  - Name mismatch: ${details.nameMatch} (${details.extractedData?.reasonsForPotentialMatch || 'Unknown'})`);
      if (!details.isAgeOverMinRequired) notes.push('  - Driver does not meet minimum age (18 years)');
      if (!details.isIssueDateOverOneYear) notes.push('  - License issued less than one year ago');
      if (!details.isNotExpired) notes.push('  - License is expired');
    }
  } else {
    notes.push('LICENSE VERIFIED: All checks passed');
  }
  if (!insuranceResult.isValid) {
    const details = insuranceResult.details;
    notes.push('INSURANCE REJECTED:');
    if (details.failureReasons && details.failureReasons.length) {
      details.failureReasons.forEach(r => notes.push(`  - ${r}`));
    } else if (details.extractedData?.error) {
      notes.push(`  - Error: ${details.extractedData.error}`);
    } else {
      if (!details.extractedData?.isImageOfVehicleInspectionReport) notes.push('  - Image is not a vehicle insurance/inspection report');
      if (details.isExpired) notes.push('  - Insurance is expired');
      if (!details.extractedData?.inspectionExpirationDateExists) notes.push('  - Expiration date not found on document');
      if (details.extractedData?.isMileageUnderMaxAllowed === false) notes.push('  - Mileage exceeds 200,000 miles');
    }
  } else {
    notes.push('INSURANCE VERIFIED: All checks passed');
  }
  return notes.join('\n');
}

async function validateSingleRegistration(registration) {
  const driverName = `${registration.first_name} ${registration.last_name}`;
  const baseUrl = `http://localhost:${PORT}`;

  const licenseImageSource = getFileDataUrlOrUrl(registration.license_doc_path, baseUrl);
  const insuranceImageSource = getFileDataUrlOrUrl(registration.insurance_doc_path, baseUrl);

  if (!licenseImageSource || !insuranceImageSource) {
    throw new Error('Could not read uploaded document files');
  }

  let licenseResult;
  try {
    licenseResult = await validateDrivingLicense(driverName, licenseImageSource, {
      expectedExpiryDate: registration.license_expiry_date
    });
    console.log(`  - License validation: ${licenseResult.isValid ? 'VALID' : 'INVALID'}${licenseResult.details?.parameterChecks ? ' (params: ' + JSON.stringify(licenseResult.details.parameterChecks) + ')' : ''}`);
  } catch (error) {
    console.error(`  - License validation error: ${error.message}`);
    licenseResult = {
      isValid: false,
      details: {
        nameMatch: 'NoMatch',
        isAgeOverMinRequired: false,
        isIssueDateOverOneYear: false,
        isNotExpired: false,
        extractedData: { error: error.message }
      }
    };
  }

  let insuranceResult;
  try {
    insuranceResult = await validateVehicleInsurance(insuranceImageSource, null, null, {
      expectedExpiryDate: registration.insurance_expiry_date
    });
    console.log(`  - Insurance validation: ${insuranceResult.isValid ? 'VALID' : 'INVALID'}${insuranceResult.details?.parameterChecks ? ' (params: ' + JSON.stringify(insuranceResult.details.parameterChecks) + ')' : ''}`);
  } catch (error) {
    console.error(`  - Insurance validation error: ${error.message}`);
    insuranceResult = {
      isValid: false,
      details: {
        isExpired: true,
        extractedData: { error: error.message }
      }
    };
  }

  const isValid = licenseResult.isValid && insuranceResult.isValid;
  const status = isValid ? 'validated' : 'failed';
  const notes = buildValidationNotes(licenseResult, insuranceResult);
  const licenseData = licenseResult.details?.extractedData || {};
  const insuranceData = insuranceResult.details?.extractedData || {};

  return new Promise((resolve, reject) => {
    db.run(
      `UPDATE drivers 
       SET validation_status = ?, validation_notes = ?, validated_at = CURRENT_TIMESTAMP,
           license_is_fake = ?, insurance_is_fake = ?, validation_confidence = ?,
           extracted_license_name = ?, extracted_license_dob = ?, extracted_license_issue_date = ?,
           extracted_license_expiry_date = ?, extracted_license_name_match = ?,
           extracted_license_age_valid = ?, extracted_license_issue_valid = ?, extracted_license_not_expired = ?,
           extracted_insurance_vin = ?, extracted_insurance_expiry_date = ?, extracted_insurance_mileage = ?,
           extracted_insurance_expired = ?, extracted_insurance_mileage_valid = ?
       WHERE id = ?`,
      [
        status, notes,
        licenseResult.isValid ? 0 : 1, insuranceResult.isValid ? 0 : 1, isValid ? 0.95 : 0.3,
        licenseData.fullNameFromImage || null, licenseData.dateOfBirth || null, licenseData.issueDate || null,
        licenseData.expirationDate || null, licenseResult.details?.nameMatch || null,
        licenseResult.details?.isAgeOverMinRequired ? 1 : 0, licenseResult.details?.isIssueDateOverOneYear ? 1 : 0,
        licenseResult.details?.isNotExpired ? 1 : 0,
        insuranceData.vin || null, insuranceData.expirationDate || null, insuranceData.mileage || null,
        insuranceResult.details?.isExpired ? 1 : 0, insuranceData.isMileageUnderMaxAllowed ? 1 : 0,
        registration.id
      ],
      (err) => {
        if (err) {
          console.error(`Error updating registration ${registration.id}:`, err);
          reject(err);
        } else {
          console.log(`✓ Registration ${registration.id} validation completed: ${status}`);
          resolve();
        }
      }
    );
  });
}

function processValidationJob() {
  return new Promise((resolve, reject) => {
    db.all(
      `SELECT * FROM drivers WHERE validation_status = 'pending' ORDER BY created_at DESC`,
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
        for (const registration of rows) {
          try {
            console.log(`Validating registration ${registration.id} for ${registration.first_name} ${registration.last_name}`);
            console.log('  - License document: read from file and sent to OpenAI for analysis');
            console.log('  - Insurance document: read from file and sent to OpenAI for analysis');
            await validateSingleRegistration(registration);
          } catch (error) {
            console.error(`Error validating registration ${registration.id}:`, error);
          }
        }
        console.log('Validation job completed');
        resolve();
      }
    );
  });
}

module.exports = {
  processValidationJob,
  getFileDataUrlOrUrl
};
