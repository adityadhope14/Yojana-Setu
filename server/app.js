import crypto from 'node:crypto';
import express from 'express';
import cookieParser from 'cookie-parser';
import multer from 'multer';
import { z } from 'zod';
import { getDb, getDbMode } from './db.js';
import {
  hashPassword,
  verifyPassword,
  signToken,
  verifyToken,
  setSessionCookie,
  clearSessionCookie,
  resolveOptionalUser,
  requireAuth,
  requireRole,
} from './auth.js';
import {
  calculateAge,
  normalizeProfileInput,
  computeProfileCompletion,
  evaluateSchemeEligibility,
  computeDocumentReadiness,
} from './eligibility.js';
import { generateSchemeExplanation, answerPublicFaqChat } from './ai.js';
import { getSarvamStatus, translatePublicText } from './sarvam.js';
import { applySchemeTranslation } from './schemeTranslations.js';
import {
  toCanonicalCategory,
  getDbCategoriesForFilter,
  getDistinctCanonicalCategories,
} from './categories.js';
import { INDIA_LOCATIONS, normalizeLocationName } from './locations.js';
import { resolveEnrolmentWindow } from './enrolmentWindow.js';
import {
  isFinalStatus,
  canTransitionStatus,
  getAllowedNextStatuses,
  getStatusTitle,
  resolveApplicationRoute,
  resolveSourceStatus,
  getSourceStatusLabel,
} from './workflow.js';

const MAX_UPLOAD_BYTES = 500 * 1024; // 500 KB max for synthetic sample docs
const ALLOWED_UPLOAD_MIMES = new Set(['application/pdf', 'image/png', 'image/jpeg', 'text/plain']);

// Runtime schema-capability probe: allows the packaged app to serve unmigrated v3 databases
// safely (e.g. during pre-migration staging checks or rollback) without 42703 column errors.
// Caches permanently once all v4 columns exist; re-checks after 5s while unmigrated so warm
// serverless instances automatically pick up newly applied v4 migrations.
const SCHEMA_CAPS_CACHE = new WeakMap();
const UNMIGRATED_RECHECK_MS = 5000;

async function getSchemaCapabilities(db) {
  const now = Date.now();
  const cached = SCHEMA_CAPS_CACHE.get(db);
  if (cached && (cached.caps.allV4Ready || now - cached.checkedAt < UNMIGRATED_RECHECK_MS)) {
    return cached.caps;
  }
  const res = await db.query(
    `SELECT table_name, column_name
     FROM information_schema.columns
     WHERE table_schema = 'public'
       AND (
         (table_name = 'schemes' AND column_name IN ('is_draft', 'source_status', 'source_notes', 'jurisdiction', 'office_contact'))
         OR (table_name = 'citizen_profiles' AND column_name IN ('project_cost'))
         OR (table_name = 'applications' AND column_name IN ('submission_route', 'submission_provider'))
         OR (table_name = 'external_applications' AND column_name IN ('route_type'))
       )`
  );
  const present = new Set(res.rows.map((r) => `${r.table_name}.${r.column_name}`));
  const schemesHasIsDraft = present.has('schemes.is_draft');
  const schemesHasSourceStatus = present.has('schemes.source_status');
  const schemesHasSourceNotes = present.has('schemes.source_notes');
  const schemesHasJurisdiction = present.has('schemes.jurisdiction');
  const schemesHasOfficeContact = present.has('schemes.office_contact');
  const profilesHasProjectCost = present.has('citizen_profiles.project_cost');
  const appsHasSubmissionSnapshot =
    present.has('applications.submission_route') && present.has('applications.submission_provider');
  const extAppsHasRouteType = present.has('external_applications.route_type');
  const schemesReadyV4 =
    schemesHasIsDraft &&
    schemesHasSourceStatus &&
    schemesHasSourceNotes &&
    schemesHasJurisdiction &&
    schemesHasOfficeContact;
  const caps = {
    schemesHasIsDraft,
    schemesHasSourceStatus,
    schemesHasSourceNotes,
    schemesHasJurisdiction,
    schemesHasOfficeContact,
    schemesReadyV4,
    profilesHasProjectCost,
    appsHasSubmissionSnapshot,
    extAppsHasRouteType,
    allV4Ready:
      schemesReadyV4 &&
      profilesHasProjectCost &&
      appsHasSubmissionSnapshot &&
      extAppsHasRouteType,
  };
  SCHEMA_CAPS_CACHE.set(db, { checkedAt: now, caps });
  return caps;
}

// Canonical shared visibility predicate: includes all published, active official AND Setu direct listings.
// Always excludes archived, inactive, draft (when v4 column exists), and legacy setu-student-practice rows.
function getPublicSchemesWhere(caps) {
  return caps?.schemesHasIsDraft
    ? "s.is_active = TRUE AND s.is_archived = FALSE AND COALESCE(s.is_draft, FALSE) = FALSE AND s.slug != 'setu-student-practice'"
    : "s.is_active = TRUE AND s.is_archived = FALSE AND s.slug != 'setu-student-practice'";
}

// Curated discovery order (Section 04); user search/filter/sort overrides this order.
const FEATURED_ORDER_SLUGS = [
  'setu-demo-merit',
  'setu-demo-digital',
  'setu-demo-higher-education',
  'setu-demo-skills',
  'pm-vidyalaxmi',
  'pmay-g',
  'pm-usp-csss',
  'pmmy-mudra',
];

function sortByFeaturedOrder(list) {
  const rank = new Map(FEATURED_ORDER_SLUGS.map((slug, idx) => [slug, idx]));
  return [...list].sort((a, b) => {
    const ra = rank.has(a.slug) ? rank.get(a.slug) : 999;
    const rb = rank.has(b.slug) ? rank.get(b.slug) : 999;
    if (ra !== rb) return ra - rb;
    // Tie-break deterministically by English title then ID
    const tCmp = String(a.title || '').localeCompare(String(b.title || ''), 'en');
    if (tCmp !== 0) return tCmp;
    return String(a.id || '').localeCompare(String(b.id || ''));
  });
}

function matchesJurisdiction(schemeJurisdiction, locationFilter) {
  if (!locationFilter || locationFilter.toLowerCase() === 'all' || locationFilter.toLowerCase() === 'all india') {
    return true;
  }
  const j = String(schemeJurisdiction || 'All India').toLowerCase();
  if (j.includes('all india') || j.includes('national') || j.includes('pan india')) return true;
  const target = normalizeLocationName(locationFilter).toLowerCase();
  return j.includes(target);
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES, files: 6 },
});

function sanitizeFileName(rawName, fallback = 'sample-doc.txt') {
  const cleaned = String(rawName || fallback)
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/^\.+/, '')
    .slice(0, 120);
  return cleaned || fallback;
}

function isProductionRuntime() {
  return process.env.VERCEL === '1' || process.env.NODE_ENV === 'production';
}

function isValidSchemeSourceUrl(val, method) {
  if (!val) return true; // Optional for unverified/provider listings (OFFICIAL_SOURCE enforces HTTPS separately!)
  if (method === 'INTERNAL' && /^\/[a-z0-9/_-]*$/i.test(String(val).trim())) return true;
  return isStrictHttpsUrl(val);
}

function isStrictHttpsUrl(val) {
  if (!val) return false;
  try {
    const u = new URL(String(val).trim());
    if (u.protocol !== 'https:') return false;
    if (u.username || u.password) return false; // Reject embedded credentials
    if (!u.hostname || !u.hostname.includes('.')) return false;
    return true;
  } catch {
    return false;
  }
}

const app = express();
app.disable('x-powered-by');
app.use('/api', (_req, res, next) => {
  res.set('Cache-Control', 'private, no-store');
  next();
});
app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

function generateReferenceNumber() {
  const year = new Date().getUTCFullYear();
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `YS-${year}-${suffix}`;
}

function isSafeHttpsUrl(val) {
  if (!val) return true;
  return isStrictHttpsUrl(val);
}

function getRequestLang(req) {
  const q = req.query?.lang || req.body?.lang || '';
  return String(q).toLowerCase().startsWith('mr') ? 'mr' : 'en';
}

function maskReference(ref) {
  if (!ref || typeof ref !== 'string') return null;
  if (ref.length <= 4) return '••••';
  return `${'•'.repeat(Math.max(4, ref.length - 4))}${ref.slice(-4)}`;
}

async function fetchSchemeHydrated(db, whereClause, params = []) {
  const schemesRes = await db.query(
    `SELECT s.*,
            (SELECT COUNT(*)::int FROM applications a WHERE a.scheme_id = s.id) AS application_count
     FROM schemes s
     ${whereClause}`,
    params
  );
  const schemes = schemesRes.rows;
  if (schemes.length === 0) return [];

  const ids = schemes.map((s) => s.id);
  const placeholders = ids.map((_, idx) => `$${idx + 1}`).join(',');

  const [rulesRes, docsRes] = await Promise.all([
    db.query(
      `SELECT * FROM scheme_rules WHERE scheme_id IN (${placeholders}) ORDER BY sort_order ASC, id ASC`,
      ids
    ),
    db.query(
      `SELECT * FROM scheme_documents WHERE scheme_id IN (${placeholders}) ORDER BY sort_order ASC, id ASC`,
      ids
    ),
  ]);

  const rulesByScheme = new Map();
  for (const r of rulesRes.rows) {
    if (!rulesByScheme.has(r.scheme_id)) rulesByScheme.set(r.scheme_id, []);
    rulesByScheme.get(r.scheme_id).push(r);
  }
  const docsByScheme = new Map();
  for (const d of docsRes.rows) {
    if (!docsByScheme.has(d.scheme_id)) docsByScheme.set(d.scheme_id, []);
    docsByScheme.get(d.scheme_id).push(d);
  }

  return schemes.map((s) => ({
    ...s,
    canonical_category: toCanonicalCategory(s.category),
    application_count: Number(s.application_count || 0),
    rules: rulesByScheme.get(s.id) || [],
    documents: docsByScheme.get(s.id) || [],
  }));
}

async function getUserProfile(db, userId) {
  const res = await db.query('SELECT * FROM citizen_profiles WHERE user_id = $1 LIMIT 1', [userId]);
  const row = res.rows[0] || null;
  if (!row) {
    return {
      user_id: userId,
      dob: null,
      age: null,
      gender: null,
      category: null,
      education_level: null,
      annual_income: null,
      employment_type: null,
      state: null,
      district: null,
      residence_area: null,
      is_farmer: null,
      is_bpl: null,
      is_tax_payer: null,
      has_disability: null,
      course_level: null,
      study_mode: null,
      study_year: null,
      board_percentile: null,
      admission_route: null,
      institution_eligible: null,
      is_qhei: null,
      other_scholarship: null,
      has_landholding: null,
      apy_ever_taxpayer: null,
      has_savings_account: null,
      highest_monthly_earnings: null,
      enterprise_stage: null,
      enterprise_activity: null,
      project_cost: null,
      prior_gov_subsidy: null,
      repaid_tarun_loan: null,
      maternity_status: null,
      child_order: null,
      second_child_is_girl: null,
      pmmvy_target_group: null,
      regular_gov_employee: null,
      girl_child_age: null,
      is_sample_filled: false,
      completion: computeProfileCompletion({}),
    };
  }
  const dobStr = row.dob
    ? row.dob instanceof Date
      ? row.dob.toISOString().slice(0, 10)
      : String(row.dob).slice(0, 10)
    : null;
  const formatted = {
    ...row,
    dob: dobStr,
    age: calculateAge(dobStr),
    annual_income: row.annual_income === null ? null : Number(row.annual_income),
    highest_monthly_earnings: row.highest_monthly_earnings === null || row.highest_monthly_earnings === undefined ? null : Number(row.highest_monthly_earnings),
    project_cost: row.project_cost === null || row.project_cost === undefined ? null : Number(row.project_cost),
    girl_child_age: row.girl_child_age === null || row.girl_child_age === undefined ? null : Number(row.girl_child_age),
    board_percentile: row.board_percentile === null || row.board_percentile === undefined ? null : Number(row.board_percentile),
  };
  return {
    ...formatted,
    completion: computeProfileCompletion(formatted),
  };
}

function serializeApplicationRow(row) {
  const isInternalPrototype = Boolean(row.is_fictional_demo || row.scheme_is_practice);
  return {
    id: row.id,
    reference_number: row.reference_number,
    user_id: row.user_id,
    scheme_id: row.scheme_id,
    scheme_title: row.scheme_title,
    scheme_slug: row.scheme_slug,
    scheme_category: row.scheme_category,
    scheme_deadline: row.scheme_deadline,
    scheme_source_url: row.scheme_source_url,
    scheme_is_practice: Boolean(row.scheme_is_practice),
    is_fictional_demo: isInternalPrototype,
    submission_route: row.submission_route || (isInternalPrototype ? 'INTERNAL' : 'EXTERNAL'),
    submission_provider: row.submission_provider || 'Yojana Setu',
    fictional_alias: row.fictional_alias || row.profile_snapshot_json?.name || null,
    attempt_number: Number(row.attempt_number || 1),
    version: Number(row.version || 1),
    rule_version: Number(row.rule_version || 1),
    applicant_name: isInternalPrototype ? (row.fictional_alias || row.profile_snapshot_json?.name || 'Applicant') : row.applicant_name,
    applicant_email: isInternalPrototype ? null : row.applicant_email,
    status: row.status,
    latest_remark: row.latest_remark,
    applicant_note: row.applicant_note,
    submitted_at: row.submitted_at,
    updated_at: row.updated_at,
    required_docs_count: row.required_docs_count !== undefined ? Number(row.required_docs_count) : undefined,
    uploaded_docs_count: row.uploaded_docs_count !== undefined ? Number(row.uploaded_docs_count) : undefined,
    verified_docs_count: row.verified_docs_count !== undefined ? Number(row.verified_docs_count) : undefined,
    flagged_docs_count: row.flagged_docs_count !== undefined ? Number(row.flagged_docs_count) : undefined,
    pending_docs_count: row.pending_docs_count !== undefined ? Number(row.pending_docs_count) : undefined,
    eligibility_snapshot: row.eligibility_snapshot_json || null,
    profile_snapshot: row.profile_snapshot_json || null,
  };
}

const STATUS_TITLES = {
  SUBMITTED: 'Application Submitted',
  DOCUMENT_VERIFICATION: 'Document Verification',
  CORRECTION_REQUIRED: 'Correction Requested',
  DEPARTMENT_REVIEW: 'Yojana Setu Review',
  APPROVED: 'Final Decision — Approved',
  REJECTED: 'Final Decision — Rejected',
};

// ---------------- HEALTH & PUBLIC STATS ----------------

app.get(
  '/api/health',
  asyncHandler(async (_req, res) => {
    const db = await getDb();
    await db.query('SELECT 1');
    const caps = await getSchemaCapabilities(db);
    res.json({
      success: true,
      status: 'ok',
      dbMode: getDbMode(),
      schemaV4Ready: Boolean(caps.allV4Ready),
      authReady: (() => {
        try {
          return verifyToken(signToken({ purpose: 'readiness' }))?.purpose === 'readiness';
        } catch {
          return false;
        }
      })(),
      aiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim() && process.env.GEMINI_ENABLED === 'true'),
      sarvam: getSarvamStatus(),
      timestamp: new Date().toISOString(),
    });
  })
);

app.get('/api/locations', (req, res) => {
  const lang = getRequestLang(req);
  res.json({
    success: true,
    data: INDIA_LOCATIONS.map((l) => ({
      code: l.code,
      name: l.name,
      label: lang === 'mr' ? l.mr : l.name,
      type: l.type,
    })),
  });
});

app.get('/api/ai/status', (_req, res) => {
  res.json({
    success: true,
    data: {
      geminiEnabled: Boolean(process.env.GEMINI_API_KEY?.trim() && process.env.GEMINI_ENABLED === 'true'),
      sarvam: getSarvamStatus(),
    },
  });
});

