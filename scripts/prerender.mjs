// Ready-made pages for crawlers that don't run JavaScript (ChatGPT, Claude, Perplexity, link previews).
//
// After `vite build`, this writes dist/<path>/index.html for every product and public page. nginx already
// serves such a file when it exists (try_files $uri $uri/ /index.html), so no server change is needed.
// Each file is the normal app shell with the page's own <title>, description, canonical address,
// share tags and schema.org data in <head>, plus the page text inside <noscript>. Browsers that run
// JavaScript never show the <noscript> part, so visitors see exactly the same site as before.
//
// Also writes /llms.txt, /llms-full.txt and, on the live server, tells Bing and other IndexNow engines
// which addresses are new or changed. Any failure here is logged and skipped: the build never fails
// because of it.

import fs from 'node:fs/promises';
import path from 'node:path';
import { POLICY_CONTENT, POLICY_TABS } from '../src/pages/site/policies/policyContent.js';

const SITE = 'https://www.globrixa.com';
const INDEXNOW_KEY = 'c7a4e1f09b3d4e6a8f2b5c1d9e0a7b36';
const ORG = {
  name: 'Globrixa',
  email: 'support@globrixa.com',
  phones: ['+91 8700076057', '+91 8796930822'],
  address: 'OFF. NO 301, PLOT NO6, III/F, Anupam Plaza 1, Ghazipur Road, Ghazipur, New Delhi 110096, India',
  socials: [
    'https://www.facebook.com/people/Globrixa/61592642189036/',
    'https://www.instagram.com/globrixa_india',
    'https://www.linkedin.com/company/globrixa/',
  ],
  summary: 'Globrixa is an Indian B2B wholesale marketplace that connects retailers, importers and online sellers with Indian makers of furniture, lighting, leather and vegan leather bags, and home décor. Buyers browse products and request wholesale quotes; Globrixa does not sell to consumers.',
};

/* ── small helpers ───────────────────────────────────────────────────────── */

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", apos: "'", nbsp: ' ' };
// Product descriptions are stored as HTML: keep paragraph/list breaks, drop every tag.
const htmlToText = (html) => String(html || '')
  .replace(/<\s*(br|\/p|\/li|\/h[1-6]|\/div)\s*\/?>/gi, '\n')
  .replace(/<li[^>]*>/gi, '• ')
  .replace(/<[^>]*>/g, '')
  .replace(/&(#\d+|#x[0-9a-f]+|[a-z0-9]+);/gi, (m, e) => {
    if (ENTITIES[e.toLowerCase()]) return ENTITIES[e.toLowerCase()];
    if (e[0] === '#') { const n = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return Number.isFinite(n) ? String.fromCodePoint(n) : ''; }
    return m;
  })
  .replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
