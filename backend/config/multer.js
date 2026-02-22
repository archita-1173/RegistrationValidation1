const multer = require('multer');
const path = require('path');
const fs = require('fs-extra');

const uploadsDir = path.join(__dirname, '..', 'uploads');
const licensesDir = path.join(uploadsDir, 'licenses');
const insuranceDir = path.join(uploadsDir, 'insurance');

fs.ensureDirSync(licensesDir);
fs.ensureDirSync(insuranceDir);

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
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: (req, file, cb) => {
    const allowedMimes = ['image/jpeg', 'image/png', 'image/jpg', 'application/pdf'];
    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only JPEG, PNG, and PDF are allowed.'));
    }
  }
});

module.exports = {
  upload,
  uploadsDir,
  licensesDir,
  insuranceDir
};
