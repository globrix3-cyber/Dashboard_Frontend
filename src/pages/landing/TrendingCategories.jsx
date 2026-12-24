import { Link } from 'react-router-dom';
import { useCategoryCounts, hasProducts } from './categoryLinks';

// "Trending Categories" from the client's reference site (globrixa-wholesale…chatgpt.site, Dec 2026):
// a full-width 4×2 grid of 3:4 portrait tiles (2 per row on phones) with an inset cream label that turns
// champagne on hover. Used on the homepage and, embedded, on the buyer's home after login.
const CATEGORIES = [
  { name: 'Console Tables',     img: 'category-console-tables',     alt: 'Black stone console table with white veining' },
  { name: 'Coffee Tables',      img: 'category-coffee-tables',      alt: 'Round coffee table with a light beige top and a sculpted wooden base' },
  { name: 'Side Tables',        img: 'category-side-tables',        alt: 'Wooden side table with a rounded stacked design' },
  { name: 'Bedside Tables',     img: 'category-bedside-tables',     alt: 'Fluted wooden bedside table with rounded corners and brass handles' },
  { name: 'Leather Furniture',  img: 'category-leather-furniture',  alt: 'Olive green quilted leather chair with slender brass-toned legs', fx: 'chair' },
  { name: 'Table Lamps',        img: 'category-table-lamps',        alt: 'Table lamp with a turned wooden base and a linen shade', fx: 'lamp', category: 'Table Lamps & Shades' },
  { name: 'Leather Bags',       img: 'category-leather-bags',       alt: 'Brown leather wristlet with a spotted centre panel', fx: 'chair', category: 'Genuine Leather Bags' },
  { name: 'Vegan Leather Bags', img: 'category-vegan-leather-bags', alt: 'Two-tone vegan leather crossbody bag with a gold clasp', fx: 'tan' },
];
const src = (img) => `/images/v5/${img}.webp`;

