/**
 * Setu Assistant — Multilingual (English, Marathi, Romanized Marathi) grounded retrieval.
 *
 * Privacy & truthfulness invariants:
 * - Sends PUBLIC scheme facts only to optional Gemini / Sarvam providers.
 * - Never sends profiles, personal details, documents, references, or admin remarks.
 * - Falls back cleanly to clearly labeled rule-based retrieval (never pretends to be live AI).
 * - Never picks arbitrary first rows from DB when nothing matches.
 * - AI never determines eligibility or approves applications.
 */

import { toCanonicalCategory } from './categories.js';
import { applySchemeTranslation } from './schemeTranslations.js';

const STOPWORDS = new Set([
  'a', 'an', 'and', 'any', 'are', 'as', 'at', 'available', 'be', 'benefit', 'benefits',
  'by', 'can', 'central', 'check', 'detail', 'details', 'do', 'does', 'eligible',
  'eligibility', 'find', 'for', 'from', 'get', 'give', 'govt', 'government', 'help',
  'how', 'i', 'in', 'india', 'indian', 'info', 'information', 'is', 'list', 'me', 'my',
  'need', 'needed', 'of', 'on', 'online', 'or', 'please', 'portal', 'program',
  'programme', 'required', 'requirement', 'requirements', 'scheme', 'schemes', 'show',
  'state', 'tell', 'that', 'the', 'their', 'there', 'these', 'this', 'to', 'what',
  'which', 'who', 'with', 'yojana', 'yojna',
  // Common Marathi / Romanized filler words
  'mala', 'mi', 'ahe', 'konati', 'konti', 'milu', 'shakte', 'pahije', 'sathi', 'kay',
  'आहे', 'कोणती', 'मिळू', 'शकते', 'साठी', 'काय', 'मला', 'माझ्या', 'हवी',
]);

const TOPIC_SYNONYMS = {
  education: [
    'student', 'students', 'college', 'university', 'scholarship', 'scholarships',
    'tuition', 'study', 'studying', 'education', 'educational', 'fee', 'fees',
    'degree', 'diploma', 'engineering', 'polytechnic', 'undergraduate', 'postgraduate',
    'vidyalaxmi', 'pragati', 'saksham', 'csss', 'ebc', 'nsp', 'mahadbt', 'aicte',
    // Marathi & Romanized Marathi
    'शिष्यवृत्ती', 'विद्यार्थी', 'विद्यार्थ्यांसाठी', 'कॉलेज', 'कॉलेजसाठी', 'महाविद्यालय',
    'शिक्षण', 'फी', 'अभ्यास', 'shishyavrutti', 'vidyarthi', 'sikshan', 'shikshan',
    'college sathi', 'collage sathi', 'shala', 'fee savalat',
  ],
  education_loan: [
    'education loan', 'study loan', 'student loan', 'loan for college', 'loan for study',
    'शैक्षणिक कर्ज', 'अभ्यास कर्ज', 'शिक्षणासाठी कर्ज', 'education karj', 'shikshan karj', 'karj',
  ],
  scholarship: [
    'scholarship', 'scholarships', 'fee concession', 'fee waiver', 'tuition fee', 'grant',
    'शिष्यवृत्ती', 'शुल्क माफी', 'फी सवलत', 'shishyavrutti', 'fee savalat',
  ],
  agriculture: [
    'farmer', 'farmers', 'farming', 'agriculture', 'agricultural', 'kisan', 'crop', 'land', 'krishi',
    'शेतकरी', 'शेती', 'किसान', 'कृषी', 'shetkari', 'sheti', 'krushi',
  ],
  pension: [
    'pension', 'pensions', 'old age', 'senior', 'senior citizen', 'elderly', 'grandmother',
    'grandfather', 'retired', 'retirement', 'apy', 'ignoaps',
    'पेन्शन', 'निवृत्तीवेतन', 'वृद्धापकाळ', 'ज्येष्ठ नागरिक', 'आजी', 'आजोबा', 'निवृत्ती',
    'aaji', 'ajoba', 'vruddhapkal', 'retirement planning',
  ],
  healthcare: [
    'health', 'healthcare', 'hospital', 'medical', 'insurance', 'accident', 'accidental',
    'life insurance', 'ayushman', 'pmjay', 'pmsby', 'pmjjby',
    'आरोग्य', 'विमा', 'रुग्णालय', 'उपचार', 'अपघात विमा', 'जीवन विमा', 'arogya', 'vima',
  ],
  women: [
    'woman', 'women', 'girl', 'girls', 'female', 'mother', 'mothers', 'maternity',
    'pregnant', 'daughter', 'sukanya', 'pmmvy', 'ssy',
    'महिला', 'मुली', 'मुलगी', 'मातृत्व', 'गर्भवती', 'mahila', 'mulgi', 'mulin sathi',
  ],
  housing: [
    'house', 'housing', 'home', 'pucca', 'kutcha', 'awas', 'pmay', 'shelter',
    'घर', 'आवास', 'घरकुल', 'ghar', 'gharkul',
  ],
  employment: [
    'job', 'employment', 'business', 'startup', 'enterprise', 'entrepreneur', 'mudra',
    'pmegp', 'pmmy', 'subsidy', 'रोजगार', 'व्यवसाय', 'उद्योग', 'अनुदान', 'rojgar', 'vyavasay',
  ],
  documents: [
    'document', 'documents', 'doc', 'docs', 'paper', 'papers', 'certificate', 'proof',
    'कागदपत्र', 'कागदपत्रे', 'दाखला', 'प्रमाणपत्र', 'kagadpatre', 'dakhla',
  ],
  tracking: [
    'track', 'tracking', 'status', 'application', 'applications', 'reference', 'timeline',
    'स्थिती', 'अर्ज', 'अर्जाची स्थिती', 'arjachya sthiti', 'arj',
  ],
};

