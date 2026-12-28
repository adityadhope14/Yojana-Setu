import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';

// Strict test isolation: NEVER read .env or touch remote DBs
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
const { DIRECT_DEMO_SLUGS } = await import('../db/directDemoProgrammes.js');
const { installDirectDemos } = await import('../scripts/installDirectDemos.js');
const { runAdditiveMigrations } = await import('../server/migrations.js');
const { applyOfficialPolicyCorrections } = await import('../server/policyMigrations.js');
const { createDatabaseBackup } = await import('../scripts/backupDatabase.js');
const { runRelease } = await import('../scripts/releaseDirect.js');
const { hashPassword } = await import('../server/auth.js');
const { default: app } = await import('../server/app.js');

let db;
let server;
let baseUrl;
const citizen1Email = 'v3.citizen1@example.com';
const citizen1Pass = crypto.randomUUID();
const citizen2Email = 'v3.citizen2@example.com';
const citizen2Pass = crypto.randomUUID();
const adminUser = 'reviewer_' + crypto.randomUUID().slice(0, 8);
const adminPass = crypto.randomUUID();
const sampleBytes = Buffer.from('V3_EXISTING_SAMPLE_PDF_BYTES_CHECK');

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

  const c1Id = crypto.randomUUID();
  const c2Id = crypto.randomUUID();
  await db.query(
    `INSERT INTO users (id, email, username, password_hash, name, role) VALUES
       ($1, $2, NULL, $3, 'V3 Citizen One', 'CITIZEN'),
       ($4, $5, NULL, $6, 'V3 Citizen Two', 'CITIZEN'),
       ($7, $8, $9, $10, 'V3 Admin', 'ADMIN')`,
    [
      c1Id, citizen1Email, hashPassword(citizen1Pass),
      c2Id, citizen2Email, hashPassword(citizen2Pass),
      crypto.randomUUID(), 'v3_admin@local.yojanasetu.invalid', adminUser, hashPassword(adminPass),
    ]
  );
  await db.query(
    `INSERT INTO applications (id, reference_number, user_id, scheme_id, status, applicant_note)
     VALUES ('app-v3-keep', 'YS-V3-0001', $1, 'sch-demo-merit', 'APPROVED', 'Pre-existing v3 approval')`,
    [c1Id]
  );
  await db.query(
    `INSERT INTO application_documents (
       id, application_id, doc_key, doc_name, file_name, mime_type, file_size, file_data, is_sample, is_current, review_status, uploaded_by
     ) VALUES ('doc-v3-keep', 'app-v3-keep', 'sample_marksheet', 'Sample Marksheet', 'v3-doc.txt', 'text/plain', $1, $2, TRUE, TRUE, 'VERIFIED', $3)`,
    [sampleBytes.length, sampleBytes, c1Id]
  );

  // Downgrade DB explicitly to exact unmigrated v3 schema (drop ALL v4 columns!)
  await db.exec(`
    ALTER TABLE schemes
      DROP COLUMN IF EXISTS is_draft,
      DROP COLUMN IF EXISTS source_status,
      DROP COLUMN IF EXISTS source_notes,
      DROP COLUMN IF EXISTS jurisdiction,
      DROP COLUMN IF EXISTS office_contact;
    ALTER TABLE citizen_profiles DROP COLUMN IF EXISTS project_cost;
    ALTER TABLE applications
      DROP COLUMN IF EXISTS submission_route,
      DROP COLUMN IF EXISTS submission_provider;
    ALTER TABLE external_applications DROP COLUMN IF EXISTS route_type;
  `);

  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  await db?.close?.();
});

test('packaged app serves unmigrated v3 database cleanly (zero 42703 errors) and protects drafts', async () => {
  const h = await req('/api/health');
  assert.equal(h.status, 200);
  assert.equal(h.json.success, true);
  assert.equal(h.json.schemaV4Ready, false);

  const st = await req('/api/stats/public');
  assert.equal(st.status, 200);
  assert.equal(st.json.data.totalActiveSchemes, 24);
  assert.equal(st.json.data.officialSchemes, 16);
  assert.equal(st.json.data.directProgrammes, 8);
  assert.equal(st.json.data.onlineAccessSchemes, 13);
  assert.equal(st.json.data.inPersonOptions, 10);
  assert.equal(st.json.data.registeredCitizens, 2);

  const list = await req('/api/schemes?limit=100');
  assert.equal(list.status, 200);
  assert.equal(list.json.data.schemes.length, 24);
  for (const slug of DIRECT_DEMO_SLUGS) {
    assert.ok(list.json.data.schemes.some((s) => s.slug === slug), `Missing ${slug} on v3`);
  }

  assert.equal((await req('/api/schemes/suggestions?q=scholar')).status, 200);
  assert.equal((await req('/api/schemes/setu-demo-merit')).status, 200);
  assert.equal((await req('/api/eligibility/evaluate', { method: 'POST', body: { profile: { age: 20, annual_income: 240000 } } })).status, 200);
  assert.equal((await req('/api/ai/chat', { method: 'POST', body: { message: 'CSSS deadline', lang: 'en' } })).status, 200);

  // Existing citizen login + safe profile/tracker/application writes on v3
  const c1 = await req('/api/auth/login', { method: 'POST', body: { email: citizen1Email, password: citizen1Pass, portal: 'CITIZEN' } });
  assert.equal(c1.status, 200);
  const c1Token = c1.session;
  assert.equal((await req('/api/dashboard', { token: c1Token })).status, 200);
  assert.equal((await req('/api/profile', { method: 'PUT', token: c1Token, body: { state: 'Maharashtra', annual_income: 100000, project_cost: 500000 } })).status, 200);
  assert.equal((await req('/api/schemes/pm-usp-csss/external-tracker', { method: 'PUT', token: c1Token, body: { tracker_status: 'PREPARING' } })).status, 200);

  const c2 = await req('/api/auth/login', { method: 'POST', body: { email: citizen2Email, password: citizen2Pass, portal: 'CITIZEN' } });
  assert.equal(c2.status, 200);
  const fd = new FormData();
  fd.append('schemeId', 'setu-demo-merit');
  fd.append('demoProfile', JSON.stringify({ age: 20, annual_income: 200000 }));
  fd.append('file_sample_marksheet', new Blob(['m'], { type: 'text/plain' }), 'm.txt');
  fd.append('file_sample_income_cert', new Blob(['i'], { type: 'text/plain' }), 'i.txt');
  assert.equal((await req('/api/applications', { method: 'POST', token: c2.session, body: fd, isFormData: true })).status, 201);

  // Admin overview works, and draft save safely returns 409 (never silently publishes a draft on v3!)
  const adm = await req('/api/auth/login', { method: 'POST', body: { username: adminUser, password: adminPass, portal: 'ADMIN' } });
  assert.equal(adm.status, 200);
  assert.equal((await req('/api/admin/overview', { token: adm.session })).status, 200);
  const draftBlocked = await req('/api/admin/schemes', {
    method: 'POST',
    token: adm.session,
    body: {
      title: 'Blocked Draft On V3',
      category: 'Education',
      summary: 'Should not silently publish before migration.',
      benefits: 'Test benefit',
      apply_steps: 'Test steps',
      application_method: 'INTERNAL',
      is_draft: true,
    },
  });
  assert.equal(draftBlocked.status, 409);
  assert.match(draftBlocked.json.error, /v4 migration is required/i);
});

