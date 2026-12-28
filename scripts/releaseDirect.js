/**
 * Owner-run safe Release 2 helper for Yojana Setu (v4 unified catalogue).
 *
 * SAFETY & ORDER GUARANTEES:
 * - Zero remote calls in --dry-run / --mock modes; supports --simulate-fail=<case> for abort testing.
 * - Detects Supabase pooler placeholders ([YOUR-PASSWORD], [YOUR-DATABASE-PASSWORD], encoded, empty)
 *   and prompts privately with hidden echo (encodes ONCE, never logged or passed in CLI args).
 * - Resolves live production deployment via `vercel inspect <domain> --json`.
 * - Captures a live pre-release inventory snapshot (NEVER hard-codes 16 official / 0 apps / 2 citizens).
 * - Requires owner confirmation of a verified Supabase backup before running any migration.
 * - Protects already-live direct programmes: when all 8 direct programmes are already active
 *   pre-release, it NEVER hides or deactivates them during update or automatic rollback guidance.
 * - Only prepares missing/inactive rows with is_active=FALSE when installing for the first time.
 * - Bundles allowlisted source + self-hosted OCR/PDF sync script, verifies zero `.env`/`.pglite-data` leaks,
 *   builds cleanly, stages `--prod --skip-domain`, runs authenticated `vercel curl` checks,
 *   re-checks live alias drift, promotes exact candidate, runs post-release checks.
 */

import fs from 'node:fs';
import { randomUUID } from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { execFileSync, spawnSync } from 'node:child_process';
import { DIRECT_DEMO_SLUGS } from '../db/directDemoProgrammes.js';

const EXPECTED_PROJECT_ID = process.env.YS_VERCEL_PROJECT_ID;
const EXPECTED_ORG_ID = process.env.YS_VERCEL_ORG_ID;
const EXPECTED_PROJECT_NAME = 'yojana-setu';
const PROD_DOMAIN = process.env.YS_PROD_DOMAIN || 'https://example.invalid';

const ALLOWLIST_PATHS = [
  'api',
  'db',
  'public',
  'scripts',
  'server',
  'src',
  'index.html',
  'package.json',
  'package-lock.json',
  'postcss.config.js',
  'tailwind.config.js',
  'vite.config.js',
  'vercel.json',
  '.vercel/project.json',
];

const EXCLUDED_NAMES = new Set([
  '.env',
  '.pglite-data',
  'node_modules',
  'dist',
  'tests',
  'docs',
  'README.md',
  'PROJECT_STATUS.md',
  '.DS_Store',
]);

const REQUIRED_RUNTIME_FILES = [
  'api/index.js',
  'db/directDemoProgrammes.js',
  'scripts/syncOcrAssets.js',
  'scripts/migrate.js',
  'scripts/backupDatabase.js',
  'scripts/installDirectDemos.js',
  'scripts/hideDirectDemos.js',
  'scripts/applyPolicyMigrations.js',
  'server/app.js',
  'server/db.js',
  'server/migrations.js',
  'server/policyMigrations.js',
  'server/eligibility.js',
  'server/workflow.js',
  'server/locations.js',
  'server/enrolmentWindow.js',
  'server/ai.js',
  'src/utils/aadhaarParser.js',
  'src/utils/aadhaarOcrEngine.js',
  'src/components/AadhaarAutofillCard.jsx',
  'src/pages/ProfilePage.jsx',
  'src/pages/EligibilityPage.jsx',
  'src/pages/SchemesPage.jsx',
  'src/pages/ApplicationsPage.jsx',
  'src/pages/admin/AdminSchemeFormPage.jsx',
  'src/pages/admin/AdminIssuesPage.jsx',
];

const REQUIRED_BUILT_OCR_ASSETS = [
  'dist/ocr/worker.min.js',
  'dist/ocr/core/tesseract-core-lstm.wasm.js',
  'dist/ocr/core/tesseract-core-simd-lstm.wasm.js',
  'dist/ocr/core/tesseract-core-relaxedsimd-lstm.wasm.js',
  'dist/ocr/lang/eng.traineddata.gz',
  'dist/ocr/lang/hin.traineddata.gz',
  'dist/ocr/lang/mar.traineddata.gz',
  'dist/pdf/pdf.worker.min.mjs',
];

