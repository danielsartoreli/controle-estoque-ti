import pg from 'pg';
import dotenv from 'dotenv';
dotenv.config({ path: '../.env' });

const { Pool } = pg;

if (!process.env.DATABASE_URL) {
  console.error('❌ Erro: Variável de ambiente DATABASE_URL não definida no .env');
  process.exit(1);
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL
});

async function run() {
  try {
    await pool.query('ALTER TABLE assets ADD COLUMN invoice_file_url TEXT');
    console.log("Migration successful!");
  } catch (err) {
    if (err.message.includes('already exists')) {
      console.log("Column already exists.");
    } else {
      console.error("Migration failed:", err);
    }
  }
  process.exit(0);
}

run();
