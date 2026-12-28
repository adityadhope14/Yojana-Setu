/**
 * Authoritative deterministic eligibility rule engine shared by guests, citizens,
 * scheme details, dashboard, demo submissions, reviewer checks, and assistant.
 *
 * Strict invariants:
 * - null / undefined / '' ALWAYS means UNKNOWN (never coerced to false or 0).
 * - explicit false and explicit 0 are preserved and evaluated strictly.
 * - Supports >, <, >=, <=, =, !=, IN operators (strict > 80 for PM-USP CSSS!).
 * - Supports rule_group OR semantics (e.g. PMMVY qualifying target groups).
 * - Separates benefit_scope ('PRIMARY' vs 'INTEREST_SUBVENTION' for PM-Vidyalaxmi).
 * - A scheme with 0 usable rules NEVER returns LIKELY_ELIGIBLE (returns NEEDS_CONFIRMATION).
 * - Document readiness separates uploaded, pending verification, verified, flagged, missing, and superseded.
 */

export const ELIGIBILITY_STATUS = {
  LIKELY_ELIGIBLE: 'LIKELY_ELIGIBLE',
  NEEDS_CONFIRMATION: 'NEEDS_CONFIRMATION',
  NOT_ELIGIBLE: 'NOT_ELIGIBLE',
};

export const PROFILE_FIELDS = [
  { key: 'dob', label: 'Date of Birth' },
  { key: 'gender', label: 'Gender' },
  { key: 'category', label: 'Category / Caste' },
  { key: 'education_level', label: 'Education Level' },
  { key: 'annual_income', label: 'Annual Family Income' },
  { key: 'employment_type', label: 'Employment Type' },
  { key: 'state', label: 'State' },
  { key: 'district', label: 'District' },
  { key: 'residence_area', label: 'Area (Rural / Urban)' },
];

export function toLatinDigits(val) {
  const map = { '०': '0', '१': '1', '२': '2', '३': '3', '४': '4', '५': '5', '६': '6', '७': '7', '८': '8', '९': '9' };
  return String(val ?? '').replace(/[०-९]/g, (d) => map[d] || d);
}

export function calculateAge(dob, refDate = new Date()) {
  if (!dob) return null;
  const raw = String(dob).trim();
  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;
  const birthYear = Number(match[1]);
  const birthMonth = Number(match[2]);
  const birthDay = Number(match[3]);
  const check = new Date(Date.UTC(birthYear, birthMonth - 1, birthDay));
  if (
    check.getUTCFullYear() !== birthYear ||
    check.getUTCMonth() !== birthMonth - 1 ||
    check.getUTCDate() !== birthDay
  ) {
    return null;
  }
  const refYear = refDate.getUTCFullYear();
  const refMonth = refDate.getUTCMonth() + 1;
  const refDay = refDate.getUTCDate();
  // Reject future DOBs
  if (
    birthYear > refYear ||
    (birthYear === refYear && birthMonth > refMonth) ||
    (birthYear === refYear && birthMonth === refMonth && birthDay > refDay)
  ) {
    return null;
  }
  let age = refYear - birthYear;
  if (refMonth < birthMonth || (refMonth === birthMonth && refDay < birthDay)) {
    age -= 1;
  }
  return age >= 0 && age <= 130 ? age : null;
}

function normalizeBool(val) {
  if (val === true || val === 'true' || val === 'yes' || val === 'YES' || val === 'होय') return true;
  if (val === false || val === 'false' || val === 'no' || val === 'NO' || val === 'नाही') return false;
  return null;
}

function normalizeNumber(val, { min = -Infinity, max = Infinity } = {}) {
  if (val === '' || val === null || val === undefined) return null;
  const cleaned = typeof val === 'string' ? toLatinDigits(val).replace(/,/g, '').trim() : val;
  if (cleaned === '') return null;
  const n = Number(cleaned);
  if (!Number.isFinite(n)) return null;
  if (n < min || n > max) return null;
  return n;
}

function upperOrNull(val) {
  if (val === null || val === undefined || typeof val !== 'string' || !val.trim()) return null;
  return val.trim().toUpperCase();
}

function textOrNull(val) {
  if (val === null || val === undefined || typeof val !== 'string' || !val.trim()) return null;
  return val.trim();
}

