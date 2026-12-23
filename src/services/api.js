/* ─────────────────────────────────────────────────────────────────────────────
   services/api.js
   HTTP client for Globrix backend (Backend running on port 8000)
────────────────────────────────────────────────────────────────────────────── */

import { toast } from 'react-toastify';

// ================== BACKEND URL (Updated for your setup) ==================
const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

/* ── Token Helpers ─────────────────────────────────────────────────────────── */
const isValidToken = (t) =>
  t && typeof t === 'string' && t !== 'undefined' && t !== 'null' && t.trim() !== '';

const getToken = () => {
  const t = localStorage.getItem('token');
  return isValidToken(t) ? t : null;
};

const getRefreshToken = () => {
  const t = localStorage.getItem('refresh_token');
  return isValidToken(t) ? t : null;
};

const saveTokens = (token, refresh_token) => {
  if (!isValidToken(token) || !isValidToken(refresh_token)) {
    throw new Error('Invalid tokens from server');
  }
  localStorage.setItem('token', token);
  localStorage.setItem('refresh_token', refresh_token);
};

const clearTokens = () => {
  localStorage.removeItem('token');
  localStorage.removeItem('refresh_token');
  localStorage.removeItem('role');
  localStorage.removeItem('name');
};

/* ── Proactive Refresh ─────────────────────────────────────────────────────── */
// Schedule a silent token refresh 2 minutes before the access token expires so
// a 401 is never triggered in the first place. Called on startup, after every
// login, and after every refresh cycle.
let proactiveRefreshTimer = null;

// Path segments built from ids (some come from the URL) are encoded so they can't change the API path.
const seg = (v) => encodeURIComponent(String(v));

export function scheduleProactiveRefresh() {
  clearTimeout(proactiveRefreshTimer);
  const token = getToken();
  if (!token || !getRefreshToken()) return;

  try {
    // JWT payload is the second segment, base64url-encoded JSON.
    const raw     = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const payload = JSON.parse(atob(raw));
    const msLeft  = payload.exp * 1000 - Date.now();
    // Refresh 2 min before expiry; if already within that window fire immediately.
    const delay   = Math.max(0, msLeft - 2 * 60 * 1000);

    proactiveRefreshTimer = setTimeout(async () => {
      if (!getRefreshToken()) return;
      try {
        await attemptTokenRefresh();
        // attemptTokenRefresh calls scheduleProactiveRefresh, so the cycle
        // continues automatically for as long as the refresh token is valid.
      } catch {
        // Proactive refresh failed — the reactive 401 interceptor is the fallback.
      }
    }, delay);
  } catch {
    // JWT decode failed (malformed token) — skip, reactive path will handle it.
  }
}

/* ── Refresh Logic ─────────────────────────────────────────────────────────── */
let isRefreshing = false;
let refreshQueue = [];

function processQueue(error, newToken = null) {
  refreshQueue.forEach(({ resolve, reject }) =>
    error ? reject(error) : resolve(newToken)
  );
  refreshQueue = [];
}

