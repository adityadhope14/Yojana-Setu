/**
 * Additive, repeatable schema migrations (v1 -> v2 -> v3).
 * Preserves every existing account, application, document, reference, decision,
 * scheme ID, slug, and admin edit.
 */

const ALTER_STATEMENTS = [
  // v2: users.username for non-email administrator username aliases
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS username TEXT`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username_unique ON users(username) WHERE username IS NOT NULL`,

  // v2 + v3: citizen_profiles conditional eligibility fields (all nullable so unknown !== false)
  `ALTER TABLE citizen_profiles ADD COLUMN IF NOT EXISTS course_level TEXT`,
  `ALTER TABLE citizen_profiles ADD COLUMN IF NOT EXISTS study_mode TEXT`,
  `ALTER TABLE citizen_profiles ADD COLUMN IF NOT EXISTS study_year TEXT`,
  `ALTER TABLE citizen_profiles ADD COLUMN IF NOT EXISTS board_percentile NUMERIC(5, 2)`,
  `ALTER TABLE citizen_profiles ADD COLUMN IF NOT EXISTS admission_route TEXT`,
  `ALTER TABLE citizen_profiles ADD COLUMN IF NOT EXISTS institution_eligible BOOLEAN`,
  `ALTER TABLE citizen_profiles ADD COLUMN IF NOT EXISTS is_qhei BOOLEAN`,
  `ALTER TABLE citizen_profiles ADD COLUMN IF NOT EXISTS other_scholarship BOOLEAN`,
  `ALTER TABLE citizen_profiles ADD COLUMN IF NOT EXISTS has_landholding BOOLEAN`,
  `ALTER TABLE citizen_profiles ADD COLUMN IF NOT EXISTS apy_ever_taxpayer BOOLEAN`,
  `ALTER TABLE citizen_profiles ADD COLUMN IF NOT EXISTS has_savings_account BOOLEAN`,
  `ALTER TABLE citizen_profiles ADD COLUMN IF NOT EXISTS highest_monthly_earnings NUMERIC(14, 2)`,
  `ALTER TABLE citizen_profiles ADD COLUMN IF NOT EXISTS enterprise_stage TEXT`,
  `ALTER TABLE citizen_profiles ADD COLUMN IF NOT EXISTS enterprise_activity TEXT`,
  `ALTER TABLE citizen_profiles ADD COLUMN IF NOT EXISTS project_cost NUMERIC(14, 2)`,
  `ALTER TABLE citizen_profiles ADD COLUMN IF NOT EXISTS prior_gov_subsidy BOOLEAN`,
  `ALTER TABLE citizen_profiles ADD COLUMN IF NOT EXISTS repaid_tarun_loan BOOLEAN`,
  `ALTER TABLE citizen_profiles ADD COLUMN IF NOT EXISTS maternity_status TEXT`,
  `ALTER TABLE citizen_profiles ADD COLUMN IF NOT EXISTS child_order TEXT`,
  `ALTER TABLE citizen_profiles ADD COLUMN IF NOT EXISTS second_child_is_girl BOOLEAN`,
  `ALTER TABLE citizen_profiles ADD COLUMN IF NOT EXISTS pmmvy_target_group BOOLEAN`,
  `ALTER TABLE citizen_profiles ADD COLUMN IF NOT EXISTS regular_gov_employee BOOLEAN`,
  `ALTER TABLE citizen_profiles ADD COLUMN IF NOT EXISTS girl_child_age INTEGER`,

  // v2 + v3: schemes hybrid routing, windows, and version metadata
  `ALTER TABLE schemes ADD COLUMN IF NOT EXISTS topic_label TEXT`,
  `ALTER TABLE schemes ADD COLUMN IF NOT EXISTS application_method TEXT NOT NULL DEFAULT 'EXTERNAL'`,
  `ALTER TABLE schemes ADD COLUMN IF NOT EXISTS secondary_method TEXT`,
  `ALTER TABLE schemes ADD COLUMN IF NOT EXISTS application_url TEXT`,
  `ALTER TABLE schemes ADD COLUMN IF NOT EXISTS tracking_url TEXT`,
  `ALTER TABLE schemes ADD COLUMN IF NOT EXISTS offline_office_type TEXT`,
  `ALTER TABLE schemes ADD COLUMN IF NOT EXISTS offline_instructions TEXT`,
  `ALTER TABLE schemes ADD COLUMN IF NOT EXISTS locator_url TEXT`,
  `ALTER TABLE schemes ADD COLUMN IF NOT EXISTS responsible_org TEXT`,
  `ALTER TABLE schemes ADD COLUMN IF NOT EXISTS application_cycle TEXT`,
  `ALTER TABLE schemes ADD COLUMN IF NOT EXISTS enrolment_status TEXT NOT NULL DEFAULT 'VERIFY_PORTAL'`,
  `ALTER TABLE schemes ADD COLUMN IF NOT EXISTS window_start_date DATE`,
  `ALTER TABLE schemes ADD COLUMN IF NOT EXISTS cycle_source_url TEXT`,
  `ALTER TABLE schemes ADD COLUMN IF NOT EXISTS cycle_timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata'`,
  `ALTER TABLE schemes ADD COLUMN IF NOT EXISTS rule_version INTEGER NOT NULL DEFAULT 1`,
  `ALTER TABLE schemes ADD COLUMN IF NOT EXISTS is_practice BOOLEAN NOT NULL DEFAULT FALSE`,
  `ALTER TABLE schemes ADD COLUMN IF NOT EXISTS content_version INTEGER NOT NULL DEFAULT 1`,
  `ALTER TABLE schemes ADD COLUMN IF NOT EXISTS translations_json JSONB`,

  // v3: scheme_rules OR groups, separate benefit scopes & strict > / < operators
  `ALTER TABLE scheme_rules ADD COLUMN IF NOT EXISTS rule_group TEXT`,
  `ALTER TABLE scheme_rules ADD COLUMN IF NOT EXISTS benefit_scope TEXT NOT NULL DEFAULT 'PRIMARY'`,
  `ALTER TABLE scheme_rules DROP CONSTRAINT IF EXISTS scheme_rules_operator_check`,
  `ALTER TABLE scheme_rules ADD CONSTRAINT scheme_rules_operator_check CHECK (operator IN ('>=', '>', '<=', '<', '=', '!=', 'IN'))`,

  // v3: repeatable demo applications + optimistic concurrency + fictional identity
  `ALTER TABLE applications ADD COLUMN IF NOT EXISTS attempt_number INTEGER NOT NULL DEFAULT 1`,
  `ALTER TABLE applications ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 1`,
  `ALTER TABLE applications ADD COLUMN IF NOT EXISTS rule_version INTEGER NOT NULL DEFAULT 1`,
  `ALTER TABLE applications ADD COLUMN IF NOT EXISTS is_fictional_demo BOOLEAN NOT NULL DEFAULT FALSE`,
  `ALTER TABLE applications ADD COLUMN IF NOT EXISTS fictional_alias TEXT`,

  // Replace lifetime unique(user_id, scheme_id) with ONE ACTIVE application per user/scheme
  `ALTER TABLE applications DROP CONSTRAINT IF EXISTS applications_user_id_scheme_id_key`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_applications_one_active_per_scheme ON applications(user_id, scheme_id) WHERE status NOT IN ('APPROVED', 'REJECTED')`,

  // v3: support CORRECTION_REQUIRED status in applications and events
  `ALTER TABLE applications DROP CONSTRAINT IF EXISTS applications_status_check`,
  `ALTER TABLE applications ADD CONSTRAINT applications_status_check CHECK (status IN ('SUBMITTED','DOCUMENT_VERIFICATION','CORRECTION_REQUIRED','DEPARTMENT_REVIEW','APPROVED','REJECTED'))`,
  `ALTER TABLE application_events DROP CONSTRAINT IF EXISTS application_events_status_check`,
  `ALTER TABLE application_events ADD CONSTRAINT application_events_status_check CHECK (status IN ('SUBMITTED','DOCUMENT_VERIFICATION','CORRECTION_REQUIRED','DEPARTMENT_REVIEW','APPROVED','REJECTED'))`,

  // v3: document version tracking (exclude superseded versions from mandatory progress)
  `ALTER TABLE application_documents ADD COLUMN IF NOT EXISTS is_current BOOLEAN NOT NULL DEFAULT TRUE`,
  `ALTER TABLE application_documents ADD COLUMN IF NOT EXISTS replaced_by_id TEXT`,
  `ALTER TABLE application_documents ADD COLUMN IF NOT EXISTS review_remark TEXT`,

  // v3: persistent Report an Issue support tickets
  `CREATE TABLE IF NOT EXISTS support_tickets (
     id TEXT PRIMARY KEY,
     reference_number TEXT NOT NULL UNIQUE,
     user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
     contact_label TEXT,
     category TEXT NOT NULL DEFAULT 'GENERAL',
     page_path TEXT,
     description TEXT NOT NULL,
     status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'IN_PROGRESS', 'RESOLVED')),
     admin_note TEXT,
     created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
     updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
   )`,
  `CREATE INDEX IF NOT EXISTS idx_support_tickets_status ON support_tickets(status, created_at DESC)`,

  // v3: backward-compatible release readiness gate table
  `CREATE TABLE IF NOT EXISTS release_readiness (
     gate_key TEXT PRIMARY KEY,
     version TEXT NOT NULL,
     is_ready BOOLEAN NOT NULL DEFAULT FALSE,
     verified_count INTEGER NOT NULL DEFAULT 0,
     details_json JSONB,
     updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
   )`,

  // v3: versioned migration tracker
  `CREATE TABLE IF NOT EXISTS schema_migrations (
     version TEXT PRIMARY KEY,
     applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
     notes TEXT
   )`,

  // v4: independent source provenance, draft/publish state, jurisdiction & office contact
  `ALTER TABLE schemes ADD COLUMN IF NOT EXISTS source_status TEXT`,
  `ALTER TABLE schemes ADD COLUMN IF NOT EXISTS source_notes TEXT`,
  `ALTER TABLE schemes ADD COLUMN IF NOT EXISTS jurisdiction TEXT`,
  `ALTER TABLE schemes ADD COLUMN IF NOT EXISTS is_draft BOOLEAN NOT NULL DEFAULT FALSE`,
  `ALTER TABLE schemes ADD COLUMN IF NOT EXISTS office_contact TEXT`,
  `ALTER TABLE schemes ALTER COLUMN source_url DROP NOT NULL`,
  `ALTER TABLE schemes ALTER COLUMN source_label DROP NOT NULL`,

  // Relax legacy verified_status check to remain compatible while source_status holds explicit provenance
  `ALTER TABLE schemes DROP CONSTRAINT IF EXISTS schemes_source_status_check`,
  `ALTER TABLE schemes ADD CONSTRAINT schemes_source_status_check CHECK (source_status IS NULL OR source_status IN ('OFFICIAL_SOURCE', 'PROVIDER_LISTING', 'UNVERIFIED'))`,

  // Conservative one-time backfill for legacy rows where source_status is still NULL (never overwrites admin choices!)
  `UPDATE schemes
   SET source_status = CASE
     WHEN is_practice = TRUE OR verified_status = 'FICTIONAL_DEMO' THEN 'PROVIDER_LISTING'
     WHEN verified_status = 'VERIFIED' AND source_url LIKE 'https://%' AND last_checked_at IS NOT NULL THEN 'OFFICIAL_SOURCE'
     ELSE 'UNVERIFIED'
   END
   WHERE source_status IS NULL`,

  `UPDATE schemes
   SET jurisdiction = CASE
     WHEN slug = 'rcsm-ebc-maharashtra' THEN 'Maharashtra'
     ELSE 'All India'
   END
   WHERE jurisdiction IS NULL`,

  // v4: submission-time route & provider snapshots (preserve history if a scheme is later edited or deactivated)
  `ALTER TABLE applications ADD COLUMN IF NOT EXISTS submission_route TEXT`,
  `ALTER TABLE applications ADD COLUMN IF NOT EXISTS submission_provider TEXT`,
  `UPDATE applications a
   SET submission_route = COALESCE(a.submission_route, s.application_method),
       submission_provider = COALESCE(a.submission_provider, s.responsible_org, s.ministry, s.source_label)
   FROM schemes s
   WHERE a.scheme_id = s.id AND (a.submission_route IS NULL OR a.submission_provider IS NULL)`,

  // v4: support private self-reported trackers for both EXTERNAL and OFFLINE routes
  `ALTER TABLE external_applications ADD COLUMN IF NOT EXISTS route_type TEXT NOT NULL DEFAULT 'EXTERNAL'`,
];

export async function runAdditiveMigrations(db) {
  for (const stmt of ALTER_STATEMENTS) {
    await db.query(stmt);
  }
}