const CSS = `
.gx-tc{background:#EFE5D6;color:#5B4632;padding:58px 4.3% 65px;box-sizing:border-box;scroll-margin-top:90px}
.gx-tc--embedded{background:transparent;padding:0}
.gx-tc-head{display:flex;align-items:center;justify-content:space-between;gap:25px;margin-bottom:36px}
.gx-tc-head h2{margin:0;font-family:'Canela','Cormorant Garamond',Georgia,serif;font-weight:300;font-style:normal;font-synthesis:none;font-size:clamp(36px,4vw,62px);line-height:1.08;letter-spacing:-1px;color:#5B4632}
.gx-tc-all{display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;flex:none;width:176px;max-width:100%;height:44px;padding:0 16px;border-radius:3px;background:#5B4632;color:#FDF9F1;font:600 13px/1.4 'DM Sans',Arial,sans-serif;letter-spacing:.1px;text-decoration:none;transition:background .2s,color .2s}
.gx-tc-all:hover,.gx-tc-all:focus-visible{background:#F4D9A0;color:#5B4632}
.gx-tc-all:focus-visible{outline:2px solid #C8792C;outline-offset:4px}
.gx-tc-grid{--tc-bg:#FAF3E9;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:32px 24px;align-items:start}
.gx-tc-tile{display:block;position:relative;aspect-ratio:3/4;overflow:hidden;border-radius:18px;transform:translateZ(0);background:var(--tc-bg);text-decoration:none;min-width:0}
.gx-tc-photo{display:block;width:100%;height:100%;background:var(--tc-bg);isolation:isolate;transition:transform .45s ease}
.gx-tc-photo>img{display:block;width:100%;height:100%;object-fit:cover;mix-blend-mode:darken}
.gx-tc-photo--chair>img{filter:url(#gx-tc-studio)}
.gx-tc-photo--tan>img{filter:url(#gx-tc-tan)}
.gx-tc-photo--lamp{position:relative}
.gx-tc-photo--lamp>img{filter:url(#gx-tc-linen)}
.gx-tc-photo--lamp::after{content:"";position:absolute;inset:0;pointer-events:none;background:url("/images/v5/category-table-lamps.webp") center/cover no-repeat;clip-path:inset(4.3% 20.9% 56.55% 18.45% round 50% / 11% 11% 14% 14%)}
.gx-tc-label{position:absolute;left:12px;right:12px;bottom:12px;display:block;padding:12px 14px;border-radius:9px;box-shadow:0 2px 12px #2b201612;background:#FDF9F1;color:#5B4632;font-family:'Canela','Cormorant Garamond',Georgia,serif;font-weight:300;font-synthesis:none;font-size:clamp(20px,1.8vw,26px);line-height:1.2;letter-spacing:-.35px;overflow-wrap:anywhere;transition:background .2s}
.gx-tc-tile:hover>.gx-tc-photo{transform:scale(1.035)}
.gx-tc-tile:hover .gx-tc-label,.gx-tc-tile:focus-visible .gx-tc-label{background:#F4D9A0}
.gx-tc-tile:focus-visible{outline:2px solid #C8792C;outline-offset:6px}
@media(min-width:761px) and (max-width:1050px){.gx-tc-head h2{font-size:43px}.gx-tc-grid{gap:26px 24px}}
@media(max-width:760px){
  .gx-tc{padding:42px 5% 43px}.gx-tc--embedded{padding:0}
  .gx-tc-head{margin-bottom:28px;gap:15px}
  .gx-tc-head h2{font-size:clamp(32px,6vw,42px)}
  .gx-tc-grid{grid-template-columns:repeat(2,minmax(0,1fr));max-width:560px;margin-inline:auto;gap:22px 16px}
  .gx-tc-tile{border-radius:16px}
  .gx-tc-label{left:9px;right:9px;bottom:9px;padding:10px;border-radius:7px;font-size:18px}
}
@media(max-width:560px){.gx-tc-head{flex-wrap:wrap;gap:16px}}
@media(prefers-reduced-motion:reduce){.gx-tc-photo{transition:none}.gx-tc-tile:hover>.gx-tc-photo{transform:none}}
`;

// Lets the light studio backdrops of a few photos blend into the tile colour, keeping contact shadows.
const Filters = () => (
  <svg width="0" height="0" aria-hidden="true" focusable="false" style={{ position: 'absolute' }}>
    <defs>
      <filter id="gx-tc-studio" colorInterpolationFilters="sRGB"><feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 -4 0 0 3.31" /></filter>
      <filter id="gx-tc-linen" colorInterpolationFilters="sRGB"><feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 -10 0 0 8.8" /></filter>
      <filter id="gx-tc-tan" colorInterpolationFilters="sRGB"><feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 -5 0 0 3.38" /></filter>
    </defs>
  </svg>
);

export default function TrendingCategories({ title = 'Trending Categories', embedded = false }) {
  const counts = useCategoryCounts();
  const tiles = CATEGORIES.filter(c => hasProducts(counts, c.category || c.name));
  const headingId = embedded ? 'gx-tc-title-home' : 'gx-tc-title';
  return (
    <section id={embedded ? undefined : 'collections'} aria-labelledby={headingId} className={`gx-tc${embedded ? ' gx-tc--embedded' : ''}`}>
      <style>{CSS}</style>
      <Filters />
      <div className="gx-tc-head">
        <h2 id={headingId}>{title}</h2>
        <Link to="/products" className="gx-tc-all">VIEW ALL</Link>
      </div>
      <div className="gx-tc-grid">
        {tiles.map(c => (
          <Link key={c.name} className="gx-tc-tile" to={`/products?category=${encodeURIComponent(c.category || c.name)}`}>
            <span className={`gx-tc-photo${c.fx ? ` gx-tc-photo--${c.fx}` : ''}`}>
              <img src={src(c.img)} width="600" height="800" alt={c.alt} loading="lazy" decoding="async" />
            </span>
            <span className="gx-tc-label">{c.name}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
