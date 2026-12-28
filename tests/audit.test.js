import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import crypto from 'node:crypto';

// Strict test isolation: NEVER read .env or touch remote DBs / live AI providers
process.env.YOJANA_IGNORE_DOTENV = '1';
process.env.FORCE_PGLITE = '1';
process.env.PGLITE_DATA_DIR = ':memory:';
process.env.NODE_ENV = 'test';
delete process.env.DATABASE_URL;
delete process.env.GEMINI_API_KEY;
delete process.env.SARVAM_API_KEY;
delete process.env.SARVAM_ENABLED;

const { getDb, applySchema } = await import('../server/db.js');
const { runSeed } = await import('../db/seed.js');
const { applyOfficialPolicyCorrections } = await import('../server/policyMigrations.js');
const { installDirectDemos, activateDirectDemos } = await import('../scripts/installDirectDemos.js');
const { hideDirectDemos, restoreDirectDemos } = await import('../scripts/hideDirectDemos.js');
const { evaluateSchemeEligibility, computeDocumentReadiness } = await import('../server/eligibility.js');
const { resolveEnrolmentWindow } = await import('../server/enrolmentWindow.js');
const { answerPublicFaqChat } = await import('../server/ai.js');
const { INDIA_STATES, INDIA_UTS, INDIA_LOCATIONS } = await import('../server/locations.js');
const { parseAndValidateDbUri, runRelease } = await import('../scripts/releaseDirect.js');
const { TRANSLATIONS } = await import('../src/i18n/translations.js');
const { hashPassword } = await import('../server/auth.js');
const { default: app } = await import('../server/app.js');

let db;
let server;
let baseUrl;
const adminUser = 'reviewer_' + crypto.randomUUID().slice(0, 8);
const adminPass = crypto.randomUUID();

