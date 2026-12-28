/**
 * Canonical category mapping so legacy DB records (Youth, Health, Welfare)
 * stay intact without hiding any scheme from the refined public filters.
 */

export const CANONICAL_CATEGORIES = [
  'Education',
  'Employment',
  'Healthcare',
  'Women',
  'Housing',
  'Agriculture',
  'Senior Citizens',
];

const LEGACY_TO_CANONICAL = {
  youth: 'Employment',
  employment: 'Employment',
  health: 'Healthcare',
  healthcare: 'Healthcare',
  welfare: 'Senior Citizens',
  'senior citizens': 'Senior Citizens',
  education: 'Education',
  women: 'Women',
  housing: 'Housing',
  agriculture: 'Agriculture',
};

const CANONICAL_TO_DB_VALUES = {
  Education: ['Education'],
  Employment: ['Employment', 'Youth'],
  Healthcare: ['Healthcare', 'Health'],
  Women: ['Women'],
  Housing: ['Housing'],
  Agriculture: ['Agriculture'],
  'Senior Citizens': ['Senior Citizens', 'Welfare'],
};

export function toCanonicalCategory(rawCategory) {
  if (!rawCategory || typeof rawCategory !== 'string') return 'General';
  const key = rawCategory.trim().toLowerCase();
  return LEGACY_TO_CANONICAL[key] || rawCategory.trim();
}

export function getDbCategoriesForFilter(filterCategory) {
  if (!filterCategory || filterCategory === 'All') return null;
  const canonical = toCanonicalCategory(filterCategory);
  return CANONICAL_TO_DB_VALUES[canonical] || [filterCategory];
}

export function getDistinctCanonicalCategories(rawCategories = []) {
  const present = new Set(rawCategories.map((c) => toCanonicalCategory(c)));
  const ordered = CANONICAL_CATEGORIES.filter((c) => present.has(c));
  for (const c of present) {
    if (!ordered.includes(c)) ordered.push(c);
  }
  return ordered;
}
