/**
 * Authoritative India locations list: 28 States + 8 Union Territories.
 * Source: https://www.india.gov.in/directory/contact-directory/state-uts
 * Used consistently by server validation, assistant matching, eligibility checker, profile, and admin.
 */

export const INDIA_LOCATIONS = [
  // 28 States
  { code: 'AP', name: 'Andhra Pradesh', mr: 'आंध्र प्रदेश', type: 'STATE' },
  { code: 'AR', name: 'Arunachal Pradesh', mr: 'अरुणाचल प्रदेश', type: 'STATE' },
  { code: 'AS', name: 'Assam', mr: 'आसाम', type: 'STATE' },
  { code: 'BR', name: 'Bihar', mr: 'बिहार', type: 'STATE' },
  { code: 'CG', name: 'Chhattisgarh', mr: 'छत्तीसगड', type: 'STATE' },
  { code: 'GA', name: 'Goa', mr: 'गोवा', type: 'STATE' },
  { code: 'GJ', name: 'Gujarat', mr: 'गुजरात', type: 'STATE' },
  { code: 'HR', name: 'Haryana', mr: 'हरियाणा', type: 'STATE' },
  { code: 'HP', name: 'Himachal Pradesh', mr: 'हिमाचल प्रदेश', type: 'STATE' },
  { code: 'JH', name: 'Jharkhand', mr: 'झारखंड', type: 'STATE' },
  { code: 'KA', name: 'Karnataka', mr: 'कर्नाटक', type: 'STATE' },
  { code: 'KL', name: 'Kerala', mr: 'केरळ', type: 'STATE' },
  { code: 'MP', name: 'Madhya Pradesh', mr: 'मध्य प्रदेश', type: 'STATE' },
  { code: 'MH', name: 'Maharashtra', mr: 'महाराष्ट्र', type: 'STATE' },
  { code: 'MN', name: 'Manipur', mr: 'मणिपूर', type: 'STATE' },
  { code: 'ML', name: 'Meghalaya', mr: 'मेघालय', type: 'STATE' },
  { code: 'MZ', name: 'Mizoram', mr: 'मिझोराम', type: 'STATE' },
  { code: 'NL', name: 'Nagaland', mr: 'नागालँड', type: 'STATE' },
  { code: 'OD', name: 'Odisha', mr: 'ओडिशा', type: 'STATE' },
  { code: 'PB', name: 'Punjab', mr: 'पंजाब', type: 'STATE' },
  { code: 'RJ', name: 'Rajasthan', mr: 'राजस्थान', type: 'STATE' },
  { code: 'SK', name: 'Sikkim', mr: 'सिक्कीम', type: 'STATE' },
  { code: 'TN', name: 'Tamil Nadu', mr: 'तमिळनाडू', type: 'STATE' },
  { code: 'TS', name: 'Telangana', mr: 'तेलंगणा', type: 'STATE' },
  { code: 'TR', name: 'Tripura', mr: 'त्रिपुरा', type: 'STATE' },
  { code: 'UP', name: 'Uttar Pradesh', mr: 'उत्तर प्रदेश', type: 'STATE' },
  { code: 'UK', name: 'Uttarakhand', mr: 'उत्तराखंड', type: 'STATE' },
  { code: 'WB', name: 'West Bengal', mr: 'पश्चिम बंगाल', type: 'STATE' },

  // 8 Union Territories
  { code: 'AN', name: 'Andaman and Nicobar Islands', mr: 'अंदमान आणि निकोबार बेटे', type: 'UT' },
  { code: 'CH', name: 'Chandigarh', mr: 'चंदीगड', type: 'UT' },
  { code: 'DN', name: 'Dadra and Nagar Haveli and Daman and Diu', mr: 'दादरा आणि नगर हवेली आणि दमण आणि दीव', type: 'UT' },
  { code: 'DL', name: 'Delhi', mr: 'दिल्ली (NCT)', type: 'UT' },
  { code: 'JK', name: 'Jammu and Kashmir', mr: 'जम्मू आणि काश्मीर', type: 'UT' },
  { code: 'LA', name: 'Ladakh', mr: 'लडाख', type: 'UT' },
  { code: 'LD', name: 'Lakshadweep', mr: 'लक्षद्वीप', type: 'UT' },
  { code: 'PY', name: 'Puducherry', mr: 'पुदुच्चेरी', type: 'UT' },
];

export const INDIA_STATES = INDIA_LOCATIONS.filter((l) => l.type === 'STATE');
export const INDIA_UTS = INDIA_LOCATIONS.filter((l) => l.type === 'UT');

const ALIAS_MAP = new Map([
  ['nct of delhi', 'Delhi'],
  ['new delhi', 'Delhi'],
  ['orissa', 'Odisha'],
  ['pondicherry', 'Puducherry'],
  ['uttaranchal', 'Uttarakhand'],
  ['daman and diu', 'Dadra and Nagar Haveli and Daman and Diu'],
  ['dadra and nagar haveli', 'Dadra and Nagar Haveli and Daman and Diu'],
]);

export function normalizeLocationName(input) {
  if (!input || typeof input !== 'string') return null;
  const trimmed = input.trim();
  if (!trimmed) return null;
  const lower = trimmed.toLowerCase();
  if (ALIAS_MAP.has(lower)) return ALIAS_MAP.get(lower);
  const found = INDIA_LOCATIONS.find(
    (l) => l.name.toLowerCase() === lower || l.code.toLowerCase() === lower || l.mr === trimmed
  );
  return found ? found.name : trimmed;
}

export function getLocationLabel(name, lang = 'en') {
  const canonical = normalizeLocationName(name);
  const found = INDIA_LOCATIONS.find((l) => l.name === canonical);
  if (!found) return name || '';
  return lang === 'mr' ? found.mr : found.name;
}

export function findLocationInText(text) {
  if (!text) return null;
  const lower = String(text).toLowerCase();
  for (const loc of INDIA_LOCATIONS) {
    if (lower.includes(loc.name.toLowerCase()) || String(text).includes(loc.mr)) {
      return loc;
    }
  }
  for (const [alias, canonical] of ALIAS_MAP.entries()) {
    if (lower.includes(alias)) {
      return INDIA_LOCATIONS.find((l) => l.name === canonical) || null;
    }
  }
  return null;
}