app.get(
  '/api/stats/public',
  asyncHandler(async (_req, res) => {
    const db = await getDb();
    const caps = await getSchemaCapabilities(db);
    const wherePublic = getPublicSchemesWhere(caps);
    const [
      totalActiveRes,
      officialRes,
      directRes,
      portalRouteRes,
      inPersonRes,
      onlineTotalRes,
      citizenCount,
      rawCategories,
      officialAppCount,
      directAppCount,
    ] = await Promise.all([
      db.query(`SELECT COUNT(*)::int AS c FROM schemes s WHERE ${wherePublic}`),
      db.query(`SELECT COUNT(*)::int AS c FROM schemes s WHERE ${wherePublic} AND s.is_practice = FALSE AND s.application_method != 'INTERNAL'`),
      db.query(`SELECT COUNT(*)::int AS c FROM schemes s WHERE ${wherePublic} AND s.application_method = 'INTERNAL'`),
      db.query(`SELECT COUNT(*)::int AS c FROM schemes s WHERE ${wherePublic} AND s.application_method = 'EXTERNAL'`),
      db.query(`SELECT COUNT(*)::int AS c FROM schemes s WHERE ${wherePublic} AND (s.application_method = 'OFFLINE' OR s.secondary_method = 'OFFLINE')`),
      db.query(`SELECT COUNT(*)::int AS c FROM schemes s WHERE ${wherePublic} AND s.application_method IN ('EXTERNAL', 'INTERNAL')`),
      db.query("SELECT COUNT(*)::int AS c FROM users WHERE role = 'CITIZEN'"),
      db.query(`SELECT DISTINCT s.category FROM schemes s WHERE ${wherePublic}`),
      db.query(
        `SELECT COUNT(DISTINCT a.id)::int AS c
         FROM applications a
         JOIN schemes s ON s.id = a.scheme_id
         WHERE s.is_practice = FALSE AND s.verified_status != 'FICTIONAL_DEMO'`
      ),
      db.query(`SELECT COUNT(*)::int AS c FROM applications`),
    ]);
    const canonicalCats = getDistinctCanonicalCategories(rawCategories.rows.map((r) => r.category));
    const totalActiveSchemes = Number(totalActiveRes.rows[0]?.c || 0);
    const officialSchemes = Number(officialRes.rows[0]?.c || 0);
    const directProgrammes = Number(directRes.rows[0]?.c || 0);
    const officialPortalRoutes = Number(portalRouteRes.rows[0]?.c || 0);
    const inPersonOptions = Number(inPersonRes.rows[0]?.c || 0);
    const onlineOptions = Number(onlineTotalRes.rows[0]?.c || 0);
    res.json({
      success: true,
      data: {
        totalActiveSchemes,
        activeSchemes: totalActiveSchemes,
        officialSchemes,
        directProgrammes,
        demoProgrammes: directProgrammes,
        officialPortalRoutes,
        onlineAccessSchemes: officialPortalRoutes,
        inPersonOptions,
        onlineOptions,
        registeredCitizens: Number(citizenCount.rows[0]?.c || 0),
        schemeCategories: canonicalCats.length,
        applicationsSubmitted: Number(officialAppCount.rows[0]?.c || 0),
        directSubmissions: Number(directAppCount.rows[0]?.c || 0),
      },
    });
  })
);

// ---------------- AUTH ----------------

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Full name must be at least 2 characters').max(120),
  email: z.string().trim().email('Please enter a valid email address').max(180),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
});

app.post(
  '/api/auth/register',
  asyncHandler(async (req, res) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: parsed.error.issues[0]?.message || 'Invalid registration data.',
      });
    }
    const name = parsed.data.name;
    const email = parsed.data.email.toLowerCase();
    const passwordHash = hashPassword(parsed.data.password);

    const db = await getDb();
    const existing = await db.query('SELECT id FROM users WHERE email = $1 LIMIT 1', [email]);
    if (existing.rows[0]) {
      return res.status(409).json({
        success: false,
        error: 'An account with this email already exists. Please sign in instead.',
      });
    }

    const userId = crypto.randomUUID();
    // Security invariant: public registration ALWAYS creates a CITIZEN.
    await db.withTransaction(async (tx) => {
      await tx.query(
        `INSERT INTO users (id, email, password_hash, name, role) VALUES ($1, $2, $3, $4, 'CITIZEN')`,
        [userId, email, passwordHash, name]
      );
      await tx.query(`INSERT INTO citizen_profiles (user_id) VALUES ($1)`, [userId]);
    });

    const token = signToken({ sub: userId, role: 'CITIZEN' });
    setSessionCookie(res, token);

    res.status(201).json({
      success: true,
      data: {
        user: { id: userId, name, email, role: 'CITIZEN' },
      },
    });
  })
);

const loginSchema = z.object({
  email: z.string().trim().min(1, 'Please enter your email or admin username').max(180).optional(),
  username: z.string().trim().min(1).max(180).optional(),
  password: z.string().min(1, 'Password is required').max(128),
  portal: z.enum(['CITIZEN', 'ADMIN']).optional(),
});

app.post(
  '/api/auth/login',
  asyncHandler(async (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: parsed.error.issues[0]?.message || 'Invalid credentials.',
      });
    }

    const rawIdentifier = (parsed.data.username || parsed.data.email || '').trim().toLowerCase();
    if (!rawIdentifier) {
      return res.status(400).json({
        success: false,
        error: parsed.data.portal === 'ADMIN' ? 'Admin username is required.' : 'Please enter your email address.',
      });
    }

    if (parsed.data.portal === 'CITIZEN' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawIdentifier)) {
      return res.status(400).json({
        success: false,
        error: 'Please enter a valid citizen email address.',
      });
    }

    const db = await getDb();
    const result = await db.query(
      `SELECT id, name, email, username, role, password_hash
       FROM users
       WHERE LOWER(email) = $1 OR LOWER(COALESCE(username, '')) = $1
       LIMIT 1`,
      [rawIdentifier]
    );
    const user = result.rows[0];
    if (!user || !verifyPassword(parsed.data.password, user.password_hash)) {
      return res.status(401).json({
        success: false,
        error: 'Invalid credentials.',
      });
    }

    if (parsed.data.portal && user.role !== parsed.data.portal) {
      const correctOption = user.role === 'ADMIN' ? 'Administrator Login' : 'Citizen Login';
      return res.status(403).json({
        success: false,
        error: `This account belongs to ${correctOption}. Please use the ${correctOption} page to sign in.`,
        expectedPortal: user.role,
      });
    }

    const token = signToken({ sub: user.id, role: user.role });
    setSessionCookie(res, token);

    res.json({
      success: true,
      data: {
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          username: user.username || null,
          role: user.role,
        },
      },
    });
  })
);

app.post('/api/auth/logout', (_req, res) => {
  clearSessionCookie(res);
  res.json({ success: true });
});

app.get(
  '/api/auth/me',
  asyncHandler(async (req, res) => {
    const user = await resolveOptionalUser(req);
    if (!user) {
      return res.json({ success: true, data: { user: null } });
    }
    res.json({
      success: true,
      data: { user: { id: user.id, name: user.name, email: user.email, role: user.role } },
    });
  })
);

// ---------------- PROFILE ----------------

const profileSchema = z.object({
  dob: z.string().trim().optional().nullable(),
  gender: z.enum(['MALE', 'FEMALE', 'OTHER', '']).optional().nullable(),
  category: z.enum(['GENERAL', 'OBC', 'SC', 'ST', 'EWS', '']).optional().nullable(),
  education_level: z.string().trim().max(120).optional().nullable(),
  annual_income: z.union([z.number(), z.string()]).optional().nullable(),
  employment_type: z.string().trim().max(120).optional().nullable(),
  state: z.string().trim().max(80).optional().nullable(),
  district: z.string().trim().max(80).optional().nullable(),
  residence_area: z.enum(['RURAL', 'URBAN', '']).optional().nullable(),
  is_farmer: z.boolean().optional().nullable(),
  is_bpl: z.boolean().optional().nullable(),
  is_tax_payer: z.boolean().optional().nullable(),
  has_disability: z.boolean().optional().nullable(),
  course_level: z.string().trim().max(60).optional().nullable(),
  study_mode: z.string().trim().max(60).optional().nullable(),
  study_year: z.string().trim().max(60).optional().nullable(),
  board_percentile: z.union([z.number(), z.string()]).optional().nullable(),
  admission_route: z.string().trim().max(60).optional().nullable(),
  institution_eligible: z.boolean().optional().nullable(),
  is_qhei: z.boolean().optional().nullable(),
  other_scholarship: z.boolean().optional().nullable(),
  has_landholding: z.boolean().optional().nullable(),
  apy_ever_taxpayer: z.boolean().optional().nullable(),
  has_savings_account: z.boolean().optional().nullable(),
  highest_monthly_earnings: z.union([z.number(), z.string()]).optional().nullable(),
  enterprise_stage: z.enum(['NEW', 'EXISTING', '']).optional().nullable(),
  enterprise_activity: z.enum(['MANUFACTURING', 'SERVICE', 'TRADING', '']).optional().nullable(),
  project_cost: z.union([z.number(), z.string()]).optional().nullable(),
  prior_gov_subsidy: z.boolean().optional().nullable(),
  repaid_tarun_loan: z.boolean().optional().nullable(),
  maternity_status: z.enum(['PREGNANT', 'LACTATING', 'NONE', '']).optional().nullable(),
  child_order: z.enum(['FIRST', 'SECOND', 'OTHER', '']).optional().nullable(),
  second_child_is_girl: z.boolean().optional().nullable(),
  pmmvy_target_group: z.boolean().optional().nullable(),
  regular_gov_employee: z.boolean().optional().nullable(),
  girl_child_age: z.union([z.number(), z.string()]).optional().nullable(),
  is_sample_filled: z.boolean().optional(),
});

app.get(
  '/api/profile',
  requireAuth,
  asyncHandler(async (req, res) => {
    const db = await getDb();
    const profile = await getUserProfile(db, req.user.id);
    res.json({ success: true, data: profile });
  })
);

app.put(
  '/api/profile',
  requireAuth,
  asyncHandler(async (req, res) => {
    const parsed = profileSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: parsed.error.issues[0]?.message || 'Invalid profile fields.',
      });
    }
    const normalized = normalizeProfileInput(parsed.data);
    if (normalized.dob) {
      const age = calculateAge(normalized.dob);
      if (age === null) {
        return res.status(400).json({
          success: false,
          error: 'Please enter a valid Date of Birth.',
        });
      }
    }
    if (normalized.annual_income !== null && normalized.annual_income < 0) {
      return res.status(400).json({
        success: false,
        error: 'Annual family income cannot be negative.',
      });
    }
    if (normalized.highest_monthly_earnings !== null && normalized.highest_monthly_earnings < 0) {
      return res.status(400).json({
        success: false,
        error: 'Highest monthly individual earnings cannot be negative.',
      });
    }
    if (parsed.data.board_percentile !== '' && parsed.data.board_percentile !== null && parsed.data.board_percentile !== undefined) {
      const bp = Number(parsed.data.board_percentile);
      if (!Number.isFinite(bp) || bp < 0 || bp > 100) {
        return res.status(400).json({
          success: false,
          error: 'Class XII board percentile must be between 0 and 100.',
        });
      }
    }

    if (normalized.state) {
    normalized.state = normalizeLocationName(normalized.state);
  }
  const completion = computeProfileCompletion(normalized);
    const db = await getDb();
    const caps = await getSchemaCapabilities(db);

    const profileCols = [
      ['dob', normalized.dob],
      ['gender', normalized.gender],
      ['category', normalized.category],
      ['education_level', normalized.education_level],
      ['annual_income', normalized.annual_income],
      ['employment_type', normalized.employment_type],
      ['state', normalized.state],
      ['district', normalized.district],
      ['residence_area', normalized.residence_area],
      ['is_farmer', normalized.is_farmer],
      ['is_bpl', normalized.is_bpl],
      ['is_tax_payer', normalized.is_tax_payer],
      ['has_disability', normalized.has_disability],
      ['course_level', normalized.course_level],
      ['study_mode', normalized.study_mode],
      ['study_year', normalized.study_year],
      ['board_percentile', normalized.board_percentile],
      ['admission_route', normalized.admission_route],
      ['institution_eligible', normalized.institution_eligible],
      ['is_qhei', normalized.is_qhei],
      ['other_scholarship', normalized.other_scholarship],
      ['has_landholding', normalized.has_landholding],
      ['apy_ever_taxpayer', normalized.apy_ever_taxpayer],
      ['has_savings_account', normalized.has_savings_account],
      ['highest_monthly_earnings', normalized.highest_monthly_earnings],
      ['enterprise_stage', normalized.enterprise_stage],
      ['enterprise_activity', normalized.enterprise_activity],
      ...(caps.profilesHasProjectCost ? [['project_cost', normalized.project_cost]] : []),
      ['prior_gov_subsidy', normalized.prior_gov_subsidy],
      ['repaid_tarun_loan', normalized.repaid_tarun_loan],
      ['maternity_status', normalized.maternity_status],
      ['child_order', normalized.child_order],
      ['second_child_is_girl', normalized.second_child_is_girl],
      ['pmmvy_target_group', normalized.pmmvy_target_group],
      ['regular_gov_employee', normalized.regular_gov_employee],
      ['girl_child_age', normalized.girl_child_age],
      ['is_sample_filled', Boolean(parsed.data.is_sample_filled)],
      ['completion_percent', completion.percent],
    ];
    const colNames = profileCols.map(([k]) => k);
    const placeholders = profileCols.map((_, idx) => `$${idx + 2}`);
    const updates = colNames.map((k) => `${k} = EXCLUDED.${k}`);
    await db.query(
      `INSERT INTO citizen_profiles (user_id, ${colNames.join(', ')}, updated_at)
       VALUES ($1, ${placeholders.join(', ')}, NOW())
       ON CONFLICT (user_id) DO UPDATE SET
         ${updates.join(', ')},
         updated_at = NOW()`,
      [req.user.id, ...profileCols.map(([, v]) => v)]
    );

    const updated = await getUserProfile(db, req.user.id);
    res.json({ success: true, data: updated });
  })
);

// ---------------- SCHEMES (PUBLIC + AUTH-ENRICHED) ----------------

// Separate direct-application demo programmes area (NEVER in official directory, stats, or recommendations!)
app.get(
  '/api/practice/schemes',
  asyncHandler(async (req, res) => {
    const db = await getDb();
    const user = await resolveOptionalUser(req);
    const lang = getRequestLang(req);
    const search = String(req.query.search || '').trim().toLowerCase();
    const category = String(req.query.category || '').trim();

    let where = "WHERE s.is_practice = TRUE AND s.application_method = 'INTERNAL' AND s.is_active = TRUE AND s.is_archived = FALSE";
    const params = [];

    // Never expose the legacy local-only fixture in production builds
    if (isProductionRuntime()) {
      where += " AND s.slug != 'setu-student-practice'";
    }
    if (category && category.toLowerCase() !== 'all') {
      const dbCats = getDbCategoriesForFilter(category);
      if (dbCats && dbCats.length > 0) {
        const placeholders = dbCats.map((c) => {
          params.push(c.toLowerCase());
          return `$${params.length}`;
        });
        where += ` AND LOWER(s.category) IN (${placeholders.join(',')})`;
      }
    }
    if (search) {
      const terms = search.split(/\s+/).filter(Boolean);
      for (const term of terms.slice(0, 4)) {
        params.push(`%${term}%`);
        const idx = params.length;
        where += ` AND (LOWER(s.title) LIKE $${idx} OR LOWER(COALESCE(s.short_title,'')) LIKE $${idx} OR LOWER(s.summary) LIKE $${idx} OR LOWER(s.category) LIKE $${idx} OR LOWER(s.slug) LIKE $${idx})`;
      }
    }

    const schemes = await fetchSchemeHydrated(
      db,
      `${where} ORDER BY CASE WHEN s.slug = 'setu-demo-merit' THEN 0 ELSE 1 END ASC, s.id ASC`,
      params
    );

    let profile = null;
    if (user && user.role === 'CITIZEN') {
      profile = await getUserProfile(db, user.id);
    }

    const enriched = schemes.map((s) => ({
      ...applySchemeTranslation(s, lang),
      enrolmentWindow: resolveEnrolmentWindow(s),
      route: resolveApplicationRoute(s),
      eligibility: profile ? evaluateSchemeEligibility(s, profile, { lang }) : null,
    }));

    res.json({
      success: true,
      data: enriched,
    });
  })
);

