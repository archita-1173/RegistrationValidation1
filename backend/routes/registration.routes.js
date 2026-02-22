const express = require('express');
const router = express.Router();
const { upload } = require('../config/multer');
const registrationController = require('../controllers/registration.controller');
const healthController = require('../controllers/health.controller');
const validatorController = require('../controllers/validator.controller');

router.post('/register', upload.fields([
  { name: 'licenseDoc', maxCount: 1 },
  { name: 'insuranceDoc', maxCount: 1 }
]), registrationController.register);

router.get('/registrations', registrationController.getAll);
router.get('/registrations/:id', registrationController.getById);
router.get('/stats', registrationController.getStats);
router.get('/health', healthController.health);
router.post('/validate-now', validatorController.validateNow);
router.get('/files/:type/:filename', registrationController.serveFile);

module.exports = router;
