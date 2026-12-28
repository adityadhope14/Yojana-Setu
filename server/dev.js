import 'dotenv/config';
import app from './app.js';
import { getDb, getDbMode } from './db.js';
import { runSeed } from '../db/seed.js';
import { applyOfficialPolicyCorrections } from './policyMigrations.js';

const PORT = Number(process.env.PORT || 3001);

async function start() {
  const db = await getDb();
  if (getDbMode() === 'pglite') {
    // Safe additive seed: never re-introduces legacy practice fixture or overwrites admin edits
    const stats = await runSeed(db, { includePractice: false });
    if (stats.insertedCount > 0) {
      console.log(
        `[API] Added ${stats.insertedCount} new verified scheme(s) to local PGlite (${stats.skippedCount} existing preserved).`
      );
    }
    await applyOfficialPolicyCorrections(db);
  }
  app.listen(PORT, '127.0.0.1', () => {
    console.log(`[API] Yojana Setu server listening on http://localhost:${PORT} (db: ${getDbMode()})`);
  });
}

start().catch((err) => {
  console.error('[API] Failed to start:', err);
  process.exit(1);
});
