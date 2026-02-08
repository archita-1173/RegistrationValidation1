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
    validation_confidence REAL DEFAULT NULL
  )`);
  
  // Add new columns if they don't exist (for existing databases)
  db.run(`ALTER TABLE drivers ADD COLUMN license_is_fake INTEGER DEFAULT NULL`, (err) => {
    if (err && !err.message.includes('duplicate column')) {
      console.error('Error adding license_is_fake column:', err);
    }
  });
  
  db.run(`ALTER TABLE drivers ADD COLUMN insurance_is_fake INTEGER DEFAULT NULL`, (err) => {
    if (err && !err.message.includes('duplicate column')) {
      console.error('Error adding insurance_is_fake column:', err);
    }
  });
  
  db.run(`ALTER TABLE drivers ADD COLUMN validation_confidence REAL DEFAULT NULL`, (err) => {
    if (err && !err.message.includes('duplicate column')) {
      console.error('Error adding validation_confidence column:', err);
    }
  });
});

module.exports = db;