async function attemptTokenRefresh() {
  const refresh_token = getRefreshToken();
  if (!refresh_token) throw new Error('No refresh token');

  const res = await fetch(`${BASE_URL}/api/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh_token }),
  });

  const json = await res.json();

  if (!res.ok) throw new Error(json.error || 'Token refresh failed');

  const newToken = json.data?.token || json.token;
  const newRefresh = json.data?.refresh_token || json.refresh_token;

  if (!newToken || !newRefresh) throw new Error('Refresh failed');

  saveTokens(newToken, newRefresh);
  // Schedule the NEXT proactive refresh based on the new token's expiry.
  scheduleProactiveRefresh();
  // Let App.jsx know so it can update Redux (which keeps the socket effect in sync).
  window.dispatchEvent(new CustomEvent('auth:token-refreshed', { detail: { token: newToken } }));
  return newToken;
}

/* ── Core Request Function ─────────────────────────────────────────────────── */
async function request(method, path, body) {
  const url = `${BASE_URL}${path.startsWith('/') ? '' : '/'}${path}`;

  // FormData (file uploads) sets its own multipart Content-Type with the boundary.
  const isForm  = typeof FormData !== 'undefined' && body instanceof FormData;
  const payload = isForm ? body : (body ? JSON.stringify(body) : undefined);
  const headers = isForm ? {} : { 'Content-Type': 'application/json' };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  // On a patchy mobile connection a request can drop. Reads are retried twice (after 0.7s and 2s)
  // before we tell the visitor; anything that changes data is sent only once.
  let res;
  for (let attempt = 0; ; attempt++) {
    try {
      res = await fetch(url, { method, headers, body: payload });
      break;
    } catch {
      if (method === 'GET' && attempt < 2) { await new Promise(r => setTimeout(r, attempt ? 2000 : 700)); continue; }
      toast.error("Can't reach Globrixa right now. Please check your internet connection and try again.", { toastId: 'gx-offline' });
      throw new Error("Backend connection failed.");
    }
  }

  // Auto refresh on 401
  if (res.status === 401) {
    if (isRefreshing) {
      // Queue this request until the in-flight refresh completes, then retry.
      // If the retry itself returns 401 (edge case: token already expired again),
      // force a clean logout instead of surfacing the raw backend error.
      return new Promise((resolve, reject) => {
        refreshQueue.push({ resolve, reject });
      }).then((newToken) => {
        headers.Authorization = `Bearer ${newToken}`;
        return fetch(url, { method, headers, body: payload })
          .then(r => {
            if (r.status === 401) {
              clearTokens();
              window.dispatchEvent(new CustomEvent('auth:expired'));
              throw new Error('Session expired. Please login again.');
            }
            return unwrap(r);
          });
      });
    }

    // Separate the refresh attempt from the retry so a 401 on the retry never
    // accidentally falls into the catch and double-fires auth:expired.
    isRefreshing = true;
    let refreshedToken = null;
    let refreshError   = null;
    try {
      refreshedToken = await attemptTokenRefresh();
      processQueue(null, refreshedToken);
    } catch (err) {
      refreshError = err;
    } finally {
      isRefreshing = false;
    }

    if (refreshError) {
      // Refresh failed — check for a cross-tab token BEFORE rejecting the queue.
      // If another tab already refreshed, use its token for both the queue and
      // our own retry so nothing shows a toast.
      const freshToken = getToken();
      if (freshToken && freshToken !== token) {
        processQueue(null, freshToken);
        headers.Authorization = `Bearer ${freshToken}`;
        res = await fetch(url, { method, headers, body: payload });
      } else {
        processQueue(refreshError);
        clearTokens();
        window.dispatchEvent(new CustomEvent('auth:expired'));
        throw new Error('Session expired. Please login again.');
      }
    } else {
      // Refresh succeeded — retry original request with the new token.
      headers.Authorization = `Bearer ${refreshedToken}`;
      res = await fetch(url, {
        method,
        headers,
        body: payload,
      });
    }

    // If the retry after refresh still returns 401 (rare: backend redeployed
    // with a new JWT secret mid-flight), force a clean logout — one fire only.
    if (res.status === 401) {
      clearTokens();
      window.dispatchEvent(new CustomEvent('auth:expired'));
      throw new Error('Session expired. Please login again.');
    }
  }

  return unwrap(res);
}

async function unwrap(res) {
  let json;
  try {
    json = await res.json();
  } catch (e) {
    if (!res.ok) throw new Error(`Server error (${res.status})`);
    return {};
  }

  if (!res.ok) {
    // Last-resort guard: a 401 that escaped every interceptor above must never
    // surface as a raw "Invalid token" toast — force a clean logout instead.
    if (res.status === 401) {
      clearTokens();
      window.dispatchEvent(new CustomEvent('auth:expired'));
      throw new Error('Session expired. Please login again.');
    }
    const msg = json.error || json.message || `Request failed (${res.status})`;
    throw new Error(msg);
  }

  return json.data ?? json;
}

/* ── HTTP Methods ──────────────────────────────────────────────────────────── */
const get   = (path)        => request('GET',    path);
const post  = (path, body)  => request('POST',   path, body);
const put   = (path, body)  => request('PUT',    path, body);
const patch = (path, body)  => request('PATCH',  path, body);
const del   = (path)        => request('DELETE', path);

/* ── Main API ───────────────────────────────────────────────────────────────── */
export const api = {
  get, post, put, patch, delete: del,

  // ── Auth ─────────────────────────────────────────────────────────────────
  sendOtp:        (body) => post('/api/auth/send-otp',        body),
  register:       (body) => post('/api/auth/register',        body),
  login:          (body) => post('/api/auth/login',           body),
  logout:         ()     => post('/api/auth/logout', { refresh_token: getRefreshToken() }),
  forgotPassword: (body) => post('/api/auth/forgot-password', body),
  resetPassword:  (body) => post('/api/auth/reset-password',  body),

  // ── Profile ──────────────────────────────────────────────────────────────
  getMe:        ()     => get('/api/users/me'),
  updateMe:     (body) => patch('/api/users/me', body),

  // ── Stats ────────────────────────────────────────────────────────────────
  getStats: (role = 'buyer') => get(`/api/stats?role=${role}`),

  // ── RFQs ─────────────────────────────────────────────────────────────────
  getRFQs:    ()       => get('/api/rfqs'),
  getRFQ:     (id)     => get(`/api/rfqs/${seg(id)}`),
  createRFQ:  (body)   => post('/api/rfqs', body),
  updateRFQ:  (id, body) => patch(`/api/rfqs/${seg(id)}`, body),

  // ── Quotes (supplier submits / lists) ────────────────────────────────────
  getQuotes:   ()            => get('/api/quotes'),
  submitQuote: (rfqId, body) => post(`/api/rfqs/${seg(rfqId)}/quotes`, body),
  updateQuote: (id, body)    => patch(`/api/quotes/${seg(id)}`, body),

  // ── Orders ───────────────────────────────────────────────────────────────
  getOrders:     ()       => get('/api/orders'),
  getOrder:      (id)     => get(`/api/orders/${seg(id)}`),
  updateOrderStatus: (id, status) => patch(`/api/orders/${seg(id)}/status`, { status }),

  // ── Products ─────────────────────────────────────────────────────────────
  // Signed params for direct browser → Cloudinary uploads (see utils/imageUpload.js)
  getUploadSignature: (opts = {}) => post('/api/uploads/signature', opts),
  subscribeNewsletter: (email) => post('/api/newsletter/subscribe', { email }),
  sendContactEnquiry:  (body)  => post('/api/contact', body),
  getProducts:   (params = {}) => get(`/api/products?${new URLSearchParams(params)}`),
  getProduct:    (id)          => get(`/api/products/${seg(id)}`),
  createProduct: (body)        => post('/api/products', body),
  bulkProducts:  (body)        => post('/api/products/bulk', body),
  updateProduct: (id, body)    => put(`/api/products/${seg(id)}`, body),
  deleteProduct: (id)          => del(`/api/products/${seg(id)}`),

  // ── Categories & Tags ────────────────────────────────────────────────────
  getCategories: () => get('/api/products/categories'),
  getTags:       () => get('/api/products/tags'),

  // ── Notifications ────────────────────────────────────────────────────────
  getNotifications:  ()   => get('/api/notifications'),
  markAllRead:       ()   => patch('/api/notifications/read-all'),
  markRead:          (id) => patch(`/api/notifications/${seg(id)}/read`),
  getUnreadCount:    ()   => get('/api/notifications/unread-count'),

  // ── Messaging ────────────────────────────────────────────────────────────
  getConversations:    ()              => get('/api/conversations'),
  getConversation:     (id)           => get(`/api/conversations/${seg(id)}`),
  startConversation:   (body)         => post('/api/conversations', body),
  sendMessage:         (convId, body) => post(`/api/conversations/${convId}/messages`, { body }),
  sendQuoteOffer:      (convId, data) => post(`/api/conversations/${convId}/quote-offer`, data),
  acceptQuoteOffer:    (convId, msgId)=> patch(`/api/conversations/${convId}/quote-offer/${msgId}/accept`),

  // ── Contracts ────────────────────────────────────────────────────────────
  getContracts:     ()       => get('/api/contracts'),
  getContract:      (id)     => get(`/api/contracts/${seg(id)}`),
  createContract:   (body)   => post('/api/contracts', body),
  updateContract:   (id, body) => patch(`/api/contracts/${seg(id)}`, body),
  signContract:     (id)     => post(`/api/contracts/${seg(id)}/sign`),
  cancelContract:   (id)     => post(`/api/contracts/${seg(id)}/cancel`),
  placeOrderFromContract: (id) => post(`/api/contracts/${seg(id)}/order`),

  // ── Cart ─────────────────────────────────────────────────────────────────
  getCart:        ()              => get('/api/cart'),
  addToCart:      (body)          => post('/api/cart', body),
  updateCartItem: (id, quantity)  => patch(`/api/cart/${seg(id)}`, { quantity }),
  removeCartItem: (id)            => del(`/api/cart/${seg(id)}`),
  clearCart:      ()              => del('/api/cart'),

  // ── Wishlist ─────────────────────────────────────────────────────────────
  getWishlist:        ()   => get('/api/wishlist'),
  addToWishlist:      (id) => post(`/api/wishlist/${seg(id)}`),
  removeFromWishlist: (id) => del(`/api/wishlist/${seg(id)}`),

  // ── Admin ────────────────────────────────────────────────────────────────
  admin: {
    getUsers:         (params = {}) => get(`/api/admin/users?${new URLSearchParams(params)}`),
    getUserDetail:    (id)          => get(`/api/admin/users/${seg(id)}`),
    suspendUser:      (id)          => patch(`/api/admin/users/${seg(id)}/suspend`),
    getCompanies:     (params = {}) => get(`/api/admin/companies?${new URLSearchParams(params)}`),
    getVerifications: ()            => get('/api/admin/verifications'),
    verifyCompany:    (id, status, notes) => patch(`/api/admin/companies/${seg(id)}/verify`, { status, notes }),
    getStats:         ()            => get('/api/admin/stats'),
    getCategories:    ()            => get('/api/admin/categories'),
    addCategory:      (name)        => post('/api/admin/categories', { name }),
    renameCategory:   (id, name)    => patch(`/api/admin/categories/${seg(id)}`, { name }),
    moveCategory:     (id, direction) => post(`/api/admin/categories/${seg(id)}/move`, { direction }),
    removeCategory:   (id)          => del(`/api/admin/categories/${seg(id)}`),
    getTraffic:       (days = 30)   => get(`/api/admin/traffic?days=${encodeURIComponent(days)}`),
    // Resolves to the subscriber array [{ email, created_at }] (get() unwraps json.data)
    getNewsletterSubscribers: ()    => get('/api/newsletter/subscribers'),
    // Contact us enquiries (resolves to the array; newest first)
    getEnquiries:     ()            => get('/api/contact/enquiries?limit=500'),
    updateEnquiry:    (id, status)  => patch(`/api/contact/enquiries/${seg(id)}`, { status }),
  },
};

export default api;