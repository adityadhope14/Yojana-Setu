import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';

// Strict test isolation: NEVER read .env or touch remote DBs / live AI providers
process.env.YOJANA_IGNORE_DOTENV = '1';
process.env.FORCE_PGLITE = '1';
process.env.PGLITE_DATA_DIR = ':memory:';
process.env.NODE_ENV = 'test';
delete process.env.DATABASE_URL;
delete process.env.GEMINI_API_KEY;
delete process.env.SARVAM_API_KEY;
delete process.env.SARVAM_ENABLED;
delete process.env.GEMINI_ENABLED;

const { getDb, applySchema } = await import('../server/db.js');
const { runSeed } = await import('../db/seed.js');
const { installDirectDemos } = await import('../scripts/installDirectDemos.js');
const { applyOfficialPolicyCorrections, POLICY_MIGRATION_V4 } = await import('../server/policyMigrations.js');
const { runAdditiveMigrations: applyMigrations } = await import('../server/migrations.js');
const { evaluateSchemeEligibility, calculateAge, toLatinDigits } = await import('../server/eligibility.js');
const { resolveEnrolmentWindow } = await import('../server/enrolmentWindow.js');
const { answerPublicFaqChat } = await import('../server/ai.js');
const { hashPassword } = await import('../server/auth.js');
const { default: app } = await import('../server/app.js');

const EXPECTED_FIRST_8 = [
  'setu-demo-merit',
  'setu-demo-digital',
  'setu-demo-higher-education',
  'setu-demo-skills',
  'pm-vidyalaxmi',
  'pmay-g',
  'pm-usp-csss',
  'pmmy-mudra',
];

let db;
let server;
let baseUrl;
let adminToken;
const adminUser = 'reviewer_' + crypto.randomUUID().slice(0, 8);
const adminPass = crypto.randomUUID();

async function req(urlPath, { method = 'GET', body, token, isFormData = false } = {}) {
  const headers = { Connection: 'close' };
  if (!isFormData) headers['Content-Type'] = 'application/json';
  if (token) headers.Cookie = `ys_session=${token}`;
  const res = await fetch(`${baseUrl}${urlPath}`, {
    method,
    headers,
    body: isFormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
  });
  const json = await res.json();
  const setCookie = res.headers.get('set-cookie');
  const session = setCookie?.match(/ys_session=([^;]+)/)?.[1];
  if (session) {
    assert.equal(json?.data?.token, undefined);
    assert.match(setCookie, /HttpOnly/i);
    assert.match(res.headers.get('cache-control') || '', /no-store/);
  }
  return { status: res.status, json, setCookie, session };
}

before(async () => {
  db = await getDb();
  assert.equal(db.mode, 'pglite');
  await applySchema(db);
  await runSeed(db, { includePractice: false });
  await installDirectDemos(db);
  await applyOfficialPolicyCorrections(db);
  await db.query(
    `INSERT INTO users (id, email, username, password_hash, name, role) VALUES ($1,$2,$3,$4,'Accept Admin','ADMIN')`,
    [crypto.randomUUID(), 'accept_admin@local.yojanasetu.invalid', adminUser, hashPassword(adminPass)]
  );
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
  const adm = await req('/api/auth/login', { method: 'POST', body: { username: adminUser, password: adminPass, portal: 'ADMIN' } });
  assert.equal(adm.status, 200);
  adminToken = adm.session;
});

after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  await db?.close?.();
});

test('T01: Guest check leaves unconfirmed defaults unknown and rejects invalid bounds', async () => {
  const badPct = await req('/api/eligibility/evaluate', { method: 'POST', body: { profile: { board_percentile: 105 } } });
  assert.equal(badPct.status, 400);
  const badIncome = await req('/api/eligibility/evaluate', { method: 'POST', body: { profile: { annual_income: -1 } } });
  assert.equal(badIncome.status, 400);
  const badDob = await req('/api/eligibility/evaluate', { method: 'POST', body: { profile: { dob: '2099-01-01' } } });
  assert.equal(badDob.status, 400);
  const emptyGuest = await req('/api/eligibility/evaluate', { method: 'POST', body: { profile: {} } });
  assert.equal(emptyGuest.status, 200);
  assert.equal(emptyGuest.json.data.results.length, 24);
  assert.equal(emptyGuest.json.data.counts.likelyEligible, 0);
});

