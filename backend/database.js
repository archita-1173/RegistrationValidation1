const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, 'database.sqlite');
const db = new sqlite3.Database(dbPath);

// Initialize database with schema
db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS drivers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    phone TEXT NOT NULL,
    license_doc_path TEXT NOT NULL,
    license_expiry_date TEXT NOT NULL,
    insurance_doc_path TEXT NOT NULL,
    insurance_expiry_date TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    validated_at DATETIME,
    validation_status TEXT DEFAULT 'pending',
    validation_notes TEXT,
    license_is_fake INTEGER DEFAULT NULL,
    insurance_is_fake INTEGER DEFAULT NULL,
    validation_confidence REAL DEFAULT NULL,
    extracted_license_name TEXT,
    extracted_license_dob TEXT,
    extracted_license_issue_date TEXT,
    extracted_license_expiry_date TEXT,
    extracted_license_name_match TEXT,
    extracted_license_age_valid INTEGER,
    extracted_license_issue_valid INTEGER,
    extracted_license_not_expired INTEGER,
    extracted_insurance_vin TEXT,
    extracted_insurance_expiry_date TEXT,
    extracted_insurance_mileage INTEGER,
    extracted_insurance_expired INTEGER,
    extracted_insurance_mileage_valid INTEGER
  )`);
  
  // Add new columns if they don't exist (for existing databases)
  const newColumns = [
    'license_is_fake INTEGER DEFAULT NULL',
    'insurance_is_fake INTEGER DEFAULT NULL',
    'validation_confidence REAL DEFAULT NULL',
    'extracted_license_name TEXT',
    'extracted_license_dob TEXT',
    'extracted_license_issue_date TEXT',
    'extracted_license_expiry_date TEXT',
    'extracted_license_name_match TEXT',
    'extracted_license_age_valid INTEGER',
    'extracted_license_issue_valid INTEGER',
    'extracted_license_not_expired INTEGER',
    'extracted_insurance_vin TEXT',
    'extracted_insurance_expiry_date TEXT',
    'extracted_insurance_mileage INTEGER',
    'extracted_insurance_expired INTEGER',
    'extracted_insurance_mileage_valid INTEGER'
  ];
  
  newColumns.forEach(column => {
    const columnName = column.split(' ')[0];
    db.run(`ALTER TABLE drivers ADD COLUMN ${column}`, (err) => {
      if (err && !err.message.includes('duplicate column')) {
        console.error(`Error adding ${columnName} column:`, err);
      }
    });
  });
});

module.exports = db;