export function normalizeProfileInput(raw = {}, { referenceDate = new Date() } = {}) {
  const dob = raw.dob || raw.dateOfBirth || null;
  const ageFromInput = normalizeNumber(raw.age, { min: 0, max: 130 });
  const computedAge = ageFromInput !== null ? Math.floor(ageFromInput) : calculateAge(dob, referenceDate);

  const isTaxPayer = normalizeBool(raw.is_tax_payer ?? raw.isTaxPayer);
  const apyEverTaxpayer = normalizeBool(raw.apy_ever_taxpayer ?? raw.apyEverTaxpayer);
  const isFarmer = normalizeBool(raw.is_farmer ?? raw.isFarmer);
  const hasLandholding = normalizeBool(raw.has_landholding ?? raw.hasLandholding);

  const rawPercentile = raw.board_percentile ?? raw.boardPercentile;
  const boardPercentile =
    rawPercentile === '' || rawPercentile === null || rawPercentile === undefined
      ? null
      : normalizeNumber(rawPercentile, { min: 0, max: 100 });

  return {
    dob: dob ? String(dob).slice(0, 10) : null,
    age: computedAge,
    gender: upperOrNull(raw.gender),
    category: upperOrNull(raw.category),
    education_level: textOrNull(raw.education_level ?? raw.educationLevel),
    annual_income: normalizeNumber(raw.annual_income ?? raw.annualIncome ?? raw.income, { min: 0 }),
    highest_monthly_earnings: normalizeNumber(
      raw.highest_monthly_earnings ?? raw.highestMonthlyEarnings,
      { min: 0 }
    ),
    employment_type: textOrNull(raw.employment_type ?? raw.employmentType),
    state: textOrNull(raw.state),
    district: textOrNull(raw.district),
    residence_area: upperOrNull(raw.residence_area ?? raw.residenceArea),
    is_farmer: isFarmer,
    is_bpl: normalizeBool(raw.is_bpl ?? raw.isBpl),
    is_tax_payer: isTaxPayer,
    has_disability: normalizeBool(raw.has_disability ?? raw.hasDisability),
    // Education / merit / QHEI fields
    course_level: upperOrNull(raw.course_level ?? raw.courseLevel),
    study_mode: upperOrNull(raw.study_mode ?? raw.studyMode),
    study_year: upperOrNull(raw.study_year ?? raw.studyYear),
    board_percentile: boardPercentile,
    admission_route: upperOrNull(raw.admission_route ?? raw.admissionRoute),
    institution_eligible: normalizeBool(raw.institution_eligible ?? raw.institutionEligible),
    is_qhei: normalizeBool(raw.is_qhei ?? raw.isQhei),
    other_scholarship: normalizeBool(raw.other_scholarship ?? raw.otherScholarship),
    // Farmer & banking
    has_landholding: hasLandholding,
    apy_ever_taxpayer: apyEverTaxpayer !== null ? apyEverTaxpayer : isTaxPayer === true ? true : null,
    has_savings_account: normalizeBool(raw.has_savings_account ?? raw.hasSavingsAccount),
    // Enterprise (PMEGP / MUDRA)
    enterprise_stage: upperOrNull(raw.enterprise_stage ?? raw.enterpriseStage),
    enterprise_activity: upperOrNull(raw.enterprise_activity ?? raw.enterpriseActivity),
    project_cost: normalizeNumber(raw.project_cost ?? raw.projectCost, { min: 0 }),
    prior_gov_subsidy: normalizeBool(raw.prior_gov_subsidy ?? raw.priorGovSubsidy),
    repaid_tarun_loan: normalizeBool(raw.repaid_tarun_loan ?? raw.repaidTarunLoan),
    // Maternity (PMMVY) & girl-child beneficiary (SSY)
    maternity_status: upperOrNull(raw.maternity_status ?? raw.maternityStatus),
    child_order: upperOrNull(raw.child_order ?? raw.childOrder),
    second_child_is_girl: normalizeBool(raw.second_child_is_girl ?? raw.secondChildIsGirl),
    pmmvy_target_group: normalizeBool(raw.pmmvy_target_group ?? raw.pmmvyTargetGroup),
    regular_gov_employee: normalizeBool(raw.regular_gov_employee ?? raw.regularGovEmployee),
    girl_child_age: normalizeNumber(raw.girl_child_age ?? raw.girlChildAge, { min: 0, max: 25 }),
  };
}

export function computeProfileCompletion(profile) {
  const normalized = normalizeProfileInput(profile || {});
  const missingFields = [];
  for (const field of PROFILE_FIELDS) {
    const val = normalized[field.key];
    if (val === null || val === undefined || val === '') {
      missingFields.push({ key: field.key, label: field.label });
    }
  }
  const completedCount = PROFILE_FIELDS.length - missingFields.length;
  const percent = Math.round((completedCount / PROFILE_FIELDS.length) * 100);
  return {
    percent,
    completedCount,
    totalCount: PROFILE_FIELDS.length,
    missingFields,
    isComplete: missingFields.length === 0,
  };
}

