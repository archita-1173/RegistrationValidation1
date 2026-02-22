const path = require('path');
const fs = require('fs-extra');
const db = require('../database');
const { uploadsDir } = require('../config/multer');

exports.register = (req, res) => {
  try {
    const { firstName, lastName, email, phone, licenseExpiryDate, insuranceExpiryDate } = req.body;

    if (!firstName || !lastName || !email || !phone || !licenseExpiryDate || !insuranceExpiryDate) {
      return res.status(400).json({ error: 'All fields are required' });
    }

    if (!req.files?.licenseDoc?.[0] || !req.files?.insuranceDoc?.[0]) {
      return res.status(400).json({ error: 'Both documents are required' });
    }

    const licenseDocPath = req.files.licenseDoc[0].path;
    const insuranceDocPath = req.files.insuranceDoc[0].path;

    db.run(
      `INSERT INTO drivers (first_name, last_name, email, phone, license_doc_path, license_expiry_date, insurance_doc_path, insurance_expiry_date)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [firstName, lastName, email, phone, licenseDocPath, licenseExpiryDate, insuranceDocPath, insuranceExpiryDate],
      function (err) {
        if (err) {
          fs.removeSync(licenseDocPath);
          fs.removeSync(insuranceDocPath);
          if (err.message.includes('UNIQUE constraint')) {
            return res.status(400).json({ error: 'Email already registered' });
          }
          return res.status(500).json({ error: 'Database error: ' + err.message });
        }
        res.status(201).json({ message: 'Registration successful', id: this.lastID });
      }
    );
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.getAll = (req, res) => {
  db.all('SELECT * FROM drivers ORDER BY created_at DESC', (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
};

exports.getById = (req, res) => {
  const { id } = req.params;
  db.get('SELECT * FROM drivers WHERE id = ?', [id], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!row) return res.status(404).json({ error: 'Registration not found' });
    res.json(row);
  });
};

exports.getStats = (req, res) => {
  db.all('SELECT validation_status, COUNT(*) as count FROM drivers GROUP BY validation_status', (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    const stats = { total: 0, pending: 0, validated: 0, failed: 0 };
    (rows || []).forEach(row => {
      stats.total += row.count;
      if (row.validation_status === 'pending') stats.pending = row.count;
      if (row.validation_status === 'validated') stats.validated = row.count;
      if (row.validation_status === 'failed') stats.failed = row.count;
    });
    res.json(stats);
  });
};

exports.serveFile = (req, res) => {
  const { type, filename } = req.params;
  if (type !== 'licenses' && type !== 'insurance') {
    return res.status(400).json({ error: 'Invalid file type' });
  }
  if (filename.includes('..') || filename.includes('/') || filename.includes('\\')) {
    return res.status(400).json({ error: 'Invalid filename' });
  }
  const filePath = path.join(uploadsDir, type, filename);
  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ error: 'File not found' });
  }
  res.sendFile(path.resolve(filePath));
};
