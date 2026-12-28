/**
 * Targeted, versioned official-policy rule corrections (separate from the 8-demo installer).
 * Safely updates rules IN PLACE on BOTH fresh DBs and populated existing Supabase catalogues
 * WITHOUT creating duplicate rules!
 *
 * Covers audit points:
 * - [03] PM-Vidyalaxmi: separate PRIMARY loan rules (is_qhei + merit/CAP)
 *        from INTEREST_SUBVENTION (annual_income <= 800000) — zero duplicates!
 * - [04] PMAY-G: replace annual household proxy (₹1,80,000) with individual monthly earnings <= ₹15,000.
 * - [05] PMEGP & MUDRA: require enterprise context so age 25 alone yields NEEDS_CONFIRMATION.
 * - [06] PMMVY: maternity status + OR qualifying target group + non-gov employee;
 *        SSY: girl_child_age < 10 (removes guardian age/gender confusion).
 * - [20] PM-USP CSSS: strictly > 80th percentile (operator '>').
 */

import { DIRECT_DEMO_PROGRAMMES, DIRECT_DEMO_MR_TRANSLATIONS } from '../db/directDemoProgrammes.js';

export const POLICY_MIGRATION_VERSION = '2026-12-22-official-rules-v3';
export const POLICY_MIGRATION_V4 = '2026-12-23-unified-catalogue-v4';

async function upsertRuleByField(tx, schemeId, { id, field, operator, valueJson, label, explanation, benefitScope = 'PRIMARY', ruleGroup = null, sortOrder = 1 }) {
  const existing = await tx.query(
    `SELECT id FROM scheme_rules WHERE scheme_id = $1 AND field = $2 AND COALESCE(benefit_scope, 'PRIMARY') = $3 ORDER BY sort_order ASC, id ASC`,
    [schemeId, field, benefitScope]
  );

  if (existing.rows.length > 0) {
    const keepId = existing.rows[0].id;
    await tx.query(
      `UPDATE scheme_rules
       SET operator = $1,
           value_json = $2::jsonb,
           label = $3,
           explanation = $4,
           benefit_scope = $5,
           rule_group = $6,
           sort_order = $7
       WHERE id = $8`,
      [operator, JSON.stringify(valueJson), label, explanation, benefitScope, ruleGroup, sortOrder, keepId]
    );
    // Clean up any duplicate rows for the exact same (scheme_id, field, benefit_scope)
    if (existing.rows.length > 1) {
      const dupeIds = existing.rows.slice(1).map((r) => r.id);
      await tx.query(`DELETE FROM scheme_rules WHERE id = ANY($1::text[])`, [dupeIds]);
    }
    return 'updated';
  }

  await tx.query(
    `INSERT INTO scheme_rules (id, scheme_id, field, operator, value_json, label, explanation, benefit_scope, rule_group, sort_order)
     VALUES ($1,$2,$3,$4,$5::jsonb,$6,$7,$8,$9,$10)
     ON CONFLICT (id) DO NOTHING`,
    [id, schemeId, field, operator, JSON.stringify(valueJson), label, explanation, benefitScope, ruleGroup, sortOrder]
  );
  return 'inserted';
}

