/**
 * Single authoritative application transition policy, final-state lock, and route resolver.
 * Shared by API endpoints, timeline rendering, assistant, and admin preview.
 */

export const FINAL_STATUSES = new Set(['APPROVED', 'REJECTED']);

export const VALID_STATUSES = new Set([
  'SUBMITTED',
  'DOCUMENT_VERIFICATION',
  'CORRECTION_REQUIRED',
  'DEPARTMENT_REVIEW',
  'APPROVED',
  'REJECTED',
]);

// Strict state machine: no jumping directly from SUBMITTED to APPROVED without document verification & review!
export const ALLOWED_TRANSITIONS = {
  SUBMITTED: new Set(['DOCUMENT_VERIFICATION', 'CORRECTION_REQUIRED', 'REJECTED']),
  DOCUMENT_VERIFICATION: new Set(['DEPARTMENT_REVIEW', 'CORRECTION_REQUIRED', 'REJECTED']),
  CORRECTION_REQUIRED: new Set(['DOCUMENT_VERIFICATION', 'REJECTED']),
  DEPARTMENT_REVIEW: new Set(['APPROVED', 'CORRECTION_REQUIRED', 'REJECTED', 'DOCUMENT_VERIFICATION']),
  APPROVED: new Set([]), // Final — immutable!
  REJECTED: new Set([]), // Final — immutable!
};

export const STATUS_LABELS = {
  SUBMITTED: { en: 'Submitted', mr: 'सादर केले' },
  DOCUMENT_VERIFICATION: { en: 'Document Verification', mr: 'कागदपत्र पडताळणी' },
  CORRECTION_REQUIRED: { en: 'Correction Requested', mr: 'दुरुस्ती आवश्यक' },
  DEPARTMENT_REVIEW: { en: 'Yojana Setu Review', mr: 'योजना सेतू पुनरावलोकन' },
  APPROVED: { en: 'Approved', mr: 'मंजूर' },
  REJECTED: { en: 'Rejected', mr: 'नाकारले' },
};

export const SOURCE_STATUS_LABELS = {
  OFFICIAL_SOURCE: { en: 'Official Source', mr: 'अधिकृत स्रोत' },
  PROVIDER_LISTING: { en: 'Provider Listing', mr: 'संस्था / योजना सेतू नोंद' },
  UNVERIFIED: { en: 'Unverified Source', mr: 'असत्यापित स्रोत' },
};

export function resolveSourceStatus(scheme) {
  const raw = String(scheme?.source_status || '').toUpperCase();
  if (raw === 'OFFICIAL_SOURCE' || raw === 'PROVIDER_LISTING' || raw === 'UNVERIFIED') {
    return raw;
  }
  // Conservative legacy mapping — NEVER infer OFFICIAL_SOURCE from application_method alone!
  if (scheme?.is_practice || scheme?.verified_status === 'FICTIONAL_DEMO') {
    return 'PROVIDER_LISTING';
  }
  if (
    scheme?.verified_status === 'VERIFIED' &&
    typeof scheme?.source_url === 'string' &&
    scheme.source_url.startsWith('https://') &&
    Boolean(scheme?.last_checked_at)
  ) {
    return 'OFFICIAL_SOURCE';
  }
  return 'UNVERIFIED';
}

export function getSourceStatusLabel(status, lang = 'en') {
  const entry = SOURCE_STATUS_LABELS[String(status || 'UNVERIFIED').toUpperCase()] || SOURCE_STATUS_LABELS.UNVERIFIED;
  return lang === 'mr' ? entry.mr : entry.en;
}

export function isFinalStatus(status) {
  return FINAL_STATUSES.has(String(status || '').toUpperCase());
}

export function canTransitionStatus(fromStatus, toStatus) {
  const allowed = ALLOWED_TRANSITIONS[String(fromStatus || '').toUpperCase()];
  if (!allowed) return false;
  return allowed.has(String(toStatus || '').toUpperCase());
}

export function getAllowedNextStatuses(fromStatus) {
  return Array.from(ALLOWED_TRANSITIONS[String(fromStatus || '').toUpperCase()] || []);
}

export function getStatusTitle(status, lang = 'en') {
  const entry = STATUS_LABELS[String(status || '').toUpperCase()];
  if (!entry) return String(status || '');
  return lang === 'mr' ? entry.mr : entry.en;
}

/**
 * Single authoritative application-route resolver for cards, details, search, assistant, and admin preview.
 */
export function resolveApplicationRoute(scheme) {
  const method = scheme?.application_method || 'EXTERNAL';
  const secondary = method === 'EXTERNAL' && scheme?.secondary_method === 'OFFLINE' ? 'OFFLINE' : null;
  const isInternal = method === 'INTERNAL';
  const isPrototype = Boolean(scheme?.is_practice) || scheme?.verified_status === 'FICTIONAL_DEMO';
  const sourceStatus = resolveSourceStatus(scheme);

  if (isInternal) {
    return {
      method: 'INTERNAL',
      secondaryMethod: null,
      isDirect: true,
      isPrototype,
      sourceStatus,
      primaryActionLabel: 'Apply on Yojana Setu',
      primaryActionLabelMr: 'योजना सेतूवर अर्ज करा',
      primaryUrl: `/schemes/${scheme?.slug}`,
      trackingLabel: 'Track Application',
      trackingLabelMr: 'अर्जाची स्थिती पाहा',
      trackingUrl: '/applications',
      badgeColor: 'green',
      hasExternalLink: false,
      hasOfflineOffice: false,
      sourceUrl: scheme?.source_url || null,
      sourceLabel: scheme?.source_label || null,
    };
  }

  if (method === 'OFFLINE') {
    return {
      method: 'OFFLINE',
      secondaryMethod: null,
      isDirect: false,
      isPrototype,
      sourceStatus,
      primaryActionLabel: 'Apply in Person',
      primaryActionLabelMr: 'प्रत्यक्ष कार्यालयात अर्ज करा',
      primaryUrl: scheme?.locator_url || scheme?.source_url || null,
      trackingLabel: scheme?.tracking_url ? 'Check Official Portal' : null,
      trackingLabelMr: scheme?.tracking_url ? 'अधिकृत पोर्टलवर तपासा' : null,
      trackingUrl: scheme?.tracking_url || null,
      officeType: scheme?.offline_office_type || null,
      officeContact: scheme?.office_contact || null,
      badgeColor: 'orange',
      hasExternalLink: false,
      hasOfflineOffice: true,
      sourceUrl: scheme?.source_url || null,
      sourceLabel: scheme?.source_label || null,
    };
  }

  return {
    method: 'EXTERNAL',
    secondaryMethod: secondary,
    isDirect: false,
    isPrototype,
    sourceStatus,
    primaryActionLabel: 'Apply on Official Portal',
    primaryActionLabelMr: 'अधिकृत पोर्टलवर अर्ज करा',
    primaryUrl: scheme?.application_url || null,
    trackingLabel: scheme?.tracking_url ? 'Track on Official Portal' : null,
    trackingLabelMr: scheme?.tracking_url ? 'अधिकृत पोर्टलवर स्थिती पाहा' : null,
    trackingUrl: scheme?.tracking_url || null,
    officeType: secondary ? scheme?.offline_office_type || null : null,
    officeContact: secondary ? scheme?.office_contact || null : null,
    badgeColor: 'blue',
    hasExternalLink: Boolean(scheme?.application_url),
    hasOfflineOffice: Boolean(secondary),
    sourceUrl: scheme?.source_url || null,
    sourceLabel: scheme?.source_label || null,
  };
}
