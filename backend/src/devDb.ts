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

  // Check if schema tables exist
  const tableCheck = await db.query(
    "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'User' LIMIT 1;"
  );

  if (tableCheck.rows.length === 0) {
    console.log('[TGL LMS] Initializing fresh database schema from migration SQL...');
    const migrationPath = path.resolve(
      backendDir,
      'prisma/migrations/20261009183000_init/migration.sql'
    );

    if (fs.existsSync(migrationPath)) {
      let migrationSql = fs.readFileSync(migrationPath, 'utf8');
      if (migrationSql.charCodeAt(0) === 0xfeff) {
        migrationSql = migrationSql.slice(1);
      }
      await db.exec(migrationSql);
      console.log('[TGL LMS] Database schema initialized with all 15 normalized tables.');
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
