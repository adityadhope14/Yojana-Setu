/**
 * Narrowly scoped recovery helper: hides (or restores) ONLY the 8 direct-application demo programmes
 * without deleting any submissions or touching official schemes.
 * Updates release_readiness gate consistently when present.
 */

import { getDb } from '../server/db.js';
import { DIRECT_DEMO_IDS } from '../db/directDemoProgrammes.js';

export async function hideDirectDemos(existingDb) {
  const db = existingDb || (await getDb());
  return db.withTransaction(async (tx) => {
    const res = await tx.query(
      `UPDATE schemes
       SET is_active = FALSE, updated_at = NOW()
       WHERE id = ANY($1::text[]) AND is_practice = TRUE AND verified_status = 'FICTIONAL_DEMO'
       RETURNING id, slug, is_active`,
      [DIRECT_DEMO_IDS]
    );
    const tbl = await tx.query(`SELECT to_regclass('public.release_readiness') AS tbl`);
    if (tbl.rows[0]?.tbl) {
      await tx.query(
        `UPDATE release_readiness SET is_ready = FALSE, updated_at = NOW() WHERE gate_key = 'direct_demo_programmes_v3'`
      );
    }
    return {
      hiddenCount: res.rows.length,
      slugs: res.rows.map((r) => r.slug),
      dbMode: db.mode,
    };
  });
}

export async function restoreDirectDemos(existingDb) {
  const db = existingDb || (await getDb());
  return db.withTransaction(async (tx) => {
    const res = await tx.query(
      `UPDATE schemes
       SET is_active = TRUE, updated_at = NOW()
       WHERE id = ANY($1::text[]) AND is_practice = TRUE AND verified_status = 'FICTIONAL_DEMO' AND is_archived = FALSE
       RETURNING id, slug, is_active`,
      [DIRECT_DEMO_IDS]
    );
    const tbl = await tx.query(`SELECT to_regclass('public.release_readiness') AS tbl`);
    if (tbl.rows[0]?.tbl) {
      await tx.query(
        `UPDATE release_readiness SET is_ready = TRUE, updated_at = NOW() WHERE gate_key = 'direct_demo_programmes_v3'`
      );
    }
    return {
      restoredCount: res.rows.length,
      slugs: res.rows.map((r) => r.slug),
      dbMode: db.mode,
    };
  });
}

const isMain = process.argv[1] && process.argv[1].endsWith('hideDirectDemos.js');
if (isMain) {
  const restore = process.argv.includes('--restore');
  let db;
  getDb()
    .then(async (handle) => {
      db = handle;
      const summary = restore ? await restoreDirectDemos(db) : await hideDirectDemos(db);
      console.log(JSON.stringify({ ok: true, action: restore ? 'restore_direct_demos' : 'hide_direct_demos', ...summary }, null, 2));
    })
    .catch((err) => {
      console.error(JSON.stringify({ ok: false, error: err.message }));
      process.exitCode = 1;
    })
    .finally(async () => {
      await db?.close?.();
    });
}