test('backupDatabase exports complete v3 snapshot (incl. BYTEA Base64) and v4 migration preserves all records', async () => {
  const tmpBackupDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ys-backup-test-'));
  try {
    const info = await createDatabaseBackup(db, { outDir: tmpBackupDir });
    assert.ok(info.bytes > 0);
    assert.match(info.sha256, /^[a-f0-9]{64}$/);
    assert.equal(info.tableCounts.users, 3);
    assert.equal(info.tableCounts.schemes, 24);
    assert.equal(info.tableCounts.applications, 2);
    assert.equal(info.tableCounts.application_documents, 3); // 1 original + 2 from c2

    const stat = fs.statSync(info.filePath);
    assert.equal(stat.mode & 0o777, 0o600);
    const parsed = JSON.parse(fs.readFileSync(info.filePath, 'utf8'));
    const origDoc = parsed.tables.application_documents.find((d) => d.id === 'doc-v3-keep');
    assert.equal(origDoc.file_data.__ys_type, 'bytea_b64');
    assert.deepEqual(Buffer.from(origDoc.file_data.data, 'base64'), sampleBytes);
  } finally {
    fs.rmSync(tmpBackupDir, { recursive: true, force: true });
  }

  // Upgrade v3 -> v4 additively and verify automatic capability re-probe
  await runAdditiveMigrations(db);
  await applyOfficialPolicyCorrections(db);
  await new Promise((r) => setTimeout(r, 5200));

  const hAfter = await req('/api/health');
  assert.equal(hAfter.status, 200);
  assert.equal(hAfter.json.schemaV4Ready, true);

  // Original citizen credentials, APPROVED app, BYTEA doc & backfilled submission_route preserved
  const c1After = await req('/api/auth/login', { method: 'POST', body: { email: citizen1Email, password: citizen1Pass, portal: 'CITIZEN' } });
  assert.equal(c1After.status, 200);
  const appAfter = await req('/api/applications/app-v3-keep', { token: c1After.session });
  assert.equal(appAfter.status, 200);
  assert.equal(appAfter.json.data.application.status, 'APPROVED');
  assert.equal(appAfter.json.data.application.submission_route, 'INTERNAL');
  const dl = await fetch(`${baseUrl}/api/applications/app-v3-keep/documents/doc-v3-keep/download`, {
    headers: { Authorization: `Bearer ${c1After.session}`, Connection: 'close' },
  });
  assert.equal(dl.status, 200);
  assert.deepEqual(Buffer.from(await dl.arrayBuffer()), sampleBytes);

  // Admin draft creation now works cleanly on migrated v4!
  const adm = await req('/api/auth/login', { method: 'POST', body: { username: adminUser, password: adminPass, portal: 'ADMIN' } });
  const draftOk = await req('/api/admin/schemes', {
    method: 'POST',
    token: adm.session,
    body: {
      title: 'Allowed Draft On V4',
      category: 'Education',
      summary: 'Draft creation succeeds cleanly once v4 columns exist.',
      benefits: 'Test benefit',
      apply_steps: 'Test steps',
      application_method: 'INTERNAL',
      is_draft: true,
    },
  });
  assert.equal(draftOk.status, 201);
  assert.equal(draftOk.json.data.is_draft, true);
});

test('releaseDirect handles unmigrated-v3 mock and prints rollback command on post-release failure', async () => {
  const okV3 = await runRelease({ dryRun: true, mock: true, simulateFail: 'unmigrated-v3' });
  assert.equal(okV3.ok, true);
  assert.equal(okV3.directAlreadyLive, true);

  const postFail = await runRelease({ dryRun: true, mock: true, simulateFail: 'post-release-fail' });
  assert.equal(postFail.ok, false);
  assert.ok(postFail.completedSteps.some((s) => s.startsWith('E4:')));
  process.exitCode = 0;
});