const FIELD_LABELS = {
  age: { en: 'Age', mr: 'वय' },
  annual_income: { en: 'Annual Family Income', mr: 'वार्षिक कौटुंबिक उत्पन्न' },
  highest_monthly_earnings: { en: 'Highest Monthly Individual Earnings', mr: 'एका सदस्याचे सर्वाधिक मासिक उत्पन्न' },
  category: { en: 'Social Category', mr: 'सामाजिक प्रवर्ग' },
  gender: { en: 'Gender', mr: 'लिंग' },
  state: { en: 'State / UT', mr: 'राज्य / केंद्रशासित प्रदेश' },
  district: { en: 'District', mr: 'जिल्हा' },
  residence_area: { en: 'Area (Rural / Urban)', mr: 'निवास क्षेत्र (ग्रामीण / शहरी)' },
  education_level: { en: 'Education Level', mr: 'शिक्षण पातळी' },
  employment_type: { en: 'Employment Type', mr: 'रोजगाराचा प्रकार' },
  is_farmer: { en: 'Farmer Status', mr: 'शेतकरी कुटुंब स्थिती' },
  is_bpl: { en: 'BPL Household Status', mr: 'BPL कुटुंब स्थिती' },
  is_tax_payer: { en: 'Income Tax Payer Status', mr: 'आयकरदाता स्थिती' },
  has_disability: { en: 'Disability Status (40%+)', mr: 'दिव्यांगत्व स्थिती (40%+)' },
  course_level: { en: 'Course Level', mr: 'अभ्यासक्रम पातळी' },
  study_mode: { en: 'Mode of Study', mr: 'शिक्षणाचा प्रकार' },
  study_year: { en: 'Year of Admission', mr: 'प्रवेशाचे वर्ष' },
  board_percentile: { en: 'Class XII Board Percentile', mr: 'इयत्ता १२ वी बोर्ड पर्सेंटाइल' },
  admission_route: { en: 'Admission Type (Merit / CAP / Management)', mr: 'प्रवेश मार्ग (गुणवत्ता / CAP / मॅनेजमेंट)' },
  institution_eligible: { en: 'Recognised / AICTE Institution', mr: 'मान्यताप्राप्त / AICTE संस्था' },
  is_qhei: { en: 'Listed Quality Higher Education Institution (QHEI)', mr: 'QHEI यादीतील संस्था' },
  other_scholarship: { en: 'Other Government Scholarship', mr: 'इतर सरकारी शिष्यवृत्ती' },
  has_landholding: { en: 'Cultivable Landholding', mr: 'शेतीयोग्य जमीन' },
  apy_ever_taxpayer: { en: 'Current or Previous Income Tax Payer', mr: 'सध्याचे किंवा मागील आयकरदाता' },
  has_savings_account: { en: 'Active Savings Bank / Post Office Account', mr: 'सक्रिय बचत बँक / पोस्ट ऑफिस खाते' },
  enterprise_stage: { en: 'New vs Existing Enterprise', mr: 'नवीन किंवा विद्यमान उद्योग' },
  enterprise_activity: { en: 'Business Activity Type', mr: 'व्यवसायाचा प्रकार' },
  project_cost: { en: 'Estimated Project Cost', mr: 'अंदाजित प्रकल्प खर्च' },
  prior_gov_subsidy: { en: 'Prior Government Enterprise Subsidy', mr: 'पूर्वीचे सरकारी उद्योग अनुदान' },
  repaid_tarun_loan: { en: 'Repaid Previous MUDRA Tarun Loan', mr: 'मागील मुद्रा तरुण कर्ज परतफेड' },
  maternity_status: { en: 'Pregnancy / Lactating Mother Status', mr: 'गरोदर / स्तनदा माता स्थिती' },
  child_order: { en: 'Child Order (First / Second)', mr: 'अपत्य क्रम (पहिले / दुसरे)' },
  second_child_is_girl: { en: 'Second Child is a Girl', mr: 'दुसरे अपत्य मुलगी आहे का' },
  pmmvy_target_group: { en: 'Eligible PMMVY Target Group', mr: 'PMMVY पात्र गट' },
  regular_gov_employee: { en: 'Regular Government / PSU Employee', mr: 'नियमित सरकारी / PSU कर्मचारी' },
  girl_child_age: { en: 'Girl Child Beneficiary Age', mr: 'लाभार्थी मुलीचे वय' },
};