const clip = (s, n) => { const t = String(s || '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t; };
const paras = (text) => text.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => `<p>${esc(l)}</p>`).join('');
const ld = (obj) => `<script type="application/ld+json" data-prerender="${obj['@type'] === 'Product' ? 'product' : 'page'}">${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>`;
const num = (v) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : null; };
const fmtQty = (v) => { const n = num(v); return n === null ? null : (Number.isInteger(n) ? String(n) : String(+n.toFixed(2))); };
// Cloudinary photos: ask for a 1200px version for previews.
const bigImage = (url) => (/res\.cloudinary\.com\/.+\/upload\//.test(url || '') ? url.replace('/upload/', '/upload/c_limit,w_1200,q_auto,f_auto/') : url);
const policyText = (seg) => (Array.isArray(seg) ? seg : [seg]).map((s) => (typeof s === 'string' ? s : s?.text || s?.strong || '')).join('');

const NAV = `<nav><a href="/">Home</a> · <a href="/products">All products</a> · <a href="/categories">Categories</a> · <a href="/about">About us</a> · <a href="/contact">Contact</a> · <a href="/policies?tab=faqs">FAQs</a></nav>`;
const FOOT = `<footer><p>Globrixa · ${esc(ORG.address)} · <a href="mailto:${ORG.email}">${ORG.email}</a> · ${ORG.phones.map(esc).join(' / ')}</p></footer>`;

function page(template, { path: p, title, description, image, type = 'website', jsonLd = [], body, canonical = true }) {
  const url = `${SITE}${p}`;
  let html = template;
  const setMeta = (attr, key, content) => {
    const re = new RegExp(`<meta ${attr}="${key}" content="[^"]*"\\s*/?>`);
    const tag = `<meta ${attr}="${key}" content="${esc(content)}" />`;
    html = re.test(html) ? html.replace(re, () => tag) : html.replace('</head>', () => `    ${tag}\n  </head>`);
  };
  if (title) {
    html = html.replace(/<title>[\s\S]*?<\/title>/, () => `<title>${esc(title)}</title>`);
    setMeta('property', 'og:title', title); setMeta('name', 'twitter:title', title);
  }
  if (description) {
    setMeta('name', 'description', description); setMeta('property', 'og:description', description); setMeta('name', 'twitter:description', description);
  }
  if (image) { setMeta('property', 'og:image', image); setMeta('name', 'twitter:image', image); }
  setMeta('property', 'og:type', type);
  if (canonical) {
    setMeta('property', 'og:url', url);
    html = html.replace('</head>', () => `    <link rel="canonical" href="${esc(url)}" />\n  </head>`);
  }
  if (jsonLd.length) html = html.replace('</head>', () => `    ${jsonLd.map(ld).join('\n    ')}\n  </head>`);
  if (body) html = html.replace('<div id="root"></div>', () => `<div id="root"></div>\n    <noscript><div class="gx-static">${NAV}${body}${FOOT}</div></noscript>`);
  return html;
}

async function write(dist, p, html) {
  const root = path.resolve(dist);
  const dir = path.resolve(root, ...p.split('/').filter(Boolean));
  if (!dir.startsWith(root + path.sep)) throw new Error(`refusing to write outside the build folder: ${p}`);
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, 'index.html'), html);
}

async function getJson(url) {
  const res = await fetch(url, { headers: { 'User-Agent': 'globrixa-prerender' }, signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error(`${url} → ${res.status}`);
  const body = await res.json();
  const data = body?.data ?? body;
  return Array.isArray(data) ? data : (data?.products || data?.categories || []);
}

/* ── pages ───────────────────────────────────────────────────────────────── */

const productUrl = (p) => `/products/${p.id}`;
const categoryHref = (name) => `/products?category=${encodeURIComponent(name)}`;

function productFacts(p) {
  const moq = fmtQty(p.min_order_quantity);
  return [
    p.category_name && ['Category', p.category_name],
    moq && ['Minimum order', `${moq} ${p.moq_unit || 'pieces'}`],
    p.lead_time_days && ['Production lead time', `${p.lead_time_days} days`],
    p.country_of_origin && ['Made in', p.country_of_origin === 'IN' ? 'India' : p.country_of_origin],
    p.hs_code && ['HS code', p.hs_code],
    ['Pricing', 'Wholesale quote on request'],
  ].filter(Boolean);
}

function productPage(template, p) {
  const text = htmlToText(p.description);
  const images = (p.images || []).slice().sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)).map((im) => bigImage(im.image_url)).filter(Boolean);
  const facts = productFacts(p);
  const description = clip(text || `Wholesale ${p.name} from Indian makers. Request a quote on Globrixa.`, 300);
  const moq = fmtQty(p.min_order_quantity);
  const body = `
<main>
  <p><a href="/products">Products</a>${p.category_name ? ` › <a href="${esc(categoryHref(p.category_name))}">${esc(p.category_name)}</a>` : ''}</p>
  <h1>${esc(p.name)}</h1>
  ${images.slice(0, 5).map((src, i) => `<img src="${esc(src)}" alt="${esc(`${p.name} — photo ${i + 1}`)}" width="600" loading="lazy" />`).join('\n  ')}
  ${text ? paras(text) : ''}
  <h2>Wholesale details</h2>
  <dl>${facts.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
  <p>To buy ${esc(p.name)} wholesale, create a free buyer account on Globrixa and request a quote, or contact <a href="mailto:${ORG.email}">${ORG.email}</a>.</p>
</main>`;
  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: p.name,
      url: `${SITE}${productUrl(p)}`,
      ...(images.length && { image: images }),
      ...(text && { description: clip(text, 5000) }),
      ...(p.category_name && { category: p.category_name }),
      ...(p.country_of_origin && { countryOfOrigin: p.country_of_origin }),
      ...(facts.length && {
        additionalProperty: [
          moq && { '@type': 'PropertyValue', name: 'Minimum order quantity', value: Number(moq), unitText: p.moq_unit || 'pieces' },
          p.lead_time_days && { '@type': 'PropertyValue', name: 'Production lead time (days)', value: p.lead_time_days },
          p.hs_code && { '@type': 'PropertyValue', name: 'HS code', value: p.hs_code },
        ].filter(Boolean),
      }),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE}/` },
        { '@type': 'ListItem', position: 2, name: 'Products', item: `${SITE}/products` },
        ...(p.category_name ? [{ '@type': 'ListItem', position: 3, name: p.category_name, item: `${SITE}${categoryHref(p.category_name)}` }] : []),
        { '@type': 'ListItem', position: p.category_name ? 4 : 3, name: p.name, item: `${SITE}${productUrl(p)}` },
      ],
    },
  ];
  return page(template, { path: productUrl(p), title: `${p.name} — Wholesale | Globrixa`, description, image: images[0], type: 'product', jsonLd, body });
}

function groupByCategory(products, catalog) {
  const order = new Map(catalog.map((c, i) => [c.name, i]));
  const groups = new Map();
  products.forEach((p) => { const k = p.category_name || 'Other'; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(p); });
  return [...groups.entries()].sort((a, b) => (order.get(a[0]) ?? 999) - (order.get(b[0]) ?? 999) || a[0].localeCompare(b[0]));
}

function productsPage(template, products, catalog) {
  const groups = groupByCategory(products, catalog);
  const body = `
