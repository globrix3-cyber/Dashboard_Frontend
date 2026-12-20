import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { api } from '../services/api';
import { countryLabel } from '../utils/activityFormat';

// Admin → Website traffic: anonymous visits from everyone (guests and signed-in), counted by
// Globrixa itself (backend utils/traffic.js). Admin pages are not counted.

const C = {
  ink: '#5B4632', inkSoft: '#2B2016', muted: '#79634E', border: '#E3D5C1',
  cream: '#F5F0E7', paper: '#FDF9F1', bar: '#8A6A4C', barSoft: '#D9C6AE',
};
const serif = "'Canela', 'Cormorant Garamond', Georgia, serif";
const card = { background: C.paper, border: `1.5px solid ${C.border}`, borderRadius: 8, padding: '18px 20px' };
const label = { fontSize: 10, fontWeight: 700, color: C.muted, textTransform: 'uppercase', letterSpacing: '.07em' };
const RANGES = [7, 30, 90];
const n = v => Number(v || 0).toLocaleString('en-IN');
const shortDay = d => new Date(`${d}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

const PAGE_NAMES = {
  '/': 'Homepage', '/products': 'All products', '/products/:id': 'Product pages', '/categories': 'Categories',
  '/about': 'About us', '/contact': 'Contact us', '/blog': 'Blog', '/policies': 'Policies',
};

function Stat({ title, visitors, views }) {
  return (
    <div style={card}>
      <div style={label}>{title}</div>
      <div style={{ fontFamily: serif, fontWeight: 300, fontSize: 34, color: C.inkSoft, marginTop: 6, lineHeight: 1 }}>{n(visitors)}</div>
      <div style={{ fontSize: 12, color: C.muted, marginTop: 6 }}>visitors · {n(views)} page views</div>
    </div>
  );
}

// Daily visitors as simple bars; hover/focus shows the exact numbers.
function DailyChart({ daily }) {
  const max = Math.max(1, ...daily.map(d => d.visitors));
  const every = daily.length > 31 ? 14 : daily.length > 7 ? 5 : 1;
  return (
    <div style={card}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10, marginBottom: 14 }}>
        <h2 style={{ margin: 0, fontFamily: serif, fontWeight: 300, fontSize: 20, color: C.inkSoft }}>Visitors per day</h2>
        <span style={{ fontSize: 11, color: C.muted }}>Busiest day: {n(max)} visitors</span>
      </div>
      <div role="img" aria-label={`Visitors per day, highest ${max}`} style={{ display: 'flex', alignItems: 'flex-end', gap: daily.length > 31 ? 2 : 4, height: 160 }}>
        {daily.map(d => (
          <div key={d.day} title={`${shortDay(d.day)}: ${d.visitors} visitors, ${d.views} page views`}
            style={{ flex: 1, minWidth: 0, height: `${Math.max(d.visitors ? 3 : 1, (d.visitors / max) * 100)}%`, background: d.visitors ? C.bar : C.barSoft, borderRadius: '3px 3px 0 0' }} />
        ))}
      </div>
      <div style={{ display: 'flex', gap: daily.length > 31 ? 2 : 4, marginTop: 6 }}>
        {daily.map((d, i) => (
          <div key={d.day} style={{ flex: 1, minWidth: 0, fontSize: 10, color: C.muted, whiteSpace: 'nowrap', overflow: 'visible' }}>
            {i % every === 0 ? shortDay(d.day) : ''}
          </div>
        ))}
      </div>
    </div>
  );
}

function TopList({ title, rows, render, unit = 'visitors', empty = 'Nothing yet' }) {
  const max = Math.max(1, ...rows.map(r => r.count));
  return (
    <div style={card}>
      <h2 style={{ margin: '0 0 12px', fontFamily: serif, fontWeight: 300, fontSize: 18, color: C.inkSoft }}>{title}</h2>
      {rows.length === 0 ? <div style={{ fontSize: 12, color: C.muted }}>{empty}</div> : (
        <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
          {rows.map(r => (
            <li key={r.key}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: 12, color: C.inkSoft }}>
                <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{render ? render(r) : r.key}</span>
                <span style={{ color: C.muted, whiteSpace: 'nowrap' }}>{n(r.count)} {r.count === 1 ? unit.replace(/s$/, '') : unit}</span>
              </div>
              <div style={{ height: 4, background: C.cream, borderRadius: 4, marginTop: 4 }}>
                <div style={{ width: `${(r.count / max) * 100}%`, height: '100%', background: C.bar, borderRadius: 4 }} />
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

export default function AdminTrafficPage() {
  const [days, setDays]       = useState(30);
  const [data, setData]       = useState(null);
  const [error, setError]     = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    api.admin.getTraffic(days)
      .then(d => { if (alive) { setData(d); setError(null); } })
      .catch(err => { if (alive) setError(err.message); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [days]);

  const pickRange = r => { if (r !== days) { setLoading(true); setDays(r); } };
  const t = data?.totals;

  return (
    <div style={{ fontFamily: "'DM Sans', system-ui, sans-serif", color: C.inkSoft }}>
      <Link to="/admin-dashboard" style={{ fontSize: 13, color: C.ink, textDecoration: 'none' }}>← Back to Overview</Link>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16, flexWrap: 'wrap', margin: '14px 0 22px' }}>
        <div>
          <h1 style={{ margin: 0, fontFamily: serif, fontWeight: 300, fontSize: 30, color: C.ink }}>Website traffic</h1>
          <p style={{ margin: '6px 0 0', fontSize: 13, color: C.muted }}>
            Everyone who visits globrixa.com, guests included. Counted anonymously; admin pages are left out.
            {data?.since ? ` Counting since ${new Date(`${data.since}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}.` : ''}
          </p>
        </div>
        <div role="group" aria-label="Date range" style={{ display: 'flex', gap: 6 }}>
          {RANGES.map(r => (
            <button key={r} type="button" onClick={() => pickRange(r)} aria-pressed={days === r}
              style={{ padding: '8px 14px', borderRadius: 3, fontSize: 12, fontWeight: 600, cursor: 'pointer', border: `1.5px solid ${days === r ? C.ink : C.border}`, background: days === r ? C.ink : C.paper, color: days === r ? '#FDF9F1' : C.ink }}>
              Last {r} days
            </button>
          ))}
        </div>
      </div>

      {error ? (
        <div style={{ ...card, color: '#B42318' }}>Could not load traffic: {error}</div>
      ) : !data ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: 60 }}><Loader2 size={22} style={{ animation: 'spin .7s linear infinite' }} /></div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, opacity: loading ? 0.6 : 1, transition: 'opacity .2s' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16 }}>
            <Stat title="Today" visitors={t.today.visitors} views={t.today.views} />
            <Stat title="Last 7 days" visitors={t.week.visitors} views={t.week.views} />
            <Stat title={`Last ${t.range.days} days`} visitors={t.range.visitors} views={t.range.views} />
          </div>
          <DailyChart daily={data.daily} />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 16 }}>
            <TopList title="Countries" rows={data.countries} render={r => (r.key === '??' ? 'Unknown' : countryLabel(r.key))} />
            <TopList title="Where visitors came from" rows={data.sources} />
            <TopList title="Devices" rows={data.devices} />
            <TopList title="Most opened pages" rows={data.pages} unit="views" render={r => PAGE_NAMES[r.key] || r.key} />
            <TopList title="Most viewed products" rows={data.products} unit="views"
              render={r => <Link to={`/products/${r.key}`} target="_blank" rel="noopener noreferrer" style={{ color: C.inkSoft }}>{r.name}</Link>} />
          </div>
          <p style={{ fontSize: 11, color: C.muted, margin: 0 }}>
            A visitor is one browser on one device; the same person on phone and laptop counts twice. Ad blockers can hide some visits.
            For deeper reports (cities, time on site, age where available) use Google Analytics.
          </p>
        </div>
      )}
      <style>{'@keyframes spin { to { transform: rotate(360deg); } }'}</style>
    </div>
  );
}