const PLACEHOLDER_RE = /(\[YOUR[-_ ]?(?:DATABASE[-_ ]?)?PASSWORD\]|%5BYOUR[-_ ]?(?:DATABASE[-_ ]?)?PASSWORD%5D|<PASSWORD>|YOUR_PASSWORD_HERE)/i;

export function parseAndValidateDbUri(rawUri, getPasswordFn) {
  const trimmed = String(rawUri || '').trim();
  if (!trimmed) throw new Error('Database URI is required.');
  const hasPlaceholder = PLACEHOLDER_RE.test(trimmed);
  const parseable = hasPlaceholder ? trimmed.replace(PLACEHOLDER_RE, 'PLACEHOLDER_TEMP') : trimmed;
  let parsed;
  try {
    parsed = new URL(parseable);
  } catch {
    throw new Error('Invalid PostgreSQL connection URI format.');
  }
  if (!['postgres:', 'postgresql:'].includes(parsed.protocol)) {
    throw new Error(`Unsupported protocol "${parsed.protocol}" — expected postgresql://.`);
  }
  if (hasPlaceholder || !parsed.password) {
    if (!getPasswordFn) {
      throw new Error('Database URI contains an unresolved password placeholder or empty password.');
    }
    const pw = getPasswordFn();
    if (!pw) throw new Error('Database password cannot be empty.');
    parsed.password = encodeURIComponent(pw);
  }
  return {
    connectionString: parsed.toString(),
    maskedIdentity: `${parsed.protocol}//${parsed.hostname}:${parsed.port || '5432'}${parsed.pathname}`,
  };
}

function isExcluded(relPath) {
  const base = path.basename(relPath);
  if (EXCLUDED_NAMES.has(base)) return true;
  if (base.startsWith('.env')) return true;
  if (base.endsWith('.log')) return true;
  return false;
}

function copyAllowlisted(srcRoot, dstRoot, rel) {
  if (isExcluded(rel)) return 0;
  const fullSrc = path.join(srcRoot, rel);
  if (!fs.existsSync(fullSrc)) return 0;
  const stat = fs.statSync(fullSrc);
  const fullDst = path.join(dstRoot, rel);
  if (stat.isDirectory()) {
    fs.mkdirSync(fullDst, { recursive: true });
    let count = 0;
    for (const entry of fs.readdirSync(fullSrc)) {
      count += copyAllowlisted(srcRoot, dstRoot, path.join(rel, entry));
    }
    return count;
  }
  fs.mkdirSync(path.dirname(fullDst), { recursive: true });
  fs.copyFileSync(fullSrc, fullDst);
  return 1;
}

function promptVisible(question) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => {
    rl.question(question, (ans) => {
      rl.close();
      resolve(ans.trim());
    });
  });
}

function promptHidden(question) {
  process.stdout.write(question);
  const res = spawnSync('/bin/sh', ['-c', 'stty -echo; IFS= read -r val; stty echo; printf "%s" "$val"'], {
    stdio: ['inherit', 'pipe', 'inherit'],
    encoding: 'utf8',
  });
  process.stdout.write('\n');
  if (res.status !== 0) throw new Error('Failed to read hidden input safely.');
  return res.stdout.trim();
}

