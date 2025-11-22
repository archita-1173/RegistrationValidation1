# How to View Database Registrations

There are several ways to check your SQL database for registered driver entries:

## Method 1: Admin View Page (Easiest - Recommended)

1. Start your application:
   ```bash
   npm run dev
   ```

2. Open your browser and go to `http://localhost:3000`

3. Click on the **"View Registrations"** button at the top of the page

4. You'll see a table with all registered drivers including:
   - ID, Name, Email, Phone
   - License and Insurance expiry dates
   - Validation status (pending/validated/failed)
   - Creation and validation timestamps
   - Validation notes

## Method 2: API Endpoint (Using Browser or curl)

### Using Browser:
Simply navigate to:
```
http://localhost:5000/api/registrations
```

This will show all registrations in JSON format.

### Using curl (Command Line):
```bash
curl http://localhost:5000/api/registrations
```

### Using PowerShell (Windows):
```powershell
Invoke-RestMethod -Uri http://localhost:5000/api/registrations | ConvertTo-Json
```

## Method 3: SQLite Command Line

1. Navigate to the backend directory:
   ```bash
   cd backend
   ```

2. Open the SQLite database:
   ```bash
   sqlite3 database.sqlite
   ```

3. Run SQL queries:

   **View all registrations:**
   ```sql
   SELECT * FROM drivers;
   ```

   **View registrations with formatted output:**
   ```sql
   .mode column
   .headers on
   SELECT id, first_name, last_name, email, phone, validation_status, created_at FROM drivers;
   ```

   **View only pending validations:**
   ```sql
   SELECT * FROM drivers WHERE validation_status = 'pending';
   ```

   **View validated registrations:**
   ```sql
   SELECT * FROM drivers WHERE validation_status = 'validated';
   ```

   **View failed validations:**
   ```sql
   SELECT * FROM drivers WHERE validation_status = 'failed';
   ```

   **Count total registrations:**
   ```sql
   SELECT COUNT(*) as total FROM drivers;
   ```

   **Exit SQLite:**
   ```sql
   .exit
   ```

## Method 4: SQLite GUI Tools

You can use a graphical tool to view the database:

### DB Browser for SQLite (Free, Cross-platform)
1. Download from: https://sqlitebrowser.org/
2. Open the tool
3. Click "Open Database"
4. Navigate to `backend/database.sqlite`
5. Browse the `drivers` table

### VS Code Extension
1. Install the "SQLite Viewer" extension in VS Code
2. Right-click on `backend/database.sqlite`
3. Select "Open Database"

## Method 5: Node.js Script (Quick Check)

Create a file `backend/view-db.js`:

```javascript
const db = require('./database');

db.all('SELECT * FROM drivers ORDER BY created_at DESC', (err, rows) => {
  if (err) {
    console.error('Error:', err);
    return;
  }
  console.log('\n=== Driver Registrations ===\n');
  console.table(rows);
  process.exit(0);
});
```

Run it:
```bash
cd backend
node view-db.js
```

## Database Location

The SQLite database file is located at:
```
backend/database.sqlite
```

## Database Schema

The `drivers` table has the following columns:
- `id` - Primary key (auto-increment)
- `first_name` - Driver's first name
- `last_name` - Driver's last name
- `email` - Email address (unique)
- `phone` - Phone number
- `license_doc_path` - Path to license document file
- `license_expiry_date` - License expiry date
- `insurance_doc_path` - Path to insurance document file
- `insurance_expiry_date` - Insurance expiry date
- `created_at` - Timestamp when registration was created
- `validated_at` - Timestamp when validation completed (null if not validated)
- `validation_status` - Status: 'pending', 'validated', or 'failed'
- `validation_notes` - Notes from OpenAI validation process

## Quick SQL Queries Reference

```sql
-- All registrations
SELECT * FROM drivers;

-- Recent registrations (last 24 hours)
SELECT * FROM drivers WHERE created_at >= datetime('now', '-1 day');

-- Registrations pending validation
SELECT * FROM drivers WHERE validation_status = 'pending';

-- Registrations by status
SELECT validation_status, COUNT(*) as count 
FROM drivers 
GROUP BY validation_status;

-- Find registration by email
SELECT * FROM drivers WHERE email = 'example@email.com';

-- Registrations with validation notes
SELECT id, first_name, last_name, validation_status, validation_notes 
FROM drivers 
WHERE validation_notes IS NOT NULL;
```

