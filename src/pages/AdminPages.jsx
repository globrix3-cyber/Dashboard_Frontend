import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import { api } from '../services/api';
import { useFetchData } from '../hooks/useFetchData';
import { Spinner, EmptyState } from '../components/UI';
import {
  Users, Building2, ShoppingBag,
  ShieldCheck, Search, CheckCircle2, XCircle,
  Eye, Ban, ArrowLeft, TrendingUp, MapPin, Download,
  Package, DollarSign, Loader2, X, ClipboardList, Mail,
} from 'lucide-react';
import { formatDate } from '../utils/helpers';
import { toCsv, downloadCsv, todayStamp, csvDate } from '../utils/csv';
import { countryLabel, timeAgo, dateTime, EVENT_LABEL } from '../utils/activityFormat';

const C = {
  navy: '#5B4632', navyLt: '#F0DCC0',
  saffron: '#C8792C', saffronLt: '#FDF9F1',
  emerald: '#5B4632', emeraldLt: '#F0DCC0',
  gold: '#5B4632', goldLt: '#F0DCC0',
  red: '#B42318', redLt: '#FEF2F2',
  ink: '#5B4632', inkSoft: '#2B2016',
  muted: '#79634E', border: '#E3D5C1',
  borderSoft: '#E3D5C1', cream: '#F5F0E7',
};

/* ── Onboarding question label maps ────────────────────────────────────────── */
const BUYER_QLABELS = {
  business_type:    'What best describes your business?',
  years_in_business:'How long have you been in business?',
  sell_where:       'Where do you currently sell or operate?',
  team_size:        'How many people work at your company?',
  categories:       'Which categories are you looking to source?',
  order_frequency:  'How often do you plan to place wholesale orders?',
  budget:           "What's your typical monthly purchase budget?",
  priorities:       'What matters most when choosing a supplier?',
  heard_from:       'How did you hear about Globrixa?',
};
const SUPPLIER_QLABELS = {
  brand_category:   'What best describes what your business makes or sells?',
  years_in_business:'How long has your business been operating?',
  team_size:        'How many people work at your company?',
  production:       'Where are your products made?',
  current_channels: 'Where do you currently sell?',
  price_range:      "What's your typical wholesale price per unit?",
  moq:              "What's your typical minimum order quantity (MOQ)?",
  export_ready:     'Are you set up to export internationally?',
  heard_from:       'How did you hear about Globrixa?',
};

/* ── User Detail Slide-over ────────────────────────────────────────────────── */
const sectionTitle = { fontSize: 13, fontWeight: 700, color: C.ink, margin: '0 0 12px' };
const tile = { background: C.cream, borderRadius: 10, padding: '10px 14px' };
const tileLabel = { fontSize: 10, fontWeight: 700, color: C.muted, textTransform: 'uppercase', letterSpacing: '.07em', marginBottom: 3 };