const SCHEME_ALIASES = {
  pmegp: ['pmegp', 'employment generation', 'business subsidy', 'kvic', 'रोजगार निर्मिती'],
  pmsby: ['pmsby', 'suraksha bima', 'accident insurance', 'अपघात विमा', 'सुरक्षा विमा'],
  'atal-pension-yojana': ['apy', 'atal pension', 'retirement planning', 'अटल पेन्शन', 'निवृत्ती नियोजन'],
  'pmmy-mudra': ['pmmy', 'mudra', 'shishu', 'kishor', 'tarun', 'मुद्रा'],
  ignoaps: ['ignoaps', 'old age pension', 'nsap', 'वृद्धापकाळ पेन्शन', 'आजी', 'आजोबा'],
  'pmay-g': ['pmay', 'pmayg', 'pmay-g', 'awas', 'gramin', 'आवास', 'घरकुल'],
  'pm-kisan': ['pm kisan', 'pm-kisan', 'pmkisan', 'kisan', 'farmer', 'शेतकरी', 'किसान'],
  'pm-usp-csss': ['csss', 'pm-usp', 'central sector scholarship', 'college scholarship', 'शिष्यवृत्ती', 'student', 'nsp'],
  'pm-vidyalaxmi': ['vidyalaxmi', 'pm-vidyalaxmi', 'education loan', 'study loan', 'शैक्षणिक कर्ज', 'विद्यालक्ष्मी'],
  'aicte-pragati': ['pragati', 'aicte pragati', 'girl scholarship', 'प्रगती शिष्यवृत्ती', 'मुलींची शिष्यवृत्ती'],
  'aicte-saksham': ['saksham', 'aicte saksham', 'disability scholarship', 'सक्षम शिष्यवृत्ती', 'दिव्यांग'],
  'rcsm-ebc-maharashtra': ['rcsm', 'ebc', 'shahu maharaj', 'mahadbt', 'shikshan shulkh', 'शाहू महाराज', 'महाडीबीटी', 'फी सवलत'],
  pmjjby: ['pmjjby', 'jeevan jyoti', 'life insurance', 'जीवन ज्योती'],
  'ab-pmjay-senior': ['pmjay', 'pm-jay', 'ayushman', 'vay vandana', 'आयुष्मान', 'वय वंदना'],
  pmmvy: ['pmmvy', 'matru vandana', 'maternity', 'मातृ वंदना'],
  'sukanya-samriddhi-yojana': ['ssy', 'sukanya', 'girl child', 'सुकन्या समृद्धी'],
};

const EDUCATION_SLUGS = new Set([
  'pm-usp-csss',
  'pm-vidyalaxmi',
  'aicte-pragati',
  'aicte-saksham',
  'rcsm-ebc-maharashtra',
]);

function normalizeDevanagariDigits(str) {
  const map = { '०': '0', '१': '1', '२': '2', '३': '3', '४': '4', '५': '5', '६': '6', '७': '7', '८': '8', '९': '9' };
  return String(str || '').replace(/[०-९]/g, (d) => map[d] || d);
}