<main>
  <h1>Wholesale products from Indian makers</h1>
  <p>${products.length} products across ${groups.length} categories. Every listing is available for wholesale; request a quote for pricing.</p>
  ${groups.map(([cat, list]) => `<section><h2><a href="${esc(categoryHref(cat))}">${esc(cat)}</a> (${list.length})</h2><ul>${list.map((p) => `<li><a href="${esc(productUrl(p))}">${esc(p.name)}</a></li>`).join('')}</ul></section>`).join('\n  ')}
</main>`;
  const jsonLd = [{
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: 'Wholesale products from Indian makers',
    url: `${SITE}/products`,
    mainEntity: { '@type': 'ItemList', numberOfItems: products.length, itemListElement: products.slice(0, 500).map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: `${SITE}${productUrl(p)}`, name: p.name })) },
  }];
  return page(template, { path: '/products', title: 'Wholesale Products from Indian Makers | Globrixa', description: `Browse ${products.length} wholesale products from Indian makers: ${groups.slice(0, 6).map(([c]) => c).join(', ')} and more. Request wholesale quotes on Globrixa.`, jsonLd, body });
}

function categoriesPage(template, products, catalog) {
  const counts = new Map(); products.forEach((p) => counts.set(p.category_name, (counts.get(p.category_name) || 0) + 1));
  const live = catalog.filter((c) => counts.get(c.name));
  const body = `
<main>
  <h1>Shop wholesale by category</h1>
  <ul>${live.map((c) => `<li><a href="${esc(categoryHref(c.name))}">${esc(c.name)}</a> — ${counts.get(c.name)} products</li>`).join('')}</ul>
