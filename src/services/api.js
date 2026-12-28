// Unified same-origin API client for Yojana Setu (works identically in Vite dev proxy and Vercel production).

async function request(path, options = {}) {
  const { method = 'GET', body, isFormData = false } = options;
  const headers = {};
  if (!isFormData && body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(`/api${path}`, {
    method,
    headers,
    credentials: 'include',
    body: isFormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
  });

  let data = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    data = await response.json();
  }

  if (!response.ok || (data && data.success === false)) {
    const err = new Error(data?.error || `Request failed with status ${response.status}`);
    err.status = response.status;
    err.payload = data;
    throw err;
  }

  return data?.data !== undefined ? data.data : data;
}

export const api = {
  getPublicStats: () => request('/stats/public'),
  getHealth: () => request('/health'),

  // Auth
  me: () => request('/auth/me'),
  register: (payload) => request('/auth/register', { method: 'POST', body: payload }),
  login: (payload) => request('/auth/login', { method: 'POST', body: payload }),
  logout: () => request('/auth/logout', { method: 'POST' }),

  // Profile
  getProfile: () => request('/profile'),
  saveProfile: (payload) => request('/profile', { method: 'PUT', body: payload }),

  // Schemes & Eligibility
  getSchemes: (params = {}) => {
    const qs = new URLSearchParams();
    if (params.search) qs.set('search', params.search);
    if (params.category && params.category !== 'All') qs.set('category', params.category);
    if (params.method && params.method !== 'ALL') qs.set('method', params.method);
    if (params.location && params.location !== 'ALL') qs.set('location', params.location);
    if (params.availability && params.availability !== 'ALL') qs.set('availability', params.availability);
    if (params.sort) qs.set('sort', params.sort);
    if (params.limit) qs.set('limit', String(params.limit));
    if (params.lang) qs.set('lang', params.lang);
    const q = qs.toString();
    return request(`/schemes${q ? `?${q}` : ''}`);
  },
  getPracticeSchemes: (params = 'en') => {
    const opts = typeof params === 'string' ? { lang: params } : params || {};
    const qs = new URLSearchParams();
    qs.set('lang', opts.lang || 'en');
    if (opts.search) qs.set('search', opts.search);
    if (opts.category && opts.category !== 'All') qs.set('category', opts.category);
    return request(`/practice/schemes?${qs.toString()}`);
  },
  getSearchSuggestions: (q = '', lang = 'en') =>
    request(`/schemes/suggestions?q=${encodeURIComponent(q)}&lang=${encodeURIComponent(lang)}`),
  getScheme: (idOrSlug, lang = 'en') =>
    request(`/schemes/${encodeURIComponent(idOrSlug)}?lang=${encodeURIComponent(lang)}`),
  evaluateEligibility: (payload) =>
    request('/eligibility/evaluate', { method: 'POST', body: payload }),
  getExternalApplications: (lang = 'en') =>
    request(`/external-applications?lang=${encodeURIComponent(lang)}`),
  saveExternalTracker: (idOrSlug, payload) =>
    request(`/schemes/${encodeURIComponent(idOrSlug)}/external-tracker`, {
      method: 'PUT',
      body: payload,
    }),
  deleteExternalTracker: (idOrSlug) =>
    request(`/schemes/${encodeURIComponent(idOrSlug)}/external-tracker`, { method: 'DELETE' }),
  saveChecklist: (idOrSlug, checkedKeys) =>
    request(`/schemes/${encodeURIComponent(idOrSlug)}/checklist`, {
      method: 'PUT',
      body: { checkedKeys },
    }),

  // Citizen Dashboard & Applications
  getDashboard: () => request('/dashboard'),
  getApplications: () => request('/applications'),
  createApplication: (payload, { isFormData = false } = {}) =>
    request('/applications', { method: 'POST', body: payload, isFormData }),
  getApplication: (id) => request(`/applications/${encodeURIComponent(id)}`),
  uploadApplicationDocument: (id, formData) =>
    request(`/applications/${encodeURIComponent(id)}/documents`, {
      method: 'POST',
      body: formData,
      isFormData: true,
    }),
  getDocumentDownloadUrl: (appId, docId) =>
    `/api/applications/${encodeURIComponent(appId)}/documents/${encodeURIComponent(docId)}/download`,

  // Notifications
  getNotifications: () => request('/notifications'),
  markNotificationRead: (id) =>
    request(`/notifications/${encodeURIComponent(id)}/read`, { method: 'PATCH' }),
  markAllNotificationsRead: () => request('/notifications/read-all', { method: 'PATCH' }),

  // Setu Assistant (public scheme facts only)
  getAiStatus: () => request('/ai/status'),
  explainScheme: (schemeId, lang = 'en') =>
    request('/ai/explain', { method: 'POST', body: { schemeId, lang } }),
  chat: (message, options = {}) =>
    request('/ai/chat', {
      method: 'POST',
      body: {
        message,
        lang: options.lang,
        previousTopic: options.previousTopic,
        previousSchemeSlug: options.previousSchemeSlug,
      },
    }),
  adminTranslate: (text, targetLang = 'mr') =>
    request('/admin/translate', { method: 'POST', body: { text, targetLang } }),

  // Admin
  adminOverview: () => request('/admin/overview'),
  adminSchemes: (params = {}) => {
    const qs = new URLSearchParams();
    if (params.search) qs.set('search', params.search);
    if (params.includeArchived) qs.set('includeArchived', 'true');
    const q = qs.toString();
    return request(`/admin/schemes${q ? `?${q}` : ''}`);
  },
  adminCreateScheme: (payload) => request('/admin/schemes', { method: 'POST', body: payload }),
  adminUpdateScheme: (id, payload) =>
    request(`/admin/schemes/${encodeURIComponent(id)}`, { method: 'PUT', body: payload }),
  adminToggleSchemeStatus: (id, is_active, publish = false) =>
    request(`/admin/schemes/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: { is_active, ...(publish ? { publish: true } : {}) },
    }),
  adminArchiveScheme: (id) =>
    request(`/admin/schemes/${encodeURIComponent(id)}/archive`, { method: 'POST' }),
  adminApplications: (params = {}) => {
    const qs = new URLSearchParams();
    if (params.status && params.status !== 'ALL') qs.set('status', params.status);
    if (params.search) qs.set('search', params.search);
    const q = qs.toString();
    return request(`/admin/applications${q ? `?${q}` : ''}`);
  },
  adminDecideApplication: (id, payload) =>
    request(`/admin/applications/${encodeURIComponent(id)}/decision`, {
      method: 'PATCH',
      body: payload,
    }),
  adminReviewDocument: (appId, docId, review_status, review_remark) =>
    request(
      `/admin/applications/${encodeURIComponent(appId)}/documents/${encodeURIComponent(docId)}`,
      { method: 'PATCH', body: { review_status, review_remark } }
    ),
  adminUsers: () => request('/admin/users'),

  // Locations & Support Tickets
  getLocations: (lang = 'en') => request(`/locations?lang=${encodeURIComponent(lang)}`),
  createSupportTicket: (payload) => request('/support/tickets', { method: 'POST', body: payload }),
  getMySupportTickets: () => request('/support/tickets/mine'),
  adminSupportTickets: () => request('/admin/support/tickets'),
  adminUpdateSupportTicket: (id, payload) =>
    request(`/admin/support/tickets/${encodeURIComponent(id)}`, { method: 'PATCH', body: payload }),
};
