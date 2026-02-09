const OpenAI = require('openai');
const axios = require('axios');
const fs = require('fs-extra');

// Initialize OpenAI client
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

/**
 * Validate driving license using OpenAI Vision API
 * @param {string} driverName - Expected driver name
 * @param {string} imageUrl - Public URL of the license image
 * @returns {Promise<object>} Validation result
 */
async function validateDrivingLicense(driverName, imageUrl) {
  try {
    if (!process.env.OPENAI_API_KEY) {
      throw new Error('OpenAI API key not configured');
    }

    console.log(`Validating driving license for: ${driverName}`);
    console.log(`Image URL: ${imageUrl}`);

    // Call OpenAI Vision API to extract data from the license image
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "user",
          content: [
            {
              type: "text",
              text: `Analyze this driving license image and extract the following information in JSON format:
{
  "isImageOfDrivingLicense": boolean (true if this is a driving license),
  "fullNameFromImage": string (full name on the license),
  "dateOfBirth": string (YYYY-MM-DD format),
  "issueDate": string (YYYY-MM-DD format),
  "expirationDate": string (YYYY-MM-DD format)
}

If any field is not clearly visible or missing, set it to null. Be precise and only extract what you can clearly see.`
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

    // Validate that it's actually a driving license
    if (!extractedData.isImageOfDrivingLicense) {
      return {
        isValid: false,
        details: {
          nameMatch: "NoMatch",
          isAgeOverMinRequired: false,
          isIssueDateOverOneYear: false,
          isNotExpired: false,
          extractedData: {
            ...extractedData,
            nameMatchCategory: "NoMatch",
            reasonsForPotentialMatch: "Image is not a driving license"
          }
        }
      };
    }

    // Check for missing required fields
    const missingFields = [];
    if (!extractedData.fullNameFromImage) missingFields.push('fullName');
    if (!extractedData.dateOfBirth) missingFields.push('dateOfBirth');
    if (!extractedData.issueDate) missingFields.push('issueDate');
    if (!extractedData.expirationDate) missingFields.push('expirationDate');

    if (missingFields.length > 0) {
      throw new Error(`Missing required fields: ${missingFields.join(', ')}`);
    }

    // Perform validation checks
    const validationResult = performLicenseValidation(driverName, extractedData);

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

  return {
    isValid,
    details: {
      nameMatch: nameMatch.category,
      isAgeOverMinRequired,
      isIssueDateOverOneYear,
      isNotExpired,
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
 * @param {string} imageUrl - Public URL of the insurance document
 * @param {string} ownerName - Expected owner name (optional)
 * @param {string} vinNumber - Expected VIN number (optional)
 * @returns {Promise<object>} Validation result
 */
async function validateVehicleInsurance(imageUrl, ownerName = null, vinNumber = null) {
  try {
    if (!process.env.OPENAI_API_KEY) {
      throw new Error('OpenAI API key not configured');
    }

    console.log(`Validating vehicle insurance`);
    console.log(`Image URL: ${imageUrl}`);

    // Call OpenAI Vision API to extract data from the insurance document
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "user",
          content: [
            {
              type: "text",
              text: `Analyze this vehicle insurance/inspection report image and extract the following information in JSON format:
{
  "isImageOfVehicleInspectionReport": boolean (true if this is a vehicle insurance or inspection report),
  "vin": string (Vehicle Identification Number),
  "expirationDate": string (YYYY-MM-DD format),
  "mileage": number (vehicle mileage),
  "inspectionExpirationDateExists": boolean (true if expiration date is present)
}

If any field is not clearly visible or missing, set it to null. Be precise and only extract what you can clearly see.`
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

    // Validate that it's actually an insurance/inspection report
    if (!extractedData.isImageOfVehicleInspectionReport) {
      return {
        isValid: false,
        details: {
          isExpired: true,
          extractedData: {
            ...extractedData,
            isMileageUnderMaxAllowed: false
          }
        }
      };
    }

    // Check for missing required fields
    const missingFields = [];
    if (!extractedData.inspectionExpirationDateExists || !extractedData.expirationDate) {
      missingFields.push('expirationDate');
    }
    if (!extractedData.vin) missingFields.push('vin');

    if (missingFields.length > 0) {
      throw new Error(`Missing required fields: ${missingFields.join(', ')}`);
    }

    // Perform validation checks
    const validationResult = performInsuranceValidation(extractedData, vinNumber);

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

  return {
    isValid,
    details: {
      isExpired,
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
