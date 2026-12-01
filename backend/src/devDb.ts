import net from 'net';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { PGlite } from '@electric-sql/pglite';
import { createServer } from 'pglite-server';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backendDir = path.resolve(__dirname, '..');

function isPortListening(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    socket.setTimeout(800);
    socket.on('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.on('timeout', () => {
      socket.destroy();
      resolve(false);
    });
    socket.on('error', () => {
      resolve(false);
    });
    socket.connect(port, 'localhost');
  });
}

export async function ensureDatabaseServerRunning(): Promise<void> {
  const isRunning = await isPortListening(5432);
  if (isRunning) {
    console.log('[TGL LMS] Active PostgreSQL server detected on port 5432.');
    return;
  }

  console.log('[TGL LMS] No external PostgreSQL server running on port 5432.');
  console.log('[TGL LMS] Starting embedded persistent development PostgreSQL server (PGlite)...');

  const dbDir = path.resolve(backendDir, 'dev-db');
  const db = new PGlite(dbDir);
  await db.waitReady;

  const migrationsRoot = path.resolve(backendDir, 'prisma/migrations');
  if (fs.existsSync(migrationsRoot)) {
    // Track applied migrations inside embedded dev-db so existing data is never overwritten
    await db.exec(`
      CREATE TABLE IF NOT EXISTS "_tgl_devdb_migrations" (
        "name" TEXT PRIMARY KEY,
        "appliedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // If User table already exists from prior boot without tracking table, mark init migration as applied
    const tableCheck = await db.query(
      "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'User' LIMIT 1;"
    );
    if (tableCheck.rows.length > 0) {
      await db.query(
        'INSERT INTO "_tgl_devdb_migrations" ("name") VALUES ($1) ON CONFLICT ("name") DO NOTHING;',
        ['20261009183000_init']
      );
    }

    const migrationDirs = fs
      .readdirSync(migrationsRoot, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort();

    for (const dirName of migrationDirs) {
      const applied = await db.query(
        'SELECT "name" FROM "_tgl_devdb_migrations" WHERE "name" = $1 LIMIT 1;',
        [dirName]
      );
      if (applied.rows.length > 0) continue;

      const sqlPath = path.join(migrationsRoot, dirName, 'migration.sql');
      if (!fs.existsSync(sqlPath)) continue;

      let migrationSql = fs.readFileSync(sqlPath, 'utf8');
      if (migrationSql.charCodeAt(0) === 0xfeff) {
        migrationSql = migrationSql.slice(1);
      }

      console.log(`[TGL LMS] Applying database migration: ${dirName}...`);
      await db.exec(migrationSql);
      await db.query(
        'INSERT INTO "_tgl_devdb_migrations" ("name") VALUES ($1) ON CONFLICT ("name") DO NOTHING;',
        [dirName]
      );
      console.log(`[TGL LMS] Migration applied: ${dirName}.`);
    }
  }

  const server = createServer(db);
  await new Promise<void>((resolve) => {
    server.listen(5432, () => {
      console.log('[TGL LMS] Embedded PostgreSQL server listening on port 5432.');
      resolve();
    });
  });
}
