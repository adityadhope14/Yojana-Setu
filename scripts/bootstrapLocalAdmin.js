/**
 * Local loopback-only bootstrap script for the single local administrator account.
 * Safety guards:
 * - REFUSES to run when DATABASE_URL, VERCEL, or NODE_ENV=production is present.
 * - Never overwrites an existing administrator password or promotes a citizen.
 * - Reads password from LOCAL_ADMIN_PASSWORD env var — NEVER hardcoded in code!
 */

import crypto from 'node:crypto';
import { getDb, applySchema } from '../server/db.js';
import { hashPassword } from '../server/auth.js';

if (process.env.DATABASE_URL || process.env.VERCEL === '1' || process.env.NODE_ENV === 'production') {
  console.error(
    'REFUSED: bootstrapLocalAdmin.js is strictly for local PGlite databases only. Use `npm run create-admin` with a strong password for remote/production provisioning.'
  );
  process.exit(1);
}

process.env.FORCE_PGLITE = '1';
process.env.YOJANA_IGNORE_DOTENV = '1';

async function main() {
  const username = process.env.LOCAL_ADMIN_USERNAME?.trim().toLowerCase();
  const displayName = (process.env.LOCAL_ADMIN_NAME || 'Yojana Setu Local Admin').trim();
  const password = process.env.LOCAL_ADMIN_PASSWORD;

  if (!username || username.length < 3 || !password || password.length < 12 || password.length > 128) {
    throw new Error('Set LOCAL_ADMIN_USERNAME and a private LOCAL_ADMIN_PASSWORD (12 to 128 characters).');
  }

  const db = await getDb();
  if (db.mode !== 'pglite') {
    console.error('REFUSED: Database mode must be pglite.');
    process.exit(1);
  }

  await applySchema(db);

  const existingAdmin = await db.query(`SELECT id, username, email FROM users WHERE role = 'ADMIN' LIMIT 1`);
  if (existingAdmin.rows[0]) {
    console.log(
      `Local administrator already exists — preserved without changes.`
    );
    await db.close?.();
    return;
  }

  const syntheticEmail = `${username.replace(/[^a-z0-9._-]/g, '_')}@local.yojanasetu.invalid`;
  const conflict = await db.query(`SELECT id, role FROM users WHERE LOWER(email) = $1 OR LOWER(COALESCE(username,'')) = $2 LIMIT 1`, [syntheticEmail, username]);
  if (conflict.rows[0]) {
    console.error('Error: Identifier collides with an existing non-admin account. Refusing to promote.');
    process.exit(1);
  }

  await db.query(
    `INSERT INTO users (id, email, username, password_hash, name, role) VALUES ($1, $2, $3, $4, $5, 'ADMIN')`,
    [crypto.randomUUID(), syntheticEmail, username, hashPassword(password), displayName]
  );
  console.log(`Provisioned local-only administrator in PGlite.`);
  await db.close?.();
}

main().catch(() => {
  console.error('Bootstrap failed. Check the local database and private environment settings.');
  process.exit(1);
});