export async function applyOfficialPolicyCorrections(db) {
  return db.withTransaction(async (tx) => {
    await tx.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version TEXT PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        notes TEXT
      )
    `);

    const applied = await tx.query(
      'SELECT version FROM schema_migrations WHERE version = $1 LIMIT 1',
      [POLICY_MIGRATION_VERSION]
    );

    const changes = [];

    // [20] PM-USP CSSS: strictly ABOVE 80th percentile (> 80)
    const csss = await tx.query(`SELECT id FROM schemes WHERE slug = 'pm-usp-csss' LIMIT 1`);
    if (csss.rows[0]) {
      const act = await upsertRuleByField(tx, csss.rows[0].id, {
        id: 'rule-csss-percentile',
        field: 'board_percentile',
        operator: '>',
        valueJson: 80,
        label: 'Scored strictly above the 80th percentile in Class XII Board exam (relevant stream)',
        explanation: 'Mandatory merit cutoff for fresh PM-USP CSSS applications (80.00 does not qualify; strictly > 80).',
        sortOrder: 2,
      });
      changes.push(`pm-usp-csss: board_percentile > 80 (${act})`);
    }

    // [03] PM-Vidyalaxmi: update existing rows in place & deduplicate — zero duplicate QHEI or income rules!
    const vidya = await tx.query(`SELECT id FROM schemes WHERE slug = 'pm-vidyalaxmi' LIMIT 1`);
    if (vidya.rows[0]) {
      const sid = vidya.rows[0].id;
      // Convert legacy institution_eligible -> is_qhei ONLY if no is_qhei row already exists; otherwise delete legacy duplicate
      const qheiExists = await tx.query(
        `SELECT id FROM scheme_rules WHERE scheme_id = $1 AND field = 'is_qhei' ORDER BY id ASC`,
        [sid]
      );
      if (qheiExists.rows.length === 0) {
        await tx.query(
          `UPDATE scheme_rules SET field = 'is_qhei', benefit_scope = 'PRIMARY',
             label = 'Admitted to a notified Quality Higher Education Institution (QHEI)',
             explanation = 'AICTE approval alone does not establish QHEI status. Verify on pmvidyalaxmi.co.in.'
           WHERE scheme_id = $1 AND field = 'institution_eligible'`,
          [sid]
        );
      } else {
        await tx.query(
          `DELETE FROM scheme_rules WHERE scheme_id = $1 AND field = 'institution_eligible'`,
          [sid]
        );
      }
      await upsertRuleByField(tx, sid, {
        id: 'rule-vidya-qhei-v3',
        field: 'is_qhei',
        operator: '=',
        valueJson: true,
        label: 'Admitted to a notified Quality Higher Education Institution (QHEI)',
        explanation: 'AICTE approval alone does not establish QHEI status. Verify on pmvidyalaxmi.co.in.',
        benefitScope: 'PRIMARY',
        sortOrder: 1,
      });
      await upsertRuleByField(tx, sid, {
        id: 'rule-vidya-merit-v3',
        field: 'admission_route',
        operator: 'IN',
        valueJson: ['MERIT', 'CAP'],
        label: 'Admission must be on merit / competitive exam (management or NRI quota excluded)',
        explanation: 'SBI & Ministry of Education FAQs exclude management/NRI quota seats.',
        benefitScope: 'PRIMARY',
        sortOrder: 2,
      });
      // Re-scope any legacy PRIMARY annual_income row on PM-Vidyalaxmi into INTEREST_SUBVENTION before upserting
      await tx.query(
        `UPDATE scheme_rules SET benefit_scope = 'INTEREST_SUBVENTION'
         WHERE scheme_id = $1 AND field = 'annual_income'`,
        [sid]
      );
      await upsertRuleByField(tx, sid, {
        id: 'rule-vidya-subvention-v3',
        field: 'annual_income',
        operator: '<=',
        valueJson: 800000,
        label: 'Annual family income up to ₹8,00,000 (for 3% interest subvention only — not required for the loan)',
        explanation: 'Loans above ₹8 lakh income may still proceed without the 3% subsidy.',
        benefitScope: 'INTEREST_SUBVENTION',
        sortOrder: 3,
      });
      changes.push('pm-vidyalaxmi: separated & deduplicated loan (QHEI/merit) vs 3% interest subvention (<= ₹8L)');
    }

    // [04] PMAY-G: replace ₹1,80,000 annual household proxy with ₹15,000 individual monthly earnings!
    const pmayg = await tx.query(`SELECT id FROM schemes WHERE slug = 'pmay-g' LIMIT 1`);
    if (pmayg.rows[0]) {
      const sid = pmayg.rows[0].id;
      await tx.query(`DELETE FROM scheme_rules WHERE scheme_id = $1 AND field = 'annual_income'`, [sid]);
      await upsertRuleByField(tx, sid, {
        id: 'rule-pmayg-monthly-v3',
        field: 'highest_monthly_earnings',
        operator: '<=',
        valueJson: 15000,
        label: 'No individual household member earns more than ₹15,000/month',
        explanation: 'Per PIB PRID 2080091 (Dec 2024), the cap applies to each individual member — two members earning ₹10,000 each pass.',
        sortOrder: 2,
      });
      changes.push('pmay-g: replaced annual proxy with individual monthly earnings <= 15000');
    }

    // [05] PMEGP: new enterprise + no prior gov subsidy
    const pmegp = await tx.query(`SELECT id FROM schemes WHERE slug = 'pmegp' LIMIT 1`);
    if (pmegp.rows[0]) {
      const sid = pmegp.rows[0].id;
      await upsertRuleByField(tx, sid, {
        id: 'rule-pmegp-stage-v3',
        field: 'enterprise_stage',
        operator: '=',
        valueJson: 'NEW',
        label: 'Must be a brand-new enterprise (existing units ineligible for fresh PMEGP subsidy)',
        explanation: 'PMEGP primary margin-money subsidy applies to new units only.',
        sortOrder: 2,
      });
      await upsertRuleByField(tx, sid, {
        id: 'rule-pmegp-prior-v3',
        field: 'prior_gov_subsidy',
        operator: '=',
        valueJson: false,
        label: 'No prior government enterprise subsidy availed (PMRY/REGP/PMEGP)',
        explanation: 'Units that already received subsidy under similar schemes are excluded.',
        sortOrder: 3,
      });
      changes.push('pmegp: ensured single new-enterprise & prior-subsidy checks');
    }

    // [05] MUDRA (PMMY): require business activity context
    const pmmy = await tx.query(`SELECT id FROM schemes WHERE slug = 'pmmy-mudra' LIMIT 1`);
    if (pmmy.rows[0]) {
      await upsertRuleByField(tx, pmmy.rows[0].id, {
        id: 'rule-pmmy-activity-v3',
        field: 'enterprise_activity',
        operator: 'IN',
        valueJson: ['MANUFACTURING', 'SERVICE', 'TRADING'],
        label: 'Must be a non-farm income-generating micro-enterprise activity',
        explanation: 'Specify Manufacturing, Service, or Trading activity. Tarun Plus (₹10–20L) additionally requires a repaid prior Tarun loan.',
        sortOrder: 2,
      });
      changes.push('pmmy-mudra: ensured single non-farm activity check');
    }

    // [06] PMMVY: maternity context + non-gov employee + OR qualifying target group
    const pmmvy = await tx.query(`SELECT id FROM schemes WHERE slug = 'pmmvy' LIMIT 1`);
    if (pmmvy.rows[0]) {
      const sid = pmmvy.rows[0].id;
      await upsertRuleByField(tx, sid, {
        id: 'rule-pmmvy-maternity-v3',
        field: 'maternity_status',
        operator: 'IN',
        valueJson: ['PREGNANT', 'LACTATING'],
        label: 'Currently pregnant or lactating mother',
        explanation: 'PMMVY applies only during pregnancy or for a recent birth (never from gender + income alone).',
        sortOrder: 2,
      });
      await upsertRuleByField(tx, sid, {
        id: 'rule-pmmvy-govemp-v3',
        field: 'regular_gov_employee',
        operator: '=',
        valueJson: false,
        label: 'Not a regular Central/State Government or PSU employee',
        explanation: 'Employees receiving matching maternity benefits under another law are excluded.',
        sortOrder: 3,
      });
      await upsertRuleByField(tx, sid, {
        id: 'rule-pmmvy-group-v3',
        field: 'pmmvy_target_group',
        operator: '=',
        valueJson: true,
        label: 'Belongs to a qualifying PMMVY category (SC/ST, BPL, e-Shram, PM-JAY, MGNREGA, PM-KISAN, 40%+ PwD, etc.)',
        explanation: 'Any one qualifying category satisfies this requirement.',
        ruleGroup: 'pmmvy_qualifying_group',
        sortOrder: 4,
      });
      await upsertRuleByField(tx, sid, {
        id: 'rule-pmmvy-income-v3',
        field: 'annual_income',
        operator: '<=',
        valueJson: 800000,
        label: 'Net family income less than ₹8,00,000/year (OR any other qualifying PMMVY group)',
        explanation: 'Alternative to the listed PMMVY target groups.',
        ruleGroup: 'pmmvy_qualifying_group',
        sortOrder: 5,
      });
      changes.push('pmmvy: ensured deduplicated maternity, exclusion, and OR qualifying group rules');
    }

    // [06] Sukanya Samriddhi Yojana: separate beneficiary girl child age < 10 (remove guardian gender/age confusion)
    const ssy = await tx.query(`SELECT id FROM schemes WHERE slug = 'sukanya-samriddhi-yojana' LIMIT 1`);
    if (ssy.rows[0]) {
      const sid = ssy.rows[0].id;
      await tx.query(`DELETE FROM scheme_rules WHERE scheme_id = $1 AND field IN ('age', 'gender')`, [sid]);
      await upsertRuleByField(tx, sid, {
        id: 'rule-ssy-girl-age-v3',
        field: 'girl_child_age',
        operator: '<',
        valueJson: 10,
        label: 'Beneficiary girl child must be below 10 years of age when opening the account',
        explanation: 'Any natural/legal guardian (mother or father) opens the account in the girl child’s name — never substitute the adult guardian’s age or gender.',
        sortOrder: 1,
      });
      changes.push('sukanya-samriddhi-yojana: switched to beneficiary girl_child_age < 10');
    }

    if (applied.rows.length === 0) {
      await tx.query(
        `INSERT INTO schema_migrations (version, notes) VALUES ($1, $2)`,
        [POLICY_MIGRATION_VERSION, changes.join('; ') || 'Verified policy rules aligned']
      );
    }

    // ---- v4 additive, idempotent alignment (preserves custom admin edits!) ----
    const v4Applied = await tx.query(
      'SELECT version FROM schema_migrations WHERE version = $1 LIMIT 1',
      [POLICY_MIGRATION_V4]
    );
    const v4Changes = [];

    // Ensure v4 columns exist safely before writing
    const colCheck = await tx.query(
      `SELECT column_name FROM information_schema.columns WHERE table_name = 'schemes' AND column_name IN ('source_status', 'jurisdiction')`
    );
    const hasV4Cols = colCheck.rows.length === 2;

    if (hasV4Cols) {
      await tx.query(`
        UPDATE schemes
        SET source_status = CASE
          WHEN is_practice = TRUE OR verified_status = 'FICTIONAL_DEMO' THEN 'PROVIDER_LISTING'
          WHEN verified_status = 'VERIFIED' AND source_url LIKE 'https://%' AND last_checked_at IS NOT NULL THEN 'OFFICIAL_SOURCE'
          ELSE 'UNVERIFIED'
        END
        WHERE source_status IS NULL
      `);
      await tx.query(`
        UPDATE schemes
        SET jurisdiction = CASE
          WHEN slug = 'rcsm-ebc-maharashtra' THEN 'Maharashtra'
          ELSE 'All India'
        END
        WHERE jurisdiction IS NULL
      `);
      v4Changes.push('backfilled null source_status and jurisdiction conservatively');
    }

    // Refresh ONLY untouched legacy Setu prototype copy (remove "Demo" / "Direct Demo" strings)
    for (const p of DIRECT_DEMO_PROGRAMMES) {
      const existing = await tx.query(
        `SELECT id, topic_label, responsible_org, source_label, application_cycle, summary
         FROM schemes WHERE slug = $1 AND is_practice = TRUE LIMIT 1`,
        [p.slug]
      );
      if (!existing.rows[0]) continue;
      const row = existing.rows[0];
      const looksLegacy =
        /Direct Demo|Yojana Setu Demo|Open for demo review|demonstration programme/i.test(
          `${row.topic_label || ''} ${row.responsible_org || ''} ${row.source_label || ''} ${row.application_cycle || ''} ${row.summary || ''}`
        );
      if (looksLegacy) {
        const mr = DIRECT_DEMO_MR_TRANSLATIONS[p.slug]
          ? JSON.stringify({ mr: { ...DIRECT_DEMO_MR_TRANSLATIONS[p.slug], version: 1 } })
          : null;
        await tx.query(
          `UPDATE schemes SET
             topic_label = $1,
             summary = $2,
             benefits = $3,
             apply_steps = $4,
             source_url = $5,
             source_label = $6,
             responsible_org = $7,
             application_cycle = $8,
             translations_json = COALESCE($9::jsonb, translations_json),
             updated_at = NOW()
           WHERE id = $10`,
          [
            p.topic_label,
            p.summary,
            p.benefits,
            p.apply_steps,
            p.source_url,
            p.source_label,
            p.responsible_org,
            p.application_cycle,
            mr,
            row.id,
          ]
        );
        for (const r of p.rules) {
          await tx.query(
            `UPDATE scheme_rules SET label = $1, explanation = $2 WHERE id = $3 AND scheme_id = $4`,
            [r.label, r.explanation || null, r.id, row.id]
          );
        }
        for (const d of p.documents) {
          await tx.query(
            `UPDATE scheme_documents SET name = $1, how_to_obtain = $2 WHERE scheme_id = $3 AND doc_key = $4`,
            [d.name, d.how_to_obtain, row.id, d.doc_key]
          );
        }
        v4Changes.push(`${p.slug}: refreshed clean prototype copy`);
      }
    }

    if (v4Applied.rows.length === 0) {
      await tx.query(
        `INSERT INTO schema_migrations (version, notes) VALUES ($1, $2)`,
        [POLICY_MIGRATION_V4, v4Changes.join('; ') || 'v4 unified catalogue & prototype copy aligned']
      );
    }

    return {
      version: POLICY_MIGRATION_V4,
      alreadyApplied: applied.rows.length > 0 && v4Applied.rows.length > 0,
      changes: [...changes, ...v4Changes],
    };
  });
}
