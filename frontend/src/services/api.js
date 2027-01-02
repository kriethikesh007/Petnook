// Single centralized API client for the Petnook backend.
// Follows the actual Express route mounts and JWT Bearer auth contract.

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')
const TOKEN_KEY = 'petnook_auth_token'

export function getStoredToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || ''
  } catch {
    return ''
  }
}

export function setStoredToken(token) {
  try {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token)
    } else {
      localStorage.removeItem(TOKEN_KEY)
    }
  } catch {
    // Ignore storage errors (private mode, quota)
  }
}

export class ApiError extends Error {
  constructor(message, status, data = null) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.data = data
    this.errors = Array.isArray(data?.errors) ? data.errors : []
  }
}

async function request(path, options = {}) {
  const { method = 'GET', body, isFormData = false, auth = true, signal } = options
  const headers = {}

  if (auth) {
    const token = getStoredToken()
    if (token) {
      headers.Authorization = `Bearer ${token}`
    }
  }

  let fetchBody = body
  if (body !== undefined && !isFormData) {
    headers['Content-Type'] = 'application/json'
    fetchBody = JSON.stringify(body)
  }

  let response
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: fetchBody,
      signal,
    })
  } catch (err) {
    if (err.name === 'AbortError') throw err
    throw new ApiError(
      'Unable to reach the Petnook server. Please check your connection and try again.',
      0,
    )
  }

  let data
  const contentType = response.headers.get('content-type') || ''
  if (contentType.includes('application/json')) {
    data = await response.json().catch(() => null)
  } else {
    const text = await response.text().catch(() => '')
    data = text ? { message: text } : null
  }

  if (!response.ok) {
    const message = data?.message || `Request failed (${response.status})`
    throw new ApiError(message, response.status, data)
  }

  return data
}

export function resolveMediaUrl(url) {
  if (!url) return ''
  if (/^https?:\/\//i.test(url) || url.startsWith('data:') || url.startsWith('blob:')) {
    return url
  }
  if (url.startsWith('/')) {
    return `${API_BASE}${url}`
  }
  return `${API_BASE}/${url}`
}

