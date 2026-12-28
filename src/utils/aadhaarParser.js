/**
 * Pure, deterministic parser for recognised Aadhaar card text (English & Devanagari).
 *
 * PRIVACY & SAFETY INVARIANTS:
 * - Immediately scrubs 12-digit / masked Aadhaar numbers, 16-digit VIDs, and 14-digit
 *   enrolment IDs from working text before any extraction.
 * - Never returns raw text, identifier sequences, QR content, filenames, or full addresses.
 * - Only returns validated candidate values for: dob, gender, state, district
 *   (plus optional yearOnlyDob warning when only a birth year is printed).
 * - Never fabricates day/month for a year-only date, never matches "Male" inside "Female",
 *   and never guesses between conflicting valid dates or genders.
 */

import { INDIA_LOCATIONS } from '../data/locations.js';

const DEVANAGARI_DIGIT_MAP = {
  '०': '0',
  '१': '1',
  '२': '2',
  '३': '3',
  '४': '4',
  '५': '5',
  '६': '6',
  '७': '7',
  '८': '8',
  '९': '9',
};

const STATE_ALIASES = new Map([
  ['orissa', 'Odisha'],
  ['pondicherry', 'Puducherry'],
  ['uttaranchal', 'Uttarakhand'],
  ['nct of delhi', 'Delhi'],
  ['delhi nct', 'Delhi'],
  ['j&k', 'Jammu and Kashmir'],
  ['jammu & kashmir', 'Jammu and Kashmir'],
  ['andaman & nicobar', 'Andaman and Nicobar Islands'],
  ['andaman & nicobar islands', 'Andaman and Nicobar Islands'],
  ['dadra & nagar haveli', 'Dadra and Nagar Haveli and Daman and Diu'],
  ['daman & diu', 'Dadra and Nagar Haveli and Daman and Diu'],
  ['telengana', 'Telangana'],
  ['maharastra', 'Maharashtra'],
  ['maharashra', 'Maharashtra'],
  ['maharastara', 'Maharashtra'],
  ['gujrat', 'Gujarat'],
  ['karnatak', 'Karnataka'],
  ['rajastan', 'Rajasthan'],
  ['tamilnadu', 'Tamil Nadu'],
  ['uttarpradesh', 'Uttar Pradesh'],
  ['madhyapradesh', 'Madhya Pradesh'],
  ['westbengal', 'West Bengal'],
  ['andhrapradesh', 'Andhra Pradesh'],
]);

// Build canonical state lookup entries sorted longest-first to avoid partial matches
const STATE_MATCHERS = (() => {
  const entries = [];
  for (const loc of INDIA_LOCATIONS) {
    entries.push({ pattern: loc.name.toLowerCase(), canonical: loc.name });
    if (loc.mr) entries.push({ pattern: loc.mr, canonical: loc.name });
  }
  for (const [alias, canonical] of STATE_ALIASES.entries()) {
    entries.push({ pattern: alias, canonical });
  }
  return entries.sort((a, b) => b.pattern.length - a.pattern.length);
})();

export function normalizeDevanagariDigits(text) {
  return String(text ?? '')
    // Strip zero-width joiners/non-joiners frequently emitted by Devanagari OCR (e.g. "जन्\u200cमतारीख")
    .replace(/[\u200B-\u200F\uFEFF]/g, '')
    .replace(/[०-९]/g, (ch) => DEVANAGARI_DIGIT_MAP[ch] || ch);
}

/**
 * Removes sensitive identifier sequences immediately from transient OCR text:
 * 16-digit VIDs, 14-digit enrolment IDs, 12-digit Aadhaar numbers, and masked XXXX XXXX 1234.
 */