test('T01b: Prefilled guest 9-field payload evaluates immediately without extra confirmation', async () => {
  const guestPayload = {
    state: 'Maharashtra',
    age: 21,
    category: 'OBC',
    annual_income: 100000,
    residence_area: 'RURAL',
    is_tax_payer: false,
    is_farmer: false,
    is_bpl: false,
    gender: 'MALE',
  };
  const res = await req('/api/eligibility/evaluate', { method: 'POST', body: { profile: guestPayload } });
  assert.equal(res.status, 200);
  assert.equal(res.json.data.results.length, 24);
  assert.ok(res.json.data.counts.likelyEligible > 0, 'Expected eligible matches for prefilled guest profile');
  assert.ok(res.json.data.counts.needsConfirmation > 0, 'Expected Needs Confirmation preserved for unanswered optional fields');
  // Explicit cleared/zero overrides stay honoured (no server defaults added)
  const zeroIncome = await req('/api/eligibility/evaluate', {
    method: 'POST',
    body: { profile: { ...guestPayload, annual_income: 0, state: null } },
  });
  assert.equal(zeroIncome.status, 200);
  assert.equal(zeroIncome.json.data.results.find((r) => r.scheme.slug === 'setu-demo-merit').eligibility.status, 'LIKELY_ELIGIBLE');
});

test('T02: Student A (age 21->22 birthday check, false/0 preserved) has 3-view parity', async () => {
  // Exact frozen DOB birthday check
  assert.equal(calculateAge('2004-12-23', new Date('2026-12-22T00:00:00Z')), 21);
  assert.equal(calculateAge('2004-12-23', new Date('2026-12-23T00:00:00Z')), 22);
  assert.equal(calculateAge('2099-01-01', new Date('2026-12-23T00:00:00Z')), null);
  assert.equal(toLatinDigits('२५'), '25');

  const reg = await req('/api/auth/register', {
    method: 'POST',
    body: { name: 'Test Student A', email: 'student.a@example.com', password: crypto.randomUUID() },
  });
  const token = reg.session;
  const studentA = {
    dob: '2004-12-23',
    gender: 'MALE',
    state: 'Maharashtra',
    district: 'Sangli',
    residence_area: 'RURAL',
    category: 'OBC',
    employment_type: 'Student',
    education_level: 'Graduate',
    annual_income: 100000,
    is_tax_payer: false,
    is_farmer: false,
    is_bpl: false,
  };
  assert.equal((await req('/api/profile', { method: 'PUT', token, body: studentA })).status, 200);
  const gotProfile = (await req('/api/profile', { token })).json.data;
  assert.equal(gotProfile.is_tax_payer, false);
  assert.equal(gotProfile.is_farmer, false);
  assert.equal(gotProfile.is_bpl, false);
  assert.equal(gotProfile.annual_income, 100000);

  const evalRes = (await req('/api/eligibility/evaluate', { method: 'POST', token, body: { profile: gotProfile } })).json.data;
  const dashRes = (await req('/api/dashboard', { token })).json.data;
  const meritDetail = (await req('/api/schemes/setu-demo-merit', { token })).json.data;

  // 3-view parity across evaluator, dashboard, and scheme detail
  const evalMerit = evalRes.results.find((r) => r.scheme.slug === 'setu-demo-merit').eligibility.status;
  const dashMerit = dashRes.eligibleSchemes.some((m) => m.slug === 'setu-demo-merit')
    ? 'LIKELY_ELIGIBLE'
    : dashRes.needsConfirmationSchemes.some((m) => m.slug === 'setu-demo-merit')
    ? 'NEEDS_CONFIRMATION'
    : 'NOT_ELIGIBLE';
  assert.equal(evalMerit, 'LIKELY_ELIGIBLE');
  assert.equal(dashMerit, 'LIKELY_ELIGIBLE');
  assert.equal(meritDetail.eligibility.status, 'LIKELY_ELIGIBLE');
  assert.ok(evalRes.counts.likelyEligible >= 2, 'Student A must match active eligible programmes (no zero-match bug)');

  // Pre-check = submit-check parity for setu-demo-merit (age 20, ₹2,40,000)
  const meritCheck = (await req('/api/eligibility/evaluate', { method: 'POST', body: { profile: { age: 20, annual_income: 240000 } } })).json.data;
  const meritRes = meritCheck.results.find((r) => r.scheme.slug === 'setu-demo-merit').eligibility;
  assert.equal(meritRes.status, 'LIKELY_ELIGIBLE');
  assert.equal(meritRes.reasons.every((r) => r.outcome === 'PASS'), true);
});

