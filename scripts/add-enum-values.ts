// Script to add missing veo3_1 enum values to database
import postgres from 'postgres';

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  console.error('DATABASE_URL is required');
  process.exit(1);
}

const sql = postgres(DATABASE_URL);

async function addEnumValues() {
  try {
    // Check current enum values
    const existing = await sql`
      SELECT enumlabel 
      FROM pg_enum 
      WHERE enumtypid = (SELECT oid FROM pg_type WHERE typname = 'kie_ai_model')
      ORDER BY enumsortorder
    `;
    console.log('Current enum values:', existing.map(r => r.enumlabel));

    // Try to add veo3_1 if not exists
    const hasVeo31 = existing.some(r => r.enumlabel === 'veo3_1');
    if (!hasVeo31) {
      await sql`ALTER TYPE kie_ai_model ADD VALUE 'veo3_1'`;
      console.log('Added veo3_1');
    } else {
      console.log('veo3_1 already exists');
    }

    // Try to add veo3_1_fast if not exists
    const hasVeo31Fast = existing.some(r => r.enumlabel === 'veo3_1_fast');
    if (!hasVeo31Fast) {
      await sql`ALTER TYPE kie_ai_model ADD VALUE 'veo3_1_fast'`;
      console.log('Added veo3_1_fast');
    } else {
      console.log('veo3_1_fast already exists');
    }

    // Verify
    const updated = await sql`
      SELECT enumlabel 
      FROM pg_enum 
      WHERE enumtypid = (SELECT oid FROM pg_type WHERE typname = 'kie_ai_model')
      ORDER BY enumsortorder
    `;
    console.log('Updated enum values:', updated.map(r => r.enumlabel));

    await sql.end();
    console.log('Done!');
  } catch (error) {
    console.error('Error:', error);
    await sql.end();
    process.exit(1);
  }
}

addEnumValues();
