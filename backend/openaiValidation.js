const OpenAI = require('openai');
const axios = require('axios');
const fs = require('fs-extra');

// Initialize OpenAI client
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

/**
 * Normalize a date string to YYYY-MM-DD for comparison
 */
function normalizeDateStr(d) {
  if (!d) return null;
  const date = new Date(d);
  if (isNaN(date.getTime())) return null;
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Validate driving license using OpenAI Vision API
 * @param {string} driverName - Expected driver name (parameter to check)
 * @param {string} imageUrl - Public URL or base64 data URL of the license image
 * @param {object} options - Optional expected parameters to verify against extracted data
 * @param {string} options.expectedExpiryDate - Expected license expiry (YYYY-MM-DD) to check against document
 * @returns {Promise<object>} Validation result with parameterChecks
 */
async function validateDrivingLicense(driverName, imageUrl, options = {}) {
  try {
    if (!process.env.OPENAI_API_KEY) {
      throw new Error('OpenAI API key not configured');
    }

    const { expectedExpiryDate } = options;
    console.log(`Validating driving license for: ${driverName}`);
    if (expectedExpiryDate) console.log(`  Expected expiry (parameter): ${expectedExpiryDate}`);
    console.log(`Image source: ${imageUrl.startsWith('data:') ? 'uploaded file (base64)' : imageUrl}`);

    // Schema: required fields for driving license validation (API_DOCUMENTATION.md)
    const licenseSchema = {
      isImageOfDrivingLicense: 'boolean - true only if this is a driving license document',
      fullNameFromImage: 'string - full name as shown on the license',
      dateOfBirth: 'string - YYYY-MM-DD',
      issueDate: 'string - YYYY-MM-DD',
      expirationDate: 'string - YYYY-MM-DD'
    };

    let expectedParamsText = `Expected parameters to check against the document:\n- Expected driver name: "${driverName}" (the name on the document must match this)\n`;
    if (expectedExpiryDate) expectedParamsText += `- Expected license expiry date (claimed): ${expectedExpiryDate} (the expiration date on the document should match or be consistent with this)\n`;

    // Call OpenAI Vision API to read the uploaded file, extract data, and check against expected parameters
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "user",
          content: [
            {
              type: "text",
              text: `You are a document validator. Read this image (the uploaded driving license), extract the required data, and check if it matches the expected parameters.

${expectedParamsText}

Required schema - extract exactly these fields. If a field is not visible or missing, set it to null:
${JSON.stringify(licenseSchema, null, 2)}

Return a single JSON object with:
1. All schema fields above (use null for missing/unclear).
2. "missingFields": array of field names that are null or missing.
3. "parameterChecks": object - verify extracted data against expected parameters: { "nameMatchesExpected": true/false (does fullNameFromImage match the expected driver name?), "expiryMatchesExpected": true/false (if expected expiry was given, does expirationDate on document match or align with it?; if no expected expiry given, set true) }.
4. "failureReasons": array of short reasons why this document would fail (e.g. "Name on document does not match expected", "Expiration date on document does not match claimed expiry", "Expiration date missing"). Include parameter mismatch reasons here when parameterChecks are false.

Example: { "isImageOfDrivingLicense": true, "fullNameFromImage": "John Doe", "dateOfBirth": "1990-01-01", "issueDate": "2020-01-01", "expirationDate": "2025-01-01", "missingFields": [], "parameterChecks": { "nameMatchesExpected": true, "expiryMatchesExpected": true }, "failureReasons": [] }
Return only valid JSON, no markdown.`
            },
            {
              type: "image_url",
              image_url: {
                url: imageUrl
              }
            }
          ]
        }
      ],
      max_tokens: 500
    });

    const content = response.choices[0].message.content;
    console.log('OpenAI response:', content);

    // Parse the JSON response
    let extractedData;
    try {
      // Extract JSON from markdown code blocks if present
      const jsonMatch = content.match(/```json\n([\s\S]*?)\n```/) || content.match(/```\n([\s\S]*?)\n```/);
      const jsonString = jsonMatch ? jsonMatch[1] : content;
      extractedData = JSON.parse(jsonString);
    } catch (parseError) {
      console.error('Failed to parse OpenAI response:', parseError);
      throw new Error('Failed to parse license data from image');
    }

    // Normalize OpenAI-returned failure reasons and parameter checks
    const apiFailureReasons = [].concat(extractedData.failureReasons || []);
    const apiParameterChecks = extractedData.parameterChecks || { nameMatchesExpected: true, expiryMatchesExpected: true };
    delete extractedData.failureReasons;
    delete extractedData.missingFields;
    delete extractedData.parameterChecks;

    // Code-level check: does extracted expiry match expected parameter?
    let expiryMatchesExpected = apiParameterChecks.expiryMatchesExpected !== false;
    if (expectedExpiryDate && extractedData.expirationDate) {
      const expectedNorm = normalizeDateStr(expectedExpiryDate);
      const extractedNorm = normalizeDateStr(extractedData.expirationDate);
      expiryMatchesExpected = expectedNorm === extractedNorm;
      if (!expiryMatchesExpected && apiParameterChecks.expiryMatchesExpected !== false) {
        apiFailureReasons.push(`License expiry on document (${extractedNorm}) does not match submitted parameter (${expectedNorm})`);
      }
    }
    const parameterChecks = {
      nameMatchesExpected: apiParameterChecks.nameMatchesExpected !== false,
      expiryMatchesExpected
    };

    // Validate that it's actually a driving license
    if (!extractedData.isImageOfDrivingLicense) {
      const reasons = apiFailureReasons.length ? apiFailureReasons : ['Image is not a driving license'];
      return {
        isValid: false,
        details: {
          nameMatch: "NoMatch",
          isAgeOverMinRequired: false,
          isIssueDateOverOneYear: false,
          isNotExpired: false,
          parameterChecks,
          failureReasons: reasons,
          extractedData: {
            ...extractedData,
            nameMatchCategory: "NoMatch",
            reasonsForPotentialMatch: reasons[0] || "Image is not a driving license"
          }
        }
      };
    }

    // Check schema: required fields present or not (do not throw - return structured failure for admin)
    const missingFields = [];
    if (!extractedData.fullNameFromImage) missingFields.push('fullNameFromImage');
    if (!extractedData.dateOfBirth) missingFields.push('dateOfBirth');
    if (!extractedData.issueDate) missingFields.push('issueDate');
    if (!extractedData.expirationDate) missingFields.push('expirationDate');

    if (missingFields.length > 0) {
      const failureReasons = apiFailureReasons.length ? apiFailureReasons : missingFields.map(f => `Missing required field: ${f}`);
      return {
        isValid: false,
        details: {
          nameMatch: "NoMatch",
          isAgeOverMinRequired: false,
          isIssueDateOverOneYear: false,
          isNotExpired: false,
          parameterChecks,
          failureReasons,
          missingFields,
          extractedData: {
            ...extractedData,
            nameMatchCategory: "NoMatch",
            reasonsForPotentialMatch: failureReasons[0] || `Missing: ${missingFields.join(', ')}`
          }
        }
      };
    }

    // Perform validation checks (business rules) and enforce parameter checks
    const validationResult = performLicenseValidation(driverName, extractedData);
    validationResult.details.parameterChecks = parameterChecks;
    if (!parameterChecks.nameMatchesExpected) {
      validationResult.isValid = false;
      validationResult.details.nameMatch = "NoMatch";
      validationResult.details.failureReasons = [...(validationResult.details.failureReasons || []), 'Name on document does not match expected parameter'];
    }
    if (!parameterChecks.expiryMatchesExpected) {
      validationResult.isValid = false;
      validationResult.details.failureReasons = [...(validationResult.details.failureReasons || []), 'License expiry on document does not match submitted parameter'];
    }
    if (!validationResult.isValid && apiFailureReasons.length) {
      validationResult.details.failureReasons = [...(validationResult.details.failureReasons || []), ...apiFailureReasons];
    }
    return validationResult;

  } catch (error) {
    console.error('Error validating driving license:', error);
    throw error;
  }
}