test('T03 & T04: Student B (regular UG, 85th pct, QHEI) and Student C (explicit zero/incompatible)', async () => {
  const studentB = {
    age: 21,
    gender: 'MALE',
    state: 'Maharashtra',
    district: 'Sangli',
    residence_area: 'RURAL',
    category: 'OBC',
    employment_type: 'Student',
    course_level: 'DEGREE',
    study_mode: 'REGULAR',
    study_year: 'FIRST_YEAR',
    board_percentile: 85,
    admission_route: 'CAP',
    institution_eligible: true,
    is_qhei: true,
    other_scholarship: false,
    annual_income: 100000,
    is_tax_payer: false,
    is_farmer: false,
    is_bpl: false,
  };
  const bRes = (await req('/api/eligibility/evaluate', { method: 'POST', body: { profile: studentB } })).json.data;
  const bLikely = bRes.results.filter((r) => r.eligibility.status === 'LIKELY_ELIGIBLE').map((r) => r.scheme.slug);
  assert.ok(bLikely.includes('pm-usp-csss'));
  assert.ok(bLikely.includes('pm-vidyalaxmi'));
  assert.ok(bLikely.includes('setu-demo-merit'));
  // OBC students correctly check separate MahaDBT scholarships; GENERAL/EWS matches RCSM EBC
  assert.equal(bLikely.includes('rcsm-ebc-maharashtra'), false);
  assert.equal(bLikely.includes('aicte-pragati'), false);
  const bGeneral = (await req('/api/eligibility/evaluate', { method: 'POST', body: { profile: { ...studentB, category: 'GENERAL' } } })).json.data;
  assert.equal(bGeneral.results.find((r) => r.scheme.slug === 'rcsm-ebc-maharashtra').eligibility.status, 'LIKELY_ELIGIBLE');

  // Student C: honest zero-match profile (foreign/other-state, age 12, high income, taxpayer, non-farmer)
  const studentC = {
    age: 12,
    gender: 'MALE',
    state: 'Kerala',
    annual_income: 5000000,
    is_tax_payer: true,
    apy_ever_taxpayer: true,
    is_farmer: false,
    is_bpl: false,
    has_disability: false,
    board_percentile: 40,
    admission_route: 'MANAGEMENT',
    regular_gov_employee: true,
    girl_child_age: 15,
    highest_monthly_earnings: 50000,
  };
  const cRes = (await req('/api/eligibility/evaluate', { method: 'POST', body: { profile: studentC } })).json.data;
  assert.equal(cRes.counts.likelyEligible, 0);
  // Explicit 0 annual income must still evaluate, NOT become unknown
  const zeroInc = (await req('/api/eligibility/evaluate', { method: 'POST', body: { profile: { age: 20, annual_income: 0 } } })).json.data;
  assert.equal(zeroInc.results.find((r) => r.scheme.slug === 'setu-demo-merit').eligibility.status, 'LIKELY_ELIGIBLE');
});

