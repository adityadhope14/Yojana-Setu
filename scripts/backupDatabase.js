/**
 * Zero-dependency PostgreSQL backup utility (works without pg_dump installed!).
 *
 * Exports every Yojana Setu public table (including BYTEA sample documents encoded
 * as Base64) to a private timestamped JSON file (0700 dir / 0600 file) outside the
 * repository so backups are never accidentally committed or bundled into Vercel.
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { getDb } from '../server/db.js';

export const BACKUP_TABLES = [
  'users',
  'citizen_profiles',
  'schemes',
  'scheme_rules',
  'scheme_documents',
  'applications',
  'application_events',
  'application_documents',
  'external_applications',
  'saved_checklists',
  'notifications',
  'support_tickets',
  'release_readiness',
  'schema_migrations',
];

function serializeValue(val) {
  if (val === null || val === undefined) return null;
  if (Buffer.isBuffer(val)) return { __ys_type: 'bytea_b64', data: val.toString('base64') };
  if (val instanceof Uint8Array) return { __ys_type: 'bytea_b64', data: Buffer.from(val).toString('base64') };
  if (val instanceof Date) return val.toISOString();
  return val;
}

export async function createDatabaseBackup(existingDb, { outDir } = {}) {
  const db = existingDb || (await getDb());
  const targetDir = outDir || path.join(os.homedir(), 'yojana-setu-backups');
  fs.mkdirSync(targetDir, { recursive: true, mode: 0o700 });

  const tableRes = await db.query(
    `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'`
  );
  const existingTables = new Set(tableRes.rows.map((r) => r.table_name));

  const tables = {};
  const tableCounts = {};

  for (const table of BACKUP_TABLES) {
    if (!existingTables.has(table)) continue;
    const rowsRes = await db.query(`SELECT * FROM "${table}"`);
    tables[table] = rowsRes.rows.map((row) => {
      const out = {};
      for (const [k, v] of Object.entries(row)) {
        out[k] = serializeValue(v);
      }
      return out;
    });
    tableCounts[table] = rowsRes.rows.length;
  }

  const createdAt = new Date().toISOString();
  const stamp = createdAt.replace(/[:.]/g, '-');
  const payload = {
    format: 'yojana-setu-backup-v1',
    createdAt,
    dbMode: db.mode,
    tableCounts,
    tables,
  };

  const json = JSON.stringify(payload);
  const sha256 = crypto.createHash('sha256').update(json).digest('hex');
  const filePath = path.join(targetDir, `yojana-setu-backup-${stamp}.json`);
  fs.writeFileSync(filePath, json, { mode: 0o600 });
  fs.chmodSync(filePath, 0o600);

  return {
    filePath,
    bytes: Buffer.byteLength(json, 'utf8'),
    sha256,
    createdAt,
    tableCounts,
  };
}

const isMain = process.argv[1] && process.argv[1].endsWith('backupDatabase.js');
if (isMain) {
  let db;
  getDb()
    .then(async (handle) => {
      db = handle;
      const outDirArg = process.argv.find((a) => a.startsWith('--out-dir='));
      const outDir = outDirArg ? outDirArg.slice('--out-dir='.length) : undefined;
      const info = await createDatabaseBackup(db, { outDir });
      console.log(JSON.stringify({ ok: true, action: 'backup_database', ...info }, null, 2));
    })
    .catch((err) => {
      console.error(JSON.stringify({ ok: false, error: err.message }));
      process.exitCode = 1;
    })
    .finally(async () => {
      await db?.close?.();
    });
}
