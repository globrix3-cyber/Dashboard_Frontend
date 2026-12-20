// Google Analytics 4. Inert until a Measurement ID is set (VITE_GA_ID at build time, or GA_ID below),
// and only runs on the live site so local testing never pollutes the numbers.
// No user details are sent: page address and title only. Admin pages are not tracked.

const GA_ID   = import.meta.env.VITE_GA_ID || '';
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

export function trackPageView(pathname, search = '') {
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
