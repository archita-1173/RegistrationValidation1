const express = require('express');
const registrationRoutes = require('./registration.routes');
const validatorRoutes = require('./validator.routes');
const docsRoutes = require('./docs.routes');

const router = express.Router();

// /api/register, /api/registrations, /api/health, /api/files, /api/validate-now
router.use('/api', registrationRoutes);
// /api/docs, /api/docs.json
router.use('/api', docsRoutes);
// /validator/driving-license, /validator/vehicle-insurance
router.use('/validator', validatorRoutes);

module.exports = router;