const FRIENDLY_PROMPTS = {
  admission_route: {
    en: 'We still need your admission type (merit/CAP vs management quota).',
    mr: 'तुमचा प्रवेश मार्ग (गुणवत्ता/CAP किंवा मॅनेजमेंट कोटा) आवश्यक आहे.',
  },
  is_qhei: {
    en: 'Please confirm whether your institution is on the notified PM-Vidyalaxmi QHEI list.',
    mr: 'तुमची संस्था अधिसूचित QHEI यादीत आहे का हे निश्चित करा.',
  },
  highest_monthly_earnings: {
    en: 'Please enter the highest monthly income earned by any single household member.',
    mr: 'कुटुंबातील एका सदस्याचे सर्वाधिक मासिक उत्पन्न लिहा.',
  },
  board_percentile: {
    en: 'Please enter your Class XII board percentile (0–100, distinct from percentage marks).',
    mr: 'कृपया इयत्ता १२ वीचा बोर्ड पर्सेंटाइल (०–१००, टक्क्यांपेक्षा वेगळा) लिहा.',
  },
  girl_child_age: {
    en: 'Please enter the girl child beneficiary’s age (not the guardian’s age).',
    mr: 'कृपया पालकाचे नाही तर लाभार्थी मुलीचे वय लिहा.',
  },
  enterprise_stage: {
    en: 'Please confirm whether this is a brand-new enterprise or an existing business.',
    mr: 'हा नवीन व्यवसाय आहे की आधीपासून सुरू असलेला व्यवसाय आहे ते सांगा.',
  },
};

export function getFieldLabel(field, lang = 'en') {
  const entry = FIELD_LABELS[field];
  if (!entry) return field;
  return lang === 'mr' ? entry.mr : entry.en;
}