/**
 * Perform validation checks on extracted license data
 */
function performLicenseValidation(expectedName, extractedData) {
  const now = new Date();
  const dateOfBirth = new Date(extractedData.dateOfBirth);
  const issueDate = new Date(extractedData.issueDate);
  const expirationDate = new Date(extractedData.expirationDate);

  // Check name match
  const nameMatch = checkNameMatch(expectedName, extractedData.fullNameFromImage);

  // Check if age is over minimum required (18 years)
  const age = (now - dateOfBirth) / (1000 * 60 * 60 * 24 * 365.25);
  const isAgeOverMinRequired = age >= 18;

  // Check if issue date is over one year ago
  const issueAgeInYears = (now - issueDate) / (1000 * 60 * 60 * 24 * 365.25);
  const isIssueDateOverOneYear = issueAgeInYears >= 1;

  // Check if not expired
  const isNotExpired = expirationDate > now;

  // Determine if valid
  const isValid = 
    nameMatch.category === "Exact" &&
    isAgeOverMinRequired &&
    isIssueDateOverOneYear &&
    isNotExpired;

  const failureReasons = [];
  if (!isValid) {
    if (nameMatch.category !== "Exact") failureReasons.push(`Name: ${nameMatch.reasons}`);
    if (!isAgeOverMinRequired) failureReasons.push('Driver does not meet minimum age (18 years)');
    if (!isIssueDateOverOneYear) failureReasons.push('License issued less than one year ago');
    if (!isNotExpired) failureReasons.push('License is expired');
  }

  return {
    isValid,
    details: {
      nameMatch: nameMatch.category,
      isAgeOverMinRequired,
      isIssueDateOverOneYear,
      isNotExpired,
      failureReasons: failureReasons.length ? failureReasons : undefined,
      extractedData: {
        ...extractedData,
        nameMatchCategory: nameMatch.category,
        reasonsForPotentialMatch: nameMatch.reasons
      }
    }
  };
}