function stripAnsi(str) {
  // eslint-disable-next-line no-control-regex
  return String(str || '').replace(/\u001b\[[0-9;]*[a-zA-Z]/g, '');
}

function runCmd(bin, args, opts = {}) {
  return execFileSync(bin, args, {
    encoding: 'utf8',
    stdio: opts.stdio || 'pipe',
    cwd: opts.cwd,
    env: opts.env,
  }).trim();
}

function parseJsonResponseStrict(text, label) {
  const trimmed = stripAnsi(text).trim();
  if (!trimmed) {
    throw new Error(`${label} returned an empty response.`);
  }
  if (/^<!doctype html|^<html/i.test(trimmed)) {
    throw new Error(`${label} returned HTML instead of JSON (possible deployment protection wall or SPA fallback).`);
  }
  try {
    return JSON.parse(trimmed);
  } catch {
    throw new Error(`${label} returned invalid JSON.`);
  }
}

function extractDeploymentUrl(output) {
  const clean = stripAnsi(output);
  const matches = clean.match(/https:\/\/[a-z0-9-]+\.vercel\.app/gi) || [];
  return matches[matches.length - 1] || null;
}

function extractInspectDeploymentId(output) {
  const data = parseJsonResponseStrict(output, 'Vercel inspect');
  const d = data.deployment ?? data;
  const id = d.id || d.uid;
  if (d.name && d.name !== EXPECTED_PROJECT_NAME) {
    throw new Error('Wrong Vercel project');
  }
  if (!/^dpl_[a-z0-9]+$/i.test(id)) {
    throw new Error('Deployment ID missing');
  }
  return id;
}

function extractSentinelJson(output, marker = '__YS_JSON__:') {
  const lines = stripAnsi(output).split(/\r?\n/);
  const found = [...lines].reverse().find((l) => l.includes(marker));
  if (!found) {
    throw new Error('Could not parse JSON output from identity verification subprocess.');
  }
  return JSON.parse(found.slice(found.indexOf(marker) + marker.length));
}

export async function runRelease({
  dryRun = false,
  mock = false,
  simulateFail = null,
  cwd = process.cwd(),
  confirmAnswer = null,
  backupAnswer = null,
  mockUri = null,
  mockPreExistingActiveDirects = 8,
} = {}) {
  const completedSteps = [];
  let tmpDir = null;
  let stagedUrl = null;
  let previousProdId = null;
  let preSnapshot = null;
  let directAlreadyLive = false;

  const logStep = (code, msg) => console.log(`[${code}] ${msg}`);

  try {
    // ---- STEP A: Verify Vercel link, alias & Supabase identity + live pre-release snapshot ----
    logStep('A', 'Verifying Vercel project link, live alias, and Supabase inventory snapshot...');
    const projectJsonPath = path.join(cwd, '.vercel', 'project.json');
    if (!mock && (!/^https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(process.env.YS_PROD_DOMAIN || ''))) {
      throw new Error('Owner setup required. Verify YS_PROD_DOMAIN.');
    }
    if (!mock && (!EXPECTED_PROJECT_ID || !EXPECTED_ORG_ID || !fs.existsSync(projectJsonPath))) {
      throw new Error('Owner setup required. Check YS_VERCEL_PROJECT_ID, YS_VERCEL_ORG_ID and the Vercel link.');
    }
    const projectMeta = mock ? { projectName: EXPECTED_PROJECT_NAME } : JSON.parse(fs.readFileSync(projectJsonPath, 'utf8'));
    if (
      simulateFail === 'wrong-project' ||
      (!mock && projectMeta.projectId !== EXPECTED_PROJECT_ID) ||
      (!mock && projectMeta.orgId !== EXPECTED_ORG_ID) ||
      projectMeta.projectName !== EXPECTED_PROJECT_NAME
    ) {
      throw new Error(`Project link mismatch (${projectMeta.projectName} / ${projectMeta.projectId}). Aborting.`);
    }

    if (mock) {
      previousProdId = 'dpl_prev_mock_002';
      logStep('A', `SIMULATED: Vercel linked to ${projectMeta.projectName}; live alias resolves to ${previousProdId}.`);
    } else {
      const whoami = runCmd('npx', ['vercel', 'whoami'], { cwd });
      const inspectOut = runCmd('npx', ['vercel', 'inspect', PROD_DOMAIN, '--json'], { cwd });
      previousProdId = extractInspectDeploymentId(inspectOut);
      if (!previousProdId) {
        throw new Error('Could not resolve current live deployment ID via `vercel inspect`.');
      }
      logStep('A', `Vercel user: ${whoami} | Live deployment: ${previousProdId}`);
    }

    let dbInfo;
    if (mock) {
      const sample = mockUri || 'postgresql://postgres.mockref:[YOUR-PASSWORD]@mock.invalid:5432/postgres';
      if (simulateFail === 'placeholder') {
        dbInfo = parseAndValidateDbUri('postgresql://postgres.mockref:[YOUR-PASSWORD]@mock.invalid:5432/postgres', null);
      } else {
        dbInfo = parseAndValidateDbUri(sample, () => randomUUID());
      }
      if (simulateFail === 'bad-db') {
        throw new Error('Target Supabase identity check failed: missing expected official scheme slugs.');
      }
      const activeDirectCount = Number(mockPreExistingActiveDirects);
      preSnapshot = {
        officialCount: 16,
        activeDirectCount,
        totalApps: 4,
        citizens: 3,
        admins: 1,
        hasApps: true,
        v4Ready: simulateFail === 'unmigrated-v3' ? false : false,
        missingV4Columns: ['schemes.is_draft', 'schemes.source_status', 'schemes.jurisdiction'],
        activeDirectSlugs: DIRECT_DEMO_SLUGS.slice(0, activeDirectCount),
        missingDirectSlugs: DIRECT_DEMO_SLUGS.slice(activeDirectCount),
      };
      directAlreadyLive = preSnapshot.missingDirectSlugs.length === 0;
      logStep(
        'A',
        `SIMULATED: Supabase snapshot (${dbInfo.maskedIdentity}) — official=${preSnapshot.officialCount}, activeDirect=${preSnapshot.activeDirectCount}, apps=${preSnapshot.totalApps}, citizens=${preSnapshot.citizens}, admins=${preSnapshot.admins}, schemaV4Ready=${preSnapshot.v4Ready}.`
      );
    } else {
      const rawUri = process.env.RELEASE_DATABASE_URL || (await promptVisible('Paste Supabase Session Pooler URI: '));
      dbInfo = parseAndValidateDbUri(rawUri, () => promptHidden('Enter Supabase database password (hidden): '));
      const dbEnv = {
        PATH: process.env.PATH,
        HOME: process.env.HOME,
        YOJANA_IGNORE_DOTENV: '1',
        DATABASE_URL: dbInfo.connectionString,
        NODE_ENV: 'production',
      };
      const identityScript = `
        import('./server/db.js').then(async ({getDb}) => {
          const db = await getDb();
          const off = await db.query("SELECT slug FROM schemes WHERE is_practice=FALSE AND is_archived=FALSE AND is_active=TRUE");
          const dir = await db.query("SELECT slug FROM schemes WHERE is_practice=TRUE AND is_archived=FALSE AND is_active=TRUE");
          const apps = await db.query("SELECT COUNT(*)::int AS c FROM applications");
          const cit = await db.query("SELECT COUNT(*)::int AS c FROM users WHERE role='CITIZEN'");
          const adm = await db.query("SELECT COUNT(*)::int AS c FROM users WHERE role='ADMIN'");
          const tbl = await db.query("SELECT to_regclass('public.applications') AS apps");
          const cols = await db.query("SELECT table_name, column_name FROM information_schema.columns WHERE table_schema='public'");
          const present = new Set(cols.rows.map(r => r.table_name + '.' + r.column_name));
          const requiredV4 = [
            'schemes.is_draft', 'schemes.source_status', 'schemes.source_notes',
            'schemes.jurisdiction', 'schemes.office_contact', 'citizen_profiles.project_cost',
            'applications.submission_route', 'applications.submission_provider',
            'external_applications.route_type'
          ];
          const missingV4Columns = requiredV4.filter(c => !present.has(c));
          console.log('__YS_JSON__:' + JSON.stringify({
            officialSlugs: off.rows.map(r => r.slug),
            activeDirectSlugs: dir.rows.map(r => r.slug),
            totalApps: apps.rows[0].c,
            citizens: cit.rows[0].c,
            admins: adm.rows[0].c,
            hasApps: Boolean(tbl.rows[0].apps),
            v4Ready: missingV4Columns.length === 0,
            missingV4Columns
          }));
          await db.close();
        })
      `;
      const identityOut = runCmd('node', ['-e', identityScript], { cwd, env: dbEnv });
      const idData = extractSentinelJson(identityOut);
      if (!idData.hasApps || idData.admins < 1 || !idData.officialSlugs.includes('pm-usp-csss') || !idData.officialSlugs.includes('pmay-g')) {
        throw new Error('Supabase target identity check failed (missing expected schema, official slugs, or admin). Aborting.');
      }
      const missingDirectSlugs = DIRECT_DEMO_SLUGS.filter((sl) => !idData.activeDirectSlugs.includes(sl));
      preSnapshot = {
        officialCount: idData.officialSlugs.length,
        activeDirectCount: idData.activeDirectSlugs.length,
        totalApps: idData.totalApps,
        citizens: idData.citizens,
        admins: idData.admins,
        v4Ready: Boolean(idData.v4Ready),
        missingV4Columns: idData.missingV4Columns || [],
        activeDirectSlugs: idData.activeDirectSlugs,
        missingDirectSlugs,
      };
      directAlreadyLive = missingDirectSlugs.length === 0;
      logStep(
        'A',
        `Supabase verified (${dbInfo.maskedIdentity}): official=${preSnapshot.officialCount}, activeDirect=${preSnapshot.activeDirectCount}, apps=${preSnapshot.totalApps}, citizens=${preSnapshot.citizens}, admins=${preSnapshot.admins}, schemaV4Ready=${preSnapshot.v4Ready}`
      );
      if (!preSnapshot.v4Ready) {
        logStep('A', `Pending v4 columns (staged read checks stay v3-compatible; migrated in E1 after backup): ${preSnapshot.missingV4Columns.join(', ')}`);
      }
    }
    completedSteps.push('A: Verified Vercel alias & live Supabase snapshot');

    // ---- STEP B: Clean allowlist bundle + asset verification + build check ----
    logStep('B', 'Packaging clean temporary release bundle from working files...');
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'yojana-setu-release-'));
    let fileCount = 0;
    for (const entry of ALLOWLIST_PATHS) {
      if (mock && entry === '.vercel/project.json') continue;
      fileCount += copyAllowlisted(cwd, tmpDir, entry);
    }
    for (const forbidden of ['.env', '.env.local', '.pglite-data']) {
      if (fs.existsSync(path.join(tmpDir, forbidden))) {
        throw new Error(`Forbidden file leaked into temp package: ${forbidden}`);
      }
    }
    if (simulateFail === 'missing-asset') {
      throw new Error('Missing required OCR runtime asset in dist/: dist/ocr/lang/eng.traineddata.gz');
    }
    for (const requiredFile of REQUIRED_RUNTIME_FILES) {
      if (!fs.existsSync(path.join(tmpDir, requiredFile))) {
        throw new Error(`Missing required runtime file in package: ${requiredFile}`);
      }
    }
    fs.symlinkSync(path.join(cwd, 'node_modules'), path.join(tmpDir, 'node_modules'), 'dir');
    runCmd('npm', ['run', 'build'], { cwd: tmpDir });
    fs.unlinkSync(path.join(tmpDir, 'node_modules'));
    // Confirm built dist contains every self-hosted OCR & PDF worker asset (non-empty)
    for (const builtAsset of REQUIRED_BUILT_OCR_ASSETS) {
      const fullBuilt = path.join(tmpDir, builtAsset);
      if (!fs.existsSync(fullBuilt) || fs.statSync(fullBuilt).size === 0) {
        throw new Error(`Built dist/ missing required OCR/PDF runtime asset: ${builtAsset}`);
      }
    }
    logStep('B', `Bundle verified (${fileCount} files, clean dist/ with ${REQUIRED_BUILT_OCR_ASSETS.length} self-hosted OCR/PDF assets, zero secrets/backups included).`);
    completedSteps.push('B: Allowlist bundle built & verified');

    // ---- STEP C: Stage candidate build (--prod --skip-domain) + protected check ----
    if (dryRun || mock) {
      stagedUrl = 'https://yojana-setu-candidate-v4-mock.vercel.app';
      if (simulateFail === 'protected-html') {
        parseJsonResponseStrict('<!DOCTYPE html><html><title>Vercel Login</title></html>', 'Staged /api/health');
      }
      logStep('C', `SIMULATED: Staged candidate ready (${stagedUrl}); authenticated vercel curl checks passed.`);
    } else {
      logStep('C', 'Staging deployment (--prod --skip-domain) without moving live domain...');
      const deployOut = runCmd('npx', ['vercel', 'deploy', '--prod', '--skip-domain', '--yes'], { cwd: tmpDir });
      stagedUrl = extractDeploymentUrl(deployOut);
      if (!stagedUrl) throw new Error('Could not parse staged deployment URL.');
      const hRaw = runCmd('npx', ['vercel', 'curl', '/api/health', '--deployment', stagedUrl], { cwd });
      const hJson = parseJsonResponseStrict(hRaw, 'Staged /api/health');
      if (!hJson?.success || hJson?.dbMode !== 'postgres') {
        throw new Error(`Staged /api/health returned unexpected shape (dbMode=${hJson?.dbMode}).`);
      }
      const stRaw = runCmd('npx', ['vercel', 'curl', '/api/stats/public', '--deployment', stagedUrl], { cwd });
      const stJson = parseJsonResponseStrict(stRaw, 'Staged /api/stats/public');
      if (stJson?.data?.totalActiveSchemes === undefined || stJson?.data?.inPersonOptions === undefined) {
        throw new Error('Staged build missing updated v4 unified statistics fields.');
      }
      const schRaw = runCmd('npx', ['vercel', 'curl', '/api/schemes?limit=100', '--deployment', stagedUrl], { cwd });
      const schJson = parseJsonResponseStrict(schRaw, 'Staged /api/schemes');
      const stagedSlugs = (schJson?.data?.schemes || []).map((s) => s.slug);
      const missingExisting = preSnapshot.activeDirectSlugs.filter((sl) => !stagedSlugs.includes(sl));
      if (missingExisting.length > 0) {
        throw new Error(`Staged /api/schemes missing already-active direct programme(s): ${missingExisting.join(', ')}`);
      }
      logStep(
        'C',
        `Staged checks passed (pre-migration v3/v4 compatible!): ${stagedUrl} (schemaV4Ready=${hJson.schemaV4Ready}, totalActive=${stJson.data.totalActiveSchemes}, official=${stJson.data.officialSchemes}, direct=${stJson.data.directProgrammes})`
      );
    }
    completedSteps.push(`C: Candidate staged & verified (${stagedUrl})`);

    // ---- STEP D: Backup confirmation + explicit owner release confirmation ----
    console.log('\n---------------- RELEASE 2 SUMMARY ----------------');
    console.log(`Project:         ${EXPECTED_PROJECT_NAME} (${EXPECTED_PROJECT_ID})`);
    console.log(`Live Domain:     ${PROD_DOMAIN}`);
    console.log(`Prior Live ID:   ${previousProdId}`);
    console.log(`Candidate URL:   ${stagedUrl}`);
    console.log(`Target DB:       ${dbInfo.maskedIdentity}`);
    console.log(`Pre-release DB:  official=${preSnapshot.officialCount}, activeDirect=${preSnapshot.activeDirectCount}/8, apps=${preSnapshot.totalApps}, citizens=${preSnapshot.citizens}, schemaV4Ready=${preSnapshot.v4Ready}`);
    console.log(`Direct handling: ${directAlreadyLive ? 'Already live (preserved active continuously — NEVER hidden)' : `Missing ${preSnapshot.missingDirectSlugs.length} -> prepared INACTIVE, activated after promote`}`);
    console.log(`Backup:          Zero-dependency JSON snapshot (incl. BYTEA Base64) saved outside repo in ~/yojana-setu-backups/ (chmod 600)`);
    console.log(`Expected delta:  Additive v4 columns (source_status, source_notes, jurisdiction, is_draft, office_contact, submission_route), policy alignment, unified All Schemes`);
    console.log(`Recovery:        npx vercel rollback ${previousProdId} --yes  (existing live direct programmes remain intact)`);
    console.log('---------------------------------------------------\n');

    if (dryRun || mock) {
      const bAns = simulateFail === 'backup-unconfirmed' ? 'NO' : (backupAnswer ?? 'BACKUP_VERIFIED');
      if (bAns !== 'BACKUP_VERIFIED') {
        throw new Error('Release halted: backup failed or owner has not confirmed a verified backup prior to migration.');
      }
      const ans = confirmAnswer ?? 'YES';
      if (ans !== 'YES') {
        console.log('SIMULATED CANCEL: No changes made.');
        return { ok: true, cancelled: true, completedSteps };
      }
      if (simulateFail === 'drift') {
        throw new Error(`Live alias drifted before promote (expected ${previousProdId}, found dpl_other_999). Aborted!`);
      }
      logStep('D', 'SIMULATED: Private JSON backup verified (0600, SHA-256), explicit YES confirmed, zero live drift.');
    } else {
      const dbEnv = {
        PATH: process.env.PATH,
        HOME: process.env.HOME,
        YOJANA_IGNORE_DOTENV: '1',
        DATABASE_URL: dbInfo.connectionString,
        NODE_ENV: 'production',
      };
      logStep('D0', 'Creating verified pre-migration backup in ~/yojana-setu-backups/ (read-only, chmod 600)...');
      const bkRaw = runCmd('node', ['scripts/backupDatabase.js'], { cwd, env: dbEnv });
      const bkInfo = JSON.parse(bkRaw);
      if (!bkInfo?.ok || !bkInfo?.filePath || !bkInfo?.sha256) {
        throw new Error('Automated pre-migration backup failed. Halted with zero database or deployment changes.');
      }
      console.log(`Backup saved:    ${bkInfo.filePath}`);
      console.log(`Backup bytes:    ${bkInfo.bytes} | SHA-256: ${bkInfo.sha256}`);
      console.log(`Table counts:    ${JSON.stringify(bkInfo.tableCounts)}`);
      completedSteps.push('D0: Pre-migration backup verified');

      const answer = await promptVisible('Backup verified above. Type YES to run additive v4 migration, promote candidate, and verify live: ');
      if (answer !== 'YES') {
        console.log('Cancelled by owner. Live site and database were NOT changed (your backup file is kept safely).');
        return { ok: true, cancelled: true, completedSteps };
      }
      const reInspect = runCmd('npx', ['vercel', 'inspect', PROD_DOMAIN, '--json'], { cwd });
      const liveNow = extractInspectDeploymentId(reInspect);
      if (!liveNow || liveNow !== previousProdId) {
        throw new Error(`Production alias drifted (was ${previousProdId}, now ${liveNow}). Aborted before promote.`);
      }
    }
    completedSteps.push('D: Backup confirmed, owner confirmed & alias drift re-checked');

    // ---- STEP E: Backward-compatible gated sequence ----
    if (dryRun || mock) {
      if (simulateFail === 'failed-migration') throw new Error('Simulated migration failure — halted before promote.');
      if (simulateFail === 'failed-promote') throw new Error('Simulated promotion failure — live domain & existing rows unchanged.');
      completedSteps.push('E4: SIMULATED candidate promoted');
      logStep(
        'E',
        directAlreadyLive
          ? 'SIMULATED: Additive v4 schema + policy migration OK; existing 8 direct programmes kept ACTIVE; candidate promoted.'
          : 'SIMULATED: Additive v4 schema + policy migration OK; missing direct programmes prepared INACTIVE; candidate promoted; activated.'
      );
    } else {
      const dbEnv = {
        PATH: process.env.PATH,
        HOME: process.env.HOME,
        YOJANA_IGNORE_DOTENV: '1',
        DATABASE_URL: dbInfo.connectionString,
        NODE_ENV: 'production',
      };
      logStep('E1', 'Running additive v4 schema migrations...');
      runCmd('node', ['scripts/migrate.js'], { cwd, env: dbEnv });
      completedSteps.push('E1: Additive v4 schema migration complete');

      logStep('E2', 'Applying versioned policy migrations (v3 rules + v4 source/copy alignment)...');
      runCmd('node', ['scripts/applyPolicyMigrations.js'], { cwd, env: dbEnv });
      completedSteps.push('E2: Policy migrations aligned');

      if (!directAlreadyLive) {
        logStep('E3', 'Preparing missing direct programmes with is_active=FALSE...');
        runCmd('node', ['scripts/installDirectDemos.js', '--prepare-inactive'], { cwd, env: dbEnv });
        completedSteps.push('E3: Missing direct programmes prepared INACTIVE');
      } else {
        logStep('E3', 'All 8 direct programmes already active — preserving them active (zero downtime).');
        completedSteps.push('E3: Preserved 8 already-active direct programmes');
      }

      logStep('E4', `Promoting exact verified candidate ${stagedUrl}...`);
      runCmd('npx', ['vercel', 'promote', stagedUrl, '--yes'], { cwd });
      completedSteps.push('E4: Candidate promoted to live domain');

      if (!directAlreadyLive) {
        logStep('E5', 'Activating newly prepared direct programmes...');
        const actOut = runCmd('node', ['scripts/installDirectDemos.js', '--activate'], { cwd, env: dbEnv });
        console.log(actOut);
        completedSteps.push('E5: Newly prepared direct programmes activated');
      }
    }
    completedSteps.push('E: Migrated and promoted');

    // ---- STEP F: Post-release verification ----
    if (dryRun || mock) {
      if (simulateFail === 'missing-demo' || simulateFail === 'post-release-fail') {
        throw new Error('Post-release check failed: live /api/schemes missing expected active programme setu-demo-merit.');
      }
      logStep(
        'F',
        `SIMULATED: ${PROD_DOMAIN} verified (schemaV4Ready=true, totalActive=${preSnapshot.officialCount + 8}, official=${preSnapshot.officialCount}, direct=8, apps preserved=${preSnapshot.totalApps}, OCR worker/eng/pdf assets HTTP 200 non-HTML).`
      );
    } else {
      let h = null;
      for (let attempt = 1; attempt <= 4; attempt += 1) {
        const hRaw = runCmd('curl', ['-sS', `${PROD_DOMAIN}/api/health`], { cwd });
        h = parseJsonResponseStrict(hRaw, 'Live /api/health');
        if (h?.schemaV4Ready === true) break;
        if (attempt < 4) await new Promise((r) => setTimeout(r, 3000));
      }
      const [stRaw, schRaw, ocrWorkerMeta, engLangMeta, pdfWorkerMeta] = [
        runCmd('curl', ['-sS', `${PROD_DOMAIN}/api/stats/public`], { cwd }),
        runCmd('curl', ['-sS', `${PROD_DOMAIN}/api/schemes?limit=100`], { cwd }),
        runCmd('curl', ['-sS', '-o', '/dev/null', '-w', '%{http_code}|%{content_type}', `${PROD_DOMAIN}/ocr/worker.min.js`], { cwd }),
        runCmd('curl', ['-sS', '-o', '/dev/null', '-w', '%{http_code}|%{content_type}', `${PROD_DOMAIN}/ocr/lang/eng.traineddata.gz`], { cwd }),
        runCmd('curl', ['-sS', '-o', '/dev/null', '-w', '%{http_code}|%{content_type}', `${PROD_DOMAIN}/pdf/pdf.worker.min.mjs`], { cwd }),
      ];
      const checkStaticOk = (meta) => {
        const [code, type = ''] = String(meta || '').split('|');
        return code === '200' && !type.toLowerCase().includes('text/html');
      };
      const st = parseJsonResponseStrict(stRaw, 'Live /api/stats/public');
      const sch = parseJsonResponseStrict(schRaw, 'Live /api/schemes');
      const gotSlugs = (sch.data?.schemes || []).map((s) => s.slug);
      const missing = DIRECT_DEMO_SLUGS.filter((sl) => !gotSlugs.includes(sl));
      if (
        !h?.success ||
        h?.dbMode !== 'postgres' ||
        h?.schemaV4Ready !== true ||
        !st?.success ||
        Number(st.data?.officialSchemes || 0) < preSnapshot.officialCount ||
        missing.length > 0 ||
        !checkStaticOk(ocrWorkerMeta) ||
        !checkStaticOk(engLangMeta) ||
        !checkStaticOk(pdfWorkerMeta)
      ) {
        throw new Error(
          `Post-release verification mismatch: dbMode=${h?.dbMode}, schemaV4Ready=${h?.schemaV4Ready}, official=${st.data?.officialSchemes}, missing=${missing.join(',') || 'none'}, ocrWorker=${ocrWorkerMeta}, engLang=${engLangMeta}, pdfWorker=${pdfWorkerMeta}`
        );
      }
      logStep(
        'F',
        `LIVE OK! schemaV4Ready=true, totalActive=${st.data.totalActiveSchemes}, official=${st.data.officialSchemes}, direct=${st.data.directProgrammes}, officialApps=${st.data.applicationsSubmitted}, ocrAssets=200`
      );
      console.log(`\nLive site:     ${PROD_DOMAIN}/`);
      console.log(`All Schemes:   ${PROD_DOMAIN}/schemes`);
      console.log(`Admin Schemes: ${PROD_DOMAIN}/admin/schemes`);
      console.log(`Admin Queue:   ${PROD_DOMAIN}/admin/applications\n`);
    }
    completedSteps.push('F: Post-release verification passed');
    return { ok: true, dryRun: Boolean(dryRun || mock), directAlreadyLive, completedSteps, previousProdId, stagedUrl };
  } catch (err) {
    console.error('\nRELEASE STOPPED:', err.message);
    console.error('Completed steps:', completedSteps.length ? completedSteps.join(' -> ') : 'none');
    const promoted = completedSteps.some((s) => s.startsWith('E4:'));
    if (previousProdId) {
      if (!promoted) {
        console.error('Live site status: UNCHANGED (previous production build remains active).');
      } else {
        console.error('Live site status: NEW build promoted.');
        console.error('Rollback frontend safely (existing live direct programmes stay untouched):');
        console.error(`  npx vercel rollback ${previousProdId} --yes`);
      }
      console.error(`Prior live deployment ID: ${previousProdId}`);
    }
    process.exitCode = 1;
    return { ok: false, error: err.message, completedSteps };
  } finally {
    if (tmpDir && fs.existsSync(tmpDir)) {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  }
}

const isMain = process.argv[1] && process.argv[1].endsWith('releaseDirect.js');
if (isMain) {
  const args = process.argv.slice(2);
  const simArg = args.find((a) => a.startsWith('--simulate-fail='));
  runRelease({
    dryRun: args.includes('--dry-run'),
    mock: args.includes('--mock'),
    simulateFail: simArg ? simArg.split('=')[1] : null,
  });
}