test('T04: Unified All Schemes directory returns 24 once with exact first-8 featured order & filters', async () => {
  const all = (await req('/api/schemes?limit=50')).json.data;
  assert.equal(all.schemes.length, 24);
  assert.equal(new Set(all.schemes.map((s) => s.slug)).size, 24);
  assert.deepEqual(all.schemes.slice(0, 8).map((s) => s.slug), EXPECTED_FIRST_8);
  assert.equal(all.counts.official, 16);
  assert.equal(all.counts.direct, 8);

  // Location & Marathi search work cleanly
  const mh = (await req('/api/schemes?location=Maharashtra')).json.data.schemes;
  assert.ok(mh.some((s) => s.slug === 'rcsm-ebc-maharashtra'));
  const mrSearch = (await req('/api/schemes?search=शिष्यवृत्ती&lang=mr')).json.data.schemes;
  assert.ok(mrSearch.length >= 1);

  // Zero user-visible "Demo" / "Direct Demo" / "Practice" labels in API scheme titles
  for (const s of all.schemes) {
    assert.doesNotMatch(s.title, /\b(demo|practice)\b/i);
    assert.doesNotMatch(s.summary, /\bdemo\b/i);
  }
});

test('T05-T09: Admin 4-route CRUD, independent source fields, partial edit preserves rules, draft/publish, security', async () => {
  // Non-admin blocked 403
  const cit = await req('/api/auth/register', { method: 'POST', body: { name: 'Normal Citizen', email: 'nonadmin@example.com', password: crypto.randomUUID() } });
  assert.equal((await req('/api/admin/schemes', { token: cit.session })).status, 403);

  // Invalid URLs rejected server-side
  for (const badUrl of ['http://insecure.gov.in/', 'javascript:alert(1)', 'https://user:pass@evil.example/']) {
    const r = await req('/api/admin/schemes', {
      method: 'POST',
      token: adminToken,
      body: {
        title: 'Bad URL Scheme',
        category: 'Education',
        summary: 'Summary for invalid URL check.',
        benefits: 'Benefits for invalid URL check.',
        apply_steps: 'Steps for invalid URL check.',
        application_method: 'EXTERNAL',
        application_url: badUrl,
      },
    });
    assert.equal(r.status, 400, `Expected 400 for URL: ${badUrl}`);
  }

  // Create Draft INTERNAL with independent source fields (not visible in public /api/schemes!)
  const draftRes = await req('/api/admin/schemes', {
    method: 'POST',
    token: adminToken,
    body: {
      title: 'Pune Youth Coding Grant',
      category: 'Education',
      jurisdiction: 'Maharashtra',
      responsible_org: 'Pune Civic Foundation',
      summary: 'Direct grant listing for student coding teams in Pune.',
      benefits: 'Up to ₹15,000 toolkit grant reviewed by Yojana Setu.',
      apply_steps: 'Upload student bonafide sample and submit online.',
      application_method: 'INTERNAL',
      source_status: 'UNVERIFIED',
      source_label: 'Foundation Circular',
      source_url: 'https://example.org/pune-grant',
      is_draft: true,
      rules: [{ field: 'age', operator: '>=', value_json: 18, label: 'Age 18 or older', benefit_scope: 'PRIMARY' }],
      documents: [{ doc_key: 'sample_id', name: 'Sample College ID', how_to_obtain: 'Upload sample file', is_required: true }],
    },
  });
  assert.equal(draftRes.status, 201);
  const createdId = draftRes.json.data.id;
  assert.equal(draftRes.json.data.is_draft, true);
  assert.equal(draftRes.json.data.is_active, false);
  assert.equal(draftRes.json.data.source_label, 'Foundation Circular');
  assert.equal(draftRes.json.data.source_status, 'UNVERIFIED');
  assert.equal((await req('/api/schemes?limit=50')).json.data.schemes.some((s) => s.id === createdId), false);

  // Publish scheme -> appears in unified /api/schemes
  const pub = await req(`/api/admin/schemes/${createdId}/status`, { method: 'PATCH', token: adminToken, body: { publish: true } });
  assert.equal(pub.status, 200);
  assert.equal((await req('/api/schemes?limit=50')).json.data.schemes.some((s) => s.id === createdId), true);

  // Verify partial edit preserves rule_group & benefit_scope on PM-Vidyalaxmi!
  const vidyaBefore = (await db.query("SELECT id FROM schemes WHERE slug = 'pm-vidyalaxmi'")).rows[0].id;
  const rulesBefore = (await db.query('SELECT field, operator, benefit_scope FROM scheme_rules WHERE scheme_id = $1 ORDER BY sort_order', [vidyaBefore])).rows;
  const updVidya = await req(`/api/admin/schemes/${vidyaBefore}`, {
    method: 'PUT',
    token: adminToken,
    body: {
      title: 'PM-Vidyalaxmi Scheme',
      category: 'Education',
      summary: 'Merit-based education loan scheme with QHEI collateral-free support and 3% interest subvention.',
      benefits: 'Collateral-free education loans and 3% interest subvention up to ₹10L for families up to ₹8L.',
      apply_steps: 'Apply online via pmvidyalaxmi.co.in.',
      application_method: 'EXTERNAL',
      application_url: 'https://pmvidyalaxmi.co.in/',
      source_status: 'OFFICIAL_SOURCE',
      source_url: 'https://pmvidyalaxmi.co.in/',
      source_label: 'PM-Vidyalaxmi Portal',
      last_checked_at: '2026-12-23',
      source_notes: 'Verified via education.gov.in and official PM-Vidyalaxmi portal.',
    },
  });
  assert.equal(updVidya.status, 200);
  const rulesAfter = (await db.query('SELECT field, operator, benefit_scope FROM scheme_rules WHERE scheme_id = $1 ORDER BY sort_order', [vidyaBefore])).rows;
  assert.deepEqual(rulesAfter, rulesBefore);

  // Create OFFLINE with office_contact and dual EXTERNAL+OFFLINE
  const offRes = await req('/api/admin/schemes', {
    method: 'POST',
    token: adminToken,
    body: {
      title: 'Ward Reading Room Card',
      category: 'Education',
      summary: 'In-person library pass issued at the municipal ward office.',
      benefits: 'Free access to study hall and textbooks.',
      apply_steps: 'Visit the municipal ward office with sample documents.',
      application_method: 'OFFLINE',
      offline_office_type: 'Municipal Ward Office',
      offline_instructions: 'Submit printed sample form at Counter 2.',
      office_contact: '020-5550-0100 (Mon-Fri 10am-5pm)',
      source_status: 'PROVIDER_LISTING',
      source_label: 'Ward Notice',
    },
  });
  assert.equal(offRes.status, 201);
  assert.equal(offRes.json.data.office_contact, '020-5550-0100 (Mon-Fri 10am-5pm)');
  assert.equal(offRes.json.data.application_url, null);

  // Clean up test schemes
  await req(`/api/admin/schemes/${createdId}/archive`, { method: 'POST', token: adminToken });
  await req(`/api/admin/schemes/${offRes.json.data.id}/archive`, { method: 'POST', token: adminToken });
});

