import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import crypto from 'node:crypto';

// Hard safety guards: tests NEVER read .env or touch remote databases / live AI providers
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
const { DIRECT_DEMO_SLUGS } = await import('../db/directDemoProgrammes.js');
const { installDirectDemos } = await import('../scripts/installDirectDemos.js');
const { hideDirectDemos } = await import('../scripts/hideDirectDemos.js');
const { hashPassword } = await import('../server/auth.js');
const { answerPublicFaqChat } = await import('../server/ai.js');
const { translatePublicText } = await import('../server/sarvam.js');
const { default: app } = await import('../server/app.js');

let server;
let baseUrl;
let db;
const adminUsername = 'reviewer_' + crypto.randomUUID().slice(0, 8);
const adminPassword = crypto.randomUUID();

async function api(path, { method = 'GET', body, token, isFormData = false } = {}) {
  const headers = {};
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

before(async () => {
  db = await getDb();
  assert.equal(db.mode, 'pglite');
  await applySchema(db);
  await runSeed(db, { includePractice: false }); // Start from clean production-like 16-official baseline
  await db.query(
    `INSERT INTO users (id, email, username, password_hash, name, role) VALUES ($1, $2, $3, $4, 'Test Admin', 'ADMIN')`,
    [crypto.randomUUID(), 'test.reviewer@local.yojanasetu.invalid', adminUsername, hashPassword(adminPassword)]
  );
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  await db?.close?.();
});

test('clean 16 official baseline (6 external, 7 dual, 3 offline, 0 internal) stays intact', async () => {
  const schemes = await api('/api/schemes');
  const list = schemes.json.data.schemes;
  assert.equal(list.length, 16);
  assert.equal(list.filter((s) => s.application_method === 'EXTERNAL' && !s.secondary_method).length, 6);
  assert.equal(list.filter((s) => s.application_method === 'EXTERNAL' && s.secondary_method === 'OFFLINE').length, 7);
  assert.equal(list.filter((s) => s.application_method === 'OFFLINE').length, 3);
  assert.equal(list.filter((s) => s.application_method === 'INTERNAL').length, 0);

  // Method filter checks: dual-route schemes appear in BOTH filters, once each
  const portalOnly = await api('/api/schemes?method=EXTERNAL');
  assert.equal(portalOnly.json.data.schemes.length, 13);
  const inPerson = await api('/api/schemes?method=OFFLINE');
  assert.equal(inPerson.json.data.schemes.length, 10);

  // Before installer, /api/practice/schemes is empty
  const prac = await api('/api/practice/schemes');
  assert.equal(prac.json.data.length, 0);

  const stats = await api('/api/stats/public');
  assert.equal(stats.json.data.activeSchemes, 16);
  assert.equal(stats.json.data.onlineAccessSchemes, 13);
  assert.equal(stats.json.data.registeredCitizens, 0);
  assert.equal(stats.json.data.schemeCategories, 7);
  assert.equal(stats.json.data.applicationsSubmitted, 0);
  assert.equal(stats.json.data.demoProgrammes, 0);
});

test('dedicated 8-demo installer is additive, transactional, idempotent, and preserves deactivation', async () => {
  const run1 = await installDirectDemos(db);
  assert.equal(run1.insertedCount, 8);
  assert.equal(run1.skippedCount, 0);
  assert.equal(run1.verifiedDemoRows, 8);
  assert.equal(run1.officialSchemesUnchanged, 16);

  // Second run adds ZERO duplicates
  const run2 = await installDirectDemos(db);
  assert.equal(run2.insertedCount, 0);
  assert.equal(run2.skippedCount, 8);

  // Deactivate one demo programme and re-run installer -> must NEVER reopen it!
  await db.query("UPDATE schemes SET is_active = FALSE, title = 'Setu Senior Edited' WHERE slug = 'setu-demo-senior'");
  await installDirectDemos(db);
  const check = await db.query("SELECT is_active, title FROM schemes WHERE slug = 'setu-demo-senior'");
  assert.equal(check.rows[0].is_active, false);
  assert.equal(check.rows[0].title, 'Setu Senior Edited');
  // Restore for remaining tests
  await db.query("UPDATE schemes SET is_active = TRUE, title = 'Setu Senior Citizen Welfare Assistance' WHERE slug = 'setu-demo-senior'");

  // Verify exact 8 slugs appear inside unified /api/schemes (24 total: 16 official + 8 direct)
  // and /api/practice/schemes stays backwards-compatible with exact 8 slugs
  const prac = await api('/api/practice/schemes');
  assert.equal(prac.json.data.length, 8);
  assert.deepEqual(
    prac.json.data.map((s) => s.slug).sort(),
    [...DIRECT_DEMO_SLUGS].sort()
  );
  // Intentional v4 unified directory update: /api/schemes returns all 24 active schemes once each
  const allRes = await api('/api/schemes');
  assert.equal(allRes.json.data.schemes.length, 24);
  assert.equal(allRes.json.data.counts.official, 16);
  assert.equal(allRes.json.data.counts.direct, 8);
  assert.equal(allRes.json.data.schemes.filter((s) => s.application_method === 'INTERNAL').length, 8);
  assert.equal(allRes.json.data.schemes.filter((s) => s.application_method === 'EXTERNAL').length, 13);
  assert.equal(allRes.json.data.schemes.filter((s) => s.application_method === 'OFFLINE').length, 3);

  // Marathi translation works locally with zero AI keys (clean non-Demo copy)
  const pracMr = await api('/api/practice/schemes?lang=mr');
  assert.equal(pracMr.json.data[0].slug, 'setu-demo-merit');
  assert.match(pracMr.json.data[0].title, /सेतू विद्यार्थी गुणवत्ता शिष्यवृत्ती/);
  assert.equal(pracMr.json.data[0].translationFallback, false);

  // Public stats show dynamic overlapping metrics (24 total, 16 official, 8 direct, 13 portal, 10 in-person, 0 official apps)
  const stats = await api('/api/stats/public');
  assert.equal(stats.json.data.totalActiveSchemes, 24);
  assert.equal(stats.json.data.officialSchemes, 16);
  assert.equal(stats.json.data.onlineAccessSchemes, 13);
  assert.equal(stats.json.data.inPersonOptions, 10);
  assert.equal(stats.json.data.onlineOptions, 21);
  assert.equal(stats.json.data.demoProgrammes, 8);
  assert.equal(stats.json.data.applicationsSubmitted, 0);
});

test('full multipart citizen -> admin approve/reject workflow, missing-doc guard, and stats separation', async () => {
  const reg = await api('/api/auth/register', {
    method: 'POST',
    body: { name: 'Test Citizen', email: crypto.randomUUID() + '@example.com', password: crypto.randomUUID() },
  });
  assert.equal(reg.status, 201);
  const citizenToken = reg.session;

  const reg2 = await api('/api/auth/register', {
    method: 'POST',
    body: { name: 'Test Citizen', email: crypto.randomUUID() + '@example.com', password: crypto.randomUUID() },
  });
  assert.equal(reg2.status, 201);
  const citizen2Token = reg2.session;

  // Attempt to submit internal form to an EXTERNAL or OFFLINE scheme -> 400
  assert.equal((await api('/api/applications', { method: 'POST', token: citizenToken, body: { schemeId: 'pm-usp-csss' } })).status, 400);
  assert.equal((await api('/api/applications', { method: 'POST', token: citizenToken, body: { schemeId: 'ignoaps' } })).status, 400);

  // Private external tracker must NOT affect admin queue or public official stats
  const extSave = await api('/api/schemes/pm-usp-csss/external-tracker', {
    method: 'PUT',
    token: citizenToken,
    body: { tracker_status: 'SUBMITTED_EXTERNALLY', external_reference: 'NSP-2026-987654' },
  });
  assert.equal(extSave.status, 200);
  assert.equal(extSave.json.data.masked_reference, '•••••••••••7654');

  // Invalid file type rejected atomically with zero application created
  const badFd = new FormData();
  badFd.append('schemeId', 'setu-demo-merit');
  badFd.append('file_sample_marksheet', new Blob(['fake exe'], { type: 'application/x-msdownload' }), 'bad.exe');
  const badSubmit = await api('/api/applications', { method: 'POST', token: citizenToken, body: badFd, isFormData: true });
  assert.equal(badSubmit.status, 400);

  // Valid single multipart submission with BOTH required fictional files + demoProfile (20 yrs, ₹240,000)
  const fd = new FormData();
  fd.append('schemeId', 'setu-demo-merit');
  fd.append('applicantNote', 'Demo student scholarship request.');
  fd.append('demoProfile', JSON.stringify({ display_name: 'Fictional Student', age: 20, annual_income: 240000 }));
  fd.append('file_sample_marksheet', new Blob(['Test Marksheet TXT'], { type: 'text/plain' }), 'test-marksheet.txt');
  fd.append('file_sample_income_cert', new Blob(['Test Income Cert TXT'], { type: 'text/plain' }), 'test-income.txt');
  const submit = await api('/api/applications', { method: 'POST', token: citizenToken, body: fd, isFormData: true });
  assert.equal(submit.status, 201);
  assert.equal(submit.json.data.uploaded_count, 2);
  const appId = submit.json.data.id;
  const refNo = submit.json.data.reference_number;

  // Duplicate blocked with 409 + link to existing application
  const dup = await api('/api/applications', { method: 'POST', token: citizenToken, body: { schemeId: 'setu-demo-merit' } });
  assert.equal(dup.status, 409);
  assert.equal(dup.json.existingApplication.id, appId);

  // Missing required docs MUST now be rejected at submission (400)
  const missingDocsSubmit = await api('/api/applications', {
    method: 'POST',
    token: citizen2Token,
    body: { schemeId: 'setu-demo-merit', demoProfile: { age: 21, annual_income: 200000 } },
  });
  assert.equal(missingDocsSubmit.status, 400);
  assert.match(missingDocsSubmit.json.error, /attach all required sample documents/i);

  // Second citizen submits WITH sample docs to test flagging & rejection flow
  const fd2 = new FormData();
  fd2.append('schemeId', 'setu-demo-merit');
  fd2.append('demoProfile', JSON.stringify({ display_name: 'Citizen Sample', age: 21, annual_income: 200000 }));
  fd2.append('file_sample_marksheet', new Blob(['Test Marksheet TXT'], { type: 'text/plain' }), 'test-marksheet.txt');
  fd2.append('file_sample_income_cert', new Blob(['Test Income Cert TXT'], { type: 'text/plain' }), 'test-income.txt');
  const submit2 = await api('/api/applications', { method: 'POST', token: citizen2Token, body: fd2, isFormData: true });
  assert.equal(submit2.status, 201);
  const app2Id = submit2.json.data.id;

  // Ownership check: citizen 2 cannot read citizen 1's application
  assert.equal((await api(`/api/applications/${appId}`, { token: citizen2Token })).status, 403);

  // Admin login via username alias
  assert.equal((await api('/api/auth/login', { method: 'POST', body: { email: adminUsername, password: adminPassword, portal: 'CITIZEN' } })).status, 400);
  const adminOk = await api('/api/auth/login', { method: 'POST', body: { username: adminUsername, password: adminPassword, portal: 'ADMIN' } });
  assert.equal(adminOk.status, 200);
  const adminToken = adminOk.session;

  // Admin queue shows document progress and excludes external tracker
  const queue = await api('/api/admin/applications', { token: adminToken });
  assert.equal(queue.json.data.length, 2);
  const row1 = queue.json.data.find((r) => r.id === appId);
  assert.equal(row1.uploaded_docs_count, 2);
  assert.equal(row1.required_docs_count, 2);

  // Verify strict transition policy: advance app2 through DOCUMENT_VERIFICATION -> DEPARTMENT_REVIEW,
  // then confirm approval is BLOCKED when required docs are NOT verified!
  await api(`/api/admin/applications/${app2Id}/decision`, {
    method: 'PATCH',
    token: adminToken,
    body: { status: 'DOCUMENT_VERIFICATION', remark: 'Inspecting submitted checklist.' },
  });
  await api(`/api/admin/applications/${app2Id}/decision`, {
    method: 'PATCH',
    token: adminToken,
    body: { status: 'DEPARTMENT_REVIEW', remark: 'Forwarding to reviewer stage.' },
  });
  const blockedApprove = await api(`/api/admin/applications/${app2Id}/decision`, {
    method: 'PATCH',
    token: adminToken,
    body: { status: 'APPROVED', remark: 'Trying to approve without verifying docs.' },
  });
  assert.equal(blockedApprove.status, 400);
  assert.match(blockedApprove.json.error, /verif/i);

  // Verify documents & advance app1 through strict transition stages -> APPROVE
  const d1 = await api(`/api/applications/${appId}`, { token: adminToken });
  for (const doc of d1.json.data.documents) {
    await api(`/api/admin/applications/${appId}/documents/${doc.id}`, {
      method: 'PATCH',
      token: adminToken,
      body: { review_status: 'VERIFIED' },
    });
  }
  await api(`/api/admin/applications/${appId}/decision`, {
    method: 'PATCH',
    token: adminToken,
    body: { status: 'DOCUMENT_VERIFICATION', remark: 'Starting document check.' },
  });
  await api(`/api/admin/applications/${appId}/decision`, {
    method: 'PATCH',
    token: adminToken,
    body: { status: 'DEPARTMENT_REVIEW', remark: 'All sample docs verified.' },
  });
  const approved = await api(`/api/admin/applications/${appId}/decision`, {
    method: 'PATCH',
    token: adminToken,
    body: { status: 'APPROVED', remark: 'Both fictional sample documents verified in demo.' },
  });
  assert.equal(approved.status, 200);
  assert.equal(approved.json.data.status, 'APPROVED');

  // REJECT app2 with remark
  const rejected = await api(`/api/admin/applications/${app2Id}/decision`, {
    method: 'PATCH',
    token: adminToken,
    body: { status: 'REJECTED', remark: 'Missing required sample documents.' },
  });
  assert.equal(rejected.status, 200);

  // Admin overview reports dynamic exact counts
  const overview = await api('/api/admin/overview', { token: adminToken });
  assert.equal(overview.json.data.stats.totalActiveSchemes, 24);
  assert.equal(overview.json.data.stats.officialSchemes, 16);
  assert.equal(overview.json.data.stats.demoProgrammes, 8);
  assert.equal(overview.json.data.stats.directApplicationSchemes, 8);
  assert.equal(overview.json.data.stats.totalCitizens, 2);
  assert.equal(overview.json.data.stats.totalDirectSubmissions, 2);
  assert.equal(overview.json.data.stats.pendingReviews, 0);
  assert.equal(overview.json.data.stats.approvedCount, 1);
  assert.equal(overview.json.data.stats.rejectedCount, 1);

  // Public official submission statistic MUST STILL BE 0 even after approval!
  const publicStatsAfter = await api('/api/stats/public');
  assert.equal(publicStatsAfter.json.data.applicationsSubmitted, 0);
  assert.equal(publicStatsAfter.json.data.directSubmissions, 2);
  assert.equal(publicStatsAfter.json.data.registeredCitizens, 2);

  // Admin create INTERNAL preserves independent source provenance (never wipes source_url or source_label)
  // and blocks OFFICIAL_SOURCE without full verification fields
  const unverifiedAttempt = await api('/api/admin/schemes', {
    method: 'POST',
    token: adminToken,
    body: {
      title: 'Unverified Official Claim Programme',
      category: 'Education',
      summary: 'Attempt to claim official source without notes.',
      benefits: 'Illustrative benefit only.',
      apply_steps: 'Submit sample form inside Yojana Setu.',
      source_url: 'https://example.gov.in/should-stay-preserved',
      source_label: 'Department Notice Board',
      source_status: 'OFFICIAL_SOURCE',
      application_method: 'INTERNAL',
    },
  });
  assert.equal(unverifiedAttempt.status, 400);

  const createdDemo = await api('/api/admin/schemes', {
    method: 'POST',
    token: adminToken,
    body: {
      title: 'Temporary Admin Direct Programme',
      category: 'Education',
      summary: 'Temporary admin-created direct intake scheme.',
      benefits: 'Illustrative benefit only.',
      apply_steps: 'Submit sample form inside Yojana Setu.',
      source_url: 'https://example.gov.in/should-stay-preserved',
      source_label: 'Department Notice Board',
      source_status: 'PROVIDER_LISTING',
      application_method: 'INTERNAL',
      application_url: 'https://example.gov.in/apply',
    },
  });
  assert.equal(createdDemo.status, 201);
  assert.equal(createdDemo.json.data.application_method, 'INTERNAL');
  assert.equal(createdDemo.json.data.source_status, 'PROVIDER_LISTING');
  assert.equal(createdDemo.json.data.source_url, 'https://example.gov.in/should-stay-preserved');
  assert.equal(createdDemo.json.data.source_label, 'Department Notice Board');
  assert.equal(createdDemo.json.data.application_url, null);
  // Archive temporary scheme cleanly
  await api(`/api/admin/schemes/${createdDemo.json.data.id}/archive`, { method: 'POST', token: adminToken });

  // Verify citizen sees dated approval + remark (4 genuine stage events!)
  const citizenView = await api(`/api/applications/${refNo}`, { token: citizenToken });
  assert.equal(citizenView.json.data.application.status, 'APPROVED');
  assert.equal(citizenView.json.data.events.length, 4);

  // Narrow recovery helper hides ONLY the 8 demo programmes without deleting submissions
  const hidden = await hideDirectDemos(db);
  assert.equal(hidden.hiddenCount, 8);
  assert.equal((await api('/api/practice/schemes')).json.data.length, 0);
  assert.equal((await api('/api/schemes')).json.data.schemes.length, 16);
  assert.equal((await api(`/api/applications/${refNo}`, { token: citizenToken })).json.data.application.status, 'APPROVED');
});

test('Setu Assistant works in English, Marathi, and Romanized Marathi across unified directory', async () => {
  const en = await api('/api/ai/chat', {
    method: 'POST',
    body: { message: 'What are the schemes for student?', lang: 'en' },
  });
  assert.ok(en.json.data.matches.length >= 1);
  // Intentional v4 update: published direct programmes appear alongside official listings with route/provider info
  assert.ok(en.json.data.matches.some((m) => !m.slug.startsWith('setu-demo-')));

  const mr = await api('/api/ai/chat', {
    method: 'POST',
    body: { message: 'मला कॉलेजसाठी कोणती शिष्यवृत्ती मिळू शकते?', lang: 'mr' },
  });
  assert.ok(mr.json.data.matches.length >= 1);
  assert.match(mr.json.data.reply, /शिष्यवृत्ती/);

  const roman = await api('/api/ai/chat', {
    method: 'POST',
    body: { message: 'mala college sathi scholarship pahije', lang: 'mr' },
  });
  assert.ok(roman.json.data.matches.length >= 1);

  const noEdu = await answerPublicFaqChat('What are the schemes for student?', [
    {
      id: 'x',
      slug: 'ignoaps',
      title: 'IGNOAPS',
      short_title: 'IGNOAPS',
      category: 'Welfare',
      summary: 'Old age pension',
      is_active: true,
      is_archived: false,
      is_practice: false,
      documents: [],
    },
  ]);
  assert.equal(
    noEdu.reply,
    "I couldn't find a student-specific scholarship in the current scheme directory. Which course are you studying, and which state are you from?"
  );
});

test('Sarvam AI helper mocked tests: disabled, missing key, success, 429 quota, timeout, invalid output', async () => {
  const missing = await translatePublicText('Discover schemes', { targetLang: 'mr' });
  assert.equal(missing.ok, false);
  assert.equal(missing.reason, 'missing_key');

  process.env.SARVAM_API_KEY = crypto.randomUUID();
  process.env.SARVAM_ENABLED = 'false';
  assert.equal((await translatePublicText('Discover schemes', { targetLang: 'mr' })).reason, 'disabled_by_default');

  process.env.SARVAM_ENABLED = 'true';
  const okRes = await translatePublicText('Up to ₹50000 per year', {
    targetLang: 'mr',
    fetchImpl: async () => ({ ok: true, status: 200, json: async () => ({ translated_text: 'दरवर्षी ₹50000 पर्यंत' }) }),
  });
  assert.equal(okRes.ok, true);
  assert.equal(okRes.mode, 'SARVAM_AI');

  assert.equal(
    (await translatePublicText('Hello', { targetLang: 'mr', fetchImpl: async () => ({ ok: false, status: 429 }) })).reason,
    'quota_exceeded'
  );
  assert.equal(
    (
      await translatePublicText('Hello', {
        targetLang: 'mr',
        fetchImpl: async () => {
          const e = new Error('aborted');
          e.name = 'AbortError';
          throw e;
        },
      })
    ).reason,
    'timeout'
  );
  assert.equal(
    (await translatePublicText('Hello', { targetLang: 'mr', fetchImpl: async () => ({ ok: true, status: 200, json: async () => ({}) }) })).reason,
    'invalid_output'
  );

  delete process.env.SARVAM_API_KEY;
  delete process.env.SARVAM_ENABLED;
});
