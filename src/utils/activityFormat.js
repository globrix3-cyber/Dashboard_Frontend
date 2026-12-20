// Small display helpers for Admin → Users activity.

let regionNames = null;
try { regionNames = new Intl.DisplayNames(['en'], { type: 'region' }); } catch { /* old browser */ }

export function countryLabel(code) {
  if (!code || !/^[A-Za-z]{2}$/.test(code)) return '—';
  const cc = code.toUpperCase();
  const flag = String.fromCodePoint(...[...cc].map(c => 0x1F1A5 + c.charCodeAt(0)));
  let name = cc;
  try { name = regionNames?.of(cc) || cc; } catch { /* unknown code */ }
  return `${flag} ${name}`;
}

export function timeAgo(value) {
  if (!value) return 'Never';
  const ms = Date.now() - new Date(value).getTime();
  if (!Number.isFinite(ms)) return '—';
  const min = Math.round(ms / 60000);
  if (min < 2) return 'Just now';
  if (min < 60) return `${min} min ago`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} hr${h === 1 ? '' : 's'} ago`;
  const d = Math.round(h / 24);
  if (d < 30) return `${d} day${d === 1 ? '' : 's'} ago`;
  const mo = Math.round(d / 30);
  if (mo < 12) return `${mo} month${mo === 1 ? '' : 's'} ago`;
  const y = Math.round(d / 365);
  return `${y} year${y === 1 ? '' : 's'} ago`;
}

export const dateTime = (value) => value
  ? new Date(value).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })
  : '—';

export const EVENT_LABEL = {
  signup:       'Signed up',
  login:        'Logged in',
  product_view: 'Viewed product',
  wishlist:     'Saved to wishlist',
  rfq:          'Posted an RFQ',
  order:        'Placed an order',
  enquiry:      'Sent a Contact us enquiry',
};