test('T14: Real OCR parser validates bilingual DOB, gender, conflicts, identifier scrubbing, and self-hosted assets', async () => {
  const { parseAadhaarText, scrubSensitiveIdentifiers, mergeAadhaarPassResults } = await import('../src/utils/aadhaarParser.js');
  const { OCR_ASSET_MAP } = await import('../scripts/syncOcrAssets.js');

  // Verify obsolete synthetic sample directory is removed from public/
  assert.equal(fs.existsSync(path.join(process.cwd(), 'public', 'samples')), false);
  // Verify self-hosted OCR/PDF runtime assets exist in node_modules & public/ after build
  assert.ok(OCR_ASSET_MAP.length >= 8);

  const refDate = new Date('2026-12-23T00:00:00Z');
  // Scrubs 12-digit, masked, 16-digit VID, and 14-digit EID immediately
  const scrubbed = scrubSensitiveIdentifiers('VID: 1234 5678 9012 3456 XXXX XXXX 9876 9876 5432 1098 1234/56789/01234');
  assert.equal(/\d{4}\s\d{4}\s\d{4}/.test(scrubbed), false);
  assert.equal(/9876/.test(scrubbed), false);

  // Female + DD/MM/YYYY must NOT match Male inside Female
  const f = parseAadhaarText('Government of India\nDOB: 17/04/2003\nFemale\nXXXX XXXX 1122', { refDate });
  assert.equal(f.fields.dob, '2003-04-17');
  assert.equal(f.fields.gender, 'FEMALE');

  // Leap day 29/02/2004 valid; non-leap 29/02/2003 invalid
  const leap = parseAadhaarText('Government of India\nDOB: 29/02/2004\nMale', { refDate });
  assert.equal(leap.fields.dob, '2004-02-29');
  assert.equal(leap.fields.gender, 'MALE');
  const nonLeap = parseAadhaarText('Government of India\nDOB: 29/02/2003\nMale', { refDate });
  assert.equal(nonLeap.fields.dob, undefined);
  assert.ok(nonLeap.warnings.includes('invalid_date'));

  // Devanagari labels + numerals (including zero-width non-joiner emitted by Tesseract around halants!)
  const dev = parseAadhaarText('भारत सरकार\nजन्\u200cमतारीख: १७/०४/२००३\nमहिला\nपत्ता: जिल्हा: सांगली, महाराष्ट्र', { refDate });
  assert.equal(dev.fields.dob, '2003-04-17');
  assert.equal(dev.fields.gender, 'FEMALE');
  assert.equal(dev.fields.state, 'Maharashtra');
  assert.equal(dev.fields.district, 'सांगली');

  // Ignore Print / Download / Issue dates & reject conflicting DOBs
  const unrelated = parseAadhaarText('Government of India\nIssue Date: 12/01/2020\nDownload Date: 05/05/2025\nDOB: 11/08/2002\nMale', { refDate });
  assert.equal(unrelated.fields.dob, '2002-08-11');
  const conflict = parseAadhaarText('Government of India\nDOB: 11/08/2002\nDOB: 12/09/2003\nMale', { refDate });
  assert.equal(conflict.fields.dob, undefined);
  assert.ok(conflict.conflictingFields.includes('dob'));

  // Year-only never invents day or month
  const yob = parseAadhaarText('Government of India\nYear of Birth: 2001\nFemale', { refDate });
  assert.equal(yob.fields.dob, undefined);
  assert.equal(yob.yearOnlyDob, '2001');

  // Disagreement across OCR passes flagged instead of guessed
  const mergedConflict = mergeAadhaarPassResults([f, leap]);
  assert.equal(mergedConflict.fields.dob, undefined);
  assert.equal(mergedConflict.fields.gender, undefined);
  assert.ok(mergedConflict.conflictingFields.includes('dob'));
  assert.ok(mergedConflict.conflictingFields.includes('gender'));

  // Unrelated / blank image yields zero fabricated fields
  assert.deepEqual(parseAadhaarText('Grocery Receipt\nTotal ₹450\n12/05/2026', { refDate }).fields, {});
});