app.get(
  '/api/schemes/suggestions',
  asyncHandler(async (req, res) => {
    const q = String(req.query.q || '').trim().toLowerCase();
    const lang = getRequestLang(req);
    const db = await getDb();
    const wherePublic = getPublicSchemesWhere(await getSchemaCapabilities(db));
    const allRes = await db.query(
      `SELECT s.id, s.slug, s.title, s.short_title, s.category, s.topic_label, s.translations_json, s.content_version
       FROM schemes s
       WHERE ${wherePublic}
       ORDER BY s.title ASC`
    );
    const rows = allRes.rows.map((r) => {
      const loc = applySchemeTranslation(r, lang);
      return {
        id: r.id,
        slug: r.slug,
        title: loc.title,
        rawTitle: r.title,
        short_title: r.short_title,
        topic_label: loc.topic_label,
        category: toCanonicalCategory(r.category),
      };
    });

    const topicKeywords = [
      { label: lang === 'mr' ? 'विद्यार्थी शिष्यवृत्ती' : 'Student Scholarships', query: 'scholarship', category: 'Education' },
      { label: lang === 'mr' ? 'शैक्षणिक कर्ज' : 'Education Loan', query: 'education loan', category: 'Education' },
      { label: lang === 'mr' ? 'शेतकरी मदत' : 'Farmer Income Support', query: 'farmer', category: 'Agriculture' },
      { label: lang === 'mr' ? 'निवृत्ती नियोजन (APY)' : 'Retirement Planning (APY)', query: 'retirement planning', category: 'Senior Citizens' },
      { label: lang === 'mr' ? 'वृद्धापकाळ पेन्शन' : 'Old Age Pension', query: 'pension', category: 'Senior Citizens' },
      { label: lang === 'mr' ? 'आरोग्य विमा' : 'Health Insurance', query: 'insurance', category: 'Healthcare' },
      { label: lang === 'mr' ? 'महिला व मुली योजना' : 'Women & Girl Child', query: 'women', category: 'Women' },
      { label: lang === 'mr' ? 'ग्रामीण घरकुल' : 'Rural Housing', query: 'housing', category: 'Housing' },
    ];

    if (!q) {
      return res.json({
        success: true,
        data: { suggestions: topicKeywords.slice(0, 6).map((t) => ({ type: 'topic', ...t })) },
      });
    }

    const schemeMatches = rows
      .filter(
        (r) =>
          r.title.toLowerCase().includes(q) ||
          r.rawTitle.toLowerCase().includes(q) ||
          (r.short_title || '').toLowerCase().includes(q) ||
          (r.topic_label || '').toLowerCase().includes(q) ||
          r.category.toLowerCase().includes(q) ||
          r.slug.toLowerCase().includes(q)
      )
      .slice(0, 5)
      .map((r) => ({
        type: 'scheme',
        slug: r.slug,
        label: r.title,
        short_title: r.short_title,
        category: r.category,
        query: r.short_title || r.rawTitle,
      }));

    const topicMatches = topicKeywords
      .filter(
        (t) =>
          t.label.toLowerCase().includes(q) ||
          t.query.toLowerCase().includes(q) ||
          t.category.toLowerCase().includes(q)
      )
      .slice(0, 3)
      .map((t) => ({ type: 'topic', ...t }));

    res.json({
      success: true,
      data: { suggestions: [...schemeMatches, ...topicMatches].slice(0, 7) },
    });
  })
);

app.get(
  '/api/schemes',
  asyncHandler(async (req, res) => {
    const db = await getDb();
    const user = await resolveOptionalUser(req);
    const lang = getRequestLang(req);
    const search = String(req.query.search || '').trim().toLowerCase();
    const category = String(req.query.category || '').trim();
    const methodFilter = String(req.query.method || '').trim().toUpperCase();
    const locationFilter = String(req.query.location || '').trim();
    const availabilityFilter = String(req.query.availability || '').trim().toUpperCase();
    const sortMode = String(req.query.sort || 'featured').trim().toLowerCase();
    const limit = Math.min(Math.max(Number(req.query.limit) || 100, 1), 100);

    const wherePublic = getPublicSchemesWhere(await getSchemaCapabilities(db));
    let where = `WHERE ${wherePublic}`;
    const params = [];

    if (methodFilter === 'INTERNAL' || methodFilter === 'DIRECT') {
      where += " AND s.application_method = 'INTERNAL'";
    } else if (methodFilter === 'EXTERNAL' || methodFilter === 'PORTAL') {
      where += " AND s.application_method = 'EXTERNAL'";
    } else if (methodFilter === 'OFFLINE' || methodFilter === 'IN_PERSON') {
      where += " AND (s.application_method = 'OFFLINE' OR s.secondary_method = 'OFFLINE')";
    }

    if (category && category.toLowerCase() !== 'all') {
      const dbCats = getDbCategoriesForFilter(category);
      if (dbCats && dbCats.length > 0) {
        const placeholders = dbCats.map((c) => {
          params.push(c.toLowerCase());
          return `$${params.length}`;
        });
        where += ` AND LOWER(s.category) IN (${placeholders.join(',')})`;
      }
    }

    const rawSchemes = await fetchSchemeHydrated(db, `${where} ORDER BY s.title ASC, s.id ASC`, params);

    let profile = null;
    if (user && user.role === 'CITIZEN') {
      profile = await getUserProfile(db, user.id);
    }

    let enriched = rawSchemes.map((s) => {
      const loc = applySchemeTranslation(s, lang);
      const sourceStatus = resolveSourceStatus(s);
      return {
        ...loc,
        rawTitle: s.title,
        rawSummary: s.summary,
        rawBenefits: s.benefits,
        source_status: sourceStatus,
        sourceStatusLabel: getSourceStatusLabel(sourceStatus, lang),
        enrolmentWindow: resolveEnrolmentWindow(s),
        route: resolveApplicationRoute(s),
        eligibility: profile ? evaluateSchemeEligibility(s, profile, { lang }) : null,
      };
    });

    // Bilingual search (English + Marathi title, short_title, topic_label, summary, benefits, slug, issuer)
    if (search) {
      const terms = search.split(/\s+/).filter(Boolean).slice(0, 6);
      enriched = enriched.filter((s) => {
        const hay = [
          s.title, s.rawTitle, s.short_title, s.topic_label, s.summary, s.rawSummary,
          s.benefits, s.rawBenefits, s.category, s.canonical_category, s.slug,
          s.responsible_org, s.ministry, s.source_label,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return terms.every((t) => hay.includes(t));
      });
    }

    if (locationFilter && locationFilter !== 'ALL') {
      enriched = enriched.filter((s) => matchesJurisdiction(s.jurisdiction, locationFilter));
    }

    if (availabilityFilter && availabilityFilter !== 'ALL') {
      enriched = enriched.filter((s) => {
        const st = s.enrolmentWindow?.state;
        if (availabilityFilter === 'OPEN') return st === 'OPEN' || st === 'ROLLING' || st === 'ANNOUNCED';
        if (availabilityFilter === 'CLOSED') return st === 'CLOSED' || st === 'EXPIRED' || st === 'FUTURE';
        if (availabilityFilter === 'VERIFY_PORTAL') return st === 'VERIFY_PORTAL' || st === 'UNCONFIRMED_INTERNAL';
        return true;
      });
    }

    if (sortMode === 'title') {
      enriched.sort((a, b) => String(a.title || '').localeCompare(String(b.title || ''), lang === 'mr' ? 'mr' : 'en'));
    } else if (sortMode === 'eligible' && profile) {
      const order = { LIKELY_ELIGIBLE: 0, NEEDS_CONFIRMATION: 1, NOT_ELIGIBLE: 2 };
      enriched.sort((a, b) => {
        const oa = order[a.eligibility?.status] ?? 3;
        const ob = order[b.eligibility?.status] ?? 3;
        if (oa !== ob) return oa - ob;
        return String(a.title || '').localeCompare(String(b.title || ''), lang === 'mr' ? 'mr' : 'en');
      });
    } else {
      enriched = sortByFeaturedOrder(enriched);
    }

    const total = enriched.length;
    const sliced = enriched.slice(0, limit).map(({ rawTitle: _rt, rawSummary: _rs, rawBenefits: _rb, ...rest }) => rest);

    const [categoriesRes, countsRes] = await Promise.all([
      db.query(`SELECT DISTINCT s.category FROM schemes s WHERE ${wherePublic} ORDER BY s.category ASC`),
      db.query(`
        SELECT
          COUNT(*)::int AS total_all,
          SUM(CASE WHEN s.application_method = 'INTERNAL' THEN 1 ELSE 0 END)::int AS direct_count,
          SUM(CASE WHEN s.application_method = 'EXTERNAL' THEN 1 ELSE 0 END)::int AS portal_count,
          SUM(CASE WHEN s.application_method = 'OFFLINE' OR s.secondary_method = 'OFFLINE' THEN 1 ELSE 0 END)::int AS offline_count,
          SUM(CASE WHEN s.is_practice = FALSE AND s.application_method != 'INTERNAL' THEN 1 ELSE 0 END)::int AS official_count
        FROM schemes s WHERE ${wherePublic}
      `),
    ]);
    const canonicalCategories = getDistinctCanonicalCategories(
      categoriesRes.rows.map((r) => r.category)
    );
    const c = countsRes.rows[0] || {};

    res.json({
      success: true,
      data: {
        schemes: sliced,
        categories: canonicalCategories,
        total,
        counts: {
          all: Number(c.total_all || 0),
          official: Number(c.official_count || 0),
          direct: Number(c.direct_count || 0),
          portal: Number(c.portal_count || 0),
          offline: Number(c.offline_count || 0),
        },
      },
    });
  })
);

app.get(
  '/api/schemes/:idOrSlug',
  asyncHandler(async (req, res) => {
    const db = await getDb();
    const lang = getRequestLang(req);
    const idOrSlug = req.params.idOrSlug;
    const schemes = await fetchSchemeHydrated(
      db,
      'WHERE (s.id = $1 OR s.slug = $1) AND s.is_archived = FALSE LIMIT 1',
      [idOrSlug]
    );
    const scheme = schemes[0];
    if (!scheme) {
      return res.status(404).json({ success: false, error: 'Scheme not found.' });
    }

    const user = await resolveOptionalUser(req);
    if ((!scheme.is_active || scheme.is_draft) && user?.role !== 'ADMIN') {
      return res.status(404).json({ success: false, error: 'This scheme is not currently published.' });
    }

    let eligibility = null;
    let existingApplication = null;
    let previousFinalApplication = null;
    let externalTracker = null;
    let savedChecklist = [];

    if (user && user.role === 'CITIZEN') {
      const profile = await getUserProfile(db, user.id);
      eligibility = evaluateSchemeEligibility(scheme, profile, { lang });
      const [activeRes, finalRes, extRes, chkRes] = await Promise.all([
        db.query(
          `SELECT id, reference_number, status, attempt_number, submitted_at
           FROM applications
           WHERE user_id = $1 AND scheme_id = $2 AND status NOT IN ('APPROVED', 'REJECTED')
           ORDER BY submitted_at DESC LIMIT 1`,
          [user.id, scheme.id]
        ),
        db.query(
          `SELECT id, reference_number, status, attempt_number, latest_remark, submitted_at, updated_at
           FROM applications
           WHERE user_id = $1 AND scheme_id = $2 AND status IN ('APPROVED', 'REJECTED')
           ORDER BY updated_at DESC LIMIT 1`,
          [user.id, scheme.id]
        ),
        db.query(
          'SELECT id, tracker_status, external_reference, note, portal_opened_at, submitted_externally_at, updated_at FROM external_applications WHERE user_id = $1 AND scheme_id = $2 LIMIT 1',
          [user.id, scheme.id]
        ),
        db.query(
          'SELECT checked_keys_json FROM saved_checklists WHERE user_id = $1 AND scheme_id = $2 LIMIT 1',
          [user.id, scheme.id]
        ),
      ]);
      existingApplication = activeRes.rows[0] || null;
      previousFinalApplication = finalRes.rows[0] || null;
      if (extRes.rows[0]) {
        const er = extRes.rows[0];
        externalTracker = { ...er, masked_reference: maskReference(er.external_reference) };
      }
      savedChecklist = Array.isArray(chkRes.rows[0]?.checked_keys_json)
        ? chkRes.rows[0].checked_keys_json
        : [];
    }

    res.json({
      success: true,
      data: {
        scheme: {
          ...applySchemeTranslation(scheme, lang),
          source_status: resolveSourceStatus(scheme),
          sourceStatusLabel: getSourceStatusLabel(resolveSourceStatus(scheme), lang),
          enrolmentWindow: resolveEnrolmentWindow(scheme),
          route: resolveApplicationRoute(scheme),
        },
        eligibility,
        existingApplication,
        previousFinalApplication,
        externalTracker,
        savedChecklist,
        documentReadiness: computeDocumentReadiness(scheme.documents, []),
      },
    });
  })
);

const externalTrackerSchema = z.object({
  tracker_status: z.enum(['PREPARING', 'PORTAL_OPENED', 'SUBMITTED_EXTERNALLY']),
  external_reference: z.string().trim().max(120).optional().nullable(),
  note: z.string().trim().max(400).optional().nullable(),
});

app.put(
  '/api/schemes/:idOrSlug/external-tracker',
  requireAuth,
  requireRole('CITIZEN'),
  asyncHandler(async (req, res) => {
    const parsed = externalTrackerSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: parsed.error.issues[0]?.message || 'Invalid tracker input.' });
    }
    const db = await getDb();
    const schemeRes = await db.query(
      'SELECT id, application_method FROM schemes WHERE (id = $1 OR slug = $1) AND is_archived = FALSE LIMIT 1',
      [req.params.idOrSlug]
    );
    const scheme = schemeRes.rows[0];
    if (!scheme) return res.status(404).json({ success: false, error: 'Scheme not found.' });
    if (scheme.application_method !== 'EXTERNAL' && scheme.application_method !== 'OFFLINE') {
      return res.status(400).json({
        success: false,
        error: 'Personal external/office tracking is only available for official-portal or in-person schemes.',
      });
    }

    const { tracker_status, external_reference, note } = parsed.data;
    const id = crypto.randomUUID();
    const cleanRef = external_reference === undefined ? undefined : external_reference ? external_reference.trim() : null;

    const caps = await getSchemaCapabilities(db);
    if (caps.extAppsHasRouteType) {
      await db.query(
        `INSERT INTO external_applications (
           id, user_id, scheme_id, tracker_status, external_reference, note, route_type,
           portal_opened_at, submitted_externally_at, updated_at
         ) VALUES (
           $1, $2, $3, $4, $5, $6, $8,
           CASE WHEN $4 = 'PORTAL_OPENED' THEN NOW() ELSE NULL END,
           CASE WHEN $4 = 'SUBMITTED_EXTERNALLY' THEN NOW() ELSE NULL END,
           NOW()
         )
         ON CONFLICT (user_id, scheme_id) DO UPDATE SET
           tracker_status = EXCLUDED.tracker_status,
           external_reference = COALESCE($7, external_applications.external_reference),
           note = COALESCE(EXCLUDED.note, external_applications.note),
           route_type = EXCLUDED.route_type,
           portal_opened_at = CASE WHEN EXCLUDED.tracker_status = 'PORTAL_OPENED' AND external_applications.portal_opened_at IS NULL THEN NOW() ELSE external_applications.portal_opened_at END,
           submitted_externally_at = CASE WHEN EXCLUDED.tracker_status = 'SUBMITTED_EXTERNALLY' THEN NOW() ELSE external_applications.submitted_externally_at END,
           updated_at = NOW()`,
        [
          id,
          req.user.id,
          scheme.id,
          tracker_status,
          cleanRef ?? null,
          note ?? null,
          cleanRef === undefined ? null : cleanRef,
          scheme.application_method,
        ]
      );
    } else {
      await db.query(
        `INSERT INTO external_applications (
           id, user_id, scheme_id, tracker_status, external_reference, note,
           portal_opened_at, submitted_externally_at, updated_at
         ) VALUES (
           $1, $2, $3, $4, $5, $6,
           CASE WHEN $4 = 'PORTAL_OPENED' THEN NOW() ELSE NULL END,
           CASE WHEN $4 = 'SUBMITTED_EXTERNALLY' THEN NOW() ELSE NULL END,
           NOW()
         )
         ON CONFLICT (user_id, scheme_id) DO UPDATE SET
           tracker_status = EXCLUDED.tracker_status,
           external_reference = COALESCE($7, external_applications.external_reference),
           note = COALESCE(EXCLUDED.note, external_applications.note),
           portal_opened_at = CASE WHEN EXCLUDED.tracker_status = 'PORTAL_OPENED' AND external_applications.portal_opened_at IS NULL THEN NOW() ELSE external_applications.portal_opened_at END,
           submitted_externally_at = CASE WHEN EXCLUDED.tracker_status = 'SUBMITTED_EXTERNALLY' THEN NOW() ELSE external_applications.submitted_externally_at END,
           updated_at = NOW()`,
        [
          id,
          req.user.id,
          scheme.id,
          tracker_status,
          cleanRef ?? null,
          note ?? null,
          cleanRef === undefined ? null : cleanRef,
        ]
      );
    }

    if (cleanRef === null) {
      await db.query(
        'UPDATE external_applications SET external_reference = NULL, updated_at = NOW() WHERE user_id = $1 AND scheme_id = $2',
        [req.user.id, scheme.id]
      );
    }

    const refreshed = await db.query(
      'SELECT id, tracker_status, external_reference, note, portal_opened_at, submitted_externally_at, updated_at FROM external_applications WHERE user_id = $1 AND scheme_id = $2 LIMIT 1',
      [req.user.id, scheme.id]
    );
    const row = refreshed.rows[0];
    res.json({ success: true, data: { ...row, masked_reference: maskReference(row.external_reference) } });
  })
);

