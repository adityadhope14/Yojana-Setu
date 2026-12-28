if (process.env.YOJANA_IGNORE_DOTENV !== '1') {
  await import('dotenv/config');
}
import { getDb, applySchema } from '../server/db.js';

const db = await getDb();
await applySchema(db);
console.log(`Schema applied successfully (mode: ${db.mode}).`);
await db.close?.();