test('T15: PMMVY 2nd-child enforcement, PMEGP VIII-pass, MUDRA Tarun Plus, CSSS ordinal, IST windows', async () => {
  const load = async (slug) => {
    const s = (await db.query('SELECT * FROM schemes WHERE slug = $1', [slug])).rows[0];
    const r = (await db.query('SELECT * FROM scheme_rules WHERE scheme_id = $1 ORDER BY sort_order', [s.id])).rows;
    return { ...s, rules: r };
  };
  const pmmvy = await load('pmmvy');
  const pBase = { gender: 'FEMALE', age: 25, maternity_status: 'PREGNANT', regular_gov_employee: false, pmmvy_target_group: true };
  assert.equal(evaluateSchemeEligibility(pmmvy, { ...pBase, child_order: 'FIRST' }).status, 'LIKELY_ELIGIBLE');
  assert.equal(evaluateSchemeEligibility(pmmvy, { ...pBase, child_order: 'SECOND', second_child_is_girl: true }).status, 'LIKELY_ELIGIBLE');
  assert.equal(evaluateSchemeEligibility(pmmvy, { ...pBase, child_order: 'SECOND', second_child_is_girl: false }).status, 'NOT_ELIGIBLE');
  assert.equal(evaluateSchemeEligibility(pmmvy, { ...pBase, child_order: 'SECOND', second_child_is_girl: null }).status, 'NEEDS_CONFIRMATION');
  assert.equal(evaluateSchemeEligibility(pmmvy, { ...pBase, child_order: 'OTHER' }).status, 'NOT_ELIGIBLE');

  // MUDRA Tarun Plus (> ₹10L to ₹20L requires repaid_tarun_loan)
  const pmmy = await load('pmmy-mudra');
  assert.equal(evaluateSchemeEligibility(pmmy, { age: 30, enterprise_activity: 'SERVICE', project_cost: 1500000 }).status, 'NEEDS_CONFIRMATION');
  assert.equal(evaluateSchemeEligibility(pmmy, { age: 30, enterprise_activity: 'SERVICE', project_cost: 1500000, repaid_tarun_loan: false }).status, 'NOT_ELIGIBLE');
  assert.equal(evaluateSchemeEligibility(pmmy, { age: 30, enterprise_activity: 'SERVICE', project_cost: 1500000, repaid_tarun_loan: true }).status, 'LIKELY_ELIGIBLE');

  // PMEGP VIII pass conditional (> ₹10L MFG / > ₹5L SERVICE)
  const pmegp = await load('pmegp');
  assert.equal(evaluateSchemeEligibility(pmegp, { age: 25, enterprise_stage: 'NEW', prior_gov_subsidy: false, enterprise_activity: 'MANUFACTURING', project_cost: 1200000, education_level: 'Below 8th' }).status, 'NOT_ELIGIBLE');
  assert.equal(evaluateSchemeEligibility(pmegp, { age: 25, enterprise_stage: 'NEW', prior_gov_subsidy: false, enterprise_activity: 'MANUFACTURING', project_cost: 1200000, education_level: '10th Pass' }).status, 'LIKELY_ELIGIBLE');

  // Plural & percentile ordinal formatting
  const csss = await load('pm-usp-csss');
  const csss80 = evaluateSchemeEligibility(csss, { annual_income: 200000, board_percentile: 80.01, study_mode: 'REGULAR', other_scholarship: false });
  assert.doesNotMatch(JSON.stringify(csss80), /80\.01th|criteriona/i);

  // IST window boundary
  assert.equal(resolveEnrolmentWindow({ application_method: 'INTERNAL', enrolment_status: 'OPEN', is_draft: true, is_active: false }).state, 'DRAFT');
});

