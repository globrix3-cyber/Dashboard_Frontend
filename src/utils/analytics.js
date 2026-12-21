// Google Analytics 4 plus Globrixa's own anonymous visit counter (see countView below).
// Google Analytics is inert until a Measurement ID is set (VITE_GA_ID at build time),
// and only runs on the live site so local testing never pollutes the numbers.
// No user details are sent: page address and title only. Admin pages are not tracked.

// Measurement ID of the "Globrixa India" web stream (public; it appears in every page anyway).
const GA_ID   = import.meta.env.VITE_GA_ID || 'G-SRGNZ9JE3Y';
const LIVE    = typeof window !== 'undefined' && /(^|\.)globrixa\.com$/.test(window.location.hostname);
const SKIP    = /^\/admin-dashboard/;

let ready = false;

export function initAnalytics() {
  if (ready || !GA_ID || !LIVE) return;
  ready = true;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag() { window.dataLayer.push(arguments); };
  window.gtag('js', new Date());
  // Page views are sent on every route change below (this is a single-page app).
  window.gtag('config', GA_ID, { send_page_view: false });
  const s = document.createElement('script');
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_ID)}`;
  document.head.appendChild(s);
}

// ── Globrixa's own anonymous counter (Admin → Website traffic) ─────────────────
// A random id kept in this browser tells "visitors" from "views". No name, email or account is sent;
// the sign-in token only marks the view as a member's. Runs on the live site, or locally when
// localStorage.gxTrackTest = '1' (for testing).
const API = import.meta.env.VITE_API_URL || 'http://localhost:8000';
let firstView = true;

function visitorId() {
  try {
    let id = localStorage.getItem('gx_vid');
    if (!id) {
      id = (crypto.randomUUID?.() || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`);
      localStorage.setItem('gx_vid', id);
    }
    return id;
  } catch { return ''; }
}

function countView(pathname, search) {
  let testing = false;
  try { testing = localStorage.getItem('gxTrackTest') === '1'; } catch { /* storage blocked */ }
  if ((!LIVE && !testing) || SKIP.test(pathname)) return;
  const vid = visitorId();
  if (!vid) return;
  // The outside site that sent the visitor only matters on the first page of the visit.
  const ref = firstView ? document.referrer : '';
  firstView = false;
  const utm = new URLSearchParams(search).get('utm_source') || '';
  const headers = { 'Content-Type': 'application/json' };
  try { const t = localStorage.getItem('token'); if (t) headers.Authorization = `Bearer ${t}`; } catch { /* ignore */ }
  fetch(`${API}/api/track`, { method: 'POST', keepalive: true, headers, body: JSON.stringify({ path: pathname, ref, utm, vid }) })
    .catch(() => { /* counting must never disturb the visitor */ });
}

export function trackPageView(pathname, search = '') {
  countView(pathname, search);
  if (!ready || SKIP.test(pathname)) return;
  // Let the page set its own <title> first.
  setTimeout(() => {
    window.gtag('event', 'page_view', {
      page_location: `${window.location.origin}${pathname}${search}`,
      page_path: pathname,
      page_title: document.title,
    });
  }, 400);
}
