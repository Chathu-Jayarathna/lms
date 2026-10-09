import { PGlite } from '@electric-sql/pglite';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function main() {
  console.log('[PGlite] Initializing fresh in-memory PostgreSQL instance...');
  const db = new PGlite();

  const migrationPath = path.join(__dirname, 'migrations', '20261009183000_init', 'migration.sql');
  const sql = fs.readFileSync(migrationPath, 'utf8');

  console.log('[PGlite] Applying versioned migration: 20261009183000_init/migration.sql...');
  await db.exec(sql);
  console.log('[PGlite] Migration applied successfully!');

  const tables = await db.query(
    "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE' ORDER BY table_name;"
  );

  console.log(`[PGlite] Created ${tables.rows.length} relational tables in PostgreSQL:`);
  for (const row of tables.rows) {
    console.log(`  ✓ ${row.table_name}`);
  }

  // Verify unique indexes and constraints
  const indexes = await db.query(
    "SELECT indexname FROM pg_indexes WHERE schemaname = 'public' ORDER BY indexname;"
  );
  console.log(`[PGlite] Created ${indexes.rows.length} indexes and constraints:`);
  for (const row of indexes.rows) {
    console.log(`  ✓ ${row.indexname}`);
  }
}

main().catch((err) => {
  console.error('[PGlite] Verification failed message:', err.message);
  console.error('[PGlite] Verification error name:', err.name);
  if (err.position) console.error('[PGlite] Position:', err.position);
  if (err.detail) console.error('[PGlite] Detail:', err.detail);
  process.exit(1);
});
