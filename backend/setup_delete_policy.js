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
    console.log("Creating DELETE policy...");
    await pool.query(`
      CREATE POLICY "Allow anon deletes to invoices" 
      ON storage.objects FOR DELETE 
      TO public 
      USING (bucket_id = 'invoices');
    `);
    console.log("Policy created!");
  } catch (err) {
    console.error("Migration failed:", err);
  }
  process.exit(0);
}

run();