export const api = {
  // Auth
  register: (payload) =>
    request('/api/auth/register', { method: 'POST', body: payload, auth: false }),
  login: (payload) =>
    request('/api/auth/login', { method: 'POST', body: payload, auth: false }),
  getMe: () => request('/api/auth/me'),

  // Users
  getProfile: () => request('/api/users/me'),
  updateProfile: (payload) =>
    request('/api/users/me', { method: 'PUT', body: payload }),
  updatePassword: (payload) =>
    request('/api/users/me/password', { method: 'PUT', body: payload }),
  getMyPets: () => request('/api/users/me/pets'),

  // Pets (public discovery + authenticated management)
  getPets: (params = {}, signal) => {
    const search = new URLSearchParams()
    if (params.listingType) search.set('listingType', params.listingType)
    if (params.species && params.species !== 'ALL') search.set('species', params.species)
    if (params.countryCode) search.set('countryCode', params.countryCode)
    if (params.regionCode) search.set('regionCode', params.regionCode)
    if (params.region) search.set('region', params.region)
    if (params.city) search.set('city', params.city)
    if (params.q) search.set('q', params.q)
    if (params.age && params.age !== 'ALL') search.set('age', params.age)
    if (params.gender && params.gender !== 'ALL') search.set('gender', params.gender)
    if (params.currency) search.set('currency', params.currency)
    if (params.minPrice !== undefined && params.minPrice !== '') {
      search.set('minPrice', String(params.minPrice))
    }
    if (params.maxPrice !== undefined && params.maxPrice !== '') {
      search.set('maxPrice', String(params.maxPrice))
    }
    if (params.sort && params.sort !== 'newest') search.set('sort', params.sort)
    if (params.page) search.set('page', String(params.page))
    const qs = search.toString()
    return request(`/api/pets${qs ? `?${qs}` : ''}`, { auth: false, signal })
  },
  getPetById: (id, signal) =>
    request(`/api/pets/${encodeURIComponent(id)}`, { auth: false, signal }),
  createPet: (formData) =>
    request('/api/pets', { method: 'POST', body: formData, isFormData: true }),
  updatePet: (id, formData) =>
    request(`/api/pets/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: formData,
      isFormData: true,
    }),
  deletePet: (id) =>
    request(`/api/pets/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  closePet: (id) =>
    request(`/api/pets/${encodeURIComponent(id)}/status`, { method: 'PATCH' }),
  reportPet: (id, reason) =>
    request(`/api/pets/${encodeURIComponent(id)}/report`, {
      method: 'POST',
      body: { reason },
    }),

  // Applications (Note: using /api/applications/sent because /api/pets/sent is shadowed by /:id in petRouter.js)
  createApplication: (petId, payload) =>
    request(`/api/pets/${encodeURIComponent(petId)}/applications`, {
      method: 'POST',
      body: payload,
    }),
  getSentApplications: () => request('/api/applications/sent'),
  getReceivedApplications: () => request('/api/applications/received'),
  updateApplicationStatus: (id, status) =>
    request(`/api/applications/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: { status },
    }),
  withdrawApplication: (id) =>
    request(`/api/applications/${encodeURIComponent(id)}/withdraw`, {
      method: 'PATCH',
    }),

  // Favorites
  getFavorites: () => request('/api/favorites'),
  addFavorite: (petId) =>
    request(`/api/favorites/${encodeURIComponent(petId)}`, { method: 'POST' }),
  removeFavorite: (petId) =>
    request(`/api/favorites/${encodeURIComponent(petId)}`, { method: 'DELETE' }),

  // Admin moderation
  adminGetUsers: (params = {}, signal) => {
    const search = new URLSearchParams()
    if (params.page) search.set('page', String(params.page))
    if (params.limit) search.set('limit', String(params.limit))
    if (params.q) search.set('q', params.q)
    if (params.role && params.role !== 'ALL') search.set('role', params.role)
    if (params.status && params.status !== 'ALL') search.set('status', params.status)
    if (params.sort) search.set('sort', params.sort)
    const qs = search.toString()
    return request(`/api/admin/users${qs ? `?${qs}` : ''}`, { signal })
  },
  adminBlockUser: (id, isBlocked) =>
    request(`/api/admin/users/${encodeURIComponent(id)}/block`, {
      method: 'PATCH',
      body: { isBlocked },
    }),
  adminGetPets: (status = 'PENDING', page = 1, filters = {}, signal) => {
    const search = new URLSearchParams({
      status: String(status),
      page: String(page),
    })
    if (filters.limit) search.set('limit', String(filters.limit))
    if (filters.q) search.set('q', filters.q)
    if (filters.species && filters.species !== 'ALL') search.set('species', filters.species)
    if (filters.listingType && filters.listingType !== 'ALL') {
      search.set('listingType', filters.listingType)
    }
    if (filters.city) search.set('city', filters.city)
    if (filters.region) search.set('region', filters.region)
    if (filters.regionCode) search.set('regionCode', filters.regionCode)
    if (filters.countryCode) search.set('countryCode', filters.countryCode)
    if (filters.sort) search.set('sort', filters.sort)
    return request(`/api/admin/pets?${search.toString()}`, { signal })
  },
  adminReviewPet: (id, payload) =>
    request(`/api/admin/pets/${encodeURIComponent(id)}/review`, {
      method: 'PATCH',
      body: payload,
    }),
  adminRemovePet: (id) =>
    request(`/api/admin/pets/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  adminGetReports: (page = 1, signal) =>
    request(`/api/admin/reports?page=${encodeURIComponent(page)}`, { signal }),
  adminDismissReports: (id) =>
    request(`/api/admin/pets/${encodeURIComponent(id)}/dismiss-reports`, {
      method: 'PATCH',
    }),
  adminGetApplications: (status = 'ALL', page = 1, filters = {}, signal) => {
    const search = new URLSearchParams({ page: String(page) })
    if (status && status !== 'ALL') search.set('status', status)
    if (filters.applicationType && filters.applicationType !== 'ALL') {
      search.set('applicationType', filters.applicationType)
    }
    if (filters.q) search.set('q', filters.q)
    if (filters.sort) search.set('sort', filters.sort)
    if (filters.limit) search.set('limit', String(filters.limit))
    return request(`/api/admin/applications?${search.toString()}`, { signal })
  },
  adminGetAnalyticsOverview: (signal) =>
    request('/api/admin/analytics/overview', { signal }),
  adminGetAnalyticsActivity: (range = '30d', signal) =>
    request(`/api/admin/analytics/activity?range=${encodeURIComponent(range)}`, { signal }),

  // Conversations & OLX-style messaging
  startOrGetConversation: (listingId) =>
    request('/api/conversations', { method: 'POST', body: { listingId } }),
  getConversations: (params = {}, signal) => {
    const search = new URLSearchParams()
    if (params.role && params.role !== 'all') search.set('role', params.role)
    if (params.filter && params.filter !== 'all') search.set('filter', params.filter)
    if (params.q) search.set('q', params.q)
    const qs = search.toString()
    return request(`/api/conversations${qs ? `?${qs}` : ''}`, { signal })
  },
  getUnreadMessagesCount: (signal) =>
    request('/api/conversations/unread-count', { signal }),
  getMessages: (conversationId, { before, after, limit = 50 } = {}, signal) => {
    const search = new URLSearchParams({ limit: String(limit) })
    if (before) search.set('before', before)
    if (after) search.set('after', after)
    return request(
      `/api/conversations/${encodeURIComponent(conversationId)}/messages?${search.toString()}`,
      { signal },
    )
  },
  sendMessage: (conversationId, content, clientMessageId) =>
    request(`/api/conversations/${encodeURIComponent(conversationId)}/messages`, {
      method: 'POST',
      body: { content, clientMessageId },
    }),
  markConversationRead: (conversationId) =>
    request(`/api/conversations/${encodeURIComponent(conversationId)}/read`, {
      method: 'PATCH',
    }),
  archiveConversation: (conversationId, archived) =>
    request(`/api/conversations/${encodeURIComponent(conversationId)}/archive`, {
      method: 'PATCH',
      body: { archived },
    }),
  reportConversation: (conversationId, reason) =>
    request(`/api/conversations/${encodeURIComponent(conversationId)}/report`, {
      method: 'POST',
      body: { reason },
    }),
}