/**
 * Check if names match
 */
function checkNameMatch(expectedName, extractedName) {
  if (!expectedName || !extractedName) {
    return { category: "NoMatch", reasons: "Name not provided or not found" };
  }

  const normalize = (str) => str.toLowerCase().trim().replace(/\s+/g, ' ');
  const expected = normalize(expectedName);
  const extracted = normalize(extractedName);

  // Exact match
  if (expected === extracted) {
    return { category: "Exact", reasons: "None" };
  }

  // Check if all parts of expected name are in extracted name
  const expectedParts = expected.split(' ');
  const extractedParts = extracted.split(' ');

  const allPartsMatch = expectedParts.every(part => 
    extractedParts.some(ePart => ePart.includes(part) || part.includes(ePart))
  );

  if (allPartsMatch) {
    return { 
      category: "Potential", 
      reasons: "Name parts match but order or format differs" 
    };
  }

  return { 
    category: "NoMatch", 
    reasons: "Name does not match the license" 
  };
}

/**
 * Validate vehicle insurance using OpenAI Vision API
 * @param {string} imageUrl - Public URL or base64 data URL of the insurance document
 * @param {string} ownerName - Expected owner name (optional, parameter to check)
 * @param {string} vinNumber - Expected VIN number (optional, parameter to check)
 * @param {object} options - Optional expected parameters to verify against extracted data
 * @param {string} options.expectedExpiryDate - Expected insurance expiry (YYYY-MM-DD) to check against document
 * @returns {Promise<object>} Validation result with parameterChecks
 */