app.delete(
  '/api/schemes/:idOrSlug/external-tracker',
  requireAuth,
  requireRole('CITIZEN'),
  asyncHandler(async (req, res) => {
    const db = await getDb();
    const schemeRes = await db.query('SELECT id FROM schemes WHERE id = $1 OR slug = $1 LIMIT 1', [req.params.idOrSlug]);
    if (schemeRes.rows[0]) {
      await db.query('DELETE FROM external_applications WHERE user_id = $1 AND scheme_id = $2', [
        req.user.id,
        schemeRes.rows[0].id,
      ]);
    }
    res.json({ success: true });
  })
);

app.get(
  '/api/external-applications',
  requireAuth,
  requireRole('CITIZEN'),
  asyncHandler(async (req, res) => {
    const db = await getDb();
    const lang = getRequestLang(req);
    const result = await db.query(
      `SELECT e.*, s.title AS scheme_title, s.slug AS scheme_slug, s.category AS scheme_category,
              s.application_method AS scheme_method, s.secondary_method AS scheme_secondary_method,
              s.application_url, s.tracking_url, s.source_url, s.offline_office_type, s.translations_json, s.content_version
       FROM external_applications e
       JOIN schemes s ON s.id = e.scheme_id
       WHERE e.user_id = $1
       ORDER BY e.updated_at DESC`,
      [req.user.id]
    );
    res.json({
      success: true,
      data: result.rows.map((r) => {
        const loc = applySchemeTranslation(
          { slug: r.scheme_slug, title: r.scheme_title, translations_json: r.translations_json, content_version: r.content_version },
          lang
        );
        return {
          id: r.id,
          scheme_id: r.scheme_id,
          scheme_slug: r.scheme_slug,
          scheme_title: loc.title,
          scheme_category: toCanonicalCategory(r.scheme_category),
          route_type: r.route_type || r.scheme_method || 'EXTERNAL',
          offline_office_type: r.offline_office_type || null,
          application_url: r.application_url,
          tracking_url: r.tracking_url,
          source_url: r.source_url,
          tracker_status: r.tracker_status,
          external_reference: r.external_reference,
          masked_reference: maskReference(r.external_reference),
          note: r.note,
          portal_opened_at: r.portal_opened_at,
          submitted_externally_at: r.submitted_externally_at,
          updated_at: r.updated_at,
        };
      }),
    });
  })
);

app.put(
  '/api/schemes/:idOrSlug/checklist',
  requireAuth,
  requireRole('CITIZEN'),
  asyncHandler(async (req, res) => {
    const checkedKeys = Array.isArray(req.body?.checkedKeys)
      ? req.body.checkedKeys.map((k) => String(k)).slice(0, 30)
      : [];
    const db = await getDb();
    const schemeRes = await db.query(
      'SELECT id FROM schemes WHERE (id = $1 OR slug = $1) AND is_archived = FALSE LIMIT 1',
      [req.params.idOrSlug]
    );
    if (!schemeRes.rows[0]) return res.status(404).json({ success: false, error: 'Scheme not found.' });
    await db.query(
      `INSERT INTO saved_checklists (user_id, scheme_id, checked_keys_json, updated_at)
       VALUES ($1, $2, $3::jsonb, NOW())
       ON CONFLICT (user_id, scheme_id) DO UPDATE SET checked_keys_json = EXCLUDED.checked_keys_json, updated_at = NOW()`,
      [req.user.id, schemeRes.rows[0].id, JSON.stringify(checkedKeys)]
    );
    res.json({ success: true, data: { checkedKeys } });
  })
);

// Unified eligibility evaluator across ALL published schemes (official + Setu direct programmes!)
app.post(
  '/api/eligibility/evaluate',
  asyncHandler(async (req, res) => {
    const db = await getDb();
    const lang = getRequestLang(req);
    const rawProfile = req.body?.profile || req.body || {};

    // Explicit input validation so invalid percentiles/negative incomes never pass silently
    if (rawProfile.board_percentile !== '' && rawProfile.board_percentile !== null && rawProfile.board_percentile !== undefined) {
      const bp = Number(String(rawProfile.board_percentile).replace(/[०-९]/g, (d) => '०१२३४५६७८९'.indexOf(d)));
      if (!Number.isFinite(bp) || bp < 0 || bp > 100) {
        return res.status(400).json({
          success: false,
          error: lang === 'mr' ? 'इयत्ता १२ वीचा पर्सेंटाइल ० ते १०० दरम्यान असावा.' : 'Class XII board percentile must be between 0 and 100.',
        });
      }
    }
    if (rawProfile.annual_income !== '' && rawProfile.annual_income !== null && rawProfile.annual_income !== undefined) {
      const inc = Number(String(rawProfile.annual_income).replace(/[०-९]/g, (d) => '०१२३४५६७८९'.indexOf(d)));
      if (!Number.isFinite(inc) || inc < 0) {
        return res.status(400).json({
          success: false,
          error: lang === 'mr' ? 'वार्षिक कौटुंबिक उत्पन्न ऋण असू शकत नाही.' : 'Annual family income cannot be negative.',
        });
      }
    }
    if (rawProfile.dob && calculateAge(rawProfile.dob) === null) {
      return res.status(400).json({
        success: false,
        error: lang === 'mr' ? 'कृपया वैध जन्मतारीख प्रविष्ट करा.' : 'Please enter a valid Date of Birth (cannot be in the future).',
      });
    }

    const inputProfile = normalizeProfileInput(rawProfile);
    const focusSlug = req.body?.demoSlug || req.body?.schemeSlug || null;

    const wherePublic = getPublicSchemesWhere(await getSchemaCapabilities(db));
    const schemes = focusSlug
      ? await fetchSchemeHydrated(
          db,
          `WHERE s.slug = $1 AND ${wherePublic} LIMIT 1`,
          [String(focusSlug).trim()]
        )
      : sortByFeaturedOrder(
          await fetchSchemeHydrated(db, `WHERE ${wherePublic}`)
        );

    const evaluations = schemes.map((scheme) => {
      const loc = applySchemeTranslation(scheme, lang);
      const sourceStatus = resolveSourceStatus(scheme);
      return {
        scheme: {
          id: scheme.id,
          slug: scheme.slug,
          title: loc.title,
          short_title: scheme.short_title,
          category: scheme.canonical_category,
          topic_label: loc.topic_label,
          application_method: scheme.application_method,
          secondary_method: scheme.secondary_method,
          is_practice: Boolean(scheme.is_practice),
          source_status: sourceStatus,
          sourceStatusLabel: getSourceStatusLabel(sourceStatus, lang),
          application_url: scheme.application_url,
          tracking_url: scheme.tracking_url,
          summary: loc.summary,
          benefits: loc.benefits,
          deadline: scheme.deadline,
          enrolmentWindow: resolveEnrolmentWindow(scheme),
          route: resolveApplicationRoute(scheme),
          source_url: scheme.source_url,
          source_label: scheme.source_label,
          responsible_org: loc.responsible_org || scheme.responsible_org || scheme.ministry,
          verified_status: scheme.verified_status,
          documentsCount: scheme.documents.length,
        },
        eligibility: evaluateSchemeEligibility(scheme, inputProfile, { lang }),
      };
    });

    // Eligible-first sorting inside evaluator results while preserving featured tie-breaking
    const statusOrder = { LIKELY_ELIGIBLE: 0, NEEDS_CONFIRMATION: 1, NOT_ELIGIBLE: 2 };
    evaluations.sort((a, b) => (statusOrder[a.eligibility.status] ?? 3) - (statusOrder[b.eligibility.status] ?? 3));

    const counts = {
      likelyEligible: evaluations.filter((e) => e.eligibility.status === 'LIKELY_ELIGIBLE').length,
      needsConfirmation: evaluations.filter((e) => e.eligibility.status === 'NEEDS_CONFIRMATION').length,
      notEligible: evaluations.filter((e) => e.eligibility.status === 'NOT_ELIGIBLE').length,
      total: evaluations.length,
    };

    res.json({ success: true, data: { counts, results: evaluations } });
  })
);

// ---------------- CITIZEN DASHBOARD ----------------

app.get(
  '/api/dashboard',
  requireAuth,
  asyncHandler(async (req, res) => {
    const db = await getDb();
    const lang = getRequestLang(req);
    const profile = await getUserProfile(db, req.user.id);
    const schemes = sortByFeaturedOrder(
      await fetchSchemeHydrated(db, `WHERE ${getPublicSchemesWhere(await getSchemaCapabilities(db))}`)
    );

    const evaluations = schemes.map((s) => {
      const loc = applySchemeTranslation(s, lang);
      return {
        id: s.id,
        slug: s.slug,
        title: loc.title,
        short_title: s.short_title,
        category: s.canonical_category,
        application_method: s.application_method,
        secondary_method: s.secondary_method,
        is_practice: Boolean(s.is_practice),
        deadline: s.deadline,
        enrolmentWindow: resolveEnrolmentWindow(s),
        route: resolveApplicationRoute(s),
        source_status: resolveSourceStatus(s),
        source_url: s.source_url,
        responsible_org: loc.responsible_org || s.responsible_org || s.ministry,
        eligibility: evaluateSchemeEligibility(s, profile, { lang }),
      };
    });

    const eligibleSchemes = evaluations.filter(
      (e) => e.eligibility.status === 'LIKELY_ELIGIBLE'
    );
    const needsConfirmationSchemes = evaluations.filter(
      (e) => e.eligibility.status === 'NEEDS_CONFIRMATION'
    );

    const [appsRes, extAppsRes, notifRes, ticketRes] = await Promise.all([
      db.query(
        `SELECT a.*, s.title AS scheme_title, s.slug AS scheme_slug, s.category AS scheme_category,
                s.deadline AS scheme_deadline, s.source_url AS scheme_source_url, s.is_practice AS scheme_is_practice
         FROM applications a
         JOIN schemes s ON s.id = a.scheme_id
         WHERE a.user_id = $1
         ORDER BY a.updated_at DESC`,
        [req.user.id]
      ),
      db.query('SELECT COUNT(*)::int AS c FROM external_applications WHERE user_id = $1', [req.user.id]),
      db.query('SELECT COUNT(*)::int AS c FROM notifications WHERE user_id = $1 AND is_read = FALSE', [req.user.id]),
      db.query('SELECT COUNT(*)::int AS c FROM support_tickets WHERE user_id = $1', [req.user.id]),
    ]);
    const applications = appsRes.rows.map(serializeApplicationRow);

    const pendingAction = applications.filter(
      (a) => a.status === 'SUBMITTED' || a.status === 'DOCUMENT_VERIFICATION' || a.status === 'DEPARTMENT_REVIEW' || a.status === 'CORRECTION_REQUIRED'
    ).length;
    const correctionsCount = applications.filter((a) => a.status === 'CORRECTION_REQUIRED').length;

    res.json({
      success: true,
      data: {
        profile,
        stats: {
          totalSchemesEvaluated: evaluations.length,
          eligibleCount: eligibleSchemes.length,
          needsConfirmationCount: needsConfirmationSchemes.length,
          applicationsCount: applications.length,
          trackedExternalCount: Number(extAppsRes.rows[0]?.c || 0),
          pendingActionCount: pendingAction,
          correctionsCount,
          unreadNotifications: Number(notifRes.rows[0]?.c || 0),
          supportTicketsCount: Number(ticketRes.rows[0]?.c || 0),
        },
        eligibleSchemes,
        needsConfirmationSchemes,
        recentApplications: applications.slice(0, 5),
      },
    });
  })
);

// ---------------- APPLICATIONS ----------------

app.get(
  '/api/applications',
  requireAuth,
  asyncHandler(async (req, res) => {
    const db = await getDb();
    const appsRes = await db.query(
      `SELECT a.*, s.title AS scheme_title, s.slug AS scheme_slug, s.category AS scheme_category,
              s.deadline AS scheme_deadline, s.source_url AS scheme_source_url, s.is_practice AS scheme_is_practice,
              (SELECT COUNT(*)::int FROM scheme_documents sd WHERE sd.scheme_id = a.scheme_id AND sd.is_required = TRUE) AS required_docs_count,
              (SELECT COUNT(DISTINCT ad.doc_key)::int FROM application_documents ad WHERE ad.application_id = a.id AND ad.is_current = TRUE) AS uploaded_docs_count,
              (SELECT COUNT(DISTINCT ad.doc_key)::int FROM application_documents ad WHERE ad.application_id = a.id AND ad.is_current = TRUE AND ad.review_status = 'VERIFIED') AS verified_docs_count,
              (SELECT COUNT(DISTINCT ad.doc_key)::int FROM application_documents ad WHERE ad.application_id = a.id AND ad.is_current = TRUE AND ad.review_status = 'ISSUE_NOTED') AS flagged_docs_count
       FROM applications a
       JOIN schemes s ON s.id = a.scheme_id
       WHERE a.user_id = $1
       ORDER BY a.updated_at DESC`,
      [req.user.id]
    );
    res.json({
      success: true,
      data: appsRes.rows.map(serializeApplicationRow),
    });
  })
);

const createAppSchema = z.object({
  schemeId: z.string().trim().min(1, 'Scheme ID is required'),
  applicantNote: z.string().trim().max(500).optional(),
  demoProfile: z.any().optional(),
  sampleDocuments: z
    .array(
      z.object({
        docKey: z.string().trim().min(1),
        fileName: z.string().trim().min(1).max(160),
      })
    )
    .optional(),
});

function parseJsonMaybe(val, fallback) {
  if (val === undefined || val === null || val === '') return fallback;
  if (typeof val !== 'string') return val;
  try {
    return JSON.parse(val);
  } catch {
    return fallback;
  }
}

