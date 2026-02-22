const express = require('express');
const router = express.Router();
const docsController = require('../controllers/docs.controller');

router.get('/docs', docsController.getDocsHtml);
router.get('/docs.json', docsController.getDocsJson);

module.exports = router;