export function scrubSensitiveIdentifiers(rawText) {
  return normalizeDevanagariDigits(rawText)
    // VID (16 digits grouped 4-4-4-4 or continuous)
    .replace(/\bVID\s*[:#-]?\s*\d{4}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/gi, ' ')
    .replace(/\b\d{4}[\s-]\d{4}[\s-]\d{4}[\s-]\d{4}\b/g, ' ')
    // Enrolment ID (XXXX/XXXXX/XXXXX)
    .replace(/\b\d{4}\/\d{5}\/\d{5}\b/g, ' ')
    // Masked Aadhaar (XXXX XXXX 1234, **** **** 1234, xxxxxxxx1234)
    .replace(/[X*x•]{4}[\s-]*[X*x•]{4}[\s-]*\d{4}\b/g, ' ')
    .replace(/[X*x•]{8,12}\b/g, ' ')
    // Unmasked 12-digit Aadhaar (grouped or continuous)
    .replace(/\b\d{4}[\s-]\d{4}[\s-]\d{4}\b/g, ' ')
    .replace(/\b\d{12}\b/g, ' ');
}

function isValidCalendarDate(year, month, day, refDate = new Date()) {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return false;
  if (year < 1900 || month < 1 || month > 12 || day < 1) return false;
  const maxYear = refDate.getUTCFullYear();
  const maxMonth = refDate.getUTCMonth() + 1;
  const maxDay = refDate.getUTCDate();
  if (
    year > maxYear ||
    (year === maxYear && month > maxMonth) ||
    (year === maxYear && month === maxMonth && day > maxDay)
  ) {
    return false;
  }
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

function toIsoDate(year, month, day) {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function fixNumericToken(token) {
  return String(token || '')
    .replace(/[OoQD]/g, '0')
    .replace(/[Il|!]/g, '1')
    .replace(/[Zz]/g, '2')
    .replace(/[Ss]/g, '5')
    .replace(/[Bb]/g, '8');
}

// Lines containing these keywords are print/issue/download/enrolment dates — NEVER personal DOB
const EXCLUDED_DATE_CONTEXT_RE =
  /\b(print|printed|download|downloaded|issue|issued|enrol|enroll|enrolment|enrollment|valid|expiry|expires|generated|updated|as\s+on|date\s+of\s+issue)\b|मुद्रण|डाउनलोड|जारी|नोंदणी|अद्यतन|वैधता/i;

const DOB_LABEL_RE =
  /(?:date\s*of\s*b[il1]rth|d\s*\.?\s*o\s*\.?\s*[b8]\b|जन्म\s*तिथि|जन्मतिथि|जन्म\s*दिनांक|जन्मदिनांक|जन्मतारीख|जन्म\s*तारीख|जन्म\s*दि\b|जन्म\s*ता\b|जन्\s*म\s*तिथि|जन्\s*म\s*दिनांक|जन्\s*मतारीख)/i;

const YOB_LABEL_RE = /(?:year\s*of\s*b[il1]rth|\by\.?\s*o\.?\s*b\.?\b|birth\s*year|जन्म\s*वर्ष|जन्मवर्ष)/i;

const AADHAAR_LAYOUT_CUE_RE =
  /\b(government\s+of\s+india|govt\.?\s+of\s+india|unique\s+identification|uidai|aadhaar|aadhar|mera\s+aadhaar|meri\s+pehchan|address|dist(?:rict)?|s\/o|d\/o|w\/o|c\/o)\b|भारत\s+सरकार|भारतीय\s+विशिष्ट\s+पहचान|आधार|मेरा\s+आधार|पत्ता|पता|जिल्हा|जिला/i;

function extractDateCandidatesFromLine(line, refDate) {
  const results = [];
  // 1) DD/MM/YYYY, DD-MM-YYYY, DD.MM.YYYY, or DD MM YYYY (with OCR digit-slip repair strictly inside numeric parts)
  const dmyRe = /(?:^|[^0-9A-Za-z])([0-9OoQDIl|]{1,2})\s*[/\-.]\s*([0-9OoQDIl|]{1,2})\s*[/\-.]\s*([0-9OoQDIl|SsBb]{4})(?![0-9])/g;
  for (const m of line.matchAll(dmyRe)) {
    const day = Number(fixNumericToken(m[1]));
    const month = Number(fixNumericToken(m[2]));
    const year = Number(fixNumericToken(m[3]));
    if (isValidCalendarDate(year, month, day, refDate)) {
      results.push({ iso: toIsoDate(year, month, day), index: m.index ?? 0 });
    } else if (day >= 1 && day <= 31 && month >= 1 && month <= 12 && year >= 1900 && year <= refDate.getUTCFullYear() + 5) {
      results.push({ invalid: true, index: m.index ?? 0 });
    }
  }
  // 2) Unambiguous ISO YYYY-MM-DD / YYYY/MM/DD
  const isoRe = /(?:^|[^0-9])(\d{4})\s*[-/.]\s*(\d{1,2})\s*[-/.]\s*(\d{1,2})(?![0-9])/g;
  for (const m of line.matchAll(isoRe)) {
    const year = Number(m[1]);
    const month = Number(m[2]);
    const day = Number(m[3]);
    if (isValidCalendarDate(year, month, day, refDate)) {
      results.push({ iso: toIsoDate(year, month, day), index: m.index ?? 0 });
    } else if (year >= 1900 && year <= refDate.getUTCFullYear() + 5) {
      results.push({ invalid: true, index: m.index ?? 0 });
    }
  }
  return results;
}

function extractDobFromLines(lines, refDate) {
  const validLabeled = new Set();
  const invalidLabeled = [];
  const yearOnlySet = new Set();
  let sawDobLabel = false;
  let sawYobLabel = false;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (EXCLUDED_DATE_CONTEXT_RE.test(line)) continue;

    if (DOB_LABEL_RE.test(line)) {
      sawDobLabel = true;
      // Check text right after the DOB label first (handles "DOB: 17/04/2003" & avoids earlier unrelated text on same line)
      const labelMatch = line.match(DOB_LABEL_RE);
      const afterLabel = labelMatch ? line.slice((labelMatch.index ?? 0) + labelMatch[0].length) : line;
      const afterDates = extractDateCandidatesFromLine(afterLabel, refDate);
      if (afterDates.length > 0) {
        const firstValid = afterDates.find((d) => d.iso);
        if (firstValid) validLabeled.add(firstValid.iso);
        else if (afterDates.some((d) => d.invalid)) invalidLabeled.push(line);
      } else {
        // Also check next immediate line (handles wrapped labels) unless it's an excluded date line
        const nextLine = lines[i + 1];
        if (nextLine && !EXCLUDED_DATE_CONTEXT_RE.test(nextLine)) {
          const nextDates = extractDateCandidatesFromLine(nextLine, refDate);
          const firstValid = nextDates.find((d) => d.iso);
          if (firstValid) validLabeled.add(firstValid.iso);
          else if (nextDates.some((d) => d.invalid)) invalidLabeled.push(nextLine);
        }
      }
    }

    if (YOB_LABEL_RE.test(line)) {
      sawYobLabel = true;
      const afterYob = line.slice((line.match(YOB_LABEL_RE)?.index ?? 0));
      const ym = afterYob.match(/\b(19\d{2}|20\d{2})\b/);
      if (ym) {
        const y = Number(ym[1]);
        if (y >= 1900 && y <= refDate.getUTCFullYear()) {
          yearOnlySet.add(String(y));
        }
      }
    }
  }

  const validList = [...validLabeled];
  if (validList.length === 1) {
    return { dob: validList[0], yearOnlyDob: null, conflict: false, sawDobLabel, invalidFound: false };
  }
  if (validList.length > 1) {
    return { dob: null, yearOnlyDob: null, conflict: true, sawDobLabel, invalidFound: false };
  }
  if (invalidLabeled.length > 0) {
    return { dob: null, yearOnlyDob: null, conflict: false, sawDobLabel, invalidFound: true };
  }
  if (yearOnlySet.size === 1) {
    return { dob: null, yearOnlyDob: [...yearOnlySet][0], conflict: false, sawDobLabel, sawYobLabel, invalidFound: false };
  }
  return { dob: null, yearOnlyDob: null, conflict: false, sawDobLabel, sawYobLabel, invalidFound: false };
}

function extractGenderFromLines(lines) {
  const found = new Set();

  for (const line of lines) {
    // Work on a copy and check FEMALE & OTHER BEFORE MALE so "Male" is NEVER matched inside "Female"!
    let cleaned = line.toLowerCase();

    const femaleHit = /\b(female|fernale|femaie|fema1e)\b|महिला|महीला|स्त्री|स्त्ी/.test(cleaned);
    const otherHit = /\b(transgender|third\s*gender)\b|तृतीय\s*पंथी|तृतीयपंथी|किन्नर/.test(cleaned);

    if (femaleHit) {
      found.add('FEMALE');
      cleaned = cleaned.replace(/\b(female|fernale|femaie|fema1e)\b|महिला|महीला|स्त्री|स्त्ी/g, ' ');
    }
    if (otherHit) {
      found.add('OTHER');
      cleaned = cleaned.replace(/\b(transgender|third\s*gender)\b|तृतीय\s*पंथी|तृतीयपंथी|किन्नर/g, ' ');
    }

    // Now safely check MALE only on remaining text (strict word boundary!)
    const maleHit = /\b(male|maie|ma1e)\b|पुरुष|परुष/.test(cleaned);
    if (maleHit) {
      // Guard against "Sex: M/F" or bilingual "Male / Female" boilerplate
      if (!(femaleHit && /\b(sex|gender)\s*[:/]/i.test(line))) {
        found.add('MALE');
      }
    }
  }

  const list = [...found];
  if (list.length === 1) return { gender: list[0], conflict: false };
  if (list.length > 1) return { gender: null, conflict: true };
  return { gender: null, conflict: false };
}

function cleanDistrictToken(raw) {
  return String(raw || '')
    .replace(/[^\p{L}\p{M}\s'-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractLocationFromLines(lines) {
  let state = null;
  let district = null;
  let hasAddressCue = false;

  const addressStartIdx = lines.findIndex((l) =>
    /\b(address|addr|pata|s\/o|d\/o|w\/o|c\/o|dist(?:rict)?|pin)\b|पत्ता|पता|जिल्हा|जिला/i.test(l)
  );
  if (addressStartIdx >= 0) hasAddressCue = true;

  // Search full lines for canonical state only when there is an address cue or explicit "State:" label
  const regionLines = addressStartIdx >= 0 ? lines.slice(Math.max(0, addressStartIdx)) : lines;

  for (const line of regionLines) {
    const lower = line.toLowerCase();
    const explicitState = /\bstate\s*[:-]|राज्य\s*[:-]/i.test(line);
    if (!hasAddressCue && !explicitState) continue;

    for (const entry of STATE_MATCHERS) {
      const isLatin = /^[a-z0-9\s&]+$/.test(entry.pattern);
      if (isLatin) {
        const escaped = entry.pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        if (new RegExp(`\\b${escaped}\\b`, 'i').test(lower)) {
          state = entry.canonical;
          break;
        }
      } else if (line.includes(entry.pattern)) {
        state = entry.canonical;
        break;
      }
    }
    if (state) break;
  }

  // Explicit Dist / District / जिल्हा / जिला label (strict, never guesses street words!)
  for (const line of regionLines) {
    const distMatch = line.match(/(?:\bdist(?:rict)?\b|जिल्हा|जिला)\s*[.,:-]?\s*([\p{L}\p{M}][\p{L}\p{M}\s'-]{1,36})/iu);
    if (distMatch) {
      let cand = cleanDistrictToken(distMatch[1]);
      // Cut off trailing state name or pin if merged on the same line
      if (state) {
        cand = cand.replace(new RegExp(`\\b${state}\\b.*$`, 'i'), '').trim();
      }
      cand = cand.replace(/\b(state|pin|india|राज्य|भारत)\b.*$/i, '').trim();
      if (cand.length >= 2 && cand.length <= 36) {
        district = cand;
        break;
      }
    }
  }

  return { state, district, hasAddressCue };
}

/**
 * Parses scrubbed OCR/PDF text lines into validated profile field candidates.
 * @param {string} rawText
 * @param {{ refDate?: Date, confidence?: number }} [options]
 */
export function parseAadhaarText(rawText, options = {}) {
  const refDate = options.refDate || new Date();
  const scrubbed = scrubSensitiveIdentifiers(rawText);
  const lines = scrubbed
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  const joined = lines.join('\n');
  const layoutCue = AADHAAR_LAYOUT_CUE_RE.test(joined);

  const dobResult = extractDobFromLines(lines, refDate);
  const genderResult = extractGenderFromLines(lines);
  const locResult = extractLocationFromLines(lines);

  const hasStrongPair = Boolean((dobResult.dob || dobResult.yearOnlyDob) && genderResult.gender);
  const hasAddressIdentity = Boolean(locResult.hasAddressCue && (locResult.state || locResult.district));

  // Require sufficient Aadhaar-layout cues (without demanding any unmasked Aadhaar number!)
  const cuesOk = layoutCue || hasStrongPair || hasAddressIdentity;

  const fields = {};
  const warnings = [];
  const conflictingFields = [];

  if (!cuesOk) {
    return {
      fields,
      yearOnlyDob: null,
      cuesFound: false,
      warnings,
      conflictingFields,
    };
  }

  if (dobResult.conflict) {
    conflictingFields.push('dob');
    warnings.push('multiple_dates');
  } else if (dobResult.dob) {
    fields.dob = dobResult.dob;
  } else if (dobResult.invalidFound) {
    warnings.push('invalid_date');
  } else if (dobResult.yearOnlyDob) {
    warnings.push('year_only_dob');
  }

  if (genderResult.conflict) {
    conflictingFields.push('gender');
    warnings.push('conflicting_gender');
  } else if (genderResult.gender) {
    fields.gender = genderResult.gender;
  }

  if (locResult.state) {
    fields.state = locResult.state;
  }
  if (locResult.district) {
    fields.district = locResult.district;
  }

  return {
    fields,
    yearOnlyDob: dobResult.yearOnlyDob || null,
    cuesFound: cuesOk,
    warnings,
    conflictingFields,
  };
}

/**
 * Merges candidate extractions from multiple OCR passes (e.g., clean English, high-contrast,
 * rotated, Devanagari) while strictly flagging disagreements instead of guessing!
 */
export function mergeAadhaarPassResults(results = []) {
  const valid = results.filter(Boolean);
  const fieldSets = { dob: new Set(), gender: new Set(), state: new Set(), district: new Set() };
  const yearOnlySet = new Set();
  const warningSet = new Set();
  const conflictSet = new Set();
  let cuesFound = false;

  for (const res of valid) {
    if (res.cuesFound) cuesFound = true;
    for (const w of res.warnings || []) warningSet.add(w);
    for (const c of res.conflictingFields || []) conflictSet.add(c);
    if (res.yearOnlyDob) yearOnlySet.add(res.yearOnlyDob);
    for (const key of ['dob', 'gender', 'state', 'district']) {
      if (res.fields?.[key]) fieldSets[key].add(res.fields[key]);
    }
  }

  const fields = {};
  for (const key of ['dob', 'gender', 'state', 'district']) {
    if (conflictSet.has(key)) continue;
    const vals = [...fieldSets[key]];
    if (vals.length === 1) {
      fields[key] = vals[0];
    } else if (vals.length > 1) {
      // Disagreement across passes: prefer consensus only when unambiguous, otherwise flag conflict
      if (key === 'dob' || key === 'gender') {
        conflictSet.add(key);
        warningSet.add(key === 'dob' ? 'multiple_dates' : 'conflicting_gender');
      } else {
        // For district/state prefer earliest clean match only if same case-insensitive
        const norm = new Set(vals.map((v) => v.toLowerCase()));
        if (norm.size === 1) fields[key] = vals[0];
      }
    }
  }

  return {
    fields,
    yearOnlyDob: !fields.dob && yearOnlySet.size === 1 ? [...yearOnlySet][0] : null,
    cuesFound,
    warnings: [...warningSet],
    conflictingFields: [...conflictSet],
  };
}
