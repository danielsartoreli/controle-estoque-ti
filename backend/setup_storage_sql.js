import pg from 'pg';
import dotenv from 'dotenv';
const { Pool } = pg;
dotenv.config({ path: '../.env' });

const pool = new Pool({
  connectionString: process.env.DATABASE_URL
});

async function run() {
  try {
    console.log("Criando buckets e políticas de segurança via SQL...");

    // 1. Criar os buckets (privados por padrão — public: false)
    await pool.query(`
      INSERT INTO storage.buckets (id, name, public) 
      VALUES 
        ('invoices', 'invoices', false),
        ('comodatos', 'comodatos', false)
      ON CONFLICT (id) DO NOTHING;
    `);
    
    // 2. Política de UPLOAD: apenas usuários autenticados (não anônimos)
    await pool.query(`
      CREATE POLICY "Authenticated uploads to invoices" 
      ON storage.objects FOR INSERT 
      TO authenticated 
      WITH CHECK (bucket_id = 'invoices');
    `);

    await pool.query(`
      CREATE POLICY "Authenticated uploads to comodatos" 
      ON storage.objects FOR INSERT 
      TO authenticated 
      WITH CHECK (bucket_id = 'comodatos');
    `);
    
    // 3. Política de LEITURA: apenas usuários autenticados
    await pool.query(`
      CREATE POLICY "Authenticated reads from invoices" 
      ON storage.objects FOR SELECT 
      TO authenticated 
      USING (bucket_id = 'invoices');
    `);

    await pool.query(`
      CREATE POLICY "Authenticated reads from comodatos" 
      ON storage.objects FOR SELECT 
      TO authenticated 
      USING (bucket_id = 'comodatos');
    `);

    // 4. Política de DELETE: apenas service_role (backend)
    await pool.query(`
      CREATE POLICY "Service role deletes from invoices" 
      ON storage.objects FOR DELETE 
      TO service_role
      USING (bucket_id = 'invoices');
    `);

    await pool.query(`
      CREATE POLICY "Service role deletes from comodatos" 
      ON storage.objects FOR DELETE 
      TO service_role
      USING (bucket_id = 'comodatos');
    `);

    console.log("✅ Buckets e políticas de segurança criados com sucesso!");
    console.log("   ⚠️  Os buckets são PRIVADOS — apenas usuários autenticados têm acesso.");
  } catch (err) {
    console.error("Migration failed:", err);
  }
  process.exit(0);
}

run();