function normalizeText(text) {
  return normalizeDevanagariDigits(String(text || ''))
    .toLowerCase()
    .replace(/['’?.!,;:()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractUserConstraints(rawQuery) {
  const norm = normalizeText(rawQuery);
  // Age extraction: English ("25 years old", "age 25", "i am 25") and Marathi ("वय 25", "25 वर्षे")
  let age = null;
  const agePatterns = [
    /\bage\s*(?:is|=)?\s*(\d{1,3})\b/,
    /\b(\d{1,3})\s*(?:years?|yrs?|yo)\b/,
    /\bi\s+am\s+(\d{1,3})\b/,
    /वय\s*(\d{1,3})/,
    /(\d{1,3})\s*वर्षे/,
    /(\d{1,3})\s*वर्ष/,
  ];
  for (const re of agePatterns) {
    const m = norm.match(re);
    if (m) {
      const n = Number(m[1]);
      if (n >= 0 && n <= 120) {
        age = n;
        break;
      }
    }
  }

  const isMaleExplicit = /\b(male|man|boy|men)\b/.test(norm) || /\bपुरुष\b|\bमुलगा\b/.test(norm);
  const isFemaleExplicit = /\b(female|woman|girl|women)\b/.test(norm) || /\bमहिला\b|\bमुलगी\b/.test(norm);
  const noDisability =
    /\b(without a? ?disability|no disability|not disabled|non[- ]disabled|able[- ]bodied)\b/.test(norm) ||
    /दिव्यांग नाही|अपंग नाही/.test(norm);
  const excludeLoans =
    /\b(no loan|not a? ?loan|without loan|don t want a? ?loan|exclude loan|no education loan)\b/.test(norm) ||
    /कर्ज नको|कर्ज नाही|loan nako/.test(norm);
  const asksDirectDemo =
    /\b(apply directly on yojana setu|direct application|direct demo|submit on yojana setu|demo programme|demo program|yojana setu demo)\b/.test(norm) ||
    /योजना सेतूवर थेट अर्ज|थेट डेमो/.test(norm);
  const asksDeadline =
    /\b(deadline|last date|closing date|when does .* close|due date)\b/.test(norm) ||
    /शेवटची तारीख|अंतिम तारीख|मुदत/.test(norm);

  return {
    age,
    gender: isMaleExplicit && !isFemaleExplicit ? 'MALE' : isFemaleExplicit && !isMaleExplicit ? 'FEMALE' : null,
    noDisability,
    excludeLoans,
    asksDirectDemo,
    asksDeadline,
  };
}

function singularize(word) {
  if (/[\u0900-\u097F]/.test(word) || word.length <= 3) return word;
  if (word.endsWith('ies') && word.length > 4) return word.slice(0, -3) + 'y';
  if (word.endsWith('s') && !word.endsWith('ss')) return word.slice(0, -1);
  return word;
}

function tokenize(text) {
  const norm = normalizeText(text);
  if (!norm) return [];
  return norm
    .split(/\s+/)
    .map((w) => w.replace(/^-+|-+$/g, ''))
    .filter((w) => w.length >= 2 && !STOPWORDS.has(w))
    .map(singularize);
}

function detectMarathiQuery(raw) {
  if (/[\u0900-\u097F]/.test(raw)) return true;
  const romanHints = ['mala', 'sathi', 'pahije', 'shishyavrutti', 'shetkari', 'aaji', 'ajoba', 'karj', 'kagadpatre'];
  const norm = normalizeText(raw);
  return romanHints.some((h) => norm.includes(h));
}

function detectIntents(rawQuery, previousTopic = null) {
  const norm = normalizeText(rawQuery);
  const tokens = new Set(tokenize(rawQuery));

  const hasAny = (list) =>
    list.some((term) => {
      const tNorm = normalizeText(term);
      if (tNorm.includes(' ')) return norm.includes(tNorm);
      // Support Devanagari substring / inflected Marathi forms (e.g. कॉलेजसाठी contains कॉलेज)
      if (/[\u0900-\u097F]/.test(tNorm)) return norm.includes(tNorm);
      return tokens.has(singularize(tNorm)) || norm.split(/\s+/).includes(tNorm);
    });

  const intents = {
    education: hasAny(TOPIC_SYNONYMS.education) || hasAny(TOPIC_SYNONYMS.education_loan),
    educationLoan: hasAny(TOPIC_SYNONYMS.education_loan),
    scholarship: hasAny(TOPIC_SYNONYMS.scholarship),
    agriculture: hasAny(TOPIC_SYNONYMS.agriculture),
    pension: hasAny(TOPIC_SYNONYMS.pension),
    healthcare: hasAny(TOPIC_SYNONYMS.healthcare),
    women: hasAny(TOPIC_SYNONYMS.women),
    housing: hasAny(TOPIC_SYNONYMS.housing),
    employment: hasAny(TOPIC_SYNONYMS.employment),
    documents: hasAny(TOPIC_SYNONYMS.documents),
    tracking: hasAny(TOPIC_SYNONYMS.tracking),
  };

  // Preserve topic across short follow-up questions (e.g., "which documents?" after asking about farmers)
  const hasDomain =
    intents.education ||
    intents.agriculture ||
    intents.pension ||
    intents.healthcare ||
    intents.women ||
    intents.housing ||
    intents.employment;
  if (!hasDomain && intents.documents && previousTopic && intents[previousTopic] !== undefined) {
    intents[previousTopic] = true;
  }

  return intents;
}

function isEducationScheme(scheme) {
  return (
    toCanonicalCategory(scheme.category) === 'Education' ||
    EDUCATION_SLUGS.has(scheme.slug)
  );
}

function isLoanScheme(scheme) {
  return scheme.slug === 'pm-vidyalaxmi' || /education loan/i.test(scheme.title);
}

export function retrieveRelevantSchemes(rawQuery, activeSchemes = [], previousTopic = null, previousSchemeSlug = null) {
  const normQuery = normalizeText(rawQuery);
  const queryTokens = tokenize(rawQuery);
  const intents = detectIntents(rawQuery, previousTopic);
  const constraints = extractUserConstraints(rawQuery);

  // Include ALL visible published schemes (both official and Yojana Setu direct programmes).
  // Exclude inactive, archived, draft, and legacy setu-student-practice records.
  const eligiblePool = activeSchemes.filter(
    (s) =>
      s.is_active !== false &&
      s.is_archived !== true &&
      s.is_draft !== true &&
      s.slug !== 'setu-student-practice'
  );

  // Pronominal follow-up ("What documents do I need for it?", "its deadline?", "त्याची कागदपत्रे?")
  const isFollowUpOnScheme =
    previousSchemeSlug &&
    (/\b(it|its|that scheme|this scheme|that one|this one|for it|for that)\b/.test(normQuery) ||
      /त्याची|त्यासाठी|याची|यासाठी|ह्यासाठी/.test(normQuery) ||
      ((intents.documents || constraints.asksDeadline || intents.tracking) && queryTokens.length <= 3));

  const scored = [];

  if (isFollowUpOnScheme) {
    const pinned = eligiblePool.find((s) => s.slug === previousSchemeSlug);
    if (pinned) {
      return {
        intents,
        constraints,
        activeTopic: previousTopic || toCanonicalCategory(pinned.category).toLowerCase(),
        activeSchemeSlug: pinned.slug,
        matches: [{ scheme: pinned, score: 100, reason: 'follow-up on previous scheme' }],
      };
    }
  }

  for (const scheme of eligiblePool) {
    let score = 0;
    const matchReasons = [];
    const titleNorm = normalizeText(scheme.title);
    const shortNorm = normalizeText(scheme.short_title || '');
    const slugNorm = normalizeText(scheme.slug.replace(/-/g, ' '));
    const canonicalCat = toCanonicalCategory(scheme.category);

    if (shortNorm && normQuery.includes(shortNorm) && shortNorm.length >= 2) {
      score += 50;
      matchReasons.push(`matches "${scheme.short_title}"`);
    } else if (slugNorm && slugNorm.length >= 4 && normQuery.includes(slugNorm)) {
      score += 45;
      matchReasons.push('exact scheme name match');
    }

    const aliases = (SCHEME_ALIASES[scheme.slug] || []).filter((a) => a && a.trim());
    for (const alias of aliases) {
      const aNorm = normalizeText(alias);
      if (!aNorm) continue;
      const isMatch = aNorm.includes(' ') || /[\u0900-\u097F]/.test(aNorm)
        ? normQuery.includes(aNorm)
        : normQuery.split(/\s+/).includes(aNorm) || queryTokens.includes(singularize(aNorm));
      if (isMatch) {
        score += aNorm.includes(' ') ? 28 : 18;
        if (matchReasons.length === 0) matchReasons.push(`relevant to "${alias}"`);
      }
    }

    const titleTokens = new Set(tokenize(titleNorm));
    let titleHits = 0;
    for (const qt of queryTokens) {
      if (qt.length >= 3 && titleTokens.has(qt)) titleHits += 1;
    }
    if (titleHits > 0) {
      score += titleHits * 10;
      if (matchReasons.length === 0) matchReasons.push('title match');
    }

    const isSetuDirect = scheme.application_method === 'INTERNAL';
    if (intents.education && (isEducationScheme(scheme) || (isSetuDirect && canonicalCat === 'Education'))) {
      score += 22;
      if (intents.educationLoan) {
        score += isLoanScheme(scheme) ? 30 : -8;
      } else if (intents.scholarship) {
        score += isLoanScheme(scheme) ? -12 : isSetuDirect ? 16 : 20;
      } else {
        score += isLoanScheme(scheme) ? 4 : 14;
      }
      if (matchReasons.length === 0) {
        matchReasons.push(isLoanScheme(scheme) ? 'education loan option' : isSetuDirect ? 'Yojana Setu education programme' : 'education scholarship');
      }
    }

    if (intents.pension && (scheme.slug === 'ignoaps' || scheme.slug === 'atal-pension-yojana' || scheme.slug === 'ab-pmjay-senior')) {
      score += scheme.slug === 'ignoaps' ? 28 : scheme.slug === 'atal-pension-yojana' ? 18 : 12;
      if (/old age|grandmother|grandfather|senior|आजी|आजोबा|aaji|ajoba/.test(normQuery)) {
        if (scheme.slug === 'ignoaps') score += 20;
        if (scheme.slug === 'ab-pmjay-senior') score += 10;
        if (scheme.slug === 'atal-pension-yojana') score -= 6;
      }
      if (matchReasons.length === 0) matchReasons.push('pension / retirement support');
    }

    if (intents.agriculture && canonicalCat === 'Agriculture') {
      score += 26;
      if (matchReasons.length === 0) matchReasons.push('farmer/agriculture support');
    }

    if (intents.healthcare && canonicalCat === 'Healthcare') {
      score += 20;
      if (matchReasons.length === 0) matchReasons.push('health/insurance cover');
    }

    if (intents.women && (canonicalCat === 'Women' || scheme.slug === 'aicte-pragati')) {
      score += canonicalCat === 'Women' ? 22 : 14;
      if (matchReasons.length === 0) matchReasons.push('women/girl-child support');
    }

    if (intents.housing && canonicalCat === 'Housing') {
      score += 24;
      if (matchReasons.length === 0) matchReasons.push('housing support');
    }

    if (intents.employment && canonicalCat === 'Employment') {
      score += 20;
      if (matchReasons.length === 0) matchReasons.push('employment/enterprise support');
    }

    // Strict cross-domain guard: pure education queries NEVER leak pensions
    if (intents.education && !intents.pension && !intents.agriculture && !intents.housing && !isEducationScheme(scheme)) {
      if (titleHits === 0) score = 0;
    }

    // [10] Apply explicit user exclusions and numeric constraints deterministically!
    if (constraints.excludeLoans && isLoanScheme(scheme)) {
      score = 0;
    }
    if (constraints.gender === 'MALE' && (scheme.slug === 'aicte-pragati' || scheme.slug === 'pmmvy' || scheme.slug === 'sukanya-samriddhi-yojana')) {
      score = 0;
    }
    if (constraints.noDisability && scheme.slug === 'aicte-saksham') {
      score = 0;
    }
    if (intents.pension && constraints.age !== null) {
      if (constraints.age < 60 && (scheme.slug === 'ignoaps' || scheme.slug === 'ab-pmjay-senior')) {
        score = 0;
      }
      if ((constraints.age < 18 || constraints.age > 40) && scheme.slug === 'atal-pension-yojana') {
        score = 0;
      }
    }

    if (score >= 16) {
      scored.push({ scheme, score, reason: matchReasons[0] || canonicalCat });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  const activeTopic =
    intents.education ? 'education'
    : intents.agriculture ? 'agriculture'
    : intents.pension ? 'pension'
    : intents.healthcare ? 'healthcare'
    : intents.women ? 'women'
    : intents.housing ? 'housing'
    : intents.employment ? 'employment'
    : null;

  return {
    intents,
    constraints,
    activeTopic,
    activeSchemeSlug: scored[0]?.scheme?.slug || null,
    matches: scored.slice(0, 4),
  };
}

function buildRuleBasedExplanation(scheme, lang = 'en') {
  const localized = applySchemeTranslation(scheme, lang);
  const docLines = (scheme.documents || [])
    .slice(0, 6)
    .map((d) => `• ${d.name}: ${d.how_to_obtain}`)
    .join('\n');
  const ruleLines = (scheme.rules || []).map((r) => `• ${r.label}`).join('\n');

  if (lang === 'mr') {
    return {
      mode: 'RULE_BASED_FALLBACK',
      modelLabel: 'योजना सारांश (स्थानिक माहिती)',
      explanation: [
        `${localized.title}`,
        '',
        `योजनेची माहिती: ${localized.summary}`,
        '',
        `मुख्य लाभ: ${localized.benefits}`,
        ruleLines ? `\nपात्रतेच्या प्रमुख अटी:\n${ruleLines}` : '',
        docLines ? `\nसामान्यतः लागणारी कागदपत्रे:\n${docLines}` : '',
        '',
        'टीप: ही माहिती अधिकृत योजनेच्या तपशिलावर आधारित आहे. अंतिम पात्रता व मंजुरी केवळ संबंधित सरकारी विभागाकडूनच ठरवली जाते.',
      ]
        .filter((l) => l !== undefined)
        .join('\n')
        .trim(),
      sourceUrl: scheme.source_url,
      sourceLabel: scheme.source_label,
      disclaimer: 'अर्ज करण्यापूर्वी अधिकृत सरकारी पोर्टलवर अंतिम अटी, रक्कम व तारखा तपासा.',
    };
  }

  return {
    mode: 'RULE_BASED_FALLBACK',
    modelLabel: 'Rule-based summary',
    explanation: [
      `${scheme.title} (${toCanonicalCategory(scheme.category)})`,
      '',
      `What it is: ${scheme.summary}`,
      '',
      `Key Benefits: ${scheme.benefits}`,
      ruleLines ? `\nEligibility criteria:\n${ruleLines}` : '',
      docLines ? `\nDocuments typically needed:\n${docLines}` : '',
      '',
      'Note: This summary comes directly from the scheme record. Eligibility and official approvals are always decided by the responsible government department, never by AI.',
    ]
      .filter((l) => l !== undefined)
      .join('\n')
      .trim(),
    sourceUrl: scheme.source_url,
    sourceLabel: scheme.source_label,
    disclaimer: 'Independent guide summary. Always verify final rules, amounts, and application windows on the official source portal.',
  };
}

export async function generateSchemeExplanation(scheme, lang = 'en') {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const enabled = process.env.GEMINI_ENABLED === 'true';
  if (!apiKey || !enabled) {
    return buildRuleBasedExplanation(scheme, lang);
  }

  const model = process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const publicFacts = {
    title: scheme.title,
    category: toCanonicalCategory(scheme.category),
    summary: scheme.summary,
    benefits: scheme.benefits,
    applySteps: scheme.apply_steps,
    sourceUrl: scheme.source_url,
    criteria: (scheme.rules || []).map((r) => r.label),
  };

  const prompt = [
    lang === 'mr'
      ? 'Explain this Indian public welfare scheme in clear, everyday Marathi under 180 words.'
      : 'Explain this Indian public welfare scheme in clear, concise English under 180 words.',
    'Use ONLY the public scheme facts below. Do NOT invent amounts, deadlines, or extra conditions.',
    'Do not guarantee eligibility or claim to approve applications.',
    JSON.stringify(publicFacts),
  ].join('\n');

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.2, maxOutputTokens: 350 },
      }),
    });
    if (!response.ok) throw new Error(`Gemini status ${response.status}`);
    const data = await response.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (!text) throw new Error('Empty AI response');

    return {
      mode: 'GEMINI_AI',
      modelLabel: `AI explanation (${model}) — public facts only`,
      explanation: text,
      sourceUrl: scheme.source_url,
      sourceLabel: scheme.source_label,
      disclaimer: 'AI explains public scheme facts only and never determines eligibility or approvals.',
    };
  } catch {
    return buildRuleBasedExplanation(scheme, lang);
  } finally {
    clearTimeout(timeout);
  }
}

