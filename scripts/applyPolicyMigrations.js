/**
 * Explicit standalone CLI runner for versioned official-policy rule corrections.
 * Separate from the 8-demo installer and never runs automatically on requests or builds.
 */
import { getDb } from '../server/db.js';
import { applyOfficialPolicyCorrections } from '../server/policyMigrations.js';

let db;
getDb()
  .then(async (handle) => {
    db = handle;
    const result = await applyOfficialPolicyCorrections(db);
    console.log(JSON.stringify({ ok: true, action: 'apply_policy_corrections', ...result }, null, 2));
  })
  .catch((err) => {
    console.error(JSON.stringify({ ok: false, error: err.message }));
    process.exitCode = 1;
  })
  .finally(async () => {
    await db?.close?.();
  });
