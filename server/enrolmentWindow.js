/**
 * Centralised enrolment window resolver (Asia/Kolkata boundaries).
 * Separates scheme eligibility from application window status.
 */

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

function toIstDateString(dateObj = new Date()) {
  const shifted = new Date(dateObj.getTime() + IST_OFFSET_MS);
  return shifted.toISOString().slice(0, 10);
}

function normalizeDateOnly(val) {
  if (!val) return null;
  if (val instanceof Date) return val.toISOString().slice(0, 10);
  const str = String(val).trim();
  const match = str.match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : null;
}

/**
 * Resolves the authoritative application window for any scheme.
 * Returns { state, canAcceptInternalSubmission, label, labelMr, deadline, startDate, timezone }
 */
export function resolveEnrolmentWindow(scheme, now = new Date()) {
  const todayIst = toIstDateString(now);
  const isInternal = scheme?.application_method === 'INTERNAL';
  const startDate = normalizeDateOnly(scheme?.window_start_date);
  const deadline = normalizeDateOnly(scheme?.deadline);
  const rawStatus = String(scheme?.enrolment_status || 'VERIFY_PORTAL').toUpperCase();

  if (scheme?.is_archived) {
    return {
      state: 'ARCHIVED',
      canAcceptInternalSubmission: false,
      label: 'Archived',
      labelMr: 'संग्रहित',
      deadline,
      startDate,
      timezone: 'Asia/Kolkata',
    };
  }

  if (scheme?.is_draft) {
    return {
      state: 'DRAFT',
      canAcceptInternalSubmission: false,
      label: 'Draft — not published',
      labelMr: 'मसुदा — प्रकाशित नाही',
      deadline,
      startDate,
      timezone: 'Asia/Kolkata',
    };
  }

  if (scheme?.is_active === false) {
    return {
      state: 'INACTIVE',
      canAcceptInternalSubmission: false,
      label: 'Currently Inactive',
      labelMr: 'सध्या निष्क्रिय',
      deadline,
      startDate,
      timezone: 'Asia/Kolkata',
    };
  }

  if (rawStatus === 'CLOSED') {
    return {
      state: 'CLOSED',
      canAcceptInternalSubmission: false,
      label: 'Applications Closed',
      labelMr: 'अर्ज बंद आहेत',
      deadline,
      startDate,
      timezone: 'Asia/Kolkata',
    };
  }

  if (startDate && todayIst < startDate) {
    return {
      state: 'FUTURE',
      canAcceptInternalSubmission: false,
      label: `Opens on ${startDate} (IST)`,
      labelMr: `${startDate} रोजी सुरू होईल (IST)`,
      deadline,
      startDate,
      timezone: 'Asia/Kolkata',
    };
  }

  if (deadline && todayIst > deadline) {
    return {
      state: 'EXPIRED',
      canAcceptInternalSubmission: false,
      label: `Window Closed (${deadline})`,
      labelMr: `मुदत संपली (${deadline})`,
      deadline,
      startDate,
      timezone: 'Asia/Kolkata',
    };
  }

  // Handle inconsistent VERIFY_PORTAL on internal schemes explicitly
  if (isInternal) {
    if (rawStatus === 'OPEN') {
      return {
        state: 'OPEN',
        canAcceptInternalSubmission: true,
        label: 'Open for Applications',
        labelMr: 'अर्ज स्वीकारले जात आहेत',
        deadline,
        startDate,
        timezone: 'Asia/Kolkata',
      };
    }
    return {
      state: 'UNCONFIRMED_INTERNAL',
      canAcceptInternalSubmission: false,
      label: 'Application Window Pending Confirmation',
      labelMr: 'अर्ज कालावधी निश्चित करणे बाकी',
      deadline,
      startDate,
      timezone: 'Asia/Kolkata',
    };
  }

  // Official schemes (EXTERNAL / OFFLINE)
  if (deadline) {
    const msLeft = new Date(`${deadline}T23:59:59+05:30`).getTime() - now.getTime();
    const daysLeft = Math.ceil(msLeft / (24 * 60 * 60 * 1000));
    return {
      state: rawStatus === 'OPEN' ? 'OPEN' : 'ANNOUNCED',
      canAcceptInternalSubmission: false,
      daysRemaining: daysLeft,
      closingSoon: daysLeft >= 0 && daysLeft <= 14,
      label: daysLeft <= 14 ? `Closes in ${Math.max(0, daysLeft)} day(s) (${deadline})` : `Open until ${deadline} (IST)`,
      labelMr: daysLeft <= 14 ? `${Math.max(0, daysLeft)} दिवसांत बंद (${deadline})` : `${deadline} पर्यंत खुले (IST)`,
      deadline,
      startDate,
      timezone: 'Asia/Kolkata',
    };
  }

  if (rawStatus === 'OPEN') {
    return {
      state: 'ROLLING',
      canAcceptInternalSubmission: false,
      label: 'Rolling / Ongoing — verify on official portal',
      labelMr: 'सुरू आहे — अधिकृत पोर्टलवर तपासा',
      deadline: null,
      startDate,
      timezone: 'Asia/Kolkata',
    };
  }

  return {
    state: 'VERIFY_PORTAL',
    canAcceptInternalSubmission: false,
    label: 'Check current dates on the official portal',
    labelMr: 'अधिकृत पोर्टलवर सद्य तारखा तपासा',
    deadline: null,
    startDate,
    timezone: 'Asia/Kolkata',
  };
}
