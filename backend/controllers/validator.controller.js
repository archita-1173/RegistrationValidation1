const { validateDrivingLicense, validateVehicleInsurance } = require('../openaiValidation');
const { processValidationJob } = require('../services/validation.service');

exports.validateDrivingLicense = async (req, res) => {
  try {
    const { driverName, imageUrl, expectedExpiryDate } = req.body;
    if (!driverName || !imageUrl) {
      return res.status(400).json({
        statusCode: 400,
        message: 'Failed to validate driving license: Missing required fields (driverName, imageUrl)',
        error: 'Bad Request'
      });
    }
    const result = await validateDrivingLicense(driverName, imageUrl, {
      expectedExpiryDate: expectedExpiryDate || undefined
    });
    res.json(result);
  } catch (error) {
    console.error('Driving license validation error:', error);
    res.status(400).json({
      statusCode: 400,
      message: `Failed to validate driving license: ${error.message}`,
      error: 'Bad Request'
    });
  }
};

exports.validateVehicleInsurance = async (req, res) => {
  try {
    const { imageUrl, ownerName, vinNumber, expectedExpiryDate } = req.body;
    if (!imageUrl) {
      return res.status(400).json({
        statusCode: 400,
        message: 'Failed to validate vehicle insurance report: Missing required field (imageUrl)',
        error: 'Bad Request'
      });
    }
    const result = await validateVehicleInsurance(
      imageUrl,
      ownerName || undefined,
      vinNumber || undefined,
      { expectedExpiryDate: expectedExpiryDate || undefined }
    );
    res.json(result);
  } catch (error) {
    console.error('Vehicle insurance validation error:', error);
    res.status(400).json({
      statusCode: 400,
      message: `Failed to validate vehicle insurance report: ${error.message}`,
      error: 'Bad Request'
    });
  }
};

exports.validateNow = async (req, res) => {
  try {
    console.log('Manual validation triggered via API');
    await processValidationJob();
    res.json({ message: 'Validation job triggered successfully' });
  } catch (error) {
    console.error('Manual validation error:', error);
    res.status(500).json({ error: error.message });
  }
};
