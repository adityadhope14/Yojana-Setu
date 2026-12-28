import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateAge,
  computeProfileCompletion,
  evaluateSchemeEligibility,
  computeDocumentReadiness,
  ELIGIBILITY_STATUS,
} from '../server/eligibility.js';
import { SEED_SCHEMES } from '../db/seed.js';

const bySlug = (slug) => SEED_SCHEMES.find((s) => s.slug === slug);

test('calculateAge handles birthday boundaries accurately', () => {
  const ref = new Date('2026-12-22T00:00:00Z');
  assert.equal(calculateAge('2008-12-22', ref), 18);
  assert.equal(calculateAge('2008-12-23', ref), 17);
  assert.equal(calculateAge('1966-01-01', ref), 60);
  assert.equal(calculateAge(null, ref), null);
});

test('age 25 and income 240000 with missing merit/enrolment facts CANNOT produce confident CSSS match', () => {
  const csss = bySlug('pm-usp-csss');
  const res = evaluateSchemeEligibility(csss, { age: 25, annual_income: 240000, state: 'Maharashtra', category: 'OBC' });
  assert.equal(res.status, ELIGIBILITY_STATUS.NEEDS_CONFIRMATION);
  assert.ok(res.missingFieldKeys.includes('board_percentile'));
  assert.ok(res.missingFieldKeys.includes('study_mode'));
  assert.ok(res.missingFieldKeys.includes('other_scholarship'));

  // Complete passing CSSS case
  const fullPass = evaluateSchemeEligibility(csss, {
    annual_income: 240000,
    board_percentile: 85,
    study_mode: 'REGULAR',
    other_scholarship: false,
  });
  assert.equal(fullPass.status, ELIGIBILITY_STATUS.LIKELY_ELIGIBLE);

  // Known failure overrides missing facts
  const failIncome = evaluateSchemeEligibility(csss, { annual_income: 450001 });
  assert.equal(failIncome.status, ELIGIBILITY_STATUS.NOT_ELIGIBLE);

  // Explicit 0 income is evaluated, NOT treated as blank/unknown!
  const zeroIncome = evaluateSchemeEligibility(csss, { annual_income: 0, board_percentile: 82, study_mode: 'REGULAR', other_scholarship: false });
  assert.equal(zeroIncome.status, ELIGIBILITY_STATUS.LIKELY_ELIGIBLE);
});

test('missing facts return NEEDS_CONFIRMATION rather than false failure', () => {
  const apy = bySlug('atal-pension-yojana');
  const res = evaluateSchemeEligibility(apy, { age: 25 });
  assert.equal(res.status, ELIGIBILITY_STATUS.NEEDS_CONFIRMATION);
  assert.ok(res.missingFieldKeys.includes('apy_ever_taxpayer'));
  assert.ok(res.missingFieldKeys.includes('has_savings_account'));

  // APY complete pass
  const apyPass = evaluateSchemeEligibility(apy, {
    age: 25,
    apy_ever_taxpayer: false,
    has_savings_account: true,
  });
  assert.equal(apyPass.status, ELIGIBILITY_STATUS.LIKELY_ELIGIBLE);

  // APY previous taxpayer fails even at age 25
  const apyFail = evaluateSchemeEligibility(apy, {
    age: 25,
    apy_ever_taxpayer: true,
    has_savings_account: true,
  });
  assert.equal(apyFail.status, ELIGIBILITY_STATUS.NOT_ELIGIBLE);

  // PM-KISAN requires landholding confirmation
  const kisanPartial = evaluateSchemeEligibility(bySlug('pm-kisan'), { is_farmer: true, is_tax_payer: false });
  assert.equal(kisanPartial.status, ELIGIBILITY_STATUS.NEEDS_CONFIRMATION);
  assert.ok(kisanPartial.missingFieldKeys.includes('has_landholding'));
});