export function formatPercentileLabel(val) {
  const n = Number(val);
  if (!Number.isFinite(n)) return `${val} percentile`;
  if (!Number.isInteger(n)) return `${val} percentile`;
  const mod100 = Math.abs(n) % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th percentile`;
  const mod10 = Math.abs(n) % 10;
  const suffix = mod10 === 1 ? 'st' : mod10 === 2 ? 'nd' : mod10 === 3 ? 'rd' : 'th';
  return `${n}${suffix} percentile`;
}

function formatValueForDisplay(field, val) {
  if (val === null || val === undefined || val === '') return 'Not provided';
  if (field === 'age' || field === 'girl_child_age') return `${val} years`;
  if (field === 'board_percentile') return formatPercentileLabel(val);
  if (field === 'annual_income' || field === 'highest_monthly_earnings' || field === 'project_cost') {
    return `₹${Number(val).toLocaleString('en-IN')}`;
  }
  if (typeof val === 'boolean') return val ? 'Yes' : 'No';
  if (Array.isArray(val)) return val.join(', ');
  return String(val);
}

export const ELIGIBILITY_RULE_FIELDS = Object.keys(FIELD_LABELS);

export function evaluateRule(rule, normalizedProfile, lang = 'en') {
  const field = rule.field;
  const operator = rule.operator;
  const targetRaw = rule.value_json ?? rule.value;
  const actual = normalizedProfile[field];
  const fieldLabel = getFieldLabel(field, lang);
  const label = rule.label || fieldLabel;
  const benefitScope = rule.benefit_scope || 'PRIMARY';

  if (actual === null || actual === undefined || actual === '') {
    const prompt = FRIENDLY_PROMPTS[field];
    return {
      ruleId: rule.id || null,
      ruleGroup: rule.rule_group || null,
      benefitScope,
      field,
      fieldLabel,
      label,
      outcome: 'UNKNOWN',
      reason: prompt
        ? lang === 'mr'
          ? prompt.mr
          : prompt.en
        : lang === 'mr'
        ? `आम्हाला "${fieldLabel}" ही माहिती अजून हवी आहे.`
        : `We still need your ${fieldLabel.toLowerCase()}.`,
      actual: null,
      expected: targetRaw,
    };
  }

  let passed = false;
  if (operator === '>=') passed = Number(actual) >= Number(targetRaw);
  else if (operator === '>') passed = Number(actual) > Number(targetRaw);
  else if (operator === '<=') passed = Number(actual) <= Number(targetRaw);
  else if (operator === '<') passed = Number(actual) < Number(targetRaw);
  else if (operator === '=') {
    passed =
      typeof targetRaw === 'boolean'
        ? actual === targetRaw
        : String(actual).toLowerCase() === String(targetRaw).toLowerCase();
  } else if (operator === '!=') {
    passed =
      typeof targetRaw === 'boolean'
        ? actual !== targetRaw
        : String(actual).toLowerCase() !== String(targetRaw).toLowerCase();
  } else if (operator === 'IN') {
    const arr = Array.isArray(targetRaw) ? targetRaw : [targetRaw];
    passed = arr.map((v) => String(v).toLowerCase()).includes(String(actual).toLowerCase());
  }

  return {
    ruleId: rule.id || null,
    ruleGroup: rule.rule_group || null,
    benefitScope,
    field,
    fieldLabel,
    label,
    outcome: passed ? 'PASS' : 'FAIL',
    reason: passed
      ? lang === 'mr'
        ? `${fieldLabel} (${formatValueForDisplay(field, actual)}) ही अट पूर्ण करते.`
        : `Your ${fieldLabel.toLowerCase()} (${formatValueForDisplay(field, actual)}) meets this criterion.`
      : lang === 'mr'
      ? `${fieldLabel} (${formatValueForDisplay(field, actual)}) ही अट पूर्ण करत नाही.`
      : `Your ${fieldLabel.toLowerCase()} (${formatValueForDisplay(field, actual)}) does not meet this criterion.`,
    actual,
    expected: targetRaw,
  };
}

function summarizeRuleSet(ruleResults, lang = 'en') {
  if (ruleResults.length === 0) {
    return {
      status: ELIGIBILITY_STATUS.NEEDS_CONFIRMATION,
      statusLabel: lang === 'mr' ? 'आणखी माहिती हवी आहे' : 'Needs Confirmation',
      passedCount: 0,
      failedCount: 0,
      unknownCount: 1,
      totalRules: 0,
      summary:
        lang === 'mr'
          ? 'या योजनेसाठी पडताळलेले पात्रता नियम अद्याप उपलब्ध नाहीत — अधिकृत पोर्टलवर तपासा.'
          : 'No complete rule set is available for this programme yet. Verify eligibility on the official source.',
      reasons: [],
      missingFacts: ['Eligibility criteria confirmation'],
      missingFieldKeys: [],
    };
  }

  // Group OR rules (rules sharing the same non-null rule_group pass if ANY passes!)
  const mandatoryIndividual = [];
  const orGroups = new Map();
  for (const r of ruleResults) {
    if (r.ruleGroup) {
      if (!orGroups.has(r.ruleGroup)) orGroups.set(r.ruleGroup, []);
      orGroups.get(r.ruleGroup).push(r);
    } else {
      mandatoryIndividual.push(r);
    }
  }

  const effectiveOutcomes = [...mandatoryIndividual];
  for (const [groupName, groupRules] of orGroups.entries()) {
    const anyPass = groupRules.some((r) => r.outcome === 'PASS');
    const anyUnknown = groupRules.some((r) => r.outcome === 'UNKNOWN');
    if (anyPass) {
      effectiveOutcomes.push({
        ruleId: `group-${groupName}`,
        field: groupRules[0].field,
        fieldLabel: groupName,
        label: groupRules.find((r) => r.outcome === 'PASS').label,
        outcome: 'PASS',
        reason: groupRules.find((r) => r.outcome === 'PASS').reason,
      });
    } else if (anyUnknown) {
      effectiveOutcomes.push({
        ruleId: `group-${groupName}`,
        field: groupRules[0].field,
        fieldLabel: groupRules.map((r) => r.fieldLabel).join(' / '),
        label: groupRules[0].label,
        outcome: 'UNKNOWN',
        reason:
          lang === 'mr'
            ? 'यापैकी कोणतीही एक अट पूर्ण असल्याचे निश्चित करा.'
            : 'Please confirm whether you meet at least one qualifying condition in this group.',
      });
    } else {
      effectiveOutcomes.push({
        ruleId: `group-${groupName}`,
        field: groupRules[0].field,
        fieldLabel: groupName,
        label: groupRules[0].label,
        outcome: 'FAIL',
        reason:
          lang === 'mr'
            ? 'या गटातील कोणतीही पात्रता अट पूर्ण होत नाही.'
            : 'None of the qualifying alternatives in this group matched.',
      });
    }
  }

  const failed = effectiveOutcomes.filter((r) => r.outcome === 'FAIL');
  const unknown = effectiveOutcomes.filter((r) => r.outcome === 'UNKNOWN');
  const passed = effectiveOutcomes.filter((r) => r.outcome === 'PASS');

  let status;
  let statusLabel;
  let summary;
  if (failed.length > 0) {
    status = ELIGIBILITY_STATUS.NOT_ELIGIBLE;
    statusLabel = lang === 'mr' ? 'अपात्र' : 'Not Eligible';
    summary =
      lang === 'mr'
        ? `${failed.length} अनिवार्य अट पूर्ण होत नाही.`
        : `${failed.length} ${failed.length === 1 ? 'criterion' : 'criteria'} not met.`;
  } else if (unknown.length > 0) {
    status = ELIGIBILITY_STATUS.NEEDS_CONFIRMATION;
    statusLabel = lang === 'mr' ? 'आणखी माहिती हवी आहे' : 'Needs Confirmation';
    summary =
      lang === 'mr'
        ? `${passed.length} अटी जुळल्या आहेत; ${unknown.length} अटींसाठी माहिती बाकी आहे.`
        : `${passed.length} ${passed.length === 1 ? 'criterion matches' : 'criteria match'}, and ${unknown.length} require${unknown.length === 1 ? 's' : ''} missing detail${unknown.length > 1 ? 's' : ''}.`;
  } else {
    status = ELIGIBILITY_STATUS.LIKELY_ELIGIBLE;
    statusLabel = lang === 'mr' ? 'पात्र असण्याची शक्यता' : 'Likely Eligible';
    summary =
      lang === 'mr'
        ? `सर्व ${passed.length} तपासलेल्या अटी पूर्ण झाल्या आहेत.`
        : `All ${passed.length} evaluated criteria appear to match.`;
  }

  return {
    status,
    statusLabel,
    passedCount: passed.length,
    failedCount: failed.length,
    unknownCount: unknown.length,
    totalRules: effectiveOutcomes.length,
    summary,
    reasons: ruleResults,
    missingFacts: Array.from(new Set(unknown.map((u) => u.fieldLabel))),
    missingFieldKeys: Array.from(new Set(ruleResults.filter((r) => r.outcome === 'UNKNOWN').map((u) => u.field))),
  };
}

export function evaluateSchemeEligibility(scheme, profile, { lang = 'en', referenceDate = new Date() } = {}) {
  const normalized = normalizeProfileInput(profile || {}, { referenceDate });
  const allRules = scheme?.rules || [];

  const primaryRules = allRules.filter((r) => !r.benefit_scope || r.benefit_scope === 'PRIMARY');
  const subventionRules = allRules.filter((r) => r.benefit_scope === 'INTEREST_SUBVENTION');

  const evaluatedPrimary = primaryRules.map((r) => evaluateRule(r, normalized, lang));

  // Conditional PMMVY 2.0 child-order enforcement (WCD official guidelines):
  // 1st living child -> eligible; 2nd living child -> ONLY if girl child (No -> FAIL, unknown -> UNKNOWN); OTHER -> FAIL.
  if (scheme?.slug === 'pmmvy') {
    const order = normalized.child_order;
    if (!order) {
      evaluatedPrimary.push({
        ruleId: 'conditional-pmmvy-child-order',
        ruleGroup: null,
        benefitScope: 'PRIMARY',
        field: 'child_order',
        fieldLabel: getFieldLabel('child_order', lang),
        label: lang === 'mr'
          ? 'पहिले जिवंत अपत्य किंवा दुसरे अपत्य मुलगी असणे आवश्यक आहे'
          : 'Must be first living child, or second living child if a girl (PMMVY 2.0)',
        outcome: 'UNKNOWN',
        reason: lang === 'mr'
          ? 'कृपया अपत्य क्रम निवडा (पहिले / दुसरे / इतर).'
          : 'Please specify child order (first, second, or other) to check PMMVY 2.0 eligibility.',
        actual: null,
        expected: ['FIRST', 'SECOND (girl)'],
      });
    } else if (order === 'SECOND') {
      const isGirl = normalized.second_child_is_girl;
      evaluatedPrimary.push({
        ruleId: 'conditional-pmmvy-second-girl',
        ruleGroup: null,
        benefitScope: 'PRIMARY',
        field: 'second_child_is_girl',
        fieldLabel: getFieldLabel('second_child_is_girl', lang),
        label: lang === 'mr'
          ? 'दुसरे अपत्य मुलगी असल्यासच PMMVY लागू होते (₹6,000 एकरकमी)'
          : 'For a second living child, PMMVY 2.0 applies only if the child is a girl (₹6,000 single instalment)',
        outcome: isGirl === true ? 'PASS' : isGirl === false ? 'FAIL' : 'UNKNOWN',
        reason:
          isGirl === true
            ? (lang === 'mr' ? 'दुसरे अपत्य मुलगी आहे — अट पूर्ण.' : 'Confirmed second living child is a girl.')
            : isGirl === false
            ? (lang === 'mr' ? 'दुसरे अपत्य मुलगी नसल्यामुळे PMMVY 2.0 लागू होत नाही.' : 'Second living child is not a girl — PMMVY 2.0 does not apply (verify miscarriage/stillbirth exceptions on pmmvy.wcd.gov.in).')
            : (lang === 'mr' ? 'दुसरे अपत्य मुलगी आहे का हे निश्चित करा.' : 'Please confirm whether the second living child is a girl.'),
        actual: isGirl,
        expected: true,
      });
    } else if (order === 'OTHER') {
      evaluatedPrimary.push({
        ruleId: 'conditional-pmmvy-child-order',
        ruleGroup: null,
        benefitScope: 'PRIMARY',
        field: 'child_order',
        fieldLabel: getFieldLabel('child_order', lang),
        label: lang === 'mr'
          ? 'पहिले जिवंत अपत्य किंवा दुसरे अपत्य मुलगी असणे आवश्यक आहे'
          : 'PMMVY 2.0 covers first living child and second living child (if girl) only',
        outcome: 'FAIL',
        reason: lang === 'mr'
          ? 'तिसरे किंवा त्यानंतरचे अपत्य सामान्यतः PMMVY 2.0 अंतर्गत पात्र नाही (अपवादांसाठी अधिकृत पोर्टल तपासा).'
          : 'Third or subsequent births are generally not eligible under PMMVY 2.0 (verify miscarriage/stillbirth reset on pmmvy.wcd.gov.in).',
        actual: order,
        expected: ['FIRST', 'SECOND (girl)'],
      });
    } else if (order === 'FIRST') {
      evaluatedPrimary.push({
        ruleId: 'conditional-pmmvy-child-order',
        ruleGroup: null,
        benefitScope: 'PRIMARY',
        field: 'child_order',
        fieldLabel: getFieldLabel('child_order', lang),
        label: lang === 'mr'
          ? 'पहिले जिवंत अपत्य (₹5,000 दोन हप्त्यांत)'
          : 'First living child qualifies for ₹5,000 (in two instalments)',
        outcome: 'PASS',
        reason: lang === 'mr' ? 'पहिले जिवंत अपत्य — अट पूर्ण.' : 'First living child satisfies PMMVY 2.0 child-order rule.',
        actual: order,
        expected: 'FIRST',
      });
    }
  }

  // Conditional MUDRA Tarun Plus check (> ₹10L to ₹20L requires repaid prior Tarun loan)
  if (scheme?.slug === 'pmmy-mudra' && normalized.project_cost !== null && normalized.project_cost > 1000000) {
    if (normalized.project_cost > 2000000) {
      evaluatedPrimary.push({
        ruleId: 'conditional-mudra-cap',
        ruleGroup: null,
        benefitScope: 'PRIMARY',
        field: 'project_cost',
        fieldLabel: getFieldLabel('project_cost', lang),
        label: lang === 'mr' ? 'मुद्रा कर्ज मर्यादा कमाल ₹20 लाख (Tarun Plus)' : 'MUDRA loan ceiling is ₹20,00,000 (Tarun Plus)',
        outcome: 'FAIL',
        reason: lang === 'mr'
          ? 'मागितलेली रक्कम ₹20 लाखांपेक्षा जास्त आहे.'
          : `Loan/project amount (₹${normalized.project_cost.toLocaleString('en-IN')}) exceeds the ₹20,00,000 Tarun Plus cap.`,
        actual: normalized.project_cost,
        expected: '<= 2000000',
      });
    } else {
      const repaid = normalized.repaid_tarun_loan;
      evaluatedPrimary.push({
        ruleId: 'conditional-mudra-tarun-plus',
        ruleGroup: null,
        benefitScope: 'PRIMARY',
        field: 'repaid_tarun_loan',
        fieldLabel: getFieldLabel('repaid_tarun_loan', lang),
        label: lang === 'mr'
          ? 'तरुण प्लस (₹10–20 लाख) साठी मागील तरुण कर्ज पूर्ण फेडलेले असणे आवश्यक'
          : 'Tarun Plus (> ₹10L to ₹20L) requires a previously repaid MUDRA Tarun loan',
        outcome: repaid === true ? 'PASS' : repaid === false ? 'FAIL' : 'UNKNOWN',
        reason:
          repaid === true
            ? (lang === 'mr' ? 'मागील तरुण कर्ज फेडले आहे — पात्र.' : 'Confirmed previous Tarun loan repaid.')
            : repaid === false
            ? (lang === 'mr' ? 'मागील तरुण कर्ज फेडल्याशिवाय तरुण प्लस लागू नाही.' : 'Tarun Plus requires a prior repaid Tarun loan.')
            : (lang === 'mr' ? 'मागील तरुण कर्ज फेडले आहे का हे सांगा.' : 'Please confirm whether you repaid a previous MUDRA Tarun loan.'),
        actual: repaid,
        expected: true,
      });
    }
  }

  // Conditional PMEGP 8th-pass check (> ₹10L manufacturing OR > ₹5L service/trading)
  if (scheme?.slug === 'pmegp' && normalized.project_cost !== null) {
    const threshold = normalized.enterprise_activity === 'MANUFACTURING' ? 1000000 : 500000;
    if (normalized.project_cost > threshold) {
      const edu = String(normalized.education_level || '').toLowerCase();
      const isBelowEighth = /below\s*8|less\s*than\s*8|under\s*8|uneducated|illiterate|no formal|5th|6th|7th|primary|\bnone\b|८\s*वी\s*पेक्षा\s*कमी/.test(edu);
      const hasEighth = !isBelowEighth && /\b(8th|viii|10th|12th|ssc|hsc|diploma|graduate|undergraduate|postgraduate|degree|master|phd)\b|b\.|m\.|इयत्ता|पदवी/.test(edu);
      evaluatedPrimary.push({
        ruleId: 'conditional-pmegp-education',
        ruleGroup: null,
        benefitScope: 'PRIMARY',
        field: 'education_level',
        fieldLabel: getFieldLabel('education_level', lang),
        label: lang === 'mr'
          ? 'उत्पादन >₹10 लाख / सेवा >₹5 लाख प्रकल्पांसाठी किमान ८ वी उत्तीर्ण आवश्यक'
          : 'At least VIII standard pass required above ₹10L (Manufacturing) / ₹5L (Service)',
        outcome: isBelowEighth ? 'FAIL' : hasEighth ? 'PASS' : 'UNKNOWN',
        reason: isBelowEighth
          ? (lang === 'mr' ? 'या प्रकल्प खर्चासाठी किमान ८ वी उत्तीर्ण असणे आवश्यक आहे.' : `Education (${normalized.education_level}) is below VIII standard pass for this project cost.`)
          : hasEighth
          ? (lang === 'mr' ? 'किमान ८ वी उत्तीर्ण अट पूर्ण.' : `Education (${normalized.education_level}) meets the VIII pass requirement.`)
          : (lang === 'mr' ? 'प्रकल्प खर्चासाठी किमान ८ वी उत्तीर्ण असल्याचे निश्चित करा.' : 'Please confirm your education level (at least VIII standard pass required for this project cost).'),
        actual: normalized.education_level,
        expected: 'VIII pass or higher',
      });
    }
  }

  const primaryResult = summarizeRuleSet(evaluatedPrimary, lang);

  // Separate secondary benefit evaluation (e.g., PM-Vidyalaxmi 3% interest subvention!)
  let secondaryBenefit = null;
  if (subventionRules.length > 0) {
    const evalSub = subventionRules.map((r) => evaluateRule(r, normalized, lang));
    const subSummary = summarizeRuleSet(evalSub, lang);
    secondaryBenefit = {
      scope: 'INTEREST_SUBVENTION',
      label: lang === 'mr' ? '३% व्याज सवलत (₹८ लाखांपर्यंत कौटुंबिक उत्पन्न)' : '3% Interest Subvention (Up to ₹8 Lakh Income)',
      ...subSummary,
    };
  }

  return {
    ...primaryResult,
    secondaryBenefit,
    ruleVersion: Number(scheme?.rule_version || scheme?.content_version || 1),
    age: normalized.age,
  };
}

/**
 * Separates document presence from verification outcomes.
 * Excludes superseded files (is_current === false) and optional extras from mandatory progress.
 */
export function computeDocumentReadiness(requiredDocs = [], uploadedDocs = []) {
  const currentDocs = uploadedDocs.filter((d) => d.is_current !== false);
  const supersededCount = uploadedDocs.length - currentDocs.length;

  const checklist = requiredDocs.map((doc) => {
    const matched = currentDocs.find((u) => u.doc_key === doc.doc_key) || null;
    const status = matched ? String(matched.review_status || 'UPLOADED').toUpperCase() : 'MISSING';
    return {
      docKey: doc.doc_key,
      name: doc.name,
      howToObtain: doc.how_to_obtain,
      isRequired: doc.is_required !== false,
      uploaded: Boolean(matched),
      reviewStatus: status,
      uploadedDoc: matched
        ? {
            id: matched.id,
            fileName: matched.file_name,
            fileSize: matched.file_size,
            reviewStatus: status,
            reviewRemark: matched.review_remark || null,
            isSample: matched.is_sample,
            createdAt: matched.created_at,
          }
        : null,
    };
  });

  const mandatoryItems = checklist.filter((i) => i.isRequired);
  const requiredCount = mandatoryItems.length;
  const uploadedCount = mandatoryItems.filter((i) => i.uploaded).length;
  const verifiedCount = mandatoryItems.filter((i) => i.reviewStatus === 'VERIFIED').length;
  const flaggedCount = mandatoryItems.filter((i) => i.reviewStatus === 'ISSUE_NOTED').length;
  const pendingVerificationCount = mandatoryItems.filter((i) => i.uploaded && i.reviewStatus === 'UPLOADED').length;

  const readinessPercent =
    requiredCount === 0 ? 100 : Math.round((uploadedCount / requiredCount) * 100);
  const verifiedPercent =
    requiredCount === 0 ? 100 : Math.round((verifiedCount / requiredCount) * 100);

  return {
    readinessPercent,
    verifiedPercent,
    completedRequired: uploadedCount,
    requiredCount,
    uploadedCount,
    pendingVerificationCount,
    verifiedCount,
    flaggedCount,
    supersededCount,
    allRequiredUploaded: uploadedCount === requiredCount,
    allRequiredVerified: verifiedCount === requiredCount && flaggedCount === 0,
    hasFlaggedDocuments: flaggedCount > 0,
    missingDocuments: mandatoryItems.filter((item) => !item.uploaded),
    flaggedDocuments: mandatoryItems.filter((item) => item.reviewStatus === 'ISSUE_NOTED'),
    checklist,
  };
}
