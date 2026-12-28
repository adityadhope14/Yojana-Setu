/**
 * Dedicated, explicit, additive, single-transaction installer for the 8 fictional
 * direct-application demo programmes ONLY.
 *
 * Modes:
 * - Default (`installDirectDemos(db)`): installs active rows & records readiness gate.
 * - Prepared gate (`installDirectDemos(db, { prepareInactive: true })`): inserts missing rows
 *   with `is_active = FALSE` so an OLD deployed app cannot see, submit to, or miscount them.
 * - Activate gate (`activateDirectDemos(db)`): verifies all 8 rows + rules + docs + Marathi
 *   translations and flips ONLY those 8 prepared rows to `is_active = TRUE` inside a transaction.
 */

import { getDb } from '../server/db.js';
import {
  DIRECT_DEMO_PROGRAMMES,
  DIRECT_DEMO_IDS,
  DIRECT_DEMO_MR_TRANSLATIONS,
} from '../db/directDemoProgrammes.js';

export const DEMO_GATE_KEY = 'direct_demo_programmes_v3';

export async function verifyDemoReadiness(tx) {
  const slugs = DIRECT_DEMO_PROGRAMMES.map((p) => p.slug);
  const res = await tx.query(
    `SELECT s.id, s.slug, s.is_active, s.is_archived, s.application_method, s.is_practice,
            s.verified_status, s.translations_json,
            (SELECT COUNT(*)::int FROM scheme_rules r WHERE r.scheme_id = s.id) AS rule_count,
            (SELECT COUNT(*)::int FROM scheme_documents d WHERE d.scheme_id = s.id) AS doc_count
     FROM schemes s
     WHERE s.slug = ANY($1::text[])
     ORDER BY s.slug ASC`,
    [slugs]
  );

  const issues = [];
  if (res.rows.length !== DIRECT_DEMO_PROGRAMMES.length) {
    issues.push(`Expected ${DIRECT_DEMO_PROGRAMMES.length} demo rows, found ${res.rows.length}`);
  }
  for (const row of res.rows) {
    if (row.application_method !== 'INTERNAL' || !row.is_practice || row.verified_status !== 'FICTIONAL_DEMO') {
      issues.push(`${row.slug}: invalid classification`);
    }
    if (row.rule_count < 1) issues.push(`${row.slug}: missing eligibility rules`);
    if (row.doc_count < 2) issues.push(`${row.slug}: missing required sample documents`);
    if (!row.translations_json?.mr?.title) issues.push(`${row.slug}: missing Marathi translation`);
  }
  return {
    ready: issues.length === 0,
    rowCount: res.rows.length,
    activeCount: res.rows.filter((r) => r.is_active && !r.is_archived).length,
    issues,
  };
}