test('education and healthcare boundary transitions flip eligibility accurately', () => {
  const vidya8L = evaluateSchemeEligibility(bySlug('pm-vidyalaxmi'), {
    annual_income: 800000,
    is_qhei: true,
    admission_route: 'MERIT',
  });
  assert.equal(vidya8L.status, 'LIKELY_ELIGIBLE');
  assert.equal(vidya8L.secondaryBenefit.status, 'LIKELY_ELIGIBLE');

  const vidyaOver8L = evaluateSchemeEligibility(bySlug('pm-vidyalaxmi'), {
    annual_income: 800001,
    is_qhei: true,
    admission_route: 'MERIT',
  });
  assert.equal(vidyaOver8L.status, 'LIKELY_ELIGIBLE');
  assert.equal(vidyaOver8L.secondaryBenefit.status, 'NOT_ELIGIBLE');

  assert.equal(
    evaluateSchemeEligibility(bySlug('pm-vidyalaxmi'), {
      annual_income: 200000,
      is_qhei: true,
      admission_route: 'MANAGEMENT',
    }).status,
    'NOT_ELIGIBLE'
  );

  assert.equal(
    evaluateSchemeEligibility(bySlug('aicte-pragati'), {
      gender: 'FEMALE',
      annual_income: 500000,
      institution_eligible: true,
      study_year: 'FIRST_YEAR',
    }).status,
    'LIKELY_ELIGIBLE'
  );
  assert.equal(
    evaluateSchemeEligibility(bySlug('aicte-pragati'), { gender: 'MALE', annual_income: 500000 }).status,
    'NOT_ELIGIBLE'
  );

  assert.equal(
    evaluateSchemeEligibility(bySlug('rcsm-ebc-maharashtra'), {
      state: 'Maharashtra',
      category: 'GENERAL',
      annual_income: 600000,
      admission_route: 'CAP',
    }).status,
    'LIKELY_ELIGIBLE'
  );
  assert.equal(
    evaluateSchemeEligibility(bySlug('rcsm-ebc-maharashtra'), {
      state: 'Maharashtra',
      category: 'GENERAL',
      annual_income: 600000,
      admission_route: 'MANAGEMENT',
    }).status,
    'NOT_ELIGIBLE'
  );

  assert.equal(evaluateSchemeEligibility(bySlug('ab-pmjay-senior'), { age: 69 }).status, 'NOT_ELIGIBLE');
  assert.equal(evaluateSchemeEligibility(bySlug('ab-pmjay-senior'), { age: 70 }).status, 'LIKELY_ELIGIBLE');
  assert.equal(evaluateSchemeEligibility(bySlug('sukanya-samriddhi-yojana'), { age: 32 }).status, 'NEEDS_CONFIRMATION');
  assert.equal(evaluateSchemeEligibility(bySlug('sukanya-samriddhi-yojana'), { age: 32, girl_child_age: 9 }).status, 'LIKELY_ELIGIBLE');
  assert.equal(evaluateSchemeEligibility(bySlug('sukanya-samriddhi-yojana'), { age: 32, girl_child_age: 10 }).status, 'NOT_ELIGIBLE');
});

test('document readiness is independent of eligibility and tracks missing required docs', () => {
  const pmegp = bySlug('pmegp');
  const empty = computeDocumentReadiness(pmegp.documents, []);
  assert.equal(empty.readinessPercent, 0);
  assert.equal(empty.requiredCount, 3);
  assert.equal(empty.missingDocuments.length, 3);

  const partial = computeDocumentReadiness(pmegp.documents, [
    { id: 'd1', doc_key: 'project_report', file_name: 'sample.txt', file_size: 120, review_status: 'UPLOADED', is_sample: true },
  ]);
  assert.equal(partial.readinessPercent, 33);
  assert.equal(partial.missingDocuments.length, 2);
});

test('profile completion reports missing fields accurately', () => {
  const empty = computeProfileCompletion({});
  assert.equal(empty.percent, 0);
  assert.equal(empty.isComplete, false);
  assert.ok(empty.missingFields.length >= 9);
});