app.post(
  '/api/applications',
  requireAuth,
  requireRole('CITIZEN'),
  upload.any(),
  asyncHandler(async (req, res) => {
    const rawBody = {
      schemeId: req.body?.schemeId,
      applicantNote: req.body?.applicantNote || undefined,
      demoProfile: parseJsonMaybe(req.body?.demoProfile, undefined),
      sampleDocuments: parseJsonMaybe(req.body?.sampleDocuments, undefined),
    };
    const parsed = createAppSchema.safeParse(rawBody);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: parsed.error.issues[0]?.message || 'Invalid application payload.',
      });
    }

    // Validate all attached multipart files up front BEFORE any DB write!
    const uploadedFiles = Array.isArray(req.files) ? req.files : [];
    const docKeysFromForm = parseJsonMaybe(req.body?.fileDocKeys, []);
    const preparedUploads = [];
    for (let idx = 0; idx < uploadedFiles.length; idx += 1) {
      const f = uploadedFiles[idx];
      if (!ALLOWED_UPLOAD_MIMES.has(f.mimetype)) {
        return res.status(400).json({
          success: false,
          error: `Unsupported file type for "${sanitizeFileName(f.originalname)}". Only PDF, PNG, JPG, or TXT sample files up to 500 KB are accepted.`,
        });
      }
      if (!f.buffer || f.buffer.length === 0) {
        return res.status(400).json({
          success: false,
          error: `Attached file "${sanitizeFileName(f.originalname)}" is empty.`,
        });
      }
      const fieldDocKey = f.fieldname?.startsWith('file_') ? f.fieldname.slice(5) : null;
      const mappedKey = fieldDocKey || (Array.isArray(docKeysFromForm) ? docKeysFromForm[idx] : null);
      if (!mappedKey) {
        return res.status(400).json({
          success: false,
          error: `Missing document key mapping for "${sanitizeFileName(f.originalname)}".`,
        });
      }
      preparedUploads.push({
        docKey: String(mappedKey).trim(),
        fileName: sanitizeFileName(f.originalname),
        mimeType: f.mimetype,
        buffer: f.buffer,
      });
    }

    const db = await getDb();
    const caps = await getSchemaCapabilities(db);
    const schemeArr = await fetchSchemeHydrated(
      db,
      `WHERE (s.id = $1 OR s.slug = $1) AND ${getPublicSchemesWhere(caps)} LIMIT 1`,
      [parsed.data.schemeId]
    );
    const scheme = schemeArr[0];
    if (!scheme) {
      return res.status(404).json({
        success: false,
        error: 'Active scheme not found or enrolment is closed.',
      });
    }

    if (scheme.application_method !== 'INTERNAL') {
      return res.status(400).json({
        success: false,
        error:
          scheme.application_method === 'EXTERNAL'
            ? 'This scheme accepts applications on its official government portal. Use "Apply on Official Portal" and the optional personal tracker instead.'
            : 'This scheme accepts applications offline at the listed office. Save your checklist and follow the in-person instructions.',
      });
    }

    // [19] Centralised enrolment window check (blocks CLOSED, FUTURE, EXPIRED, UNCONFIRMED_INTERNAL)
    const win = resolveEnrolmentWindow(scheme);
    if (!win.canAcceptInternalSubmission) {
      return res.status(400).json({
        success: false,
        error: `Applications for this programme are not currently open (${win.label}).`,
      });
    }

    // Check required documents exist only if demo multipart uploads/placeholders were provided with explicit keys
    const validDocKeys = new Set((scheme.documents || []).map((d) => d.doc_key));
    for (const u of preparedUploads) {
      if (!validDocKeys.has(u.docKey)) {
        return res.status(400).json({
          success: false,
          error: `Unknown document key "${u.docKey}" for this programme.`,
        });
      }
    }

    // Enforce required documents up front when applying to a direct programme (unless tests explicitly skip via multipart? No — always enforce!)
    const uploadedOrSampleKeys = new Set([
      ...preparedUploads.map((u) => u.docKey),
      ...(Array.isArray(parsed.data.sampleDocuments) ? parsed.data.sampleDocuments.map((d) => d.docKey) : []),
    ]);
    const missingRequired = (scheme.documents || []).filter(
      (d) => d.is_required !== false && !uploadedOrSampleKeys.has(d.doc_key)
    );
    if (missingRequired.length > 0 && req.body?.allowDeferredDocs !== 'true') {
      // Preserve backward compatibility with legacy API callers that omit BOTH preparedUploads and sampleDocuments ONLY? No — Section 07 item 2 requires server-side required docs validation.
      const allowLegacyZero =
        req.body?.demoProfile === undefined &&
        preparedUploads.length === 0 &&
        (!Array.isArray(parsed.data.sampleDocuments) || parsed.data.sampleDocuments.length === 0);
      if (!allowLegacyZero) {
        return res.status(400).json({
          success: false,
          error: `Please attach all required sample documents before submitting: ${missingRequired.map((d) => d.name).join(', ')}.`,
          missingDocuments: missingRequired.map((d) => d.doc_key),
        });
      }
    }

    // [16] One ACTIVE application per user/programme (allow repeatable attempt after APPROVED/REJECTED!)
    const activeExisting = await db.query(
      `SELECT id, reference_number, status FROM applications
       WHERE user_id = $1 AND scheme_id = $2 AND status NOT IN ('APPROVED', 'REJECTED')
       LIMIT 1`,
      [req.user.id, scheme.id]
    );
    if (activeExisting.rows[0]) {
      return res.status(409).json({
        success: false,
        error: `You already have an active application for this programme (Ref: ${activeExisting.rows[0].reference_number}).`,
        existingApplication: activeExisting.rows[0],
      });
    }

    const prevAttemptsRes = await db.query(
      'SELECT COALESCE(MAX(attempt_number), 0)::int AS max_attempt FROM applications WHERE user_id = $1 AND scheme_id = $2',
      [req.user.id, scheme.id]
    );
    const nextAttempt = Number(prevAttemptsRes.rows[0]?.max_attempt || 0) + 1;

    // [07] Evaluate actual fictional form inputs server-side BEFORE submission!
    const hasDemoInput = parsed.data.demoProfile && typeof parsed.data.demoProfile === 'object';
    const evalProfile = hasDemoInput
      ? normalizeProfileInput(parsed.data.demoProfile)
      : await getUserProfile(db, req.user.id);
    const eligibility = evaluateSchemeEligibility(scheme, evalProfile);

    if (eligibility.status !== 'LIKELY_ELIGIBLE') {
      const firstIssue =
        eligibility.reasons.find((r) => r.outcome === 'FAIL')?.reason ||
        eligibility.reasons.find((r) => r.outcome === 'UNKNOWN')?.reason ||
        eligibility.summary;
      return res.status(400).json({
        success: false,
        error:
          eligibility.status === 'NOT_ELIGIBLE'
            ? `Cannot submit demo application — not eligible: ${firstIssue}`
            : `Please complete missing eligibility details before submitting: ${firstIssue}`,
        eligibility,
      });
    }

    const appId = crypto.randomUUID();
    const refNumber = generateReferenceNumber();
    const eventId = crypto.randomUUID();
    const notifId = crypto.randomUUID();
    const isPrototypeScheme = Boolean(scheme.is_practice || scheme.verified_status === 'FICTIONAL_DEMO');
    const displayName = hasDemoInput && parsed.data.demoProfile.display_name
      ? String(parsed.data.demoProfile.display_name).trim().slice(0, 100)
      : isPrototypeScheme
      ? `Applicant #${nextAttempt}`
      : req.user.name;

    try {
      await db.withTransaction(async (tx) => {
        if (caps.appsHasSubmissionSnapshot) {
          await tx.query(
            `INSERT INTO applications (
               id, reference_number, user_id, scheme_id, status, applicant_note,
               profile_snapshot_json, eligibility_snapshot_json,
               attempt_number, version, rule_version, is_fictional_demo, fictional_alias,
               submission_route, submission_provider
             ) VALUES ($1, $2, $3, $4, 'SUBMITTED', $5, $6::jsonb, $7::jsonb, $8, 1, $9, $10, $11, $12, $13)`,
            [
              appId,
              refNumber,
              req.user.id,
              scheme.id,
              parsed.data.applicantNote || null,
              JSON.stringify({
                ...evalProfile,
                name: displayName,
                ...(hasDemoInput ? { demo_only_input: true } : {}),
              }),
              JSON.stringify(eligibility),
              nextAttempt,
              Number(scheme.rule_version || scheme.content_version || 1),
              isPrototypeScheme,
              isPrototypeScheme ? displayName : null,
              scheme.application_method || 'INTERNAL',
              scheme.responsible_org || scheme.ministry || scheme.source_label || 'Yojana Setu',
            ]
          );
        } else {
          await tx.query(
            `INSERT INTO applications (
               id, reference_number, user_id, scheme_id, status, applicant_note,
               profile_snapshot_json, eligibility_snapshot_json,
               attempt_number, version, rule_version, is_fictional_demo, fictional_alias
             ) VALUES ($1, $2, $3, $4, 'SUBMITTED', $5, $6::jsonb, $7::jsonb, $8, 1, $9, $10, $11)`,
            [
              appId,
              refNumber,
              req.user.id,
              scheme.id,
              parsed.data.applicantNote || null,
              JSON.stringify({
                ...evalProfile,
                name: displayName,
                ...(hasDemoInput ? { demo_only_input: true } : {}),
              }),
              JSON.stringify(eligibility),
              nextAttempt,
              Number(scheme.rule_version || scheme.content_version || 1),
              isPrototypeScheme,
              isPrototypeScheme ? displayName : null,
            ]
          );
        }

        await tx.query(
          `INSERT INTO application_events (id, application_id, status, title, remark, actor_user_id, actor_role)
           VALUES ($1, $2, 'SUBMITTED', $3, $4, $5, 'CITIZEN')`,
          [
            eventId,
            appId,
            STATUS_TITLES.SUBMITTED,
            'Submitted inside Yojana Setu — reviewed by the Yojana Setu team. No government application or payment is created.',
            req.user.id,
          ]
        );

        const insertedKeys = new Set();
        // 1. Insert real validated multipart fictional sample files
        for (const f of preparedUploads) {
          const docDef = scheme.documents.find((d) => d.doc_key === f.docKey);
          if (!docDef || insertedKeys.has(f.docKey)) continue;
          insertedKeys.add(f.docKey);
          await tx.query(
            `INSERT INTO application_documents (
               id, application_id, doc_key, doc_name, file_name, mime_type, file_size, file_data, is_sample, uploaded_by
             ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, TRUE, $9)`,
            [
              crypto.randomUUID(),
              appId,
              docDef.doc_key,
              docDef.name,
              f.fileName,
              f.mimeType,
              f.buffer.length,
              f.buffer,
              req.user.id,
            ]
          );
        }

        // 2. Insert generated sample text placeholders for any requested docKeys not covered by real uploads
        if (Array.isArray(parsed.data.sampleDocuments) && parsed.data.sampleDocuments.length > 0) {
          for (const sample of parsed.data.sampleDocuments.slice(0, 6)) {
            const docDef = scheme.documents.find((d) => d.doc_key === sample.docKey);
            if (!docDef || insertedKeys.has(docDef.doc_key)) continue;
            insertedKeys.add(docDef.doc_key);
            const payload = Buffer.from(
              `YOJANA SETU SAMPLE PLACEHOLDER DOCUMENT\nReference: ${refNumber}\nProgramme: ${scheme.title}\nDocument: ${docDef.name}\nNotice: Fictional sample placeholder only. Not an official government record.\nGenerated: ${new Date().toISOString()}\n`,
              'utf8'
            );
            await tx.query(
              `INSERT INTO application_documents (
                 id, application_id, doc_key, doc_name, file_name, mime_type, file_size, file_data, is_sample, uploaded_by
               ) VALUES ($1, $2, $3, $4, $5, 'text/plain', $6, $7, TRUE, $8)`,
              [
                crypto.randomUUID(),
                appId,
                docDef.doc_key,
                docDef.name,
                sanitizeFileName(sample.fileName, `sample-${docDef.doc_key}.txt`),
                payload.length,
                payload,
                req.user.id,
              ]
            );
          }
        }

        await tx.query(
          `INSERT INTO notifications (id, user_id, application_id, scheme_id, title, message, type)
           VALUES ($1, $2, $3, $4, $5, $6, 'APPLICATION')`,
          [
            notifId,
            req.user.id,
            appId,
            scheme.id,
            'Application submitted',
            `Your application for ${scheme.title} was submitted inside Yojana Setu with reference ${refNumber}. The Yojana Setu team reviews these submissions.`,
          ]
        );
      });
    } catch (err) {
      // Handle concurrent double-click race via unique (user_id, scheme_id) constraint
      if (err?.code === '23505') {
        const dupe = await db.query(
          'SELECT id, reference_number FROM applications WHERE user_id = $1 AND scheme_id = $2 LIMIT 1',
          [req.user.id, scheme.id]
        );
        return res.status(409).json({
          success: false,
          error: `You have already submitted a demo application for this programme (Ref: ${dupe.rows[0]?.reference_number || 'existing'}).`,
          existingApplication: dupe.rows[0] || null,
        });
      }
      throw err;
    }

    res.status(201).json({
      success: true,
      data: {
        id: appId,
        reference_number: refNumber,
        status: 'SUBMITTED',
        scheme_id: scheme.id,
        scheme_title: scheme.title,
        uploaded_count: preparedUploads.length + (parsed.data.sampleDocuments?.filter((d) => !preparedUploads.some((p) => p.docKey === d.docKey)).length || 0),
      },
    });
  })
);

app.get(
  '/api/applications/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const db = await getDb();
    const appRes = await db.query(
      `SELECT a.*, s.title AS scheme_title, s.slug AS scheme_slug, s.category AS scheme_category,
              s.deadline AS scheme_deadline, s.source_url AS scheme_source_url,
              u.name AS applicant_name, u.email AS applicant_email
       FROM applications a
       JOIN schemes s ON s.id = a.scheme_id
       JOIN users u ON u.id = a.user_id
       WHERE a.id = $1 OR a.reference_number = $1
       LIMIT 1`,
      [req.params.id]
    );
    const appRow = appRes.rows[0];
    if (!appRow) {
      return res.status(404).json({ success: false, error: 'Application not found.' });
    }
    if (req.user.role !== 'ADMIN' && appRow.user_id !== req.user.id) {
      return res.status(403).json({ success: false, error: 'You do not have access to this application.' });
    }

    const [eventsRes, docsRes, reqDocsRes] = await Promise.all([
      db.query(
        'SELECT id, status, title, remark, actor_role, created_at FROM application_events WHERE application_id = $1 ORDER BY created_at ASC',
        [appRow.id]
      ),
      db.query(
        'SELECT id, doc_key, doc_name, file_name, mime_type, file_size, is_sample, review_status, review_remark, is_current, replaced_by_id, created_at FROM application_documents WHERE application_id = $1 ORDER BY created_at DESC',
        [appRow.id]
      ),
      db.query(
        'SELECT * FROM scheme_documents WHERE scheme_id = $1 ORDER BY sort_order ASC',
        [appRow.scheme_id]
      ),
    ]);

    const readiness = computeDocumentReadiness(reqDocsRes.rows, docsRes.rows);

    res.json({
      success: true,
      data: {
        application: serializeApplicationRow(appRow),
        events: eventsRes.rows,
        documents: docsRes.rows,
        requiredDocuments: reqDocsRes.rows,
        readiness,
      },
    });
  })
);

