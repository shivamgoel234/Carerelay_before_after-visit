/**
 * One-time script to fix mismatched task categories in the live database.
 * Run: node fix_categories.mjs
 */
import { createClient } from '@supabase/supabase-js';
import ws from 'ws';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const envContent = readFileSync(join(__dirname, '.env'), 'utf8');

let SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY;
for (const line of envContent.split('\n')) {
  const [key, ...rest] = line.split('=');
  const value = rest.join('=').trim();
  if (key?.trim() === 'SUPABASE_URL') SUPABASE_URL = value;
  if (key?.trim() === 'SUPABASE_SERVICE_ROLE_KEY') SUPABASE_SERVICE_ROLE_KEY = value;
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
  realtime: { transport: ws },
});

async function fix() {
  console.log('🔧 Fixing task categories in Supabase...\n');

  const r1 = await supabase.from('tasks').update({ category: 'lifestyle_exercise' }).eq('category', 'lifestyle');
  console.log('  lifestyle → lifestyle_exercise:', r1.error ? '❌ ' + r1.error.message : '✅ OK');

  const r2 = await supabase.from('tasks').update({ category: 'lifestyle_diet' }).eq('category', 'diet');
  console.log('  diet → lifestyle_diet:', r2.error ? '❌ ' + r2.error.message : '✅ OK');

  const r3 = await supabase.from('tasks').update({ category: 'lab_test' }).eq('category', 'followup');
  console.log('  followup → lab_test:', r3.error ? '❌ ' + r3.error.message : '✅ OK');

  // Verify no bad categories remain
  const { data: remaining } = await supabase
    .from('tasks')
    .select('id, category')
    .or('category.eq.lifestyle,category.eq.diet,category.eq.followup');

  console.log(`\n  Remaining bad categories: ${remaining?.length ?? 0}`);
  if (remaining?.length === 0) {
    console.log('\n🎉 All categories fixed!');
  }
}

fix().catch(e => { console.error('❌ Failed:', e.message); process.exit(1); });