</main>`;
  return page(template, { path: '/categories', title: 'Shop Wholesale by Category | Globrixa', description: `Wholesale categories on Globrixa: ${live.map((c) => c.name).join(', ')}.`, body });
}

function policiesPage(template) {
  const sections = POLICY_TABS.map((t) => {
    const c = POLICY_CONTENT[t.key];
    if (!c) return '';
    return `<section id="${esc(t.key)}"><h2>${esc(c.title)}</h2>${(c.lead || []).map((l) => `<p>${esc(policyText(l))}</p>`).join('')}${(c.items || []).map((it) => `<h3>${esc(it.q)}</h3>${(it.a || []).map((a) => `<p>${esc(policyText(a))}</p>`).join('')}`).join('')}</section>`;
  }).join('\n  ');
  const faq = POLICY_CONTENT.faqs;
  const jsonLd = faq?.items?.length ? [{
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faq.items.map((it) => ({ '@type': 'Question', name: it.q, acceptedAnswer: { '@type': 'Answer', text: (it.a || []).map(policyText).join(' ') } })),
  }] : [];
  return page(template, { path: '/policies', title: 'Policies, Shipping & FAQs | Globrixa', description: 'Globrixa’s terms, shipping information, privacy notice and answers to common wholesale sourcing questions.', jsonLd, body: `<main><h1>Policies &amp; help</h1>\n  ${sections}</main>` });
}

function simplePage(template, p, title, description, text) {
  return page(template, { path: p, title, description, body: `<main><h1>${esc(title.replace(/ \| Globrixa$/, ''))}</h1>${paras(text)}</main>` });
}

// The shared app shell (also served for dashboards and unknown addresses): company facts only, no canonical.
function shell(template, catalog, products) {
  const counts = new Map(); products.forEach((p) => counts.set(p.category_name, (counts.get(p.category_name) || 0) + 1));
  const live = catalog.filter((c) => counts.get(c.name));
  const body = `
<main>
  <h1>Globrixa — India's B2B Wholesale Marketplace</h1>
  <p>${esc(ORG.summary)}</p>
  <h2>Categories</h2>
  <ul>${live.map((c) => `<li><a href="${esc(categoryHref(c.name))}">${esc(c.name)}</a></li>`).join('')}</ul>
  <p><a href="/products">Browse all ${products.length} wholesale products</a></p>
</main>`;
  const org = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: ORG.name,
    url: `${SITE}/`,
    logo: `${SITE}/logo.png`,
    description: ORG.summary,
    email: ORG.email,
    telephone: ORG.phones[0],
    address: { '@type': 'PostalAddress', streetAddress: 'OFF. NO 301, PLOT NO6, III/F, Anupam Plaza 1, Ghazipur Road, Ghazipur', addressLocality: 'New Delhi', postalCode: '110096', addressCountry: 'IN' },
    sameAs: ORG.socials,
  };
  return page(template, { path: '/', jsonLd: [org], body, canonical: false });
}

function llmsTxt(products, catalog) {
  const groups = groupByCategory(products, catalog);
  return `# Globrixa

> ${ORG.summary}

Globrixa (${SITE}) is based in New Delhi, India. Products are listed by verified Indian makers and suppliers; buyers create a free account and request quotes. Pricing is given per quote, not shown publicly.

## Key pages
- [Home](${SITE}/): what Globrixa is and its categories
- [All products](${SITE}/products): every live wholesale listing, grouped by category
- [Categories](${SITE}/categories)
- [About us](${SITE}/about)
- [Policies, shipping and FAQs](${SITE}/policies): terms, shipping, privacy and common sourcing questions
- [Contact](${SITE}/contact): ${ORG.email}, ${ORG.phones.join(', ')}

## Categories
${groups.map(([cat, list]) => `- [${cat}](${SITE}${categoryHref(cat)}): ${list.length} products`).join('\n')}

## Optional
- [Full product list with details](${SITE}/llms-full.txt)
- [Sitemap](${SITE}/sitemap.xml)
`;
}

function llmsFull(products, catalog) {
  const groups = groupByCategory(products, catalog);
  return `${llmsTxt(products, catalog)}
## Products
${groups.map(([cat, list]) => `
### ${cat}
${list.map((p) => {
    const facts = productFacts(p).filter(([k]) => k !== 'Category').map(([k, v]) => `${k}: ${v}`).join('; ');
    return `- [${p.name}](${SITE}${productUrl(p)}) — ${clip(htmlToText(p.description), 220) || 'Wholesale listing'} (${facts})`;
  }).join('\n')}`).join('\n')}