export async function installDirectDemos(existingDb, { prepareInactive = false } = {}) {
  const db = existingDb || (await getDb());

  return db.withTransaction(async (tx) => {
    const insertedSlugs = [];
    const skippedSlugs = [];
    let rulesInserted = 0;
    let docsInserted = 0;

    const hasV4ColsRes = await tx.query(
      `SELECT column_name FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name = 'schemes' AND column_name IN ('source_status', 'jurisdiction')`
    );
    const hasV4SourceStatus = hasV4ColsRes.rows.some((r) => r.column_name === 'source_status');
    const hasV4Jurisdiction = hasV4ColsRes.rows.some((r) => r.column_name === 'jurisdiction');

    for (const s of DIRECT_DEMO_PROGRAMMES) {
      const conflicts = await tx.query(
        `SELECT id, slug, title, is_practice, verified_status, application_method
         FROM schemes
         WHERE id = $1 OR slug = $2 OR LOWER(title) = LOWER($3)`,
        [s.id, s.slug, s.title]
      );

      let matchedExisting = null;
      for (const row of conflicts.rows) {
        const isSameDemo =
          row.id === s.id &&
          row.slug === s.slug &&
          Boolean(row.is_practice) &&
          row.application_method === 'INTERNAL';
        if (!isSameDemo) {
          throw new Error(
            `Conflict detected for demo programme "${s.slug}" against existing record id=${row.id}, slug=${row.slug}, title="${row.title}", is_practice=${row.is_practice}. Aborted with zero changes.`
          );
        }
        matchedExisting = row;
      }

      const mrTranslation = DIRECT_DEMO_MR_TRANSLATIONS[s.slug]
        ? { mr: { ...DIRECT_DEMO_MR_TRANSLATIONS[s.slug], version: 1 } }
        : null;

      if (!matchedExisting) {
        const extraCols = `${hasV4SourceStatus ? ', source_status' : ''}${hasV4Jurisdiction ? ', jurisdiction' : ''}`;
        const extraVals = `${hasV4SourceStatus ? ", 'PROVIDER_LISTING'" : ''}${hasV4Jurisdiction ? ", 'All India'" : ''}`;
        const ins = await tx.query(
          `INSERT INTO schemes (
             id, slug, title, short_title, category, topic_label, ministry, summary, benefits, apply_steps,
             source_url, source_label, application_method, secondary_method, application_url, tracking_url,
             offline_office_type, offline_instructions, locator_url, responsible_org, application_cycle,
             enrolment_status, is_practice, content_version, translations_json,
             verified_status, last_checked_at, deadline, is_active, is_archived${extraCols}
           ) VALUES (
             $1,$2,$3,$4,$5,$6,NULL,$7,$8,$9,
             $10,$11,'INTERNAL',NULL,NULL,NULL,
             NULL,NULL,NULL,$12,$13,
             'OPEN',TRUE,1,$14::jsonb,
             'FICTIONAL_DEMO',NULL,NULL,$15,FALSE${extraVals}
           )
           ON CONFLICT (slug) DO NOTHING
           RETURNING id`,
          [
            s.id,
            s.slug,
            s.title,
            s.short_title,
            s.category,
            s.topic_label,
            s.summary,
            s.benefits,
            s.apply_steps,
            s.source_url,
            s.source_label,
            s.responsible_org,
            s.application_cycle,
            mrTranslation ? JSON.stringify(mrTranslation) : null,
            !prepareInactive,
          ]
        );
        if (ins.rows.length > 0) insertedSlugs.push(s.slug);
        else skippedSlugs.push(s.slug);

        for (const r of s.rules) {
          const rr = await tx.query(
            `INSERT INTO scheme_rules (id, scheme_id, field, operator, value_json, label, explanation, sort_order)
             VALUES ($1,$2,$3,$4,$5::jsonb,$6,$7,$8)
             ON CONFLICT (id) DO NOTHING
             RETURNING id`,
            [r.id, s.id, r.field, r.operator, JSON.stringify(r.value_json), r.label, r.explanation || null, r.sort_order]
          );
          if (rr.rows.length > 0) rulesInserted += 1;
        }
        for (const d of s.documents) {
          const dr = await tx.query(
            `INSERT INTO scheme_documents (id, scheme_id, doc_key, name, how_to_obtain, is_required, sort_order)
             VALUES ($1,$2,$3,$4,$5,$6,$7)
             ON CONFLICT (scheme_id, doc_key) DO NOTHING
             RETURNING id`,
            [`${s.id}-${d.doc_key}`, s.id, d.doc_key, d.name, d.how_to_obtain, d.is_required, d.sort_order]
          );
          if (dr.rows.length > 0) docsInserted += 1;
        }
      } else {
        skippedSlugs.push(s.slug);
      }
    }

    const readiness = await verifyDemoReadiness(tx);
    if (!readiness.ready) {
      throw new Error(`Readiness check failed before commit: ${readiness.issues.join('; ')}`);
    }

    // Record readiness gate row when table exists (additive v3)
    const tbl = await tx.query(`SELECT to_regclass('public.release_readiness') AS tbl`);
    if (tbl.rows[0]?.tbl) {
      await tx.query(
        `INSERT INTO release_readiness (gate_key, version, is_ready, verified_count, details_json, updated_at)
         VALUES ($1, '3.0.0', $2, $3, $4::jsonb, NOW())
         ON CONFLICT (gate_key) DO UPDATE SET
           is_ready = EXCLUDED.is_ready,
           verified_count = EXCLUDED.verified_count,
           details_json = EXCLUDED.details_json,
           updated_at = NOW()`,
        [
          DEMO_GATE_KEY,
          !prepareInactive,
          readiness.rowCount,
          JSON.stringify({ preparedInactive: prepareInactive, activeCount: readiness.activeCount }),
        ]
      );
    }

    const officialCountRes = await tx.query(
      `SELECT COUNT(*)::int AS c FROM schemes WHERE is_practice = FALSE AND is_archived = FALSE`
    );

    return {
      insertedCount: insertedSlugs.length,
      skippedCount: skippedSlugs.length,
      insertedSlugs,
      skippedSlugs,
      rulesInserted,
      docsInserted,
      preparedInactive: Boolean(prepareInactive),
      verifiedDemoRows: readiness.rowCount,
      activeDemos: readiness.activeCount,
      officialSchemesUnchanged: Number(officialCountRes.rows[0]?.c || 0),
      dbMode: db.mode,
    };
  });
}

export async function activateDirectDemos(existingDb) {
  const db = existingDb || (await getDb());
  return db.withTransaction(async (tx) => {
    const readiness = await verifyDemoReadiness(tx);
    if (!readiness.ready) {
      throw new Error(`Cannot activate demos — readiness check failed: ${readiness.issues.join('; ')}`);
    }
    const upd = await tx.query(
      `UPDATE schemes
       SET is_active = TRUE, updated_at = NOW()
       WHERE id = ANY($1::text[]) AND is_practice = TRUE AND verified_status = 'FICTIONAL_DEMO' AND is_archived = FALSE
       RETURNING slug`,
      [DIRECT_DEMO_IDS]
    );
    const tbl = await tx.query(`SELECT to_regclass('public.release_readiness') AS tbl`);
    if (tbl.rows[0]?.tbl) {
      await tx.query(
        `INSERT INTO release_readiness (gate_key, version, is_ready, verified_count, details_json, updated_at)
         VALUES ($1, '3.0.0', TRUE, $2, $3::jsonb, NOW())
         ON CONFLICT (gate_key) DO UPDATE SET is_ready = TRUE, verified_count = EXCLUDED.verified_count, details_json = EXCLUDED.details_json, updated_at = NOW()`,
        [DEMO_GATE_KEY, upd.rows.length, JSON.stringify({ activated: true })]
      );
    }
    return {
      activatedCount: upd.rows.length,
      slugs: upd.rows.map((r) => r.slug),
      dbMode: db.mode,
    };
  });
}

const isMain = process.argv[1] && process.argv[1].endsWith('installDirectDemos.js');
if (isMain) {
  const args = new Set(process.argv.slice(2));
  let db;
  getDb()
    .then(async (handle) => {
      db = handle;
      const summary = args.has('--activate')
        ? await activateDirectDemos(db)
        : await installDirectDemos(db, { prepareInactive: args.has('--prepare-inactive') });
      console.log(JSON.stringify({ ok: true, action: args.has('--activate') ? 'activate_direct_demos' : 'install_direct_demos', ...summary }, null, 2));
    })
    .catch((err) => {
      console.error(JSON.stringify({ ok: false, error: err.message }));
      process.exitCode = 1;
    })
    .finally(async () => {
      await db?.close?.();
    });
}
