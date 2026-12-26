import pool from '../backend/db.js';

async function run() {
  try {
    await pool.query('ALTER TABLE assets ADD COLUMN invoice_file_url TEXT');
    console.log("Migration successful!");
  } catch (err) {
    if (err.message.includes('already exists') || err.message.includes('Duplicate column')) {
      console.log("Column already exists.");
    } else {
      console.error("Migration failed:", err);
    }
  }
  process.exit(0);
}

run();