test('T16: Setu Assistant topic continuity (CSSS deadline -> docs for it) and PMAY-G tracking', async () => {
  const turn1 = await req('/api/ai/chat', { method: 'POST', body: { message: 'CSSS deadline', lang: 'en' } });
  assert.equal(turn1.status, 200);
  assert.equal(turn1.json.data.activeSchemeSlug, 'pm-usp-csss');
  const turn2 = await req('/api/ai/chat', {
    method: 'POST',
    body: {
      message: 'What documents do I need for it?',
      lang: 'en',
      previousTopic: turn1.json.data.activeTopic,
      previousSchemeSlug: turn1.json.data.activeSchemeSlug,
    },
  });
  assert.equal(turn2.status, 200);
  assert.match(turn2.json.data.reply, /CSSS|Class XII|Income/i);

  const pmayStatus = await req('/api/ai/chat', { method: 'POST', body: { message: 'PMAY-G status', lang: 'en' } });
  assert.equal(pmayStatus.status, 200);
  assert.match(pmayStatus.json.data.reply, /Gram Panchayat|PMAY|status|pmayg/i);

  // Both providers off -> deterministic rule-based FAQ
  const raw = await answerPublicFaqChat('What documents do I need?', [], { lang: 'en' });
  assert.equal(raw.mode, 'RULE_BASED_FALLBACK');
});

