import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config({ path: '../.env' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

const supabase = createClient(supabaseUrl, supabaseKey);

async function setupBucket(bucketName) {
  console.log(`Checking bucket '${bucketName}'...`);
  const { data: buckets, error: bucketsErr } = await supabase.storage.listBuckets();
  if (bucketsErr) {
    console.error("Error listing buckets:", bucketsErr);
    return;
  }
  
  const bucketExists = buckets.find(b => b.name === bucketName);
  if (!bucketExists) {
    console.log(`Bucket not found. Creating '${bucketName}'...`);
    const { error: createErr } = await supabase.storage.createBucket(bucketName, { public: false });
    if (createErr) {
      console.error("Error creating bucket:", createErr);
    } else {
      console.log(`Bucket '${bucketName}' created successfully.`);
    }
  } else {
    console.log(`Bucket '${bucketName}' already exists.`);
  }
  
  // Try uploading a test file
  console.log(`Testing upload to '${bucketName}'...`);
  const { error: uploadErr } = await supabase.storage.from(bucketName).upload('test.txt', 'hello world', { upsert: true });
  if (uploadErr) {
    console.error(`Upload test failed for '${bucketName}':`, uploadErr.message);
  } else {
    console.log(`Upload test succeeded for '${bucketName}'!`);
  }
}

async function setup() {
  await setupBucket('invoices');
  await setupBucket('comodatos');
}

setup();