export async function answerPublicFaqChat(message, schemes = [], options = {}) {
  const cleanMsg = String(message || '').trim().slice(0, 500);
  const lang = options.lang === 'mr' || detectMarathiQuery(cleanMsg) ? 'mr' : 'en';
  const previousTopic = options.previousTopic || null;
  const previousSchemeSlug = options.previousSchemeSlug || null;

  if (!cleanMsg) {
    return {
      mode: 'RULE_BASED_FALLBACK',
      modelLabel: lang === 'mr' ? 'सेतू सहाय्यक · स्थानिक मार्गदर्शन' : 'Setu Assistant · Rule-based FAQ',
      reply:
        lang === 'mr'
          ? 'शिष्यवृत्ती, शैक्षणिक कर्ज, शेतकरी मदत, पेन्शन, आरोग्य विमा, कागदपत्रे किंवा अर्जाच्या स्थितीबाबत प्रश्न विचारा.'
          : 'Ask Setu Assistant about student scholarships, education loans, farmer support, pensions, healthcare, required documents, or tracking your application.',
      citations: [],
      matches: [],
      activeTopic: previousTopic,
    };
  }

  const { intents, constraints, activeTopic, activeSchemeSlug, matches } = retrieveRelevantSchemes(
    cleanMsg,
    schemes,
    previousTopic,
    previousSchemeSlug
  );
  const demoCount = options.demoCount !== undefined ? Number(options.demoCount) : null;

  // Direct Yojana Setu application workflow explanation (clean truthful copy)
  if (constraints.asksDirectDemo) {
    if (demoCount === 0) {
      return {
        mode: 'RULE_BASED_FALLBACK',
        modelLabel: lang === 'mr' ? 'सेतू सहाय्यक · स्थानिक मार्गदर्शन' : 'Setu Assistant · Rule-based FAQ',
        reply:
          lang === 'mr'
            ? 'सध्या योजना सेतूवर थेट अर्ज स्वीकारणारे कोणतेही सक्रिय कार्यक्रम उपलब्ध नाहीत. कृपया सर्व योजनांची यादी पहा.'
            : 'No Yojana Setu direct-application programmes are currently active. You can browse verified schemes and their official portal links in All Schemes.',
        citations: [],
        matches: [],
        activeTopic: null,
        activeSchemeSlug: null,
        suggestedRoute: { label: lang === 'mr' ? 'सर्व योजना पहा' : 'Browse Schemes', to: '/schemes' },
      };
    }
    return {
      mode: 'RULE_BASED_FALLBACK',
      modelLabel: lang === 'mr' ? 'सेतू सहाय्यक · स्थानिक मार्गदर्शन' : 'Setu Assistant · Rule-based FAQ',
      reply:
        lang === 'mr'
          ? 'योजना सेतूवर थेट अर्ज करण्यासाठी "सर्व योजना" उघडा, "योजना सेतूवर अर्ज" असलेला कार्यक्रम निवडा, आवश्यक नमुना कागदपत्रे जोडा आणि सादर करा. तुम्हाला YS संदर्भ क्रमांक मिळेल व योजना सेतू संघाचे पुनरावलोकन अद्यतन "माझे अर्ज" वर दिसेल. कोणताही सरकारी अर्ज किंवा पेमेंट तयार होत नाही.'
          : 'To apply directly on Yojana Setu, open All Schemes, filter by "Apply on Yojana Setu", attach the required sample files, and submit. You receive a YS reference number and see real status updates from the Yojana Setu team in My Applications. No government application or payment is created.',
      citations: [],
      matches: [],
      activeTopic: null,
      activeSchemeSlug: null,
      suggestedRoute: { label: lang === 'mr' ? 'योजना सेतू कार्यक्रम पहा' : 'Browse Direct Programmes', to: '/schemes?method=INTERNAL' },
    };
  }

  // Scheme-specific application status guidance (e.g., "How can I check my PMAY-G application status?")
  if (intents.tracking && matches.length > 0) {
    const top = matches[0].scheme;
    const localized = applySchemeTranslation(top, lang);
    const isInternal = top.application_method === 'INTERNAL';
    const isOffline = top.application_method === 'OFFLINE';
    const reply = isInternal
      ? (lang === 'mr'
          ? `${localized.title} साठी "माझे अर्ज" (My Applications) उघडून तुमचा YS संदर्भ क्रमांक व योजना सेतू संघाचे अद्यतन तपासा.`
          : `For ${top.title}, open My Applications in Yojana Setu to view your YS reference number and real status updates from the Yojana Setu team.`)
      : isOffline
      ? (lang === 'mr'
          ? `${localized.title} साठी प्रत्यक्ष कार्यालय (${top.offline_office_type || 'ग्रामपंचायत / संबंधित कार्यालय'}) येथे संपर्क साधा${top.tracking_url ? ` किंवा अधिकृत पोर्टलवर (${top.tracking_url}) यादी/स्थिती तपासा` : ''}. योजना सेतूवर तुमची स्वयं-नोंदणी केलेली स्थिती फक्त खाजगी असते; ती सरकारी स्थिती नाही.`
          : `To check ${top.title} status, contact ${top.offline_office_type || 'the designated local office'}${top.tracking_url ? ` or verify directly on the official portal (${top.tracking_url})` : ''}. Any status saved in Yojana Setu for an offline or external scheme is self-reported and private — never an official government decision.`)
      : (lang === 'mr'
          ? `${localized.title} अर्जाची स्थिती पाहण्यासाठी अधिकृत पोर्टल (${top.tracking_url || top.application_url || top.source_url}) वापरा. योजना सेतूवरील वैयक्तिक नोंद फक्त स्वयं-नोंदणीकृत आहे.`
          : `To check your ${top.title} application status, visit the official portal (${top.tracking_url || top.application_url || top.source_url}). Any tracker entry inside Yojana Setu is self-reported and private.`);
    return {
      mode: 'RULE_BASED_FALLBACK',
      modelLabel: lang === 'mr' ? 'सेतू सहाय्यक · स्थानिक मार्गदर्शन' : 'Setu Assistant · Rule-based FAQ',
      reply,
      citations: top.tracking_url || top.application_url || top.source_url
        ? [{ title: top.source_label || top.title, url: top.tracking_url || top.application_url || top.source_url }]
        : [],
      matches: [{ slug: top.slug, title: localized.title, reason: 'application status guidance' }],
      activeTopic,
      activeSchemeSlug: top.slug,
      suggestedRoute: { label: lang === 'mr' ? 'योजनेचा तपशील पाहा' : 'Open Scheme Details', to: `/schemes/${top.slug}` },
    };
  }

  // [10] Never invent deadlines!
  if (constraints.asksDeadline && matches.length > 0) {
    const top = matches[0].scheme;
    const localized = applySchemeTranslation(top, lang);
    const hasDeadline = Boolean(top.deadline);
    return {
      mode: 'RULE_BASED_FALLBACK',
      modelLabel: lang === 'mr' ? 'सेतू सहाय्यक · स्थानिक मार्गदर्शन' : 'Setu Assistant · Rule-based FAQ',
      reply: hasDeadline
        ? lang === 'mr'
          ? `${localized.title} साठी नोंदवलेली अंतिम तारीख ${String(top.deadline).slice(0, 10)} (IST) आहे. अर्ज करण्यापूर्वी कृपया अधिकृत पोर्टलवर खात्री करा.`
          : `The recorded deadline for ${top.title} is ${String(top.deadline).slice(0, 10)} (IST). Always confirm fresh vs renewal dates on the official portal.`
        : lang === 'mr'
        ? `${localized.title} साठी सध्या कोणतीही निश्चित अंतिम तारीख नोंदवलेली नाही. अचूक तारखांसाठी कृपया अधिकृत पोर्टल तपासा.`
        : `No fixed deadline is currently recorded for ${top.title}. Check current dates on the official source before applying.`,
      citations: top.application_url || top.source_url ? [{ title: top.source_label || top.title, url: top.application_url || top.source_url }] : [],
      matches: [{ slug: top.slug, title: localized.title, reason: 'deadline check' }],
      activeTopic,
      activeSchemeSlug: top.slug,
      suggestedRoute: { label: lang === 'mr' ? 'योजनेचा तपशील पाहा' : 'Open Scheme Details', to: `/schemes/${top.slug}` },
    };
  }

  // [10] Pension age-specific guidance note when age < 60
  if (intents.pension && constraints.age !== null && constraints.age < 60 && matches.some((m) => m.scheme.slug === 'atal-pension-yojana')) {
    const apy = matches.find((m) => m.scheme.slug === 'atal-pension-yojana').scheme;
    const localized = applySchemeTranslation(apy, lang);
    return {
      mode: 'RULE_BASED_FALLBACK',
      modelLabel: lang === 'mr' ? 'सेतू सहाय्यक · स्थानिक मार्गदर्शन' : 'Setu Assistant · Rule-based FAQ',
      reply:
        lang === 'mr'
          ? `तुमचे वय ${constraints.age} वर्षे असल्याने वृद्धापकाळ पेन्शन (IGNOAPS — ६०+ वय) लागू होणार नाही.\n\nतुम्ही अटल पेन्शन योजना (APY) साठी पात्रता तपासू शकता (१८–४० वयोगट). अंतिम पात्रतेसाठी कृपया सांगा:\n• तुम्ही कधी आयकरदाता होता का किंवा आहात का?\n• तुमचे सक्रिय बचत बँक / पोस्ट ऑफिस खाते आहे का?`
          : `At age ${constraints.age}, senior-citizen pensions like IGNOAPS (age 60+) do not apply.\n\nYou may check Atal Pension Yojana (APY, age 18–40) conditionally. To confirm eligibility, please verify:\n• Are you currently or were you previously an income tax payer?\n• Do you hold an active savings bank or post office account?`,
      citations: [{ title: `${apy.short_title} — ${apy.source_label}`, url: apy.application_url || apy.source_url }],
      matches: [{ slug: apy.slug, title: localized.title, reason: 'conditional retirement planning (18–40)' }],
      activeTopic: 'pension',
      suggestedRoute: { label: lang === 'mr' ? 'APY पात्रता तपासा' : 'Check APY Eligibility', to: '/eligibility?scheme=atal-pension-yojana' },
    };
  }

  if (intents.tracking && matches.length === 0) {
    return {
      mode: 'RULE_BASED_FALLBACK',
      modelLabel: lang === 'mr' ? 'सेतू सहाय्यक · स्थानिक मार्गदर्शन' : 'Setu Assistant · Rule-based FAQ',
      reply:
        lang === 'mr'
          ? 'तुमच्या अर्जाची स्थिती पाहण्यासाठी Citizen Login करून "माझे अर्ज" (Applications) उघडा. तेथे संदर्भ क्रमांक, सद्यस्थिती व प्रशासकीय शेरा दिसेल.'
          : 'Sign in via Citizen Login and open "Applications" to view your reference number, current status badge, dated timeline, and reviewer remarks.',
      citations: [],
      matches: [],
      activeTopic: null,
      suggestedRoute: { label: lang === 'mr' ? 'माझे अर्ज उघडा' : 'Open Applications', to: '/applications' },
    };
  }

  // Exact student/education no-match reply
  if (intents.education && matches.length === 0) {
    return {
      mode: 'RULE_BASED_FALLBACK',
      modelLabel: lang === 'mr' ? 'सेतू सहाय्यक · स्थानिक मार्गदर्शन' : 'Setu Assistant · Rule-based FAQ',
      reply:
        lang === 'mr'
          ? 'सध्याच्या योजनांच्या यादीत मला विद्यार्थ्यांसाठी विशेष शिष्यवृत्ती सापडली नाही. तुम्ही कोणता अभ्यासक्रम शिकत आहात आणि तुमचे राज्य कोणते आहे?'
          : "I couldn't find a student-specific scholarship in the current scheme directory. Which course are you studying, and which state are you from?",
      citations: [{ title: 'National Scholarship Portal (NSP)', url: 'https://scholarships.gov.in/' }],
      matches: [],
      activeTopic: 'education',
      suggestedRoute: { label: lang === 'mr' ? 'पात्रता तपासा' : 'Check Eligibility', to: '/eligibility' },
    };
  }

  if (intents.documents && matches.length > 0) {
    const top = matches[0].scheme;
    const localized = applySchemeTranslation(top, lang);
    const docs = top.documents || [];
    const docList =
      docs.length > 0
        ? docs.map((d) => `• ${d.name} (${d.is_required !== false ? (lang === 'mr' ? 'आवश्यक' : 'Required') : (lang === 'mr' ? 'पर्यायी' : 'Optional')}): ${d.how_to_obtain}`).join('\n')
        : lang === 'mr'
        ? 'अधिकृत पोर्टलवरील कागदपत्रांची यादी तपासा.'
        : 'See the official portal for the latest document checklist.';
    return {
      mode: 'RULE_BASED_FALLBACK',
      modelLabel: lang === 'mr' ? 'सेतू सहाय्यक · स्थानिक मार्गदर्शन' : 'Setu Assistant · Rule-based FAQ',
      reply:
        lang === 'mr'
          ? `${localized.title} साठी लागणारी कागदपत्रे:\n${docList}`
          : `Documents listed for ${top.title}:\n${docList}\n\nNote: Use sample placeholder files only when testing inside Yojana Setu.`,
      citations: top.application_url || top.source_url ? [{ title: top.source_label || top.title, url: top.application_url || top.source_url }] : [],
      matches: [{ slug: top.slug, title: localized.title, reason: 'document checklist' }],
      activeTopic,
      activeSchemeSlug: top.slug,
      suggestedRoute: { label: lang === 'mr' ? 'योजनेचा तपशील पाहा' : 'Open Scheme Details', to: `/schemes/${top.slug}` },
    };
  }

  if (matches.length > 0) {
    const lines = matches.map((m) => {
      const localized = applySchemeTranslation(m.scheme, lang);
      const provider = localized.responsible_org || m.scheme.responsible_org || m.scheme.ministry || (m.scheme.application_method === 'INTERNAL' ? 'Yojana Setu' : '');
      const routeText =
        m.scheme.application_method === 'INTERNAL'
          ? (lang === 'mr' ? 'योजना सेतूवर अर्ज' : 'Apply on Yojana Setu')
          : m.scheme.application_method === 'OFFLINE'
          ? (lang === 'mr' ? 'प्रत्यक्ष कार्यालय' : 'Apply in Person')
          : (lang === 'mr' ? 'अधिकृत पोर्टल' : 'Apply on Official Portal');
      const kind = isLoanScheme(m.scheme)
        ? lang === 'mr' ? 'परतफेड करण्याचे शैक्षणिक कर्ज' : 'Repayable loan'
        : toCanonicalCategory(m.scheme.category);
      const shortSum = localized.summary.length > 125 ? `${localized.summary.slice(0, 122)}...` : localized.summary;
      return `• ${localized.title} (${kind}${provider ? ` · ${provider}` : ''} · ${routeText}) — ${shortSum}`;
    });

    const loanNote =
      intents.education && matches.some((m) => isLoanScheme(m.scheme))
        ? lang === 'mr'
          ? '\n\nटीप: PM-विद्यालक्ष्मी हे परतफेड करावे लागणारे शैक्षणिक कर्ज आहे, परतफेड न करावी लागणारी शिष्यवृत्ती नाही.'
          : '\n\nNote: PM-Vidyalaxmi is a repayable education loan (with interest subvention for eligible families), not a non-repayable scholarship.'
        : '';

    const suffix =
      lang === 'mr'
        ? '\n\nअंतिम पात्रता तुमच्या माहितीवर अवलंबून असते. अचूक अटी पाहण्यासाठी "पात्रता तपासा" किंवा योजनेचे पान उघडा.'
        : '\n\nEligibility depends on your specific profile. Run "Check Eligibility" or open any scheme page to review exact rules and application route.';

    return {
      mode: 'RULE_BASED_FALLBACK',
      modelLabel: lang === 'mr' ? 'सेतू सहाय्यक · स्थानिक मार्गदर्शन' : 'Setu Assistant · Rule-based FAQ',
      reply:
        lang === 'mr'
          ? `तुमच्या प्रश्नासाठी सर्वात उपयुक्त योजना:\n\n${lines.join('\n')}${loanNote}${suffix}`
          : `Here are the most relevant options in the current directory:\n\n${lines.join('\n')}${loanNote}${suffix}`,
      citations: matches
        .filter((m) => m.scheme.application_url || m.scheme.source_url)
        .map((m) => ({
          title: `${m.scheme.short_title || m.scheme.title} — ${m.scheme.source_label || 'Source'}`,
          url: m.scheme.application_url || m.scheme.source_url,
        })),
      matches: matches.map((m) => ({
        slug: m.scheme.slug,
        title: applySchemeTranslation(m.scheme, lang).title,
        reason: m.reason,
      })),
      activeTopic,
      activeSchemeSlug,
      suggestedRoute:
        matches.length === 1
          ? { label: lang === 'mr' ? 'योजनेचा तपशील पाहा' : 'Open Scheme Details', to: `/schemes/${matches[0].scheme.slug}` }
          : { label: lang === 'mr' ? 'पात्रता तपासा' : 'Check Eligibility', to: '/eligibility' },
    };
  }

  return {
    mode: 'RULE_BASED_FALLBACK',
    modelLabel: lang === 'mr' ? 'सेतू सहाय्यक · स्थानिक मार्गदर्शन' : 'Setu Assistant · Rule-based FAQ',
    reply:
      lang === 'mr'
        ? 'या प्रश्नासाठी सध्याच्या यादीत जुळणारी योजना सापडली नाही. कृपया शिष्यवृत्ती, शैक्षणिक कर्ज, शेतकरी मदत, पेन्शन, आरोग्य विमा, महिला योजना किंवा अर्जाची स्थिती याबद्दल विचारा.'
        : "I couldn't find a matching scheme for that question in the current directory. Try asking about student scholarships, education loans, farmer support (PM-KISAN), pensions (IGNOAPS, APY), healthcare (PM-JAY, PMSBY), women's schemes, housing, or tracking your application.",
    citations: [],
    matches: [],
    activeTopic: null,
    suggestedRoute: { label: lang === 'mr' ? 'सर्व योजना पाहा' : 'Browse Scheme Directory', to: '/schemes' },
  };
}