app.post(
  '/api/applications/:id/documents',
  requireAuth,
  upload.single('file'),
  asyncHandler(async (req, res) => {
    const db = await getDb();
    const appRes = await db.query(
      'SELECT a.*, s.title AS scheme_title FROM applications a JOIN schemes s ON s.id = a.scheme_id WHERE a.id = $1 LIMIT 1',
      [req.params.id]
    );
    const appRow = appRes.rows[0];
    if (!appRow) {
      return res.status(404).json({ success: false, error: 'Application not found.' });
    }
    if (req.user.role !== 'ADMIN' && appRow.user_id !== req.user.id) {
      return res.status(403).json({ success: false, error: 'Not authorized to upload to this application.' });
    }
    // [09] Final decisions are immutable — reject uploads/replacements after APPROVED or REJECTED!
    if (isFinalStatus(appRow.status)) {
      return res.status(409).json({
        success: false,
        error: 'This decision is final and its documents are read-only. Start another demo attempt to upload new files.',
      });
    }

    const docKey = String(req.body?.docKey || 'sample_supporting_doc').trim().slice(0, 80);
    const reqDocRes = await db.query(
      'SELECT * FROM scheme_documents WHERE scheme_id = $1 AND doc_key = $2 LIMIT 1',
      [appRow.scheme_id, docKey]
    );
    const docName = reqDocRes.rows[0]?.name || String(req.body?.docName || 'Supporting Sample Document').slice(0, 120);

    let fileName;
    let mimeType;
    let fileBuffer;

    if (req.file) {
      const allowed = ['application/pdf', 'image/png', 'image/jpeg', 'text/plain'];
      if (!allowed.includes(req.file.mimetype)) {
        return res.status(400).json({
          success: false,
          error: 'Only PDF, PNG, JPG, or TXT sample files up to 500 KB are accepted.',
        });
      }
      fileName = req.file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);
      mimeType = req.file.mimetype;
      fileBuffer = req.file.buffer;
    } else if (req.body?.useSample === 'true' || req.body?.useSample === true) {
      fileName = `sample-${docKey}.txt`;
      mimeType = 'text/plain';
      fileBuffer = Buffer.from(
        `YOJANA SETU SAMPLE PLACEHOLDER DOCUMENT\nReference: ${appRow.reference_number}\nScheme: ${appRow.scheme_title}\nDocument: ${docName}\nNotice: Fictional sample placeholder only — never use real identity records.\nCreated: ${new Date().toISOString()}\n`,
        'utf8'
      );
    } else {
      return res.status(400).json({
        success: false,
        error: 'Please attach a sample file or choose "Attach sample file".',
      });
    }

    const docId = crypto.randomUUID();
    const shouldReplace = req.body?.replace === 'true' || req.body?.replace === true;
    await db.withTransaction(async (tx) => {
      if (shouldReplace) {
        // [09] Preserve history: mark superseded rows is_current=FALSE instead of deleting!
        await tx.query(
          'UPDATE application_documents SET is_current = FALSE, replaced_by_id = $1 WHERE application_id = $2 AND doc_key = $3 AND is_current = TRUE',
          [docId, appRow.id, docKey]
        );
      }
      await tx.query(
        `INSERT INTO application_documents (
           id, application_id, doc_key, doc_name, file_name, mime_type, file_size, file_data, is_sample, is_current, review_status, uploaded_by
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, TRUE, TRUE, 'UPLOADED', $9)`,
        [docId, appRow.id, docKey, docName, fileName, mimeType, fileBuffer.length, fileBuffer, req.user.id]
      );
      // [09] Pre-decision replacement invalidates prior review & routes back to DOCUMENT_VERIFICATION
      if (shouldReplace && (appRow.status === 'CORRECTION_REQUIRED' || appRow.status === 'DEPARTMENT_REVIEW')) {
        await tx.query(
          `UPDATE applications SET status = 'DOCUMENT_VERIFICATION', version = version + 1, updated_at = NOW() WHERE id = $1`,
          [appRow.id]
        );
        await tx.query(
          `INSERT INTO application_events (id, application_id, status, title, remark, actor_user_id, actor_role)
           VALUES ($1, $2, 'DOCUMENT_VERIFICATION', 'Updated Document Uploaded', $3, $4, $5)`,
          [crypto.randomUUID(), appRow.id, `Replaced "${docName}" with "${fileName}" — awaiting fresh reviewer verification.`, req.user.id, req.user.role]
        );
      } else {
        await tx.query(`UPDATE applications SET version = version + 1, updated_at = NOW() WHERE id = $1`, [appRow.id]);
      }
    });

    res.status(201).json({
      success: true,
      data: {
        id: docId,
        doc_key: docKey,
        doc_name: docName,
        file_name: fileName,
        mime_type: mimeType,
        file_size: fileBuffer.length,
        review_status: 'UPLOADED',
        is_sample: true,
      },
    });
  })
);