async function req(path, { method = 'GET', body, token, isFormData = false } = {}) {
  const headers = { Connection: 'close' };
  if (!isFormData) headers['Content-Type'] = 'application/json';
  if (token) headers.Cookie = `ys_session=${token}`;
  const res = await fetch(`${baseUrl}${path}`, {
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

async function getHydratedScheme(slug) {
  const s = (await db.query('SELECT * FROM schemes WHERE slug = $1 LIMIT 1', [slug])).rows[0];
  const r = (await db.query('SELECT * FROM scheme_rules WHERE scheme_id = $1 ORDER BY sort_order ASC', [s.id])).rows;
  return { ...s, rules: r };
}

before(async () => {
  db = await getDb();
  assert.equal(db.mode, 'pglite');
  await applySchema(db);
  await runSeed(db, { includePractice: false });
  await applyOfficialPolicyCorrections(db);
  await db.query(
    `INSERT INTO users (id, email, username, password_hash, name, role) VALUES ($1,$2,$3,$4,'Audit Admin','ADMIN')`,
    [crypto.randomUUID(), 'audit_admin@local.yojanasetu.invalid', adminUser, hashPassword(adminPass)]
  );
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  await db?.close?.();
});

test('[03] PM-Vidyalaxmi separates loan eligibility from 3% interest subvention', async () => {
  const scheme = await getHydratedScheme('pm-vidyalaxmi');

  // ₹9L, merit, confirmed QHEI -> Loan LIKELY_ELIGIBLE, 3% Subsidy NOT_ELIGIBLE
  const r9L = evaluateSchemeEligibility(scheme, { annual_income: 900000, admission_route: 'MERIT', is_qhei: true });
  assert.equal(r9L.status, 'LIKELY_ELIGIBLE');
  assert.equal(r9L.secondaryBenefit.status, 'NOT_ELIGIBLE');

  // ₹2L, management quota, confirmed QHEI -> Loan NOT_ELIGIBLE
  const rMgmt = evaluateSchemeEligibility(scheme, { annual_income: 200000, admission_route: 'MANAGEMENT', is_qhei: true });
  assert.equal(rMgmt.status, 'NOT_ELIGIBLE');

  // Exact ₹8,00,000 vs ₹8,00,001 subsidy boundary
  assert.equal(evaluateSchemeEligibility(scheme, { annual_income: 800000, admission_route: 'MERIT', is_qhei: true }).secondaryBenefit.status, 'LIKELY_ELIGIBLE');
  assert.equal(evaluateSchemeEligibility(scheme, { annual_income: 800001, admission_route: 'MERIT', is_qhei: true }).secondaryBenefit.status, 'NOT_ELIGIBLE');

  // Missing admission type or QHEI -> NEEDS_CONFIRMATION
  assert.equal(evaluateSchemeEligibility(scheme, { annual_income: 200000, is_qhei: true }).status, 'NEEDS_CONFIRMATION');
  assert.equal(evaluateSchemeEligibility(scheme, { annual_income: 200000, admission_route: 'MERIT', institution_eligible: true }).status, 'NEEDS_CONFIRMATION');
});

test('[04] PMAY-G uses individual monthly earnings <= ₹15,000 (not annual ₹1,80,000 proxy)', async () => {
  const scheme = await getHydratedScheme('pmay-g');
  // Two earners at ₹10,000 each (highest single = 10,000) -> PASS
  assert.equal(evaluateSchemeEligibility(scheme, { residence_area: 'RURAL', is_tax_payer: false, highest_monthly_earnings: 10000, annual_income: 240000 }).status, 'LIKELY_ELIGIBLE');
  // Exact boundary ₹15,000 -> PASS, ₹15,001 -> FAIL
  assert.equal(evaluateSchemeEligibility(scheme, { residence_area: 'RURAL', is_tax_payer: false, highest_monthly_earnings: 15000 }).status, 'LIKELY_ELIGIBLE');
  assert.equal(evaluateSchemeEligibility(scheme, { residence_area: 'RURAL', is_tax_payer: false, highest_monthly_earnings: 15001 }).status, 'NOT_ELIGIBLE');
  // Missing monthly earnings -> NEEDS_CONFIRMATION
  assert.equal(evaluateSchemeEligibility(scheme, { residence_area: 'RURAL', is_tax_payer: false, annual_income: 120000 }).status, 'NEEDS_CONFIRMATION');
});

test('[05] PMEGP & MUDRA never pass on age alone', async () => {
  const pmegp = await getHydratedScheme('pmegp');
  const pmmy = await getHydratedScheme('pmmy-mudra');
  assert.equal(evaluateSchemeEligibility(pmegp, { age: 25 }).status, 'NEEDS_CONFIRMATION');
  assert.equal(evaluateSchemeEligibility(pmmy, { age: 25 }).status, 'NEEDS_CONFIRMATION');
  assert.equal(evaluateSchemeEligibility(pmegp, { age: 25, enterprise_stage: 'NEW', prior_gov_subsidy: false }).status, 'LIKELY_ELIGIBLE');
  assert.equal(evaluateSchemeEligibility(pmegp, { age: 25, enterprise_stage: 'EXISTING', prior_gov_subsidy: false }).status, 'NOT_ELIGIBLE');
  assert.equal(evaluateSchemeEligibility(pmmy, { age: 25, enterprise_activity: 'SERVICE' }).status, 'LIKELY_ELIGIBLE');
});

test('[06] PMMVY uses maternity + OR qualifying group; SSY uses girl_child_age < 10', async () => {
  const pmmvy = await getHydratedScheme('pmmvy');
  // Female + ₹2.2L without maternity context -> NEEDS_CONFIRMATION
  assert.equal(evaluateSchemeEligibility(pmmvy, { gender: 'FEMALE', annual_income: 220000 }).status, 'NEEDS_CONFIRMATION');
  // Pregnant + non-gov + qualifying target group WITHOUT child_order -> NEEDS_CONFIRMATION (PMMVY 2.0!)
  assert.equal(evaluateSchemeEligibility(pmmvy, { gender: 'FEMALE', age: 24, maternity_status: 'PREGNANT', regular_gov_employee: false, pmmvy_target_group: true }).status, 'NEEDS_CONFIRMATION');
  // Pregnant + non-gov + qualifying target group + 1st child (even if income omitted) -> OR group PASS
  assert.equal(evaluateSchemeEligibility(pmmvy, { gender: 'FEMALE', age: 24, maternity_status: 'PREGNANT', regular_gov_employee: false, pmmvy_target_group: true, child_order: 'FIRST' }).status, 'LIKELY_ELIGIBLE');
  // 2nd child boy -> NOT_ELIGIBLE; 2nd child girl -> LIKELY_ELIGIBLE
  assert.equal(evaluateSchemeEligibility(pmmvy, { gender: 'FEMALE', age: 24, maternity_status: 'PREGNANT', regular_gov_employee: false, pmmvy_target_group: true, child_order: 'SECOND', second_child_is_girl: false }).status, 'NOT_ELIGIBLE');
  assert.equal(evaluateSchemeEligibility(pmmvy, { gender: 'FEMALE', age: 24, maternity_status: 'PREGNANT', regular_gov_employee: false, pmmvy_target_group: true, child_order: 'SECOND', second_child_is_girl: true }).status, 'LIKELY_ELIGIBLE');
  // SSY distinguishes girl child age from adult guardian age
  const ssy = await getHydratedScheme('sukanya-samriddhi-yojana');
  assert.equal(evaluateSchemeEligibility(ssy, { age: 32 }).status, 'NEEDS_CONFIRMATION');
  assert.equal(evaluateSchemeEligibility(ssy, { age: 32, girl_child_age: 6 }).status, 'LIKELY_ELIGIBLE');
  assert.equal(evaluateSchemeEligibility(ssy, { age: 32, girl_child_age: 10 }).status, 'NOT_ELIGIBLE');
});

test('[20] PM-USP CSSS enforces strictly > 80th percentile', async () => {
  const csss = await getHydratedScheme('pm-usp-csss');
  const base = { annual_income: 240000, study_mode: 'REGULAR', other_scholarship: false, course_level: 'UG' };
  assert.equal(evaluateSchemeEligibility(csss, { ...base, board_percentile: 79.99 }).status, 'NOT_ELIGIBLE');
  assert.equal(evaluateSchemeEligibility(csss, { ...base, board_percentile: 80 }).status, 'NOT_ELIGIBLE');
  assert.equal(evaluateSchemeEligibility(csss, { ...base, board_percentile: 80.01 }).status, 'LIKELY_ELIGIBLE');
  assert.equal(evaluateSchemeEligibility(csss, { ...base, board_percentile: 100 }).status, 'LIKELY_ELIGIBLE');
  assert.equal(evaluateSchemeEligibility(csss, { ...base, board_percentile: 105 }).status, 'NEEDS_CONFIRMATION');
  assert.equal(evaluateSchemeEligibility(csss, { ...base }).status, 'NEEDS_CONFIRMATION');
});

test('[30] prepared inactive gate hides 8 demos from old app until activated', async () => {
  const prep = await installDirectDemos(db, { prepareInactive: true });
  assert.equal(prep.insertedCount, 8);
  assert.equal(prep.activeDemos, 0);
  assert.equal((await req('/api/practice/schemes')).json.data.length, 0);

  const act = await activateDirectDemos(db);
  assert.equal(act.activatedCount, 8);
  assert.equal((await req('/api/practice/schemes')).json.data.length, 8);

  const hide = await hideDirectDemos(db);
  assert.equal(hide.hiddenCount, 8);
  assert.equal((await req('/api/practice/schemes')).json.data.length, 0);

  const rest = await restoreDirectDemos(db);
  assert.equal(rest.restoredCount, 8);
  assert.equal((await req('/api/practice/schemes')).json.data.length, 8);
});

test('[07][08][09][13][16][18][19] eligibility gate, flagged docs, immutable final decision, concurrency & repeat demo', async () => {
  const reg = await req('/api/auth/register', { method: 'POST', body: { name: 'Real Private Name', email: 'private.citizen@example.com', password: crypto.randomUUID() } });
  const cToken = reg.session;
  const adminToken = (await req('/api/auth/login', { method: 'POST', body: { username: adminUser, password: adminPass, portal: 'ADMIN' } })).session;

  // Age boundaries: 17 FAIL, 26 FAIL, 34 FAIL
  assert.equal((await req('/api/applications', { method: 'POST', token: cToken, body: { schemeId: 'setu-demo-merit', demoProfile: { age: 17, annual_income: 240000 } } })).status, 400);
  assert.equal((await req('/api/applications', { method: 'POST', token: cToken, body: { schemeId: 'setu-demo-merit', demoProfile: { age: 26, annual_income: 240000 } } })).status, 400);
  assert.equal((await req('/api/applications', { method: 'POST', token: cToken, body: { schemeId: 'setu-demo-merit', demoProfile: { age: 34, annual_income: 240000 } } })).status, 400);

  // Valid Attempt #1 (age 20, ₹240,000, fictional alias, 2 sample files)
  const fd = new FormData();
  fd.append('schemeId', 'setu-demo-merit');
  fd.append('demoProfile', JSON.stringify({ display_name: 'Fictional Merit Alias', age: 20, annual_income: 240000 }));
  fd.append('file_sample_marksheet', new Blob(['marksheet'], { type: 'text/plain' }), 'marksheet-v1.txt');
  fd.append('file_sample_income_cert', new Blob(['income'], { type: 'text/plain' }), 'income-v1.txt');
  const sub1 = await req('/api/applications', { method: 'POST', token: cToken, body: fd, isFormData: true });
  assert.equal(sub1.status, 201);
  const app1Id = sub1.json.data.id;

  // Privacy [18]: fictional alias shown in queue, citizen email omitted!
  const q = await req('/api/admin/applications', { token: adminToken });
  assert.equal(q.json.data[0].applicant_name, 'Fictional Merit Alias');
  assert.equal(q.json.data[0].applicant_email, null);

  // Flag BOTH docs -> 0 verified, 2 flagged -> cannot approve even after advancing stage!
  const d1 = await req(`/api/applications/${app1Id}`, { token: adminToken });
  for (const doc of d1.json.data.documents) {
    await req(`/api/admin/applications/${app1Id}/documents/${doc.id}`, {
      method: 'PATCH', token: adminToken, body: { review_status: 'ISSUE_NOTED', review_remark: 'Blurry sample' },
    });
  }
  const rdFlagged = computeDocumentReadiness(d1.json.data.requiredDocuments, (await req(`/api/applications/${app1Id}`, { token: adminToken })).json.data.documents);
  assert.equal(rdFlagged.flaggedCount, 2);
  assert.equal(rdFlagged.verifiedCount, 0);

  // Step through strict transition policy: SUBMITTED -> DOCUMENT_VERIFICATION -> CORRECTION_REQUIRED
  assert.equal((await req(`/api/admin/applications/${app1Id}/decision`, { method: 'PATCH', token: adminToken, body: { status: 'APPROVED', remark: 'Skip stages blocked' } })).status, 400);
  assert.equal((await req(`/api/admin/applications/${app1Id}/decision`, { method: 'PATCH', token: adminToken, body: { status: 'DOCUMENT_VERIFICATION', remark: 'Checking docs' } })).status, 200);
  assert.equal((await req(`/api/admin/applications/${app1Id}/decision`, { method: 'PATCH', token: adminToken, body: { status: 'CORRECTION_REQUIRED', remark: 'Replace both flagged samples' } })).status, 200);

  // Replace both files -> old versions preserved as is_current=FALSE, status resets to DOCUMENT_VERIFICATION
  const oldDocs = (await req(`/api/applications/${app1Id}`, { token: cToken })).json.data.documents;
  for (const docKey of ['sample_marksheet', 'sample_income_cert']) {
    const rfd = new FormData();
    rfd.append('docKey', docKey);
    rfd.append('replace', 'true');
    rfd.append('file', new Blob(['clean replacement'], { type: 'text/plain' }), `${docKey}-v2.txt`);
    assert.equal((await req(`/api/applications/${app1Id}/documents`, { method: 'POST', token: cToken, body: rfd, isFormData: true })).status, 201);
  }
  assert.equal(oldDocs.length, 2);
  const afterReplace = (await req(`/api/applications/${app1Id}`, { token: adminToken })).json.data;
  assert.equal(afterReplace.application.status, 'DOCUMENT_VERIFICATION');
  assert.equal(afterReplace.readiness.supersededCount, 2);
  assert.equal(afterReplace.readiness.verifiedCount, 0);

  // Verify current files & move to DEPARTMENT_REVIEW -> stale version 409 check -> APPROVE
  for (const doc of afterReplace.documents.filter((d) => d.is_current)) {
    assert.equal((await req(`/api/admin/applications/${app1Id}/documents/${doc.id}`, { method: 'PATCH', token: adminToken, body: { review_status: 'VERIFIED' } })).status, 200);
  }
  const stale = await req(`/api/admin/applications/${app1Id}/decision`, { method: 'PATCH', token: adminToken, body: { status: 'DEPARTMENT_REVIEW', remark: 'Stale test', expectedVersion: 1 } });
  assert.equal(stale.status, 409);

  const curVer = (await req(`/api/applications/${app1Id}`, { token: adminToken })).json.data.application.version;
  assert.equal((await req(`/api/admin/applications/${app1Id}/decision`, { method: 'PATCH', token: adminToken, body: { status: 'DEPARTMENT_REVIEW', remark: 'Docs verified', expectedVersion: curVer } })).status, 200);
  const curVer2 = (await req(`/api/applications/${app1Id}`, { token: adminToken })).json.data.application.version;
  assert.equal((await req(`/api/admin/applications/${app1Id}/decision`, { method: 'PATCH', token: adminToken, body: { status: 'APPROVED', remark: 'Approved in demo', expectedVersion: curVer2 } })).status, 200);

  // Final decision is READ-ONLY: replace & re-review blocked 409!
  const lockFd = new FormData();
  lockFd.append('docKey', 'sample_marksheet');
  lockFd.append('replace', 'true');
  lockFd.append('file', new Blob(['blocked'], { type: 'text/plain' }), 'late.txt');
  assert.equal((await req(`/api/applications/${app1Id}/documents`, { method: 'POST', token: cToken, body: lockFd, isFormData: true })).status, 409);
  assert.equal((await req(`/api/admin/applications/${app1Id}/decision`, { method: 'PATCH', token: adminToken, body: { status: 'REJECTED', remark: 'Late overwrite' } })).status, 409);

  // Repeatable direct submission [16]: start Attempt #2 WITH sample docs cleanly while Attempt #1 stays APPROVED!
  const fd2 = new FormData();
  fd2.append('schemeId', 'setu-demo-merit');
  fd2.append('demoProfile', JSON.stringify({ display_name: 'Fictional Attempt 2', age: 21, annual_income: 200000 }));
  fd2.append('file_sample_marksheet', new Blob(['marksheet v2'], { type: 'text/plain' }), 'm2.txt');
  fd2.append('file_sample_income_cert', new Blob(['income v2'], { type: 'text/plain' }), 'i2.txt');
  const sub2 = await req('/api/applications', { method: 'POST', token: cToken, body: fd2, isFormData: true });
  assert.equal(sub2.status, 201);
  const app2Id = sub2.json.data.id;
  assert.notEqual(app2Id, app1Id);
  assert.equal((await req(`/api/applications/${app1Id}`, { token: cToken })).json.data.application.status, 'APPROVED');

  // [19] Closed internal window blocks new submission
  assert.equal(resolveEnrolmentWindow({ application_method: 'INTERNAL', enrolment_status: 'CLOSED', is_active: true }).canAcceptInternalSubmission, false);
  assert.equal(resolveEnrolmentWindow({ application_method: 'INTERNAL', enrolment_status: 'OPEN', is_active: true, deadline: '2020-01-01' }).canAcceptInternalSubmission, false);
  assert.equal(resolveEnrolmentWindow({ application_method: 'INTERNAL', enrolment_status: 'OPEN', is_active: true, window_start_date: '2099-01-01' }).canAcceptInternalSubmission, false);
});

test('[10] Setu Assistant handles age, Marathi numerals, disability/gender exclusions, no-loan, and direct demo guide', async () => {
  const allSchemes = (await db.query('SELECT * FROM schemes WHERE is_practice = FALSE AND is_active = TRUE')).rows;

  // 25yo pension -> excludes IGNOAPS, returns APY conditionally
  const p25 = await answerPublicFaqChat('I am 25 years old, which pension can I apply for?', allSchemes);
  assert.equal(p25.matches.some((m) => m.slug === 'ignoaps'), false);
  assert.equal(p25.matches.some((m) => m.slug === 'atal-pension-yojana'), true);

  // Marathi numerals २५
  const p25Mr = await answerPublicFaqChat('माझे वय २५ वर्षे आहे. मला कोणती पेन्शन योजना लागू होऊ शकते?', allSchemes, { lang: 'mr' });
  assert.equal(p25Mr.matches.some((m) => m.slug === 'ignoaps'), false);
  assert.equal(p25Mr.matches.some((m) => m.slug === 'atal-pension-yojana'), true);

  // Male non-disabled student -> excludes Pragati & Saksham
  const maleStud = await answerPublicFaqChat('I am a male student without a disability. What scholarships can I get?', allSchemes);
  assert.equal(maleStud.matches.some((m) => m.slug === 'aicte-pragati' || m.slug === 'aicte-saksham'), false);

  // Marathi no-loan exclusion
  const noLoan = await answerPublicFaqChat('मला शिष्यवृत्ती हवी आहे, कर्ज नको.', allSchemes, { lang: 'mr' });
  assert.equal(noLoan.matches.some((m) => m.slug === 'pm-vidyalaxmi'), false);

  // Direct application guide with active vs zero direct programmes
  const demoOk = await answerPublicFaqChat('How do I apply directly on Yojana Setu?', allSchemes, { demoCount: 8 });
  assert.match(demoOk.reply, /YS reference/i);
  const demoNone = await answerPublicFaqChat('How do I apply directly on Yojana Setu?', allSchemes, { demoCount: 0 });
  assert.match(demoNone.reply, /No Yojana Setu direct-application/i);
});

test('[21][22] translation key parity (EN/MR) and complete 28 states + 8 UTs', () => {
  const enKeys = Object.keys(TRANSLATIONS.en).sort();
  const mrKeys = Object.keys(TRANSLATIONS.mr).sort();
  assert.deepEqual(mrKeys, enKeys);
  assert.equal(INDIA_STATES.length, 28);
  assert.equal(INDIA_UTS.length, 8);
  assert.equal(INDIA_LOCATIONS.length, 36);
});

test('[24] Report an Issue creates persistent ticket and admin resolves it', async () => {
  const reg = await req('/api/auth/register', { method: 'POST', body: { name: 'Support Citizen', email: 'sup.test@example.com', password: crypto.randomUUID() } });
  const cToken = reg.session;
  const adminToken = (await req('/api/auth/login', { method: 'POST', body: { username: adminUser, password: adminPass, portal: 'ADMIN' } })).session;

  const created = await req('/api/support/tickets', { method: 'POST', token: cToken, body: { category: 'LINK', page_path: '/schemes', description: 'Sample broken link test description.' } });
  assert.equal(created.status, 201);
  assert.match(created.json.data.reference_number, /^YS-SUP-/);

  const upd = await req(`/api/admin/support/tickets/${created.json.data.id}`, { method: 'PATCH', token: adminToken, body: { status: 'RESOLVED', admin_note: 'Verified and updated.' } });
  assert.equal(upd.status, 200);
  assert.equal(upd.json.data.status, 'RESOLVED');

  const mine = await req('/api/support/tickets/mine', { token: cToken });
  assert.equal(mine.json.data[0].status, 'RESOLVED');
  assert.equal(mine.json.data[0].admin_note, 'Verified and updated.');
});

test('[01-06][20] repeated policy migrations leave zero duplicates and profile persists all 12 new fields', async () => {
  // Run policy migration a SECOND time (plus third) against populated DB
  const r2 = await applyOfficialPolicyCorrections(db);
  assert.equal(r2.alreadyApplied, true);
  await applyOfficialPolicyCorrections(db);

  // PM-Vidyalaxmi must have EXACTLY 3 rules (zero duplicate QHEI or interest-subvention rows)
  const vidyaRules = (await db.query(
    `SELECT sr.field, sr.operator, COALESCE(sr.benefit_scope, 'PRIMARY') AS scope
     FROM scheme_rules sr JOIN schemes s ON s.id = sr.scheme_id
     WHERE s.slug = 'pm-vidyalaxmi' ORDER BY scope, sr.field`
  )).rows;
  assert.equal(vidyaRules.length, 3);
  assert.deepEqual(vidyaRules, [
    { field: 'annual_income', operator: '<=', scope: 'INTEREST_SUBVENTION' },
    { field: 'admission_route', operator: 'IN', scope: 'PRIMARY' },
    { field: 'is_qhei', operator: '=', scope: 'PRIMARY' },
  ]);

  // Zero exact duplicate (scheme_id, field, operator, benefit_scope) rows anywhere
  const dupes = (await db.query(
    `SELECT scheme_id, field, operator, COALESCE(benefit_scope, 'PRIMARY') AS scope, COUNT(*)::int AS cnt
     FROM scheme_rules
     GROUP BY scheme_id, field, operator, COALESCE(benefit_scope, 'PRIMARY')
     HAVING COUNT(*) > 1`
  )).rows;
  assert.deepEqual(dupes, []);

  // Round-trip persistence of all 12 new eligibility fields via PUT /api/profile -> GET /api/profile
  const reg = await req('/api/auth/register', {
    method: 'POST',
    body: { name: 'Field Check Citizen', email: 'fields.check@example.com', password: crypto.randomUUID() },
  });
  const token = reg.session;
  const payload = {
    dob: '2000-06-15',
    gender: 'FEMALE',
    residence_area: 'RURAL',
    is_tax_payer: false,
    admission_route: 'MERIT',
    is_qhei: true,
    highest_monthly_earnings: 12000,
    enterprise_stage: 'NEW',
    enterprise_activity: 'SERVICE',
    prior_gov_subsidy: false,
    repaid_tarun_loan: true,
    maternity_status: 'PREGNANT',
    child_order: 'SECOND',
    second_child_is_girl: true,
    pmmvy_target_group: true,
    regular_gov_employee: false,
    girl_child_age: 6,
  };
  const putRes = await req('/api/profile', { method: 'PUT', token, body: payload });
  assert.equal(putRes.status, 200);
  const getRes = await req('/api/profile', { token });
  assert.equal(getRes.status, 200);
  for (const [key, expected] of Object.entries(payload)) {
    assert.equal(getRes.json.data[key], expected, `Profile field mismatch for ${key}`);
  }

  // Verify live evaluator uses persisted fields cleanly
  const evalRes = await req('/api/eligibility/evaluate', { method: 'POST', body: { profile: getRes.json.data } });
  assert.equal(evalRes.status, 200);
  const bySlug = Object.fromEntries(evalRes.json.data.results.map((r) => [r.scheme.slug, r]));
  assert.equal(bySlug['pm-vidyalaxmi'].eligibility.status, 'LIKELY_ELIGIBLE');
  assert.equal(bySlug['pmay-g'].eligibility.status, 'LIKELY_ELIGIBLE');
  assert.equal(bySlug['pmegp'].eligibility.status, 'LIKELY_ELIGIBLE');
  assert.equal(bySlug['pmmy-mudra'].eligibility.status, 'LIKELY_ELIGIBLE');
  assert.equal(bySlug['pmmvy'].eligibility.status, 'LIKELY_ELIGIBLE');
  assert.equal(bySlug['sukanya-samriddhi-yojana'].eligibility.status, 'LIKELY_ELIGIBLE');
});

test('[27][28][29] release helper placeholder check and failure abort simulations', async () => {
  // Placeholder detection & single encoding for reserved characters
  assert.throws(() => parseAndValidateDbUri('postgresql://user:[YOUR-PASSWORD]@host:5432/db', null), /placeholder/i);
  const encoded = parseAndValidateDbUri('postgresql://user:[YOUR-DATABASE-PASSWORD]@host:5432/db', () => 'p@ss#word%1');
  assert.ok(encoded.connectionString.includes('p%40ss%23word%251'));
  assert.ok(!encoded.connectionString.includes('%2540')); // no double-encoding!

  // Abort simulations all stop cleanly with ok=false
  for (const mode of ['wrong-project', 'placeholder', 'bad-db', 'backup-unconfirmed', 'missing-asset', 'protected-html', 'drift', 'failed-migration', 'failed-promote', 'missing-demo', 'post-release-fail']) {
    const res = await runRelease({ dryRun: true, mock: true, simulateFail: mode });
    assert.equal(res.ok, false, `Expected failure for simulateFail=${mode}`);
  }
  const okLiveSim = await runRelease({ dryRun: true, mock: true, mockPreExistingActiveDirects: 8 });
  assert.equal(okLiveSim.ok, true);
  assert.equal(okLiveSim.directAlreadyLive, true);
  const okFirstSim = await runRelease({ dryRun: true, mock: true, mockPreExistingActiveDirects: 0 });
  assert.equal(okFirstSim.ok, true);
  assert.equal(okFirstSim.directAlreadyLive, false);
  process.exitCode = 0; // Reset exit code set by simulated failures above
});