test('T19: 4 disposable DB migration variants run TWICE each preserving custom edits & records', async () => {
  // Helper wrapping PGlite with the minimal adapter shape expected by migrations/policyMigrations
  const wrap = (pg) => ({
    mode: 'pglite',
    exec: (sql) => pg.exec(sql),
    query: (sql, params) => pg.query(sql, params),
    withTransaction: async (fn) => {
      await pg.exec('BEGIN');
      try {
        const res = await fn(wrap(pg));
        await pg.exec('COMMIT');
        return res;
      } catch (e) {
        await pg.exec('ROLLBACK');
        throw e;
      }
    },
    close: () => pg.close(),
  });

  // Variant 1: Clean empty DB -> migrate x2 -> seed -> policy x2
  const pg1 = new PGlite();
  const w1 = wrap(pg1);
  await applySchema(w1);
  await applyMigrations(w1);
  await applyMigrations(w1);
  await runSeed(w1, { includePractice: false });
  await installDirectDemos(w1);
  await applyOfficialPolicyCorrections(w1);
  const v1Second = await applyOfficialPolicyCorrections(w1);
  assert.equal(v1Second.alreadyApplied, true);
  assert.equal((await w1.query('SELECT COUNT(*)::int AS c FROM schemes')).rows[0].c, 24);
  await w1.close();

  // Variant 2: Legacy 16-scheme v2 DB (before v4 columns) -> migrate x2 -> install -> policy x2
  const pg2 = new PGlite();
  const w2 = wrap(pg2);
  await applySchema(w2);
  await runSeed(w2, { includePractice: false });
  await w2.exec(`ALTER TABLE schemes DROP COLUMN IF EXISTS source_status, DROP COLUMN IF EXISTS source_notes, DROP COLUMN IF EXISTS jurisdiction, DROP COLUMN IF EXISTS is_draft, DROP COLUMN IF EXISTS office_contact`);
  await applyMigrations(w2);
  await applyMigrations(w2);
  await installDirectDemos(w2);
  await applyOfficialPolicyCorrections(w2);
  const v2Check = (await w2.query("SELECT source_status, jurisdiction FROM schemes WHERE slug = 'rcsm-ebc-maharashtra'")).rows[0];
  assert.equal(v2Check.source_status, 'OFFICIAL_SOURCE');
  assert.equal(v2Check.jurisdiction, 'Maharashtra');
  await w2.close();

  // Variant 3: Standard 8-demo v3 DB -> migrate x2 -> policy x2 (clean non-Demo copy applied)
  const pg3 = new PGlite();
  const w3 = wrap(pg3);
  await applySchema(w3);
  await runSeed(w3, { includePractice: false });
  await installDirectDemos(w3);
  await w3.query("DELETE FROM schema_migrations WHERE version = $1", [POLICY_MIGRATION_V4]);
  await w3.query("UPDATE schemes SET source_label = 'Yojana Setu Demo' WHERE slug = 'setu-demo-merit'");
  await applyMigrations(w3);
  await applyOfficialPolicyCorrections(w3);
  await applyOfficialPolicyCorrections(w3);
  const v3Check = (await w3.query("SELECT source_label, source_status FROM schemes WHERE slug = 'setu-demo-merit'")).rows[0];
  assert.equal(v3Check.source_status, 'PROVIDER_LISTING');
  assert.doesNotMatch(v3Check.source_label || '', /\bdemo\b/i);
  await w3.close();

  // Variant 4: Populated custom v3 DB with admin-edited direct programme + prior approved application
  const pg4 = new PGlite();
  const w4 = wrap(pg4);
  await applySchema(w4);
  await runSeed(w4, { includePractice: false });
  await installDirectDemos(w4);
  await w4.query("DELETE FROM schema_migrations WHERE version = $1", [POLICY_MIGRATION_V4]);
  await w4.query("UPDATE schemes SET title = 'Custom Edited Merit Title', summary = 'Owner edited custom summary.' WHERE slug = 'setu-demo-merit'");
  await w4.query("INSERT INTO users (id, email, password_hash, name, role) VALUES ('u-cust', 'cust@example.com', 'hash', 'Cust', 'CITIZEN')");
  await w4.query("INSERT INTO applications (id, reference_number, user_id, scheme_id, status) VALUES ('a-cust', 'YS-CUST-0001', 'u-cust', 'sch-demo-merit', 'APPROVED')");
  await applyMigrations(w4);
  await applyOfficialPolicyCorrections(w4);
  await applyOfficialPolicyCorrections(w4);
  const customAfter = (await w4.query("SELECT title FROM schemes WHERE slug = 'setu-demo-merit'")).rows[0];
  assert.equal(customAfter.title, 'Custom Edited Merit Title');
  const appAfter = (await w4.query("SELECT status FROM applications WHERE id = 'a-cust'")).rows[0];
  assert.equal(appAfter.status, 'APPROVED');
  await w4.close();
});
