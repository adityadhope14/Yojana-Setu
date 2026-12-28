import 'dotenv/config';
import crypto from 'node:crypto';
import { getDb, applySchema } from '../server/db.js';
import { hashPassword } from '../server/auth.js';

async function main() {
  let name = process.env.ADMIN_NAME?.trim();
  const identifier = (process.env.ADMIN_USERNAME || process.env.ADMIN_EMAIL)?.trim()?.toLowerCase();
  const password = process.env.ADMIN_PASSWORD;

  if (!name) name = 'Yojana Setu Admin';
  if (!identifier || identifier.length < 3 || !password || password.length < 12 || password.length > 128) {
    throw new Error('Set ADMIN_USERNAME and a private ADMIN_PASSWORD (12 to 128 characters) for this process.');
  }

  const db = await getDb();
  await applySchema(db);

  const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier);
  const emailVal = isEmail ? identifier : `${identifier.replace(/[^a-z0-9._-]/g, '_')}@local.yojanasetu.invalid`;
  const usernameVal = isEmail ? process.env.ADMIN_USERNAME?.trim()?.toLowerCase() || null : identifier;

  const existingAdmin = await db.query(
    `SELECT id, email, username FROM users WHERE role = 'ADMIN' LIMIT 1`
  );
  const existingById = await db.query(
    `SELECT id, email, username, role FROM users WHERE LOWER(email) = $1 OR LOWER(COALESCE(username,'')) = $2 LIMIT 1`,
    [emailVal, identifier]
  );

  const passwordHash = hashPassword(password);

  if (existingById.rows[0]) {
    if (existingById.rows[0].role !== 'ADMIN') {
      console.error('Error: Refusing to promote an existing citizen account to administrator.');
      process.exit(1);
    }
    await db.query(
      `UPDATE users SET name = $1, password_hash = $2, username = COALESCE($3, username), updated_at = NOW() WHERE id = $4`,
      [name, passwordHash, usernameVal, existingById.rows[0].id]
    );
    console.log(`Updated administrator account.`);
  } else if (existingAdmin.rows[0]) {
    console.error(
      `Error: An administrator account already exists.`
    );
    process.exit(1);
  } else {
    const id = crypto.randomUUID();
    await db.query(
      `INSERT INTO users (id, email, username, password_hash, name, role) VALUES ($1, $2, $3, $4, $5, 'ADMIN')`,
      [id, emailVal, usernameVal, passwordHash, name]
    );
    console.log(`Provisioned single administrator account.`);
  }

  await db.close?.();
}

main().catch(() => {
  console.error('Admin setup failed. Check the database and private environment settings.');
  process.exit(1);
});