// Activity block inside the user profile: last seen, country, device, what they viewed and did.
function UserActivity({ user }) {
  const a = user.activity;
  if (!a) return null;
  const s = a.summary || {};
  const c = a.counts || {};
  const isSupplier = user.role === 'supplier';
  const stats = isSupplier
    ? [['Products listed', c.products_listed], ['Live products', c.products_active], ['Quotes sent', c.quotes_sent], ['Messages sent', c.messages_sent]]
    : [['Products viewed', s.products_viewed], ['Wishlist', c.wishlist], ['Cart items', c.cart_items], ['RFQs posted', c.rfqs], ['Orders', c.orders], ['Samples', c.samples], ['Messages sent', c.messages_sent], ['Enquiries', c.enquiries]];

  return (
    <div style={{ marginBottom: 26 }}>
      <h3 style={sectionTitle}>Activity</h3>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 12 }}>
        {[
          ['Last active', s.last_active ? `${timeAgo(s.last_active)}` : 'Never', s.last_active ? dateTime(s.last_active) : null],
          ['Country', countryLabel(s.last_country || user.country), (s.countries || []).length > 1 ? `Also: ${s.countries.filter(x => x !== s.last_country).map(countryLabel).join(', ')}` : null],
          ['Logins (30 days)', String(s.logins_30d ?? 0), `${s.logins ?? 0} in total`],
          ['Days active (30 days)', String(s.active_days_30d ?? 0), null],
        ].map(([label, value, sub]) => (
          <div key={label} style={tile}>
            <div style={tileLabel}>{label}</div>
            <div style={{ fontSize: 13, fontWeight: 600, color: C.ink }}>{value}</div>
            {sub && <div style={{ fontSize: 11, color: C.muted, marginTop: 2 }}>{sub}</div>}
          </div>
        ))}
      </div>
      {s.last_device && (
        <div style={{ ...tile, marginBottom: 12 }}>
          <div style={tileLabel}>Device</div>
          <div style={{ fontSize: 13, fontWeight: 600, color: C.ink }}>{s.last_device}</div>
          {(s.devices || []).length > 1 && <div style={{ fontSize: 11, color: C.muted, marginTop: 2 }}>Also used: {s.devices.filter(d => d !== s.last_device).join(', ')}</div>}
        </div>
      )}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8, marginBottom: 18 }}>
        {stats.map(([label, n]) => (
          <div key={label} style={{ border: `1.5px solid ${C.borderSoft}`, borderRadius: 10, padding: '8px 10px', textAlign: 'center' }}>
            <div style={{ fontSize: 17, fontWeight: 700, color: C.ink }}>{n ?? 0}</div>
            <div style={{ fontSize: 10, color: C.muted, marginTop: 2, lineHeight: 1.3 }}>{label}</div>
          </div>
        ))}
      </div>

      {a.recent_views?.length > 0 && (
        <>
          <h3 style={sectionTitle}>Products viewed</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 18 }}>
            {a.recent_views.map(v => (
              <Link key={v.id} to={`/products/${v.id}`} target="_blank" rel="noopener noreferrer"
                style={{ display: 'flex', justifyContent: 'space-between', gap: 10, padding: '8px 12px', border: `1px solid ${C.borderSoft}`, borderRadius: 8, textDecoration: 'none', color: C.ink, fontSize: 12 }}>
                <span style={{ fontWeight: 600, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{v.name}</span>
                <span style={{ color: C.muted, whiteSpace: 'nowrap' }}>{v.times > 1 ? `${v.times}× · ` : ''}{timeAgo(v.last_viewed)}</span>
              </Link>
            ))}
          </div>
        </>
      )}

      <h3 style={sectionTitle}>Timeline</h3>
      {a.timeline?.length ? (
        <ol style={{ listStyle: 'none', margin: 0, padding: 0, borderLeft: `2px solid ${C.borderSoft}` }}>
          {a.timeline.map((t, i) => (
            <li key={i} style={{ position: 'relative', padding: '0 0 12px 16px' }}>
              <span style={{ position: 'absolute', left: -6, top: 4, width: 10, height: 10, borderRadius: 10, background: t.kind === 'product_view' ? C.borderSoft : C.navy }} />
              <div style={{ fontSize: 12, color: C.ink }}>
                <b>{EVENT_LABEL[t.kind] || t.kind}</b>{t.detail ? `: ${t.detail}` : ''}
              </div>
              <div style={{ fontSize: 11, color: C.muted, marginTop: 2 }}>
                {dateTime(t.at)}{t.country ? ` · ${countryLabel(t.country)}` : ''}{t.device ? ` · ${t.device}` : ''}
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <div style={{ fontSize: 12, color: C.muted }}>No activity recorded yet. Tracking started on 20 Dec 2026, so older visits aren’t shown.</div>
      )}
    </div>
  );
}

function UserDetailPanel({ userId, onClose }) {
  const [user,    setUser]    = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    api.admin.getUserDetail(userId)
      .then(d => { if (alive) { setUser(d); setLoading(false); } })
      .catch(err => { if (alive) { toast.error(err.message); setLoading(false); } });
    return () => { alive = false; };
  }, [userId]);

  const name   = user?.full_name || user?.email?.split('@')[0] || 'User';
  const status = user?.is_active === false ? 'suspended' : 'active';

  const qLabels = user?.onboarding_role === 'supplier' ? SUPPLIER_QLABELS : BUYER_QLABELS;
  const answers = user?.onboarding_answers || null;
  const qaEntries = answers
    ? Object.entries(answers).map(([key, val]) => ({
        q: qLabels[key] || key,
        a: Array.isArray(val) ? val.join(', ') : val,
      }))
    : [];

  return (
    <>
      {/* Backdrop */}
      <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(43,32,22,.45)', zIndex: 1200, backdropFilter: 'blur(2px)' }} />

      {/* Panel */}
      <div style={{
        position: 'fixed', top: 0, right: 0, bottom: 0, width: '100%', maxWidth: 500,
        background: '#FDF9F1', zIndex: 1300, overflowY: 'auto',
        boxShadow: '-8px 0 40px rgba(43,32,22,.18)',
        display: 'flex', flexDirection: 'column',
      }}>
        {/* Header */}
        <div style={{ padding: '20px 24px', borderBottom: `1.5px solid ${C.borderSoft}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: C.cream }}>
          <div style={{ fontSize: 15, fontWeight: 700, color: C.ink, fontFamily: "'DM Sans', sans-serif" }}>User Profile</div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 4, display: 'flex', color: C.muted }}>
            <X size={20} />
          </button>
        </div>

        {loading ? (
          <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Spinner /></div>
        ) : !user ? null : (
          <div style={{ padding: '24px', fontFamily: "'DM Sans', sans-serif" }}>
            {/* Avatar + name */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 22 }}>
              <div style={{ width: 52, height: 52, borderRadius: 14, flexShrink: 0, background: user.role === 'supplier' ? C.emerald : C.navy, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#FDF9F1', fontSize: 20, fontWeight: 300, fontFamily: "'Canela', 'Cormorant Garamond', Georgia, serif" }}>
                {name[0]?.toUpperCase()}
              </div>
              <div>
                <div style={{ fontSize: 16, fontWeight: 700, color: C.ink }}>{name}</div>
                <div style={{ fontSize: 12, color: C.muted, marginTop: 2 }}>{user.email}</div>
                <div style={{ marginTop: 5, display: 'flex', gap: 6, alignItems: 'center' }}>
                  <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 9px', borderRadius: 100, background: user.role === 'supplier' ? C.emeraldLt : C.navyLt, color: user.role === 'supplier' ? C.emerald : C.navy, textTransform: 'capitalize' }}>{user.role || '—'}</span>
                  <StatusBadge status={status} />
                </div>
              </div>
            </div>

            {/* Key info grid */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 24 }}>
              {[
                { label: 'Phone',   value: user.phone_number || '—' },
                { label: 'Company', value: user.company || '—'      },
                { label: 'City',    value: user.city    || '—'      },
                { label: 'Joined',  value: formatDate(user.created_at) },
              ].map(({ label, value }) => (
                <div key={label} style={{ background: C.cream, borderRadius: 10, padding: '10px 14px' }}>
                  <div style={{ fontSize: 10, fontWeight: 700, color: C.muted, textTransform: 'uppercase', letterSpacing: '.07em', marginBottom: 3 }}>{label}</div>
                  <div style={{ fontSize: 13, fontWeight: 600, color: C.ink }}>{value}</div>
                </div>
              ))}
            </div>

            <UserActivity user={user} />

            {/* Onboarding answers */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
              <ClipboardList size={15} color={C.navy} />
              <span style={{ fontSize: 13, fontWeight: 700, color: C.ink }}>Onboarding Quiz Answers</span>
            </div>

            {qaEntries.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '28px 0', color: C.muted, fontSize: 13 }}>
                This user skipped the onboarding quiz.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {qaEntries.map(({ q, a }, i) => (
                  <div key={i} style={{ border: `1.5px solid ${C.borderSoft}`, borderRadius: 12, padding: '12px 14px' }}>
                    <div style={{ fontSize: 11, color: C.muted, fontWeight: 600, marginBottom: 4 }}>Q{i + 1}. {q}</div>
                    <div style={{ fontSize: 13, color: C.ink, fontWeight: 600 }}>{a}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
}

/* ── Shared helpers ──────────────────────────────────────────────────────── */
function PageHeader({ title, subtitle, accentColor, onBack, action }) {
  return (
    <div style={{ marginBottom: 28 }}>
      {onBack && (
        <button onClick={onBack} style={{
          display: 'flex', alignItems: 'center', gap: 6, marginBottom: 16,
          fontSize: 13, fontWeight: 600, color: C.muted,
          background: 'none', border: 'none', cursor: 'pointer', padding: 0,
        }}>
          <ArrowLeft size={14} /> Back to Overview
        </button>
      )}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 14 }}>
        <div>
          <h1 style={{ fontFamily: "'Canela', 'Cormorant Garamond', Georgia, serif", fontSize: 27, fontWeight: 300, color: C.ink, margin: 0, letterSpacing: '-0.4px' }}>{title}</h1>
          {subtitle && <p style={{ fontSize: 13, color: C.muted, marginTop: 6 }}>{subtitle}</p>}
        </div>
        {action}
      </div>
      <div style={{ height: 1, marginTop: 16, background: '#E3D5C1' }} />
    </div>
  );
}

function SearchBar({ value, onChange, placeholder }) {
  return (
    <div style={{ position: 'relative', flex: 1, maxWidth: 360 }}>
      <Search size={14} color={C.muted} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
      <input value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}
        style={{
          width: '100%', paddingLeft: 36, paddingRight: 14, paddingTop: 10, paddingBottom: 10,
          borderRadius: 10, border: `1.5px solid ${C.borderSoft}`, background: '#FDF9F1',
          fontSize: 13, color: C.ink, fontFamily: "'DM Sans', sans-serif", outline: 'none',
          boxSizing: 'border-box', transition: 'border-color 0.15s',
        }}
        onFocus={e => { e.currentTarget.style.borderColor = C.navy; }}
        onBlur={e => { e.currentTarget.style.borderColor = C.borderSoft; }}
      />
    </div>
  );
}

function StatusBadge({ status }) {
  const map = {
    active:    { bg: C.emeraldLt, color: C.emerald },
    suspended: { bg: C.redLt,     color: C.red     },
    pending:   { bg: C.goldLt,    color: C.gold    },
    approved:  { bg: C.emeraldLt, color: C.emerald },
    verified:  { bg: C.emeraldLt, color: C.emerald },
    rejected:  { bg: C.redLt,     color: C.red     },
    inactive:  { bg: C.cream,     color: C.muted   },
    draft:     { bg: C.cream,     color: C.muted   },
  };
  const s = map[status] || { bg: C.cream, color: C.muted };
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 4,
      fontSize: 10, fontWeight: 700, padding: '3px 10px', borderRadius: 100,
      background: s.bg, color: s.color, textTransform: 'capitalize',
    }}>
      <span style={{ width: 5, height: 5, borderRadius: '50%', background: s.color }} />
      {status === 'verified' ? 'Verified' : status}
    </span>
  );
}

/* ══════════════════════ ADMIN USERS PAGE ═════════════════════════════════ */
export function AdminUsersPage() {
  const navigate = useNavigate();
  const [search,         setSearch]         = useState('');
  const [filter,         setFilter]         = useState('all');
  const [suspending,     setSuspending]     = useState(null);
  const [selectedUserId, setSelectedUserId] = useState(null);

  const [sortBy,         setSortBy]         = useState('active');

  const { data: users, loading, refetch } = useFetchData(() => api.admin.getUsers({ limit: 500 }));
  const list = Array.isArray(users) ? users : [];
  const weekAgo = Date.now() - 7 * 864e5;
  const activeWeek = list.filter(u => u.last_active && new Date(u.last_active).getTime() > weekAgo).length;
  const ts = v => (v ? new Date(v).getTime() : 0);

  const filtered = list.filter(u => {
    const name   = u.full_name || u.email || '';
    const co     = u.company   || '';
    const role   = u.role      || '';
    const status = u.is_active === false ? 'suspended' : 'active';
    const matchQ = !search ||
      name.toLowerCase().includes(search.toLowerCase()) ||
      u.email?.toLowerCase().includes(search.toLowerCase()) ||
      co.toLowerCase().includes(search.toLowerCase());
    const matchF = filter === 'all' || role === filter || status === filter
      || (filter === 'active this week' && ts(u.last_active) > weekAgo);
    return matchQ && matchF;
  }).sort((a, b) => (sortBy === 'active'
    ? ts(b.last_active) - ts(a.last_active) || ts(b.created_at) - ts(a.created_at)
    : sortBy === 'views' ? (b.views_30d || 0) - (a.views_30d || 0) || ts(b.last_active) - ts(a.last_active)
    : ts(b.created_at) - ts(a.created_at)));

  const handleExport = () => {
    if (!filtered.length) return;
    const csv = toCsv(filtered, [
      { header: 'Name',       value: u => u.full_name || '' },
      { header: 'Email',      value: u => u.email || '' },
      { header: 'Phone',      value: u => u.phone_number || '' },
      { header: 'Last active', value: u => csvDate(u.last_active) },
      { header: 'Country',    value: u => u.country || '' },
      { header: 'Product views (30 days)', value: u => u.views_30d || 0 },
      { header: 'Role',       value: u => u.role || '' },
      { header: 'Status',     value: u => (u.is_active === false ? 'suspended' : 'active') },
      { header: 'Company',    value: u => u.company || '' },
      { header: 'City',       value: u => u.city || '' },
      { header: 'Registered', value: u => csvDate(u.created_at) },
    ]);
    downloadCsv(`globrixa-users-${todayStamp()}.csv`, csv);
    toast.success(`Exported ${filtered.length} user${filtered.length === 1 ? '' : 's'}`);
  };

  const handleSuspend = async (id) => {
    setSuspending(id);
    try {
      const res = await api.admin.suspendUser(id);
      toast.success(res.message || 'User updated');
      refetch();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSuspending(null);
    }
  };

  return (
    <div style={{ fontFamily: "'DM Sans', system-ui, sans-serif" }}>
      <PageHeader
        title="User Management"
        subtitle={loading ? 'Loading…' : `${list.length} registered users · ${activeWeek} active in the last 7 days`}
        accentColor={C.navy}
        onBack={() => navigate('/admin-dashboard')}
        action={
          <button onClick={handleExport} disabled={loading || !filtered.length} title={filtered.length ? `Export ${filtered.length} users as CSV` : 'Nothing to export'} style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '10px 20px', borderRadius: 100, background: C.navy, color: '#FDF9F1', border: 'none', cursor: loading || !filtered.length ? 'not-allowed' : 'pointer', opacity: loading || !filtered.length ? 0.5 : 1, fontFamily: "'DM Sans', sans-serif", fontWeight: 700, fontSize: 13 }}>
            <Download size={13} /> Export
          </button>
        }
      />

      <div style={{ display: 'flex', gap: 10, marginBottom: 20, flexWrap: 'wrap' }}>
        <SearchBar value={search} onChange={setSearch} placeholder="Search users, email, company…" />
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {['all', 'buyer', 'supplier', 'active this week', 'active', 'suspended'].map(f => (
            <button key={f} onClick={() => setFilter(f)} style={{
              padding: '8px 15px', borderRadius: 3, fontSize: 12, fontWeight: 600, cursor: 'pointer',
              background: filter === f ? C.navy : '#FDF9F1',
              color: filter === f ? '#FDF9F1' : C.inkSoft,
              border: `1.5px solid ${filter === f ? C.navy : C.borderSoft}`,
              textTransform: 'capitalize', transition: 'all 0.15s',
            }}>{f}</button>
          ))}
        </div>
        <select value={sortBy} onChange={e => setSortBy(e.target.value)} aria-label="Sort users"
          style={{ padding: '8px 12px', borderRadius: 3, fontSize: 12, fontWeight: 600, border: `1.5px solid ${C.borderSoft}`, background: '#FDF9F1', color: C.inkSoft, cursor: 'pointer' }}>
          <option value="active">Sort: recently active</option>
          <option value="views">Sort: most product views (30 days)</option>
          <option value="joined">Sort: newest sign-ups</option>
        </select>
      </div>

      {loading ? <Spinner /> : filtered.length === 0 ? (
        <EmptyState icon={Users} title="No users found" desc={search ? 'Try a different search term' : 'No users registered yet'} />
      ) : (
        <div style={{ background: '#FDF9F1', borderRadius: 6, border: `1.5px solid ${C.borderSoft}`, overflowX: 'auto' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1.4fr 1.2fr 1.3fr 0.8fr 0.9fr auto', minWidth: 1020, padding: '11px 22px', borderBottom: `1px solid ${C.borderSoft}`, background: C.cream }}>
            {['User', 'Company', 'Phone', 'Last active', 'Role', 'Status', 'Actions'].map(h => (
              <span key={h} style={{ fontSize: 10, fontWeight: 700, color: C.muted, textTransform: 'uppercase', letterSpacing: '.07em' }}>{h}</span>
            ))}
          </div>
          {filtered.map(u => {
            const name   = u.full_name || u.email?.split('@')[0] || 'User';
            const status = u.is_active === false ? 'suspended' : 'active';
            const isSusp = status === 'suspended';
            return (
              <div key={u.id} style={{
                display: 'grid', gridTemplateColumns: '2fr 1.4fr 1.2fr 1.3fr 0.8fr 0.9fr auto', minWidth: 1020,
                padding: '15px 22px', borderBottom: `1px solid ${C.borderSoft}`,
                alignItems: 'center', gap: 10, transition: 'background 0.12s',
              }}
                onMouseEnter={e => { e.currentTarget.style.background = '#F5F0E7'; }}
                onMouseLeave={e => { e.currentTarget.style.background = '#FDF9F1'; }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div style={{ width: 34, height: 34, borderRadius: 10, flexShrink: 0, background: u.role === 'supplier' ? C.emerald : C.navy, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#FDF9F1', fontSize: 13, fontWeight: 300, fontFamily: "'Canela', 'Cormorant Garamond', Georgia, serif" }}>
                    {name[0]?.toUpperCase()}
                  </div>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 600, color: C.ink }}>{name}</div>
                    <div style={{ fontSize: 11, color: C.muted }}>{u.email}</div>
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: 13, color: C.ink, fontWeight: 500 }}>{u.company || '—'}</div>
                  {u.city && <div style={{ fontSize: 11, color: C.muted, display: 'flex', alignItems: 'center', gap: 3 }}><MapPin size={9} />{u.city}</div>}
                </div>
                <div style={{ fontSize: 12, color: u.phone_number ? C.inkSoft : C.muted, fontFamily: u.phone_number ? 'monospace' : "'DM Sans', sans-serif" }}>
                  {u.phone_number || '—'}
                </div>
                <div title={u.last_active ? dateTime(u.last_active) : 'No activity recorded'}>
                  <div style={{ fontSize: 12, color: u.last_active ? C.ink : C.muted, fontWeight: 500 }}>{timeAgo(u.last_active)}</div>
                  <div style={{ fontSize: 11, color: C.muted }}>{u.country ? countryLabel(u.country) : ''}{u.views_30d ? ` · ${u.views_30d} views` : ''}</div>
                </div>
                <span style={{ justifySelf: 'start', fontSize: 10, fontWeight: 700, padding: '3px 10px', borderRadius: 100, background: u.role === 'supplier' ? C.emeraldLt : C.navyLt, color: u.role === 'supplier' ? C.emerald : C.navy, textTransform: 'capitalize' }}>{u.role || '—'}</span>
                <StatusBadge status={status} />
                <div style={{ display: 'flex', gap: 6 }}>
                  <button title="View user" onClick={() => setSelectedUserId(u.id)} style={{ width: 30, height: 30, borderRadius: 8, border: `1px solid ${C.borderSoft}`, background: '#FDF9F1', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Eye size={13} color={C.navy} />
                  </button>
                  <button title={isSusp ? 'Reactivate' : 'Suspend'} disabled={suspending === u.id}
                    onClick={() => handleSuspend(u.id)}
                    style={{ width: 30, height: 30, borderRadius: 8, border: `1px solid ${C.borderSoft}`, background: '#FDF9F1', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: suspending === u.id ? 0.5 : 1 }}>
                    {suspending === u.id ? <Loader2 size={13} style={{ animation: 'spin 0.7s linear infinite' }} /> : <Ban size={13} color={isSusp ? C.emerald : C.red} />}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
      {selectedUserId && <UserDetailPanel userId={selectedUserId} onClose={() => setSelectedUserId(null)} />}
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}

/* ══════════════════════ ADMIN COMPANIES PAGE ════════════════════════════ */
export function AdminCompaniesPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');

  const { data: raw, loading } = useFetchData(() => api.admin.getCompanies({ limit: 100 }));
  const companies = Array.isArray(raw) ? raw : [];

  const filtered = companies.filter(c =>
    !search ||
    c.legal_name?.toLowerCase().includes(search.toLowerCase()) ||
    c.city?.toLowerCase().includes(search.toLowerCase())
  );

  const handleExport = () => {
    if (!filtered.length) return;
    const csv = toCsv(filtered, [
      { header: 'Company',             value: c => c.legal_name || '' },
      { header: 'Brand',               value: c => c.brand_name || '' },
      { header: 'Type',                value: c => [c.is_supplier && 'Supplier', c.is_buyer && 'Buyer'].filter(Boolean).join(' & ') },
      { header: 'Verification Status', value: c => c.verified_status || 'pending' },
      { header: 'City',                value: c => c.city || '' },
      { header: 'State',               value: c => c.state_province || '' },
      { header: 'Country',             value: c => c.country || '' },
      { header: 'Owner Email',         value: c => c.owner_email || '' },
      { header: 'Active Products',     value: c => c.product_count ?? '' },
      { header: 'Registered',          value: c => csvDate(c.created_at) },
    ]);
    downloadCsv(`globrixa-companies-${todayStamp()}.csv`, csv);
    toast.success(`Exported ${filtered.length} compan${filtered.length === 1 ? 'y' : 'ies'}`);
  };

  return (
    <div style={{ fontFamily: "'DM Sans', system-ui, sans-serif" }}>
      <PageHeader
        title="Company Directory"
        subtitle={loading ? 'Loading…' : `${companies.length} companies registered`}
        accentColor={C.emerald}
        onBack={() => navigate('/admin-dashboard')}
        action={
          <button onClick={handleExport} disabled={loading || !filtered.length} title={filtered.length ? `Export ${filtered.length} companies as CSV` : 'Nothing to export'} style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '10px 20px', borderRadius: 100, background: '#C8792C', color: '#2B2016', border: 'none', cursor: loading || !filtered.length ? 'not-allowed' : 'pointer', opacity: loading || !filtered.length ? 0.5 : 1, fontFamily: "'DM Sans', sans-serif", fontWeight: 700, fontSize: 13 }}>
            <Download size={13} /> Export
          </button>
        }
      />

      <div style={{ marginBottom: 20 }}>
        <SearchBar value={search} onChange={setSearch} placeholder="Search company name, city…" />
      </div>

      {loading ? <Spinner /> : filtered.length === 0 ? (
        <EmptyState icon={Building2} title="No companies found" desc={search ? 'Try a different search' : 'No companies registered yet'} />
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 16 }}>
          {filtered.map(co => (
            <div key={co.id} style={{ background: '#FDF9F1', borderRadius: 6, border: `1.5px solid ${C.borderSoft}`, overflow: 'hidden', transition: 'box-shadow 0.2s' }}
              onMouseEnter={e => { e.currentTarget.style.boxShadow = `0 6px 20px rgba(91,70,50,0.10)`; }}
              onMouseLeave={e => { e.currentTarget.style.boxShadow = 'none'; }}>
              <div style={{ padding: '18px 20px' }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 12 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div style={{ width: 38, height: 38, borderRadius: 10, background: C.navyLt, display: 'flex', alignItems: 'center', justifyContent: 'center', color: C.navy, fontSize: 15, fontWeight: 300, fontFamily: "'Canela', 'Cormorant Garamond', Georgia, serif" }}>
                      {co.legal_name?.[0] || '?'}
                    </div>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 14, color: C.ink }}>{co.legal_name}</div>
                      {co.city && <div style={{ fontSize: 11, color: C.muted, display: 'flex', alignItems: 'center', gap: 3, marginTop: 1 }}><MapPin size={9} />{co.city}</div>}
                    </div>
                  </div>
                  <StatusBadge status={co.verified_status || 'pending'} />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 14 }}>
                  {[
                    { label: 'Type',     value: co.is_supplier ? 'Supplier' : 'Buyer' },
                    { label: 'Products', value: co.product_count ?? '—' },
                  ].map(({ label, value }) => (
                    <div key={label} style={{ textAlign: 'center', background: C.cream, borderRadius: 8, padding: '7px 4px' }}>
                      <div style={{ fontSize: 14, fontWeight: 700, color: C.ink }}>{value}</div>
                      <div style={{ fontSize: 10, color: C.muted }}>{label}</div>
                    </div>
                  ))}
                </div>
                {co.verified_status !== 'verified' && (
                  <button onClick={() => toast.info('Use Verifications page to approve companies')}
                    style={{ width: '100%', padding: '8px 0', borderRadius: 9, border: 'none', background: C.emeraldLt, color: C.emerald, cursor: 'pointer', fontSize: 12, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}>
                    <CheckCircle2 size={12} /> Review Verification
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ══════════════════════ ADMIN VERIFICATIONS PAGE ════════════════════════ */
export function AdminVerificationsPage() {
  const navigate  = useNavigate();
  const [filter,   setFilter]   = useState('all');
  const [actingId, setActingId] = useState(null);

  const { data: raw, loading, refetch } = useFetchData(() => api.admin.getVerifications());
  const source = Array.isArray(raw) ? raw : [];

  const mapped = source.map(v => ({
    id:        v.id,
    company:   v.legal_name    || '—',
    gst:       v.gst_number    || '—',
    pan:       v.pan_number    || '—',
    owner:     v.owner_name    || v.owner_email || '—',
    city:      v.city,
    type:      v.is_supplier ? 'Supplier' : 'Buyer',
    submitted: v.created_at,
    status:    v.verified_status || 'pending',
  }));

  const filtered = filter === 'all' ? mapped : mapped.filter(v => {
    if (filter === 'pending')  return v.status === 'pending' || v.status === 'under_review';
    if (filter === 'approved') return v.status === 'verified' || v.status === 'approved';
    return v.status === filter;
  });

  const counts = {
    pending:  mapped.filter(v => v.status === 'pending' || v.status === 'under_review').length,
    approved: mapped.filter(v => v.status === 'verified' || v.status === 'approved').length,
    rejected: mapped.filter(v => v.status === 'rejected').length,
  };

  const handleAction = async (id, action) => {
    setActingId(id);
    try {
      await api.admin.verifyCompany(id, action === 'approve' ? 'verified' : 'rejected');
      toast.success(`Company ${action === 'approve' ? 'approved ✅' : 'rejected'}`);
      refetch();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setActingId(null);
    }
  };

  return (
    <div style={{ fontFamily: "'DM Sans', system-ui, sans-serif" }}>
      <PageHeader
        title="GST Verifications"
        subtitle="KYC queue — verify suppliers before marketplace access"
        accentColor={C.gold}
        onBack={() => navigate('/admin-dashboard')}
      />

      <div style={{ display: 'flex', gap: 10, marginBottom: 22, flexWrap: 'wrap' }}>
        {[
          { key: 'all',      label: 'All',      count: mapped.length,   color: C.navy,    bg: C.navyLt    },
          { key: 'pending',  label: 'Pending',  count: counts.pending,  color: C.gold,    bg: C.goldLt    },
          { key: 'approved', label: 'Approved', count: counts.approved, color: C.emerald, bg: C.emeraldLt },
          { key: 'rejected', label: 'Rejected', count: counts.rejected, color: C.red,     bg: C.redLt     },
        ].map(({ key, label, count, color, bg }) => (
          <button key={key} onClick={() => setFilter(key)} style={{
            display: 'flex', alignItems: 'center', gap: 8, padding: '9px 16px', borderRadius: 3,
            background: filter === key ? color : '#FDF9F1', color: filter === key ? '#FDF9F1' : C.inkSoft,
            border: `1.5px solid ${filter === key ? color : C.borderSoft}`,
            cursor: 'pointer', fontSize: 13, fontWeight: 600, transition: 'all 0.15s',
          }}>
            {label}
            <span style={{ padding: '1px 7px', borderRadius: 100, fontSize: 10, fontWeight: 700, background: filter === key ? 'rgba(253,249,241,0.25)' : bg, color: filter === key ? '#FDF9F1' : color }}>
              {count}
            </span>
          </button>
        ))}
      </div>

      {loading ? <Spinner /> : filtered.length === 0 ? (
        <EmptyState icon={ShieldCheck} title="No verifications found" desc={filter === 'pending' ? 'No pending KYC requests' : 'Nothing to show for this filter'} />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {filtered.map(v => {
            const isPending = v.status === 'pending' || v.status === 'under_review';
            return (
              <div key={v.id} style={{ background: '#FDF9F1', borderRadius: 6, border: `1.5px solid ${C.borderSoft}`, overflow: 'hidden' }}>
                <div style={{ padding: '20px 24px', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 20, alignItems: 'flex-start' }}>
                  <div style={{ flex: '1 1 260px', minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
                      <div style={{ width: 40, height: 40, borderRadius: 10, background: C.navyLt, color: C.navy, fontSize: 16, fontWeight: 300, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: "'Canela', 'Cormorant Garamond', Georgia, serif" }}>
                        {v.company[0]}
                      </div>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: 15, color: C.ink }}>{v.company}</div>
                        <div style={{ fontSize: 12, color: C.muted, display: 'flex', alignItems: 'center', gap: 3, marginTop: 2 }}>
                          {v.city && <><MapPin size={10} /> {v.city} ·</>} {v.type} · {v.owner}
                        </div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 18, marginBottom: 12 }}>
                      {[
                        { label: 'GST',       value: v.gst },
                        { label: 'PAN',       value: v.pan },
                        { label: 'Submitted', value: formatDate(v.submitted) },
                      ].map(({ label, value }) => (
                        <div key={label}>
                          <div style={{ fontSize: 10, color: C.muted, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.07em', marginBottom: 3 }}>{label}</div>
                          <div style={{ fontSize: 13, fontWeight: 600, color: C.ink, fontFamily: label !== 'Submitted' ? 'monospace' : "'DM Sans', sans-serif", background: label !== 'Submitted' ? C.cream : 'none', padding: label !== 'Submitted' ? '2px 7px' : '0', borderRadius: 6 }}>{value}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 10, marginLeft: 'auto' }}>
                    <StatusBadge status={v.status === 'verified' ? 'verified' : v.status} />
                    {isPending && (
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button disabled={actingId === v.id} onClick={() => handleAction(v.id, 'approve')}
                          style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', borderRadius: 3, background: '#C8792C', color: '#2B2016', border: 'none', cursor: 'pointer', fontSize: 12, fontWeight: 700, opacity: actingId === v.id ? 0.65 : 1 }}>
                          <CheckCircle2 size={13} /> {actingId === v.id ? '…' : 'Approve'}
                        </button>
                        <button disabled={actingId === v.id} onClick={() => handleAction(v.id, 'reject')}
                          style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', borderRadius: 3, background: C.redLt, color: C.red, border: `1.5px solid ${C.red}22`, cursor: 'pointer', fontSize: 12, fontWeight: 700, opacity: actingId === v.id ? 0.65 : 1 }}>
                          <XCircle size={13} /> {actingId === v.id ? '…' : 'Reject'}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}

/* ══════════════════════ ADMIN REPORTS PAGE ══════════════════════════════ */
export function AdminReportsPage() {
  const navigate = useNavigate();
  const { data: stats, loading } = useFetchData(() => api.admin.getStats());

  const kpis = stats ? [
    { label: 'Active Users',          value: stats.totalUsers     ?? '—', color: C.navy,    bg: C.navyLt,    icon: Users       },
    { label: 'Active Companies',     value: stats.totalCompanies ?? '—', color: C.emerald, bg: C.emeraldLt, icon: Building2   },
    { label: 'Products Listed',      value: stats.totalProducts  ?? '—', color: C.saffron, bg: C.saffronLt, icon: ShoppingBag },
    { label: 'Monthly Revenue',      value: stats.monthlyRevenue ?? '—', color: C.gold,    bg: C.goldLt,    icon: DollarSign  },
    { label: 'Active Orders',        value: stats.activeOrders   ?? '—', color: C.navy,    bg: C.navyLt,    icon: Package     },
    { label: 'Pending Verifications',value: stats.pendingKyc     ?? '—', color: C.gold,    bg: C.goldLt,    icon: ShieldCheck },
  ] : [];

  const handleDownload = () => {
    if (!kpis.length) return;
    const csv = toCsv(kpis, [
      { header: 'Metric', value: k => k.label },
      { header: 'Value',  value: k => k.value },
    ]);
    downloadCsv(`globrixa-platform-report-${todayStamp()}.csv`, csv);
    toast.success(`Exported ${kpis.length} metrics`);
  };

  return (
    <div style={{ fontFamily: "'DM Sans', system-ui, sans-serif" }}>
      <PageHeader
        title="Platform Reports"
        subtitle="Live platform metrics — Globrixa B2B Marketplace"
        accentColor={C.navy}
        onBack={() => navigate('/admin-dashboard')}
        action={
          <button onClick={handleDownload} disabled={loading || !kpis.length} title={kpis.length ? 'Download platform metrics as CSV' : 'Nothing to export'} style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '10px 20px', borderRadius: 100, background: C.navy, color: '#FDF9F1', border: 'none', cursor: loading || !kpis.length ? 'not-allowed' : 'pointer', opacity: loading || !kpis.length ? 0.5 : 1, fontFamily: "'DM Sans', sans-serif", fontWeight: 700, fontSize: 13 }}>
            <Download size={13} /> Download Report
          </button>
        }
      />

      {loading ? <Spinner /> : (
        <>
          {/* KPI grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16, marginBottom: 28 }}>
            {kpis.map(({ label, value, color, bg, icon: Icon }) => (
              <div key={label} style={{ background: '#FDF9F1', borderRadius: 6, padding: '22px 22px', border: `1.5px solid ${C.borderSoft}`, position: 'relative', overflow: 'hidden', boxShadow: '0 1px 4px rgba(43,32,22,0.04)' }}>
                <div style={{ width: 42, height: 42, borderRadius: 12, background: bg, display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 16, marginTop: 8 }}>
                  <Icon size={19} color={color} />
                </div>
                <div style={{ fontFamily: "'Canela', 'Cormorant Garamond', Georgia, serif", fontSize: 30, fontWeight: 300, color: C.ink, lineHeight: 1, marginBottom: 6, letterSpacing: '-0.5px' }}>
                  {value}
                </div>
                <div style={{ fontSize: 12, color: C.muted, fontWeight: 500 }}>{label}</div>
              </div>
            ))}
          </div>

        </>
      )}
    </div>
  );
}

/* ══════════════════════ ADMIN ENQUIRIES PAGE (Contact us form) ══════════ */
const ENQUIRY_STATUS = {
  new:     { label: 'New',     color: '#FDF9F1', bg: '#C8792C' },
  replied: { label: 'Replied', color: C.navy,    bg: C.navyLt  },
  closed:  { label: 'Closed',  color: C.muted,   bg: C.cream   },
};

export function AdminEnquiriesPage() {
  const navigate = useNavigate();
  const [filter, setFilter]     = useState('new');
  const [actingId, setActingId] = useState(null);
  const [search, setSearch]     = useState('');
  const { data: raw, loading, error, refetch } = useFetchData(() => api.admin.getEnquiries());
  const all = Array.isArray(raw) ? raw : [];

  const counts = { all: all.length, new: 0, replied: 0, closed: 0 };
  all.forEach(e => { counts[e.status] = (counts[e.status] || 0) + 1; });
  const q = search.trim().toLowerCase();
  const shown = all
    .filter(e => filter === 'all' || e.status === filter)
    .filter(e => !q || [e.first_name, e.company, e.email, e.phone, e.message].some(v => (v || '').toLowerCase().includes(q)));

  const setStatus = async (id, status) => {
    setActingId(id);
    try {
      await api.admin.updateEnquiry(id, status);
      toast.success(status === 'replied' ? 'Marked as replied' : status === 'closed' ? 'Enquiry closed' : 'Moved back to new');
      refetch();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setActingId(null);
    }
  };

  const handleExport = () => {
    const csv = toCsv(shown, [
      { header: 'Date',          value: e => csvDate(e.created_at) },
      { header: 'Name',          value: e => e.first_name },
      { header: 'Company',       value: e => e.company || '' },
      { header: 'Email',         value: e => e.email },
      { header: 'Phone',         value: e => e.phone || '' },
      { header: 'May we call',   value: e => (e.call_consent ? 'Yes' : 'No') },
      { header: 'Status',        value: e => e.status },
      { header: 'Message',       value: e => e.message },
    ]);
    downloadCsv(`globrixa-enquiries-${todayStamp()}.csv`, csv);
    toast.success(`Exported ${shown.length} enquiries`);
  };

  const smallBtn = { display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 14px', borderRadius: 3, fontSize: 12, fontWeight: 600, cursor: 'pointer', textDecoration: 'none', fontFamily: "'DM Sans', sans-serif", boxSizing: 'border-box' };

  return (
    <div style={{ fontFamily: "'DM Sans', system-ui, sans-serif" }}>
      <PageHeader
        title="Enquiries"
        subtitle="Messages sent through the Contact us page — newest first"
        onBack={() => navigate('/admin-dashboard')}
        action={
          <button className="gx-btn-gold" onClick={handleExport} disabled={loading || !shown.length}
            style={{ ...smallBtn, padding: '10px 18px', background: C.navy, color: '#FDF9F1', border: 'none', opacity: loading || !shown.length ? 0.5 : 1, cursor: loading || !shown.length ? 'not-allowed' : 'pointer' }}>
            <Download size={13} /> Export CSV
          </button>
        }
      />

      <div style={{ display: 'flex', gap: 10, marginBottom: 18, flexWrap: 'wrap', alignItems: 'center' }}>
        {[['new', 'New'], ['replied', 'Replied'], ['closed', 'Closed'], ['all', 'All']].map(([key, label]) => (
          <button key={key} className="gx-btn-gold" onClick={() => setFilter(key)} style={{
            display: 'flex', alignItems: 'center', gap: 8, padding: '9px 16px', borderRadius: 3,
            background: filter === key ? C.navy : '#FDF9F1', color: filter === key ? '#FDF9F1' : C.inkSoft,
            border: `1.5px solid ${filter === key ? C.navy : C.borderSoft}`, cursor: 'pointer', fontSize: 13, fontWeight: 600,
          }}>
            {label}
            <span style={{ padding: '1px 7px', borderRadius: 100, fontSize: 10, fontWeight: 700, background: filter === key ? 'rgba(253,249,241,0.25)' : C.navyLt, color: filter === key ? '#FDF9F1' : C.navy }}>
              {counts[key] || 0}
            </span>
          </button>
        ))}
        <SearchBar value={search} onChange={setSearch} placeholder="Search name, company, email, phone or message…" />
      </div>

      {loading ? <Spinner /> : error ? (
        <EmptyState icon={Mail} title="Could not load enquiries" desc={typeof error === 'string' ? error : 'Please refresh the page'} />
      ) : shown.length === 0 ? (
        <EmptyState icon={Mail} title="No enquiries here" desc={filter === 'new' ? 'You are all caught up — new Contact us messages will appear here.' : 'Nothing to show for this filter'} />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {shown.map(e => {
            const name = e.company ? `${e.first_name} · ${e.company}` : e.first_name;
            const st = ENQUIRY_STATUS[e.status] || ENQUIRY_STATUS.new;
            const busy = actingId === e.id;
            const replyHref = `mailto:${e.email}?subject=${encodeURIComponent('Re: your Globrixa enquiry')}&body=${encodeURIComponent(`Hi ${e.first_name},\n\n\n\n— Team Globrixa\n\n> ${e.message.replace(/\n/g, '\n> ')}`)}`;
            return (
              <article key={e.id} style={{ background: '#FDF9F1', borderRadius: 6, border: `1.5px solid ${e.status === 'new' ? '#C8792C55' : C.borderSoft}`, padding: '20px 24px' }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12, alignItems: 'flex-start' }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                      <span style={{ fontWeight: 700, fontSize: 15, color: C.ink }}>{name}</span>
                      <span style={{ fontSize: 10, fontWeight: 700, padding: '3px 10px', borderRadius: 100, background: st.bg, color: st.color }}>{st.label}</span>
                    </div>
                    <div style={{ fontSize: 13, color: C.muted, marginTop: 6, display: 'flex', flexWrap: 'wrap', gap: '4px 16px' }}>
                      <a href={`mailto:${e.email}`} style={{ color: C.navy }}>{e.email}</a>
                      {e.phone && <a href={`tel:${e.phone.replace(/[^+\d]/g, '')}`} style={{ color: C.navy }}>{e.phone}</a>}
                      <span>{e.call_consent ? 'OK to call' : 'Reply by email'}</span>
                    </div>
                  </div>
                  <div style={{ fontSize: 12, color: C.muted, whiteSpace: 'nowrap' }}>
                    {new Date(e.created_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })}
                  </div>
                </div>
                <p style={{ margin: '14px 0 16px', fontSize: 14, lineHeight: 1.6, color: C.inkSoft, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{e.message}</p>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <a className="gx-btn-gold" href={replyHref} style={{ ...smallBtn, background: C.navy, color: '#FDF9F1', border: `1.5px solid ${C.navy}` }}>
                    <Mail size={13} /> Reply by email
                  </a>
                  {e.status !== 'replied' && (
                    <button className="gx-btn-gold" disabled={busy} onClick={() => setStatus(e.id, 'replied')} style={{ ...smallBtn, background: '#FDF9F1', color: C.navy, border: `1.5px solid ${C.borderSoft}`, opacity: busy ? 0.6 : 1 }}>
                      <CheckCircle2 size={13} /> Mark replied
                    </button>
                  )}
                  {e.status !== 'closed' && (
                    <button className="gx-btn-gold" disabled={busy} onClick={() => setStatus(e.id, 'closed')} style={{ ...smallBtn, background: '#FDF9F1', color: C.navy, border: `1.5px solid ${C.borderSoft}`, opacity: busy ? 0.6 : 1 }}>
                      <X size={13} /> Close
                    </button>
                  )}
                  {e.status !== 'new' && (
                    <button className="gx-btn-gold" disabled={busy} onClick={() => setStatus(e.id, 'new')} style={{ ...smallBtn, background: '#FDF9F1', color: C.muted, border: `1.5px solid ${C.borderSoft}`, opacity: busy ? 0.6 : 1 }}>
                      Move to new
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

const AdminPages = { AdminUsersPage, AdminCompaniesPage, AdminVerificationsPage, AdminReportsPage, AdminEnquiriesPage };
export default AdminPages;