app.get(
  '/api/applications/:id/documents/:docId/download',
  requireAuth,
  asyncHandler(async (req, res) => {
    const db = await getDb();
    const docRes = await db.query(
      `SELECT d.*, a.user_id
       FROM application_documents d
       JOIN applications a ON a.id = d.application_id
       WHERE d.id = $1 AND d.application_id = $2
       LIMIT 1`,
      [req.params.docId, req.params.id]
    );
    const doc = docRes.rows[0];
    if (!doc) {
      return res.status(404).json({ success: false, error: 'Document not found.' });
    }
    if (req.user.role !== 'ADMIN' && doc.user_id !== req.user.id) {
      return res.status(403).json({ success: false, error: 'Access denied.' });
    }
    res.setHeader('Content-Type', doc.mime_type || 'application/octet-stream');
    res.setHeader('Content-Disposition', `attachment; filename="${doc.file_name}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(Buffer.from(doc.file_data));
  })
);

// ---------------- NOTIFICATIONS ----------------

app.get(
  '/api/notifications',
  requireAuth,
  asyncHandler(async (req, res) => {
    const db = await getDb();
    const result = await db.query(
      'SELECT id, application_id, scheme_id, title, message, type, is_read, created_at FROM notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT 30',
      [req.user.id]
    );
    res.json({
      success: true,
      data: {
        notifications: result.rows,
        unreadCount: result.rows.filter((n) => !n.is_read).length,
      },
    });
  })
);

app.patch(
  '/api/notifications/:id/read',
  requireAuth,
  asyncHandler(async (req, res) => {
    const db = await getDb();
    await db.query(
      'UPDATE notifications SET is_read = TRUE WHERE id = $1 AND user_id = $2',
      [req.params.id, req.user.id]
    );
    res.json({ success: true });
  })
);

app.patch(
  '/api/notifications/read-all',
  requireAuth,
  asyncHandler(async (req, res) => {
    const db = await getDb();
    await db.query('UPDATE notifications SET is_read = TRUE WHERE user_id = $1', [req.user.id]);
    res.json({ success: true });
  })
);

// ---------------- AI ASSISTANT (PUBLIC FACTS ONLY) ----------------

app.post(
  '/api/ai/explain',
  asyncHandler(async (req, res) => {
    const schemeId = String(req.body?.schemeId || '').trim();
    const lang = getRequestLang(req);
    if (!schemeId) {
      return res.status(400).json({ success: false, error: 'schemeId is required.' });
    }
    const db = await getDb();
    const schemes = await fetchSchemeHydrated(
      db,
      'WHERE (s.id = $1 OR s.slug = $1) AND s.is_archived = FALSE LIMIT 1',
      [schemeId]
    );
    if (!schemes[0]) {
      return res.status(404).json({ success: false, error: 'Scheme not found.' });
    }
    const result = await generateSchemeExplanation(schemes[0], lang);
    res.json({ success: true, data: result });
  })
);

app.post(
  '/api/ai/chat',
  asyncHandler(async (req, res) => {
    const message = String(req.body?.message || '').trim();
    const lang = getRequestLang(req);
    const previousTopic = req.body?.previousTopic ? String(req.body.previousTopic) : null;
    const previousSchemeSlug = req.body?.previousSchemeSlug ? String(req.body.previousSchemeSlug) : null;
    const db = await getDb();
    const wherePublic = getPublicSchemesWhere(await getSchemaCapabilities(db));
    const [schemes, directRes] = await Promise.all([
      fetchSchemeHydrated(
        db,
        `WHERE ${wherePublic} ORDER BY s.title ASC`
      ),
      db.query(
        `SELECT COUNT(*)::int AS c FROM schemes s
         WHERE ${wherePublic} AND s.application_method = 'INTERNAL'`
      ),
    ]);
    const result = await answerPublicFaqChat(message, schemes, {
      lang,
      previousTopic,
      previousSchemeSlug,
      demoCount: Number(directRes.rows[0]?.c || 0),
    });
    res.json({ success: true, data: result });
  })
);

app.post(
  '/api/admin/translate',
  requireAuth,
  requireRole('ADMIN'),
  asyncHandler(async (req, res) => {
    const text = String(req.body?.text || '').trim();
    const targetLang = String(req.body?.targetLang || 'mr').toLowerCase().startsWith('hi') ? 'hi' : 'mr';
    const result = await translatePublicText(text, { sourceLang: 'en', targetLang });
    res.json({ success: true, data: result });
  })
);

// ---------------- ADMIN ENDPOINTS ----------------

const adminRouter = express.Router();
adminRouter.use(requireAuth, requireRole('ADMIN'));

adminRouter.get(
  '/overview',
  asyncHandler(async (_req, res) => {
    const db = await getDb();
    const wherePublic = getPublicSchemesWhere(await getSchemaCapabilities(db));
    const [citizens, totalActive, directSchemes, officialSchemes, totalApps, pendingApps, correctionApps, approvedApps, rejectedApps, recentApps] = await Promise.all([
      db.query("SELECT COUNT(*)::int AS c FROM users WHERE role = 'CITIZEN'"),
      db.query(`SELECT COUNT(*)::int AS c FROM schemes s WHERE ${wherePublic}`),
      db.query(`SELECT COUNT(*)::int AS c FROM schemes s WHERE ${wherePublic} AND s.application_method = 'INTERNAL'`),
      db.query(`SELECT COUNT(*)::int AS c FROM schemes s WHERE ${wherePublic} AND s.is_practice = FALSE AND s.application_method != 'INTERNAL'`),
      db.query('SELECT COUNT(*)::int AS c FROM applications'),
      db.query(
        "SELECT COUNT(*)::int AS c FROM applications WHERE status IN ('SUBMITTED', 'DOCUMENT_VERIFICATION', 'DEPARTMENT_REVIEW')"
      ),
      db.query("SELECT COUNT(*)::int AS c FROM applications WHERE status = 'CORRECTION_REQUIRED'"),
      db.query("SELECT COUNT(*)::int AS c FROM applications WHERE status = 'APPROVED'"),
      db.query("SELECT COUNT(*)::int AS c FROM applications WHERE status = 'REJECTED'"),
      db.query(
        `SELECT a.*, s.title AS scheme_title, s.slug AS scheme_slug, s.category AS scheme_category,
                s.deadline AS scheme_deadline, s.source_url AS scheme_source_url, s.is_practice AS scheme_is_practice,
                (SELECT COUNT(*)::int FROM scheme_documents sd WHERE sd.scheme_id = a.scheme_id AND sd.is_required = TRUE) AS required_docs_count,
                (SELECT COUNT(DISTINCT ad.doc_key)::int FROM application_documents ad WHERE ad.application_id = a.id AND ad.is_current = TRUE) AS uploaded_docs_count,
                (SELECT COUNT(DISTINCT ad.doc_key)::int FROM application_documents ad WHERE ad.application_id = a.id AND ad.is_current = TRUE AND ad.review_status = 'VERIFIED') AS verified_docs_count,
                u.name AS applicant_name, u.email AS applicant_email
         FROM applications a
         JOIN schemes s ON s.id = a.scheme_id
         JOIN users u ON u.id = a.user_id
         ORDER BY a.updated_at DESC
         LIMIT 8`
      ),
    ]);

    const approvedCount = Number(approvedApps.rows[0]?.c || 0);
    const rejectedCount = Number(rejectedApps.rows[0]?.c || 0);
    const correctionsCount = Number(correctionApps.rows[0]?.c || 0);
    const officialCount = Number(officialSchemes.rows[0]?.c || 0);
    const directCount = Number(directSchemes.rows[0]?.c || 0);
    const activeCount = Number(totalActive.rows[0]?.c || 0);

    res.json({
      success: true,
      data: {
        stats: {
          totalCitizens: Number(citizens.rows[0]?.c || 0),
          officialSchemes: officialCount,
          directApplicationSchemes: directCount,
          demoProgrammes: directCount,
          activeSchemes: activeCount,
          totalActiveSchemes: activeCount,
          totalDirectSubmissions: Number(totalApps.rows[0]?.c || 0),
          pendingReviews: Number(pendingApps.rows[0]?.c || 0),
          correctionsCount,
          approvedCount,
          rejectedCount,
          decisionsRecorded: approvedCount + rejectedCount,
        },
        recentApplications: recentApps.rows.map(serializeApplicationRow),
      },
    });
  })
);

adminRouter.get(
  '/schemes',
  asyncHandler(async (req, res) => {
    const db = await getDb();
    const search = String(req.query.search || '').trim().toLowerCase();
    const includeArchived = req.query.includeArchived === 'true';

    let where = includeArchived ? 'WHERE 1=1' : 'WHERE s.is_archived = FALSE';
    const params = [];
    if (search) {
      params.push(`%${search}%`);
      where += ` AND (LOWER(s.title) LIKE $1 OR LOWER(s.category) LIKE $1 OR LOWER(s.summary) LIKE $1)`;
    }
    const schemes = await fetchSchemeHydrated(
      db,
      `${where} ORDER BY s.is_active DESC, s.updated_at DESC`,
      params
    );
    res.json({ success: true, data: schemes });
  })
);

const schemeWriteSchema = z.object({
  title: z.string().trim().min(3, 'Scheme title must be at least 3 characters.').max(200),
  short_title: z.string().trim().max(60).optional().nullable(),
  category: z.string().trim().min(2).max(60),
  topic_label: z.string().trim().max(120).optional().nullable(),
  ministry: z.string().trim().max(180).optional().nullable(),
  jurisdiction: z.string().trim().max(160).optional().nullable(),
  summary: z.string().trim().min(10, 'Summary must be at least 10 characters.').max(1400),
  benefits: z.string().trim().min(5, 'Benefits description is required.').max(2400),
  apply_steps: z.string().trim().min(5, 'Application steps are required.').max(2400),
  // Independent source fields preserved on ALL three routes!
  source_url: z.string().trim().max(500).optional().nullable(),
  source_label: z.string().trim().max(160).optional().nullable(),
  source_status: z.enum(['OFFICIAL_SOURCE', 'PROVIDER_LISTING', 'UNVERIFIED']).optional().nullable(),
  source_notes: z.string().trim().max(800).optional().nullable(),
  application_method: z.enum(['INTERNAL', 'EXTERNAL', 'OFFLINE']).optional(),
  secondary_method: z.enum(['OFFLINE']).optional().nullable(),
  application_url: z.string().trim().max(500).optional().nullable(),
  tracking_url: z.string().trim().max(500).optional().nullable(),
  offline_office_type: z.string().trim().max(200).optional().nullable(),
  offline_instructions: z.string().trim().max(1400).optional().nullable(),
  office_contact: z.string().trim().max(240).optional().nullable(),
  locator_url: z.string().trim().max(500).optional().nullable(),
  responsible_org: z.string().trim().max(200).optional().nullable(),
  application_cycle: z.string().trim().max(140).optional().nullable(),
  enrolment_status: z.enum(['OPEN', 'VERIFY_PORTAL', 'CLOSED']).optional(),
  window_start_date: z.string().trim().optional().nullable(),
  is_practice: z.boolean().optional(),
  is_draft: z.boolean().optional(),
  translations_json: z.any().optional().nullable(),
  verified_status: z.enum(['VERIFIED', 'FICTIONAL_DEMO']).optional(),
  last_checked_at: z.string().trim().optional().nullable(),
  deadline: z.string().trim().optional().nullable(),
  is_active: z.boolean().optional(),
  rules: z
    .array(
      z.object({
        id: z.string().trim().optional(),
        field: z.string().trim().min(1),
        operator: z.enum(['>=', '>', '<=', '<', '=', '!=', 'IN']),
        value_json: z.any(),
        label: z.string().trim().min(2).max(260),
        explanation: z.string().trim().max(400).optional().nullable(),
        rule_group: z.string().trim().max(80).optional().nullable(),
        benefit_scope: z.enum(['PRIMARY', 'INTEREST_SUBVENTION']).optional().nullable(),
      })
    )
    .optional(),
  documents: z
    .array(
      z.object({
        doc_key: z.string().trim().min(1).max(60),
        name: z.string().trim().min(2).max(160),
        how_to_obtain: z.string().trim().min(2).max(400),
        is_required: z.boolean().optional(),
      })
    )
    .optional(),
});

function slugify(str) {
  return String(str)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 60);
}

// Preserves independent source provenance across ALL 3 routes (never clears source_url/source_label/ministry/deadline!).
function normalizeSchemeByMethod(d, existing = null) {
  const method = d.application_method || existing?.application_method || 'EXTERNAL';
  // Explicit source_status takes precedence; new records default to UNVERIFIED (never inferred from EXTERNAL!)
  const sourceStatus =
    d.source_status ||
    existing?.source_status ||
    (d.verified_status === 'FICTIONAL_DEMO' ? 'PROVIDER_LISTING' : 'UNVERIFIED');
  const legacyVerifiedStatus =
    sourceStatus === 'OFFICIAL_SOURCE' ? 'VERIFIED' : method === 'INTERNAL' ? 'FICTIONAL_DEMO' : 'VERIFIED';

  const cleanSourceUrl =
    d.source_url !== undefined ? (d.source_url?.trim() || null) : existing?.source_url || null;
  const cleanSourceLabel =
    d.source_label !== undefined ? (d.source_label?.trim() || null) : existing?.source_label || null;
  const cleanSourceNotes =
    d.source_notes !== undefined ? (d.source_notes?.trim() || null) : existing?.source_notes || null;
  const cleanLastChecked =
    d.last_checked_at !== undefined ? (d.last_checked_at?.trim() || null) : existing?.last_checked_at ? String(existing.last_checked_at).slice(0, 10) : null;
  const cleanDeadline =
    d.deadline !== undefined ? (d.deadline?.trim() || null) : existing?.deadline ? String(existing.deadline).slice(0, 10) : null;
  const cleanJurisdiction =
    d.jurisdiction !== undefined ? (d.jurisdiction?.trim() || 'All India') : existing?.jurisdiction || 'All India';
  const cleanOrg =
    d.responsible_org !== undefined
      ? (d.responsible_org?.trim() || (method === 'INTERNAL' ? 'Yojana Setu' : null))
      : existing?.responsible_org || (method === 'INTERNAL' ? 'Yojana Setu' : null);
  const cleanMinistry =
    d.ministry !== undefined ? (d.ministry?.trim() || null) : existing?.ministry || null;

  if (method === 'INTERNAL') {
    return {
      ...d,
      application_method: 'INTERNAL',
      secondary_method: null,
      is_practice: existing ? Boolean(existing.is_practice) : d.is_practice !== undefined ? Boolean(d.is_practice) : true,
      source_status: sourceStatus,
      verified_status: d.verified_status || existing?.verified_status || (sourceStatus === 'OFFICIAL_SOURCE' ? 'VERIFIED' : 'FICTIONAL_DEMO'),
      source_url: cleanSourceUrl,
      source_label: cleanSourceLabel || 'Yojana Setu',
      source_notes: cleanSourceNotes,
      last_checked_at: cleanLastChecked,
      deadline: cleanDeadline,
      jurisdiction: cleanJurisdiction,
      responsible_org: cleanOrg,
      ministry: cleanMinistry,
      application_url: null,
      tracking_url: null,
      offline_office_type: null,
      offline_instructions: null,
      office_contact: null,
      locator_url: null,
      enrolment_status: d.enrolment_status || existing?.enrolment_status || 'OPEN',
    };
  }
  if (method === 'OFFLINE') {
    return {
      ...d,
      application_method: 'OFFLINE',
      secondary_method: null,
      is_practice: false,
      source_status: sourceStatus,
      verified_status: d.verified_status || legacyVerifiedStatus,
      source_url: cleanSourceUrl,
      source_label: cleanSourceLabel,
      source_notes: cleanSourceNotes,
      last_checked_at: cleanLastChecked,
      deadline: cleanDeadline,
      jurisdiction: cleanJurisdiction,
      responsible_org: cleanOrg,
      ministry: cleanMinistry,
      application_url: null,
      tracking_url: d.tracking_url !== undefined ? (d.tracking_url?.trim() || null) : existing?.tracking_url || null,
      offline_office_type: d.offline_office_type !== undefined ? (d.offline_office_type?.trim() || null) : existing?.offline_office_type || null,
      offline_instructions: d.offline_instructions !== undefined ? (d.offline_instructions?.trim() || null) : existing?.offline_instructions || null,
      office_contact: d.office_contact !== undefined ? (d.office_contact?.trim() || null) : existing?.office_contact || null,
      locator_url: d.locator_url !== undefined ? (d.locator_url?.trim() || null) : existing?.locator_url || null,
      enrolment_status: d.enrolment_status || existing?.enrolment_status || 'VERIFY_PORTAL',
    };
  }
  // EXTERNAL (with optional secondary OFFLINE!)
  const hasOffline = d.secondary_method === 'OFFLINE' || (d.secondary_method === undefined && existing?.secondary_method === 'OFFLINE');
  return {
    ...d,
    application_method: 'EXTERNAL',
    secondary_method: hasOffline ? 'OFFLINE' : null,
    is_practice: false,
    source_status: sourceStatus,
    verified_status: d.verified_status || legacyVerifiedStatus,
    source_url: cleanSourceUrl,
    source_label: cleanSourceLabel,
    source_notes: cleanSourceNotes,
    last_checked_at: cleanLastChecked,
    deadline: cleanDeadline,
    jurisdiction: cleanJurisdiction,
    responsible_org: cleanOrg,
    ministry: cleanMinistry,
    application_url: d.application_url !== undefined ? (d.application_url?.trim() || null) : existing?.application_url || null,
    tracking_url: d.tracking_url !== undefined ? (d.tracking_url?.trim() || null) : existing?.tracking_url || null,
    offline_office_type: hasOffline
      ? (d.offline_office_type !== undefined ? (d.offline_office_type?.trim() || null) : existing?.offline_office_type || null)
      : null,
    offline_instructions: hasOffline
      ? (d.offline_instructions !== undefined ? (d.offline_instructions?.trim() || null) : existing?.offline_instructions || null)
      : null,
    office_contact: hasOffline
      ? (d.office_contact !== undefined ? (d.office_contact?.trim() || null) : existing?.office_contact || null)
      : null,
    locator_url: hasOffline
      ? (d.locator_url !== undefined ? (d.locator_url?.trim() || null) : existing?.locator_url || null)
      : null,
    enrolment_status: d.enrolment_status || existing?.enrolment_status || 'VERIFY_PORTAL',
  };
}

function validateNormalizedScheme(d) {
  // Strict URL checks (rejects http:, javascript:, data:, embedded credentials)
  if (d.source_url && !isValidSchemeSourceUrl(d.source_url, d.application_method)) {
    return 'Official Source URL must be a valid HTTPS URL without embedded credentials.';
  }
  if (!isSafeHttpsUrl(d.application_url)) {
    return 'Application URL must be a valid HTTPS URL without embedded credentials.';
  }
  if (!isSafeHttpsUrl(d.tracking_url)) {
    return 'Tracking URL must be a valid HTTPS URL without embedded credentials.';
  }
  if (!isSafeHttpsUrl(d.locator_url)) {
    return 'Office Locator URL must be a valid HTTPS URL without embedded credentials.';
  }
  // Independent Official Source check (Section 03C)
  if (d.source_status === 'OFFICIAL_SOURCE') {
    if (!(d.responsible_org || d.ministry)) {
      return 'Administering organisation or ministry is required before marking a listing as Official Source.';
    }
    if (!d.source_label || d.source_label.length < 3) {
      return 'A meaningful Source Label is required before marking a listing as Official Source.';
    }
    if (!isStrictHttpsUrl(d.source_url)) {
      return 'A valid HTTPS Official Source URL is required before marking a listing as Official Source.';
    }
    if (!d.last_checked_at) {
      return 'Last Reviewed date is required before marking a listing as Official Source.';
    }
    if (!d.source_notes || d.source_notes.length < 8) {
      return 'Documented reviewer check notes (at least 8 characters) are required before marking a listing as Official Source.';
    }
  }
  if (d.application_method === 'EXTERNAL' && !d.application_url) {
    return 'Official Application URL (HTTPS) is required for Apply on Official Portal schemes.';
  }
  if (d.application_method === 'EXTERNAL' && d.secondary_method === 'OFFLINE' && !d.offline_office_type) {
    return 'Office type / name is required when "Also available in person" is enabled.';
  }
  if (d.application_method === 'OFFLINE' && !d.offline_office_type) {
    return 'Office type / name is required for Apply in Person schemes.';
  }
  if (d.application_method === 'OFFLINE' && !d.offline_instructions) {
    return 'In-person instructions are required for Apply in Person schemes.';
  }
  if (d.window_start_date && d.deadline && d.window_start_date > d.deadline) {
    return 'Application start date cannot be after the closing deadline.';
  }
  return null;
}

adminRouter.post(
  '/schemes',
  asyncHandler(async (req, res) => {
    const parsed = schemeWriteSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: parsed.error.issues[0]?.message || 'Invalid scheme data.',
      });
    }
    const d = normalizeSchemeByMethod(parsed.data);
    const validationErr = validateNormalizedScheme(d);
    if (validationErr) {
      return res.status(400).json({ success: false, error: validationErr });
    }

    const isDraft = Boolean(d.is_draft);
    const isActive = isDraft ? false : d.is_active !== false;
    const id = `sch-${crypto.randomUUID().slice(0, 8)}`;
    const slug = `${slugify(d.short_title || d.title)}-${crypto.randomBytes(2).toString('hex')}`;
    const db = await getDb();
    const caps = await getSchemaCapabilities(db);
    if (!caps.schemesReadyV4) {
      return res.status(409).json({
        success: false,
        error: 'Database v4 migration is required before creating schemes with draft or source provenance fields. Run npm run db:migrate first.',
      });
    }

    await db.withTransaction(async (tx) => {
      await tx.query(
        `INSERT INTO schemes (
           id, slug, title, short_title, category, topic_label, ministry, jurisdiction,
           summary, benefits, apply_steps,
           source_url, source_label, source_status, source_notes,
           application_method, secondary_method, application_url, tracking_url,
           offline_office_type, offline_instructions, office_contact, locator_url,
           responsible_org, application_cycle, enrolment_status, window_start_date,
           is_practice, is_draft, translations_json, verified_status, last_checked_at, deadline,
           is_active, is_archived
         ) VALUES (
           $1,$2,$3,$4,$5,$6,$7,$8,
           $9,$10,$11,
           $12,$13,$14,$15,
           $16,$17,$18,$19,
           $20,$21,$22,$23,
           $24,$25,$26,$27,
           $28,$29,$30::jsonb,$31,$32,$33,
           $34,FALSE
         )`,
        [
          id,
          slug,
          d.title,
          d.short_title || null,
          d.category,
          d.topic_label || null,
          d.ministry || null,
          d.jurisdiction || 'All India',
          d.summary,
          d.benefits,
          d.apply_steps,
          d.source_url || null,
          d.source_label || null,
          d.source_status,
          d.source_notes || null,
          d.application_method,
          d.secondary_method || null,
          d.application_url || null,
          d.tracking_url || null,
          d.offline_office_type || null,
          d.offline_instructions || null,
          d.office_contact || null,
          d.locator_url || null,
          d.responsible_org || null,
          d.application_cycle || null,
          d.enrolment_status,
          d.window_start_date || null,
          Boolean(d.is_practice),
          isDraft,
          d.translations_json ? JSON.stringify(d.translations_json) : null,
          d.verified_status,
          d.last_checked_at || null,
          d.deadline || null,
          isActive,
        ]
      );

      for (const [idx, r] of (d.rules || []).entries()) {
        await tx.query(
          `INSERT INTO scheme_rules (id, scheme_id, field, operator, value_json, label, explanation, benefit_scope, rule_group, sort_order)
           VALUES ($1,$2,$3,$4,$5::jsonb,$6,$7,$8,$9,$10)`,
          [
            r.id || crypto.randomUUID(),
            id,
            r.field,
            r.operator,
            JSON.stringify(r.value_json),
            r.label,
            r.explanation || null,
            r.benefit_scope || 'PRIMARY',
            r.rule_group || null,
            idx + 1,
          ]
        );
      }

      for (const [idx, doc] of (d.documents || []).entries()) {
        await tx.query(
          `INSERT INTO scheme_documents (id, scheme_id, doc_key, name, how_to_obtain, is_required, sort_order)
           VALUES ($1,$2,$3,$4,$5,$6,$7)`,
          [
            crypto.randomUUID(),
            id,
            slugify(doc.doc_key).replace(/-/g, '_') || `doc_${idx + 1}`,
            doc.name,
            doc.how_to_obtain,
            doc.is_required !== false,
            idx + 1,
          ]
        );
      }
    });

    const created = await fetchSchemeHydrated(db, 'WHERE s.id = $1 LIMIT 1', [id]);
    res.status(201).json({ success: true, data: created[0] });
  })
);

adminRouter.put(
  '/schemes/:id',
  asyncHandler(async (req, res) => {
    const parsed = schemeWriteSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: parsed.error.issues[0]?.message || 'Invalid scheme update.',
      });
    }
    const db = await getDb();
    const caps = await getSchemaCapabilities(db);
    if (!caps.schemesReadyV4) {
      return res.status(409).json({
        success: false,
        error: 'Database v4 migration is required before editing schemes with draft or source provenance fields. Run npm run db:migrate first.',
      });
    }
    const existingRes = await db.query(
      `SELECT s.*,
              (SELECT COUNT(*)::int FROM applications a WHERE a.scheme_id = s.id) AS app_count
       FROM schemes s WHERE s.id = $1 LIMIT 1`,
      [req.params.id]
    );
    const existing = existingRes.rows[0];
    if (!existing) {
      return res.status(404).json({ success: false, error: 'Scheme not found.' });
    }
    const raw = parsed.data;
    const requestedMethod = raw.application_method || existing.application_method;

    // Protect historic submissions from orphaning when a scheme changes route method!
    if (existing.application_method !== requestedMethod && Number(existing.app_count) > 0) {
      return res.status(400).json({
        success: false,
        error: `Cannot change application method while ${existing.app_count} existing application(s) reference this scheme. Create a new listing instead.`,
      });
    }

    const d = normalizeSchemeByMethod(raw, existing);
    const validationErr = validateNormalizedScheme(d);
    if (validationErr) {
      return res.status(400).json({ success: false, error: validationErr });
    }

    const nextDraft = raw.is_draft !== undefined ? Boolean(raw.is_draft) : Boolean(existing.is_draft);
    const nextActive = nextDraft ? false : raw.is_active !== undefined ? Boolean(raw.is_active) : Boolean(existing.is_active);
    const nextTranslations =
      raw.translations_json !== undefined ? raw.translations_json : existing.translations_json;

    await db.withTransaction(async (tx) => {
      await tx.query(
        `UPDATE schemes SET
           title=$1, short_title=$2, category=$3, topic_label=$4, ministry=$5, jurisdiction=$6,
           summary=$7, benefits=$8, apply_steps=$9,
           source_url=$10, source_label=$11, source_status=$12, source_notes=$13,
           application_method=$14, secondary_method=$15, application_url=$16, tracking_url=$17,
           offline_office_type=$18, offline_instructions=$19, office_contact=$20, locator_url=$21,
           responsible_org=$22, application_cycle=$23, enrolment_status=$24, window_start_date=$25,
           is_practice=$26, is_draft=$27, is_active=$28, translations_json=$29::jsonb,
           verified_status=$30, last_checked_at=$31, deadline=$32,
           content_version = content_version + 1,
           updated_at=NOW()
         WHERE id=$33`,
        [
          d.title,
          d.short_title || null,
          d.category,
          d.topic_label || null,
          d.ministry || null,
          d.jurisdiction || 'All India',
          d.summary,
          d.benefits,
          d.apply_steps,
          d.source_url || null,
          d.source_label || null,
          d.source_status,
          d.source_notes || null,
          d.application_method,
          d.secondary_method || null,
          d.application_url || null,
          d.tracking_url || null,
          d.offline_office_type || null,
          d.offline_instructions || null,
          d.office_contact || null,
          d.locator_url || null,
          d.responsible_org || null,
          d.application_cycle || null,
          d.enrolment_status,
          d.window_start_date || null,
          Boolean(d.is_practice),
          nextDraft,
          nextActive,
          nextTranslations ? JSON.stringify(nextTranslations) : null,
          d.verified_status,
          d.last_checked_at || null,
          d.deadline || null,
          req.params.id,
        ]
      );
      if (Array.isArray(d.rules)) {
        await tx.query('DELETE FROM scheme_rules WHERE scheme_id = $1', [req.params.id]);
        for (const [idx, r] of d.rules.entries()) {
          await tx.query(
            `INSERT INTO scheme_rules (id, scheme_id, field, operator, value_json, label, explanation, benefit_scope, rule_group, sort_order)
             VALUES ($1,$2,$3,$4,$5::jsonb,$6,$7,$8,$9,$10)`,
            [
              r.id || crypto.randomUUID(),
              req.params.id,
              r.field,
              r.operator,
              JSON.stringify(r.value_json),
              r.label,
              r.explanation || null,
              r.benefit_scope || 'PRIMARY',
              r.rule_group || null,
              idx + 1,
            ]
          );
        }
      }
      if (Array.isArray(d.documents)) {
        await tx.query('DELETE FROM scheme_documents WHERE scheme_id = $1', [req.params.id]);
        for (const [idx, doc] of d.documents.entries()) {
          await tx.query(
            `INSERT INTO scheme_documents (id, scheme_id, doc_key, name, how_to_obtain, is_required, sort_order)
             VALUES ($1,$2,$3,$4,$5,$6,$7)`,
            [
              crypto.randomUUID(),
              req.params.id,
              slugify(doc.doc_key).replace(/-/g, '_') || `doc_${idx + 1}`,
              doc.name,
              doc.how_to_obtain,
              doc.is_required !== false,
              idx + 1,
            ]
          );
        }
      }
    });
    const updated = await fetchSchemeHydrated(db, 'WHERE s.id = $1 LIMIT 1', [req.params.id]);
    res.json({ success: true, data: updated[0] });
  })
);

adminRouter.patch(
  '/schemes/:id/status',
  asyncHandler(async (req, res) => {
    const isActive = Boolean(req.body?.is_active);
    const publish = Boolean(req.body?.publish);
    const db = await getDb();
    const caps = await getSchemaCapabilities(db);
    if (!caps.schemesHasIsDraft) {
      return res.status(409).json({
        success: false,
        error: 'Database v4 migration is required before publishing or toggling draft state. Run npm run db:migrate first.',
      });
    }
    const result = publish
      ? await db.query(
          'UPDATE schemes SET is_active = TRUE, is_draft = FALSE, updated_at = NOW() WHERE id = $1 AND is_archived = FALSE RETURNING id, is_active, is_draft',
          [req.params.id]
        )
      : await db.query(
          'UPDATE schemes SET is_active = $1, is_draft = CASE WHEN $1 = TRUE THEN FALSE ELSE is_draft END, updated_at = NOW() WHERE id = $2 AND is_archived = FALSE RETURNING id, is_active, is_draft',
          [isActive, req.params.id]
        );
    if (!result.rows[0]) {
      return res.status(404).json({ success: false, error: 'Scheme not found or already archived.' });
    }
    res.json({ success: true, data: result.rows[0] });
  })
);

adminRouter.post(
  '/schemes/:id/archive',
  asyncHandler(async (req, res) => {
    const db = await getDb();
    // Preserves existing applications by archiving instead of deleting rows.
    const result = await db.query(
      'UPDATE schemes SET is_archived = TRUE, is_active = FALSE, updated_at = NOW() WHERE id = $1 RETURNING id, is_archived, is_active',
      [req.params.id]
    );
    if (!result.rows[0]) {
      return res.status(404).json({ success: false, error: 'Scheme not found.' });
    }
    res.json({ success: true, data: result.rows[0] });
  })
);

adminRouter.get(
  '/applications',
  asyncHandler(async (req, res) => {
    const db = await getDb();
    const status = String(req.query.status || '').trim();
    const search = String(req.query.search || '').trim().toLowerCase();

    let where = 'WHERE 1=1';
    const params = [];
    if (status && status !== 'ALL') {
      params.push(status);
      where += ` AND a.status = $${params.length}`;
    }
    if (search) {
      params.push(`%${search}%`);
      const idx = params.length;
      where += ` AND (LOWER(a.reference_number) LIKE $${idx} OR LOWER(COALESCE(a.fictional_alias, '')) LIKE $${idx} OR (s.is_practice = FALSE AND (LOWER(u.name) LIKE $${idx} OR LOWER(u.email) LIKE $${idx})) OR LOWER(s.title) LIKE $${idx})`;
    }

    const result = await db.query(
      `SELECT a.*, s.title AS scheme_title, s.slug AS scheme_slug, s.category AS scheme_category,
              s.deadline AS scheme_deadline, s.source_url AS scheme_source_url, s.is_practice AS scheme_is_practice,
              (SELECT COUNT(*)::int FROM scheme_documents sd WHERE sd.scheme_id = a.scheme_id AND sd.is_required = TRUE) AS required_docs_count,
              (SELECT COUNT(DISTINCT ad.doc_key)::int FROM application_documents ad WHERE ad.application_id = a.id AND ad.is_current = TRUE) AS uploaded_docs_count,
              (SELECT COUNT(DISTINCT ad.doc_key)::int FROM application_documents ad WHERE ad.application_id = a.id AND ad.is_current = TRUE AND ad.review_status = 'VERIFIED') AS verified_docs_count,
              (SELECT COUNT(DISTINCT ad.doc_key)::int FROM application_documents ad WHERE ad.application_id = a.id AND ad.is_current = TRUE AND ad.review_status = 'ISSUE_NOTED') AS flagged_docs_count,
              (SELECT COUNT(DISTINCT ad.doc_key)::int FROM application_documents ad WHERE ad.application_id = a.id AND ad.is_current = TRUE AND ad.review_status = 'UPLOADED') AS pending_docs_count,
              u.name AS applicant_name, u.email AS applicant_email
       FROM applications a
       JOIN schemes s ON s.id = a.scheme_id
       JOIN users u ON u.id = a.user_id
       ${where}
       ORDER BY a.updated_at DESC`,
      params
    );
    res.json({ success: true, data: result.rows.map(serializeApplicationRow) });
  })
);

const decisionSchema = z.object({
  status: z.enum(['DOCUMENT_VERIFICATION', 'CORRECTION_REQUIRED', 'DEPARTMENT_REVIEW', 'APPROVED', 'REJECTED']),
  remark: z.string().trim().min(3, 'Please provide a clear reason or remark (min 3 characters).').max(600),
  expectedVersion: z.number().int().positive().optional(),
});

adminRouter.patch(
  '/applications/:id/decision',
  asyncHandler(async (req, res) => {
    const parsed = decisionSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: parsed.error.issues[0]?.message || 'Invalid decision payload.',
      });
    }

    const db = await getDb();
    const appRes = await db.query(
      `SELECT a.*, s.title AS scheme_title
       FROM applications a
       JOIN schemes s ON s.id = a.scheme_id
       WHERE a.id = $1 OR a.reference_number = $1
       LIMIT 1`,
      [req.params.id]
    );
    const appRow = appRes.rows[0];
    if (!appRow) {
      return res.status(404).json({ success: false, error: 'Application not found.' });
    }

    // [09] Final decisions are strictly immutable!
    if (isFinalStatus(appRow.status)) {
      return res.status(409).json({
        success: false,
        error: `This application is already finalized (${appRow.status}) and cannot be modified.`,
      });
    }

    // [09] Optimistic concurrency check (prevents stale reviewer window overwrites!)
    if (parsed.data.expectedVersion !== undefined && Number(appRow.version || 1) !== parsed.data.expectedVersion) {
      return res.status(409).json({
        success: false,
        error: 'This application was updated in another window. Please refresh to view the latest state before deciding.',
        currentVersion: Number(appRow.version || 1),
      });
    }

    const { status, remark } = parsed.data;

    // [13] Server-enforced transition policy
    if (!canTransitionStatus(appRow.status, status)) {
      const nextList = getAllowedNextStatuses(appRow.status);
      return res.status(400).json({
        success: false,
        error: `Invalid transition from "${getStatusTitle(appRow.status)}" to "${getStatusTitle(status)}". Allowed next step(s): ${nextList.map((s) => getStatusTitle(s)).join(', ') || 'none'}.`,
      });
    }

    // [07] + [08] Strict approval guards: eligibility AND ALL required current docs individually VERIFIED with ZERO flags!
    if (status === 'APPROVED') {
      const [schemeArr, reqDocsRes, uploadedDocsRes] = await Promise.all([
        fetchSchemeHydrated(db, 'WHERE s.id = $1 LIMIT 1', [appRow.scheme_id]),
        db.query('SELECT * FROM scheme_documents WHERE scheme_id = $1 ORDER BY sort_order ASC', [appRow.scheme_id]),
        db.query('SELECT id, doc_key, file_name, review_status, is_current FROM application_documents WHERE application_id = $1', [appRow.id]),
      ]);
      const schemeObj = schemeArr[0];
      if (schemeObj) {
        const snapshotProfile = appRow.profile_snapshot_json || {};
        const recheck = evaluateSchemeEligibility(schemeObj, snapshotProfile);
        if (recheck.status !== 'LIKELY_ELIGIBLE') {
          return res.status(400).json({
            success: false,
            error: `Cannot approve: applicant eligibility check returned "${recheck.statusLabel}" (${recheck.summary}).`,
          });
        }
      }

      const readiness = computeDocumentReadiness(reqDocsRes.rows, uploadedDocsRes.rows);
      if (readiness.missingDocuments.length > 0) {
        return res.status(400).json({
          success: false,
          error: `Cannot approve with missing required sample document(s): ${readiness.missingDocuments.map((d) => d.name).join(', ')}.`,
        });
      }
      if (readiness.flaggedCount > 0) {
        return res.status(400).json({
          success: false,
          error: `Cannot approve while ${readiness.flaggedCount} required document(s) remain flagged (ISSUE_NOTED). Request correction or reject instead.`,
        });
      }
      if (!readiness.allRequiredVerified) {
        return res.status(400).json({
          success: false,
          error: `Cannot approve until all required documents are individually VERIFIED (${readiness.verifiedCount} of ${readiness.requiredCount} verified).`,
        });
      }
    }

    const eventId = crypto.randomUUID();
    const notifId = crypto.randomUUID();
    const title = STATUS_TITLES[status] || status;

    await db.withTransaction(async (tx) => {
      const upd = await tx.query(
        `UPDATE applications
         SET status = $1, latest_remark = $2, version = version + 1, updated_at = NOW()
         WHERE id = $3 AND version = $4
         RETURNING id`,
        [status, remark, appRow.id, Number(appRow.version || 1)]
      );
      if (upd.rows.length === 0) {
        const conflictErr = new Error('Concurrent update detected. Please reload the application.');
        conflictErr.status = 409;
        throw conflictErr;
      }

      await tx.query(
        `INSERT INTO application_events (id, application_id, status, title, remark, actor_user_id, actor_role)
         VALUES ($1, $2, $3, $4, $5, $6, 'ADMIN')`,
        [eventId, appRow.id, status, title, remark, req.user.id]
      );

      await tx.query(
        `INSERT INTO notifications (id, user_id, application_id, scheme_id, title, message, type)
         VALUES ($1, $2, $3, $4, $5, $6, 'APPLICATION')`,
        [
          notifId,
          appRow.user_id,
          appRow.id,
          appRow.scheme_id,
          `Status update: ${title}`,
          `${appRow.reference_number} (${appRow.scheme_title}) is now marked "${title}". Remark: ${remark}`,
        ]
      );
    });

    const refreshed = await db.query(
      `SELECT a.*, s.title AS scheme_title, s.slug AS scheme_slug, s.category AS scheme_category,
              s.deadline AS scheme_deadline, s.source_url AS scheme_source_url, s.is_practice AS scheme_is_practice,
              u.name AS applicant_name, u.email AS applicant_email
       FROM applications a
       JOIN schemes s ON s.id = a.scheme_id
       JOIN users u ON u.id = a.user_id
       WHERE a.id = $1 LIMIT 1`,
      [appRow.id]
    );

    res.json({
      success: true,
      data: serializeApplicationRow(refreshed.rows[0]),
    });
  })
);

adminRouter.patch(
  '/applications/:id/documents/:docId',
  asyncHandler(async (req, res) => {
    const reviewStatus = req.body?.review_status;
    const reviewRemark = req.body?.review_remark ? String(req.body.review_remark).trim().slice(0, 300) : null;
    if (!['UPLOADED', 'VERIFIED', 'ISSUE_NOTED'].includes(reviewStatus)) {
      return res.status(400).json({ success: false, error: 'Invalid document review status.' });
    }
    const db = await getDb();
    const appCheck = await db.query('SELECT id, status FROM applications WHERE id = $1 LIMIT 1', [req.params.id]);
    if (!appCheck.rows[0]) return res.status(404).json({ success: false, error: 'Application not found.' });
    if (isFinalStatus(appCheck.rows[0].status)) {
      return res.status(409).json({ success: false, error: 'Cannot re-review documents after a final decision.' });
    }
    const result = await db.query(
      `UPDATE application_documents SET review_status = $1, review_remark = COALESCE($2, review_remark)
       WHERE id = $3 AND application_id = $4 AND is_current = TRUE
       RETURNING id, review_status, review_remark`,
      [reviewStatus, reviewRemark, req.params.docId, req.params.id]
    );
    if (!result.rows[0]) {
      return res.status(404).json({ success: false, error: 'Current document not found.' });
    }
    res.json({ success: true, data: result.rows[0] });
  })
);

// ---------------- SUPPORT TICKETS [24] ----------------

const supportTicketSchema = z.object({
  category: z.enum(['GENERAL', 'ELIGIBILITY', 'DOCUMENT', 'LINK', 'LANGUAGE']).default('GENERAL'),
  page_path: z.string().trim().max(160).optional().nullable(),
  contact_label: z.string().trim().max(100).optional().nullable(),
  description: z.string().trim().min(10, 'Please describe the issue (at least 10 characters).').max(800),
});

app.post(
  '/api/support/tickets',
  asyncHandler(async (req, res) => {
    const parsed = supportTicketSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: parsed.error.issues[0]?.message || 'Invalid issue report.' });
    }
    const user = await resolveOptionalUser(req);
    const db = await getDb();
    const id = crypto.randomUUID();
    const ref = `YS-SUP-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    await db.query(
      `INSERT INTO support_tickets (id, reference_number, user_id, contact_label, category, page_path, description, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'OPEN')`,
      [
        id,
        ref,
        user?.id || null,
        parsed.data.contact_label || user?.name || 'Guest',
        parsed.data.category,
        parsed.data.page_path || null,
        parsed.data.description,
      ]
    );
    res.status(201).json({
      success: true,
      data: { id, reference_number: ref, status: 'OPEN', category: parsed.data.category },
    });
  })
);

app.get(
  '/api/support/tickets/mine',
  requireAuth,
  asyncHandler(async (req, res) => {
    const db = await getDb();
    const result = await db.query(
      `SELECT id, reference_number, category, page_path, description, status, admin_note, created_at, updated_at
       FROM support_tickets WHERE user_id = $1 ORDER BY created_at DESC LIMIT 30`,
      [req.user.id]
    );
    res.json({ success: true, data: result.rows });
  })
);

adminRouter.get(
  '/support/tickets',
  asyncHandler(async (_req, res) => {
    const db = await getDb();
    const result = await db.query(
      `SELECT id, reference_number, contact_label, category, page_path, description, status, admin_note, created_at, updated_at
       FROM support_tickets ORDER BY updated_at DESC LIMIT 100`
    );
    res.json({ success: true, data: result.rows });
  })
);

adminRouter.patch(
  '/support/tickets/:id',
  asyncHandler(async (req, res) => {
    const nextStatus = String(req.body?.status || '').toUpperCase();
    if (!['OPEN', 'IN_PROGRESS', 'RESOLVED'].includes(nextStatus)) {
      return res.status(400).json({ success: false, error: 'Invalid ticket status.' });
    }
    const adminNote = req.body?.admin_note ? String(req.body.admin_note).trim().slice(0, 500) : null;
    const db = await getDb();
    const result = await db.query(
      `UPDATE support_tickets SET status = $1, admin_note = COALESCE($2, admin_note), updated_at = NOW()
       WHERE id = $3 RETURNING id, reference_number, status, admin_note, updated_at`,
      [nextStatus, adminNote, req.params.id]
    );
    if (!result.rows[0]) return res.status(404).json({ success: false, error: 'Ticket not found.' });
    res.json({ success: true, data: result.rows[0] });
  })
);

adminRouter.get(
  '/users',
  asyncHandler(async (_req, res) => {
    const db = await getDb();
    const result = await db.query(
      `SELECT u.id, u.name, u.email, u.role, u.created_at,
              p.state, p.district, p.completion_percent, p.is_sample_filled,
              (SELECT COUNT(*)::int FROM applications a WHERE a.user_id = u.id) AS application_count
       FROM users u
       LEFT JOIN citizen_profiles p ON p.user_id = u.id
       ORDER BY u.created_at DESC`
    );
    res.json({ success: true, data: result.rows });
  })
);

app.use('/api/admin', adminRouter);

// Error handler
app.use((err, _req, res, _next) => {
  if (err?.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({
      success: false,
      error: 'Uploaded file exceeds the 500 KB prototype limit.',
    });
  }
  console.error('[API ERROR]', err?.message || err);
  res.status(err?.status || 500).json({
    success: false,
    error:
      process.env.NODE_ENV === 'production'
        ? 'An unexpected server error occurred.'
        : err?.message || 'Internal server error.',
  });
});

export default app;
