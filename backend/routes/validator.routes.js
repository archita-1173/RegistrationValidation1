const express = require('express');
const router = express.Router();
const validatorController = require('../controllers/validator.controller');

router.post('/driving-license', validatorController.validateDrivingLicense);
router.post('/vehicle-insurance', validatorController.validateVehicleInsurance);

module.exports = router;