async function validateVehicleInsurance(imageUrl, ownerName = null, vinNumber = null, options = {}) {
  try {
    if (!process.env.OPENAI_API_KEY) {
      throw new Error('OpenAI API key not configured');
    }

    const { expectedExpiryDate } = options;
    console.log(`Validating vehicle insurance`);
    if (vinNumber) console.log(`  Expected VIN (parameter): ${vinNumber}`);
    if (expectedExpiryDate) console.log(`  Expected expiry (parameter): ${expectedExpiryDate}`);
    console.log(`Image source: ${imageUrl.startsWith('data:') ? 'uploaded file (base64)' : imageUrl}`);

    // Schema: required fields for vehicle insurance (API_DOCUMENTATION.md)
    const insuranceSchema = {
      isImageOfVehicleInspectionReport: 'boolean - true only if this is vehicle insurance or inspection report',
      vin: 'string - Vehicle Identification Number',
      expirationDate: 'string - YYYY-MM-DD',
      mileage: 'number - vehicle mileage',
      inspectionExpirationDateExists: 'boolean - true if expiration date is present'
    };

    let expectedParamsText = 'Expected parameters to check against the document:\n';
    if (vinNumber) expectedParamsText += `- Expected VIN: "${vinNumber}" (the VIN on the document must match)\n`;
    if (expectedExpiryDate) expectedParamsText += `- Expected insurance expiry date (claimed): ${expectedExpiryDate} (the expiration date on the document should match or be consistent)\n`;
    if (!vinNumber && !expectedExpiryDate) expectedParamsText += '- No expected parameters provided; only schema extraction and validity rules apply.\n';

    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "user",
          content: [
            {
              type: "text",
              text: `You are a document validator. Read this image (the uploaded vehicle insurance/inspection document), extract the required data, and check if it matches the expected parameters.

${expectedParamsText}

Required schema - extract exactly these fields. If a field is not visible or missing, set it to null:
${JSON.stringify(insuranceSchema, null, 2)}

Return a single JSON object with:
1. All schema fields above (use null for missing/unclear).
2. "missingFields": array of field names that are null or missing.
3. "parameterChecks": object - verify extracted data against expected parameters: { "vinMatchesExpected": true/false (if expected VIN was given, does document VIN match?; else true), "expiryMatchesExpected": true/false (if expected expiry was given, does document expiration match?; else true) }.
4. "failureReasons": array of short reasons why this document would fail (e.g. "VIN on document does not match expected", "Expiration date on document does not match claimed", "Expiration date missing"). Include parameter mismatch reasons when parameterChecks are false.

Return only valid JSON, no markdown.`
            },
            {
              type: "image_url",
              image_url: {
                url: imageUrl
              }
            }
          ]
        }
      ],
      max_tokens: 500
    });

    const content = response.choices[0].message.content;
    console.log('OpenAI response:', content);

    // Parse the JSON response
    let extractedData;
    try {
      const jsonMatch = content.match(/```json\n([\s\S]*?)\n```/) || content.match(/```\n([\s\S]*?)\n```/);
      const jsonString = jsonMatch ? jsonMatch[1] : content;
      extractedData = JSON.parse(jsonString);
    } catch (parseError) {
      console.error('Failed to parse OpenAI response:', parseError);
      throw new Error('Failed to parse insurance data from image');
    }

    const apiFailureReasons = [].concat(extractedData.failureReasons || []);
    const apiParameterChecks = extractedData.parameterChecks || { vinMatchesExpected: true, expiryMatchesExpected: true };
    delete extractedData.failureReasons;
    delete extractedData.missingFields;
    delete extractedData.parameterChecks;

    // Code-level check: does extracted expiry match expected parameter?
    let expiryMatchesExpected = apiParameterChecks.expiryMatchesExpected !== false;
    if (expectedExpiryDate && extractedData.expirationDate) {
      const expectedNorm = normalizeDateStr(expectedExpiryDate);
      const extractedNorm = normalizeDateStr(extractedData.expirationDate);
      expiryMatchesExpected = expectedNorm === extractedNorm;
      if (!expiryMatchesExpected && apiParameterChecks.expiryMatchesExpected !== false) {
        apiFailureReasons.push(`Insurance expiry on document (${extractedNorm}) does not match submitted parameter (${expectedNorm})`);
      }
    }
    const parameterChecks = {
      vinMatchesExpected: vinNumber ? (apiParameterChecks.vinMatchesExpected !== false && (extractedData.vin || '').toLowerCase() === vinNumber.toLowerCase()) : true,
      expiryMatchesExpected
    };

    // Validate that it's actually an insurance/inspection report
    if (!extractedData.isImageOfVehicleInspectionReport) {
      const reasons = apiFailureReasons.length ? apiFailureReasons : ['Image is not a vehicle insurance/inspection report'];
      return {
        isValid: false,
        details: {
          isExpired: true,
          parameterChecks,
          failureReasons: reasons,
          extractedData: {
            ...extractedData,
            isMileageUnderMaxAllowed: false
          }
        }
      };
    }

    // Check schema: required fields (do not throw - return structured failure for admin)
    const missingFields = [];
    if (!extractedData.inspectionExpirationDateExists || !extractedData.expirationDate) missingFields.push('expirationDate');
    if (!extractedData.vin) missingFields.push('vin');

    if (missingFields.length > 0) {
      const failureReasons = apiFailureReasons.length ? apiFailureReasons : missingFields.map(f => `Missing required field: ${f}`);
      return {
        isValid: false,
        details: {
          isExpired: true,
          parameterChecks,
          failureReasons,
          missingFields,
          extractedData: {
            ...extractedData,
            isMileageUnderMaxAllowed: false
          }
        }
      };
    }

    // Perform validation checks and enforce parameter checks
    const validationResult = performInsuranceValidation(extractedData, vinNumber);
    validationResult.details.parameterChecks = parameterChecks;
    if (!parameterChecks.vinMatchesExpected && vinNumber) {
      validationResult.isValid = false;
      validationResult.details.failureReasons = [...(validationResult.details.failureReasons || []), 'VIN on document does not match expected parameter'];
    }
    if (!parameterChecks.expiryMatchesExpected) {
      validationResult.isValid = false;
      validationResult.details.failureReasons = [...(validationResult.details.failureReasons || []), 'Insurance expiry on document does not match submitted parameter'];
    }
    if (!validationResult.isValid && apiFailureReasons.length) {
      validationResult.details.failureReasons = [...(validationResult.details.failureReasons || []), ...apiFailureReasons];
    }
    return validationResult;

  } catch (error) {
    console.error('Error validating vehicle insurance:', error);
    throw error;
  }
}

