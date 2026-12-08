// Open tabs pick up a new release on their own. When the tab comes back into view (at most every
// 5 minutes) we ask the server which version is live; if it changed, the next page change reloads
// the site, so nobody keeps using old screens for days. Nothing is lost mid-form: we only reload
// when the person moves to another page.
const current = () => document.querySelector('script[type="module"][src*="/assets/"]')?.getAttribute('src');

let lastCheck = Date.now();
let updateReady = false;

async function check() {
  if (updateReady || Date.now() - lastCheck < 5 * 60 * 1000) return;
  lastCheck = Date.now();
  try {
    const html = await (await fetch('/', { cache: 'no-store' })).text();
    const live = html.match(/<script[^>]+type="module"[^>]+src="([^"]+)"/)?.[1];
    if (live && current() && live !== current()) updateReady = true;
  } catch { /* offline: try again later */ }
}

export function startUpdateCheck() {
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
  window.addEventListener('focus', check);
}

// Called on every page change.
export function reloadIfUpdated() {
  if (updateReady) window.location.reload();
}
