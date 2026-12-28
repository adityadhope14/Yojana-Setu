import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import pg from 'pg';
import { runAdditiveMigrations } from './migrations.js';

// Allow isolated tests and local safety checks to explicitly ignore .env files
if (process.env.YOJANA_IGNORE_DOTENV !== '1') {
  dotenv.config();
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCHEMA_PATH = path.join(__dirname, '..', 'db', 'schema.sql');

let dbInstance = null;
let dbMode = null;

function isProductionRuntime() {
  return process.env.VERCEL === '1' || process.env.NODE_ENV === 'production';
}

export function getDbMode() {
  if (dbMode) return dbMode;
  if (process.env.FORCE_PGLITE === '1') return 'pglite';
  return process.env.DATABASE_URL ? 'postgres' : 'pglite';
}

export async function getDb() {
  if (dbInstance) return dbInstance;

  const usePostgres = process.env.FORCE_PGLITE !== '1' && Boolean(process.env.DATABASE_URL);

  if (usePostgres) {
    const pool = new pg.Pool({
      connectionString: process.env.DATABASE_URL,
      max: isProductionRuntime() ? 5 : 10,
      idleTimeoutMillis: 30000,
      ssl:
        process.env.DATABASE_URL.includes('localhost') || process.env.DATABASE_URL.includes('127.0.0.1')
          ? false
          : { rejectUnauthorized: false },
    });

    dbMode = 'postgres';
    dbInstance = {
      mode: 'postgres',
      async query(text, params = []) {
        return pool.query(text, params);
      },
      async exec(sqlText) {
        return pool.query(sqlText);
      },
      async withTransaction(fn) {
        const client = await pool.connect();
        try {
          await client.query('BEGIN');
          const tx = {
            query: (text, params = []) => client.query(text, params),
          };
          const result = await fn(tx);
          await client.query('COMMIT');
          return result;
        } catch (err) {
          await client.query('ROLLBACK');
          throw err;
        } finally {
          client.release();
        }
      },
      async close() {
        await pool.end();
        dbInstance = null;
        dbMode = null;
      },
    };
    return dbInstance;
  }

  if (isProductionRuntime() && process.env.FORCE_PGLITE !== '1') {
    throw new Error(
      'DATABASE_URL is required in production. Configure a Supabase Free PostgreSQL connection string in environment variables.'
    );
  }

  // Local development & isolated automated tests ONLY: real embedded Postgres (PGlite WASM)
  const { PGlite } = await import('@electric-sql/pglite');
  const dataDir = process.env.PGLITE_DATA_DIR || path.resolve(process.cwd(), '.pglite-data');
  const pglite = dataDir === ':memory:' ? new PGlite() : new PGlite(dataDir);
  await pglite.waitReady;

  dbMode = 'pglite';
  let txChain = Promise.resolve();

  dbInstance = {
    mode: 'pglite',
    async query(text, params = []) {
      const res = await pglite.query(text, params);
      return { rows: res.rows, rowCount: res.affectedRows ?? res.rows.length };
    },
    async exec(sqlText) {
      await pglite.exec(sqlText);
    },
    async withTransaction(fn) {
      const run = async () => {
        await pglite.exec('BEGIN');
        try {
          const tx = {
            query: async (text, params = []) => {
              const res = await pglite.query(text, params);
              return { rows: res.rows, rowCount: res.affectedRows ?? res.rows.length };
            },
          };
          const result = await fn(tx);
          await pglite.exec('COMMIT');
          return result;
        } catch (err) {
          await pglite.exec('ROLLBACK');
          throw err;
        }
      };
      const next = txChain.then(run, run);
      txChain = next.catch(() => {});
      return next;
    },
    async close() {
      await pglite.close();
      dbInstance = null;
      dbMode = null;
    },
  };

  // Auto-apply schema & additive v1->v2 migrations on local dev PGlite instance
  const check = await dbInstance.query(`SELECT to_regclass('public.schemes') AS tbl`);
  if (!check.rows[0]?.tbl) {
    const sqlText = await fs.readFile(SCHEMA_PATH, 'utf8');
    await dbInstance.exec(sqlText);
  }
  await runAdditiveMigrations(dbInstance);

  return dbInstance;
}

export async function applySchema(db) {
  const target = db || (await getDb());
  const sqlText = await fs.readFile(SCHEMA_PATH, 'utf8');
  await target.exec(sqlText);
  await runAdditiveMigrations(target);
}

export function resetDbHandleForTests() {
  dbInstance = null;
  dbMode = null;
}