/**
 * Perform validation checks on extracted insurance data
 */
function performInsuranceValidation(extractedData, expectedVin = null) {
  const now = new Date();
  const expirationDate = new Date(extractedData.expirationDate);

  // Check if expired
  const isExpired = expirationDate <= now;

  // Check mileage (max allowed: 200,000 miles)
  const maxMileage = 200000;
  const isMileageUnderMaxAllowed = extractedData.mileage ? extractedData.mileage < maxMileage : true;

  // Check VIN if provided
  let vinMatches = true;
  if (expectedVin && extractedData.vin) {
    vinMatches = extractedData.vin.toLowerCase() === expectedVin.toLowerCase();
  }

  // Determine if valid
  const isValid = 
    !isExpired &&
    isMileageUnderMaxAllowed &&
    vinMatches &&
    extractedData.inspectionExpirationDateExists;

  const failureReasons = [];
  if (!isValid) {
    if (isExpired) failureReasons.push('Insurance is expired');
    if (!isMileageUnderMaxAllowed) failureReasons.push('Mileage exceeds 200,000 miles');
    if (!vinMatches) failureReasons.push('VIN does not match');
    if (!extractedData.inspectionExpirationDateExists) failureReasons.push('Expiration date not found on document');
  }

  return {
    isValid,
    details: {
      isExpired,
      failureReasons: failureReasons.length ? failureReasons : undefined,
      extractedData: {
        ...extractedData,
        isMileageUnderMaxAllowed
      }
    }
  };
}

module.exports = {
  validateDrivingLicense,
  validateVehicleInsurance
};
