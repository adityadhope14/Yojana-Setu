-- Yojana Setu v4 PostgreSQL Schema (Idempotent & Additive)
-- Safe for both fresh databases and upgrades from v1/v2/v3.

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  username TEXT UNIQUE,
  password_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'CITIZEN' CHECK (role IN ('CITIZEN', 'ADMIN')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS citizen_profiles (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  dob DATE,
  gender TEXT CHECK (gender IS NULL OR gender IN ('MALE', 'FEMALE', 'OTHER')),
  category TEXT CHECK (category IS NULL OR category IN ('GENERAL', 'OBC', 'SC', 'ST', 'EWS')),
  education_level TEXT,
  annual_income NUMERIC(14, 2),
  employment_type TEXT,
  state TEXT,
  district TEXT,
  residence_area TEXT CHECK (residence_area IS NULL OR residence_area IN ('RURAL', 'URBAN')),
  is_farmer BOOLEAN,
  is_bpl BOOLEAN,
  is_tax_payer BOOLEAN,
  has_disability BOOLEAN,
  course_level TEXT,
  study_mode TEXT,
  study_year TEXT,
  board_percentile NUMERIC(5, 2),
  admission_route TEXT,
  institution_eligible BOOLEAN,
  is_qhei BOOLEAN,
  other_scholarship BOOLEAN,
  has_landholding BOOLEAN,
  apy_ever_taxpayer BOOLEAN,
  has_savings_account BOOLEAN,
  highest_monthly_earnings NUMERIC(14, 2),
  enterprise_stage TEXT,
  enterprise_activity TEXT,
  project_cost NUMERIC(14, 2),
  prior_gov_subsidy BOOLEAN,
  repaid_tarun_loan BOOLEAN,
  maternity_status TEXT,
  child_order TEXT,
  second_child_is_girl BOOLEAN,
  pmmvy_target_group BOOLEAN,
  regular_gov_employee BOOLEAN,
  girl_child_age INTEGER,
  is_sample_filled BOOLEAN NOT NULL DEFAULT FALSE,
  completion_percent INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS schemes (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  short_title TEXT,
  category TEXT NOT NULL,
  topic_label TEXT,
  ministry TEXT,
  summary TEXT NOT NULL,
  benefits TEXT NOT NULL,
  apply_steps TEXT NOT NULL,
  source_url TEXT,
  source_label TEXT,
  source_status TEXT CHECK (source_status IS NULL OR source_status IN ('OFFICIAL_SOURCE', 'PROVIDER_LISTING', 'UNVERIFIED')),
  source_notes TEXT,
  jurisdiction TEXT,
  application_method TEXT NOT NULL DEFAULT 'EXTERNAL' CHECK (application_method IN ('INTERNAL', 'EXTERNAL', 'OFFLINE')),
  secondary_method TEXT CHECK (secondary_method IS NULL OR secondary_method IN ('OFFLINE')),
  application_url TEXT,
  tracking_url TEXT,
  offline_office_type TEXT,
  offline_instructions TEXT,
  office_contact TEXT,
  locator_url TEXT,
  responsible_org TEXT,
  application_cycle TEXT,
  enrolment_status TEXT NOT NULL DEFAULT 'VERIFY_PORTAL' CHECK (enrolment_status IN ('OPEN', 'VERIFY_PORTAL', 'CLOSED')),
  window_start_date DATE,
  cycle_source_url TEXT,
  cycle_timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  rule_version INTEGER NOT NULL DEFAULT 1,
  is_practice BOOLEAN NOT NULL DEFAULT FALSE,
  is_draft BOOLEAN NOT NULL DEFAULT FALSE,
  content_version INTEGER NOT NULL DEFAULT 1,
  translations_json JSONB,
  verified_status TEXT NOT NULL DEFAULT 'VERIFIED' CHECK (verified_status IN ('VERIFIED', 'FICTIONAL_DEMO')),
  last_checked_at DATE,
  deadline DATE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  is_archived BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_schemes_active ON schemes(is_active, is_archived);
CREATE INDEX IF NOT EXISTS idx_schemes_category ON schemes(category);

CREATE TABLE IF NOT EXISTS scheme_rules (
  id TEXT PRIMARY KEY,
  scheme_id TEXT NOT NULL REFERENCES schemes(id) ON DELETE CASCADE,
  field TEXT NOT NULL,
  operator TEXT NOT NULL CHECK (operator IN ('>=', '>', '<=', '<', '=', '!=', 'IN')),
  value_json JSONB NOT NULL,
  label TEXT NOT NULL,
  explanation TEXT,
  rule_group TEXT,
  benefit_scope TEXT NOT NULL DEFAULT 'PRIMARY',
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_scheme_rules_scheme ON scheme_rules(scheme_id);

CREATE TABLE IF NOT EXISTS scheme_documents (
  id TEXT PRIMARY KEY,
  scheme_id TEXT NOT NULL REFERENCES schemes(id) ON DELETE CASCADE,
  doc_key TEXT NOT NULL,
  name TEXT NOT NULL,
  how_to_obtain TEXT NOT NULL,
  is_required BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  UNIQUE(scheme_id, doc_key)
);

CREATE INDEX IF NOT EXISTS idx_scheme_documents_scheme ON scheme_documents(scheme_id);

CREATE TABLE IF NOT EXISTS applications (
  id TEXT PRIMARY KEY,
  reference_number TEXT NOT NULL UNIQUE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  scheme_id TEXT NOT NULL REFERENCES schemes(id) ON DELETE RESTRICT,
  status TEXT NOT NULL DEFAULT 'SUBMITTED' CHECK (
    status IN ('SUBMITTED', 'DOCUMENT_VERIFICATION', 'CORRECTION_REQUIRED', 'DEPARTMENT_REVIEW', 'APPROVED', 'REJECTED')
  ),
  latest_remark TEXT,
  applicant_note TEXT,
  profile_snapshot_json JSONB,
  eligibility_snapshot_json JSONB,
  attempt_number INTEGER NOT NULL DEFAULT 1,
  version INTEGER NOT NULL DEFAULT 1,
  rule_version INTEGER NOT NULL DEFAULT 1,
  is_fictional_demo BOOLEAN NOT NULL DEFAULT FALSE,
  fictional_alias TEXT,
  submission_route TEXT,
  submission_provider TEXT,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_applications_one_active_per_scheme ON applications(user_id, scheme_id) WHERE status NOT IN ('APPROVED', 'REJECTED');

CREATE INDEX IF NOT EXISTS idx_applications_user ON applications(user_id);
CREATE INDEX IF NOT EXISTS idx_applications_scheme ON applications(scheme_id);
CREATE INDEX IF NOT EXISTS idx_applications_status ON applications(status);

CREATE TABLE IF NOT EXISTS application_events (
  id TEXT PRIMARY KEY,
  application_id TEXT NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (
    status IN ('SUBMITTED', 'DOCUMENT_VERIFICATION', 'CORRECTION_REQUIRED', 'DEPARTMENT_REVIEW', 'APPROVED', 'REJECTED')
  ),
  title TEXT NOT NULL,
  remark TEXT,
  actor_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  actor_role TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_application_events_app ON application_events(application_id, created_at);

CREATE TABLE IF NOT EXISTS application_documents (
  id TEXT PRIMARY KEY,
  application_id TEXT NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  doc_key TEXT NOT NULL,
  doc_name TEXT NOT NULL,
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  file_size INTEGER NOT NULL,
  file_data BYTEA NOT NULL,
  is_sample BOOLEAN NOT NULL DEFAULT TRUE,
  is_current BOOLEAN NOT NULL DEFAULT TRUE,
  replaced_by_id TEXT,
  review_remark TEXT,
  review_status TEXT NOT NULL DEFAULT 'UPLOADED' CHECK (review_status IN ('UPLOADED', 'VERIFIED', 'ISSUE_NOTED')),
  uploaded_by TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_application_documents_app ON application_documents(application_id);

-- Separate private tracker for EXTERNAL schemes (never collides with internal applications or inflates public stats!)
CREATE TABLE IF NOT EXISTS external_applications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  scheme_id TEXT NOT NULL REFERENCES schemes(id) ON DELETE CASCADE,
  tracker_status TEXT NOT NULL DEFAULT 'PREPARING' CHECK (
    tracker_status IN ('PREPARING', 'PORTAL_OPENED', 'SUBMITTED_EXTERNALLY')
  ),
  external_reference TEXT,
  note TEXT,
  route_type TEXT NOT NULL DEFAULT 'EXTERNAL',
  portal_opened_at TIMESTAMPTZ,
  submitted_externally_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, scheme_id)
);

CREATE INDEX IF NOT EXISTS idx_external_apps_user ON external_applications(user_id);

-- Saved checklist state for EXTERNAL / OFFLINE schemes
CREATE TABLE IF NOT EXISTS saved_checklists (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  scheme_id TEXT NOT NULL REFERENCES schemes(id) ON DELETE CASCADE,
  checked_keys_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY(user_id, scheme_id)
);

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  application_id TEXT REFERENCES applications(id) ON DELETE SET NULL,
  scheme_id TEXT REFERENCES schemes(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'APPLICATION' CHECK (type IN ('SYSTEM', 'SCHEME', 'APPLICATION')),
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS support_tickets (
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
);
CREATE INDEX IF NOT EXISTS idx_support_tickets_status ON support_tickets(status, created_at DESC);

CREATE TABLE IF NOT EXISTS release_readiness (
  gate_key TEXT PRIMARY KEY,
  version TEXT NOT NULL,
  is_ready BOOLEAN NOT NULL DEFAULT FALSE,
  verified_count INTEGER NOT NULL DEFAULT 0,
  details_json JSONB,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS schema_migrations (
  version TEXT PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  notes TEXT
);