`;
}

/* ── IndexNow: tell Bing & co. about new or changed addresses (live server only) ── */

async function indexNow(urls, statePath) {
  let state = {};
  try { state = JSON.parse(await fs.readFile(statePath, 'utf8')); } catch { /* first run */ }
  const changed = urls.filter(([u, stamp]) => state[u] !== stamp).map(([u]) => u);
  if (!changed.length) return 'IndexNow: nothing new';
  for (let i = 0; i < changed.length; i += 10000) {
    const res = await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ host: 'www.globrixa.com', key: INDEXNOW_KEY, keyLocation: `${SITE}/${INDEXNOW_KEY}.txt`, urlList: changed.slice(i, i + 10000) }),
      signal: AbortSignal.timeout(30000),
    });
    if (![200, 202].includes(res.status)) return `IndexNow: refused (${res.status}), will retry next build`;
  }
  await fs.writeFile(statePath, JSON.stringify(Object.fromEntries(urls)));
  return `IndexNow: sent ${changed.length} new/changed addresses`;
}

/* ── main ────────────────────────────────────────────────────────────────── */

export async function prerender({ dist, api, indexNowState }) {
  const started = Date.now();
  const template = await fs.readFile(path.join(dist, 'index.html'), 'utf8');
  const [products, categories] = await Promise.all([getJson(`${api}/api/products?full=1`), getJson(`${api}/api/products/categories`)]);
  const live = products.filter((p) => p && /^[A-Za-z0-9_-]{1,64}$/.test(String(p.id)) && p.name && (p.status === undefined || p.status === 'active'));
  const catalog = categories.filter((c) => c.in_catalog).sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || a.name.localeCompare(b.name));

  for (const p of live) await write(dist, productUrl(p), productPage(template, p));
  await write(dist, '/products', productsPage(template, live, catalog));
  await write(dist, '/categories', categoriesPage(template, live, catalog));
  await write(dist, '/policies', policiesPage(template));
  await write(dist, '/about', simplePage(template, '/about', 'About us | Globrixa',
    'Meet Globrixa: Indian design, a global outlook, and a considered approach to wholesale furniture and home accessories for independent retail businesses.',
    `${ORG.summary}\nGlobrixa works with skilled Indian makers across design and sampling, choosing materials, preparing and shaping, crafting and assembly, finishing, and final checks and packing.\nWhat we value: quality (skilled craftsmanship and refined details), sustainability (considered materials and thoughtful sourcing) and affordability (distinctive products at considered prices).`));
  await write(dist, '/contact', simplePage(template, '/contact', 'Contact Globrixa',
    'Get in touch with Globrixa for product, wholesale and customisation enquiries. Visit us in Ghazipur, New Delhi, call +91 8700076057 or email support@globrixa.com.',
    `For product, wholesale and customisation enquiries, email ${ORG.email} or call ${ORG.phones.join(' or ')}.\nOffice: ${ORG.address}.`));
  await fs.writeFile(path.join(dist, 'index.html'), shell(template, catalog, live));
  await fs.writeFile(path.join(dist, 'llms.txt'), llmsTxt(live, catalog));
  await fs.writeFile(path.join(dist, 'llms-full.txt'), llmsFull(live, catalog));
  await fs.writeFile(path.join(dist, `${INDEXNOW_KEY}.txt`), INDEXNOW_KEY);

  let note = 'IndexNow: skipped (not the live server)';
  if (indexNowState) {
    const urls = [
      [`${SITE}/`, String(live.length)], [`${SITE}/products`, String(live.length)], [`${SITE}/categories`, String(catalog.length)],
      [`${SITE}/policies`, '1'], [`${SITE}/about`, '1'], [`${SITE}/contact`, '1'],
      ...live.map((p) => [`${SITE}${productUrl(p)}`, String(p.updated_at || p.created_at || '')]),
    ];
    note = await indexNow(urls, indexNowState).catch((e) => `IndexNow: failed (${e.message})`);
  }
  return `prerender: ${live.length} products + 6 pages + llms.txt in ${((Date.now() - started) / 1000).toFixed(1)}s. ${note}`;
}

// CLI: node scripts/prerender.mjs <distDir> <apiUrl> [indexNowStateFile]
if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('prerender.mjs')) {
  const [dist = 'dist', api = 'https://api.globrixa.com', state] = process.argv.slice(2);
  prerender({ dist, api, indexNowState: state }).then(console.log, (e) => { console.error('prerender failed:', e.message); process.exitCode = 1; });
}
