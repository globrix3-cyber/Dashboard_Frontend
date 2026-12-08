import { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { ArrowLeft, Download, Upload, FileSpreadsheet, Loader2, CheckCircle2, AlertCircle, AlertTriangle, MinusCircle } from 'lucide-react';
import { api } from '../services/api';
import { downloadTemplate, readProductsFile } from '../utils/bulkSheet';

const C = {
  accent: '#C8792C', accentLt: '#FDF9F1', ink: '#5B4632', inkSoft: '#2B2016',
  muted: '#79634E', border: '#E3D5C1', cream: '#F5F0E7', paper: '#FDF9F1',
  green: '#1A7A4A', greenLt: '#EAF5EF', red: '#B42318', redLt: '#FEF2F2', amber: '#8A5A00', amberLt: '#FFF6E0',
};
const serif = "'Canela', 'Cormorant Garamond', Georgia, serif";
const BATCH = 3; // rows per save request: copying photo links takes a few seconds each

const btn = (primary, disabled) => ({
  display: 'inline-flex', alignItems: 'center', gap: 8, padding: '11px 20px', borderRadius: 3,
  border: primary ? 'none' : `1.5px solid ${C.border}`, background: primary ? C.accent : C.paper,
  color: C.inkSoft, fontFamily: "'DM Sans', sans-serif", fontWeight: 700, fontSize: 13,
  cursor: disabled ? 'not-allowed' : 'pointer', opacity: disabled ? 0.55 : 1,
});

function Step({ n, title, children }) {
  return (
    <div style={{ display: 'flex', gap: 14, padding: '18px 20px', background: C.paper, border: `1.5px solid ${C.border}`, borderRadius: 6 }}>
      <div style={{ width: 28, height: 28, borderRadius: '50%', background: C.accent, color: C.inkSoft, fontWeight: 700, fontSize: 13, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{n}</div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 700, fontSize: 14, color: C.inkSoft, marginBottom: 6 }}>{title}</div>
        {children}
      </div>
    </div>
  );
}

function Pill({ kind, children }) {
  const map = { ok: [C.greenLt, C.green], error: [C.redLt, C.red], warn: [C.amberLt, C.amber], skip: [C.cream, C.muted] };
  const [bg, color] = map[kind];
  return <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 12px', borderRadius: 100, background: bg, color, fontSize: 12, fontWeight: 700 }}>{children}</span>;
}

// Row state after the check and (later) the save.
function rowState(r, saved) {
  if (saved?.ok) return 'saved';
  if (saved && !saved.ok) return saved.skipped ? 'skip' : 'failed';
  if (r.skip) return 'skip';
  if (r.errors.length) return 'error';
  return 'ready';
}

export default function BulkUploadProducts() {
  const navigate = useNavigate();
  const fileInput = useRef(null);
  const cancelled = useRef(false);

  const [categories, setCategories] = useState([]);
  const [catError, setCatError]     = useState(null);
  const [busy, setBusy]             = useState(null);     // 'template' | 'reading' | 'importing'
  const [fileName, setFileName]     = useState('');
  const [checked, setChecked]       = useState(null);     // rows from the server check
  const [saved, setSaved]           = useState({});       // row number -> save result
  const [progress, setProgress]     = useState(null);     // { done, total }
  const [onlyProblems, setOnlyProblems] = useState(false);

  useEffect(() => {
    cancelled.current = false; // StrictMode re-mounts: the cleanup below must not stick
    api.getCategories().then(c => setCategories(Array.isArray(c) ? c : [])).catch(err => setCatError(err.message));
    return () => { cancelled.current = true; };
  }, []);

  // Leaving mid-import would stop it halfway; warn first.
  useEffect(() => {
    if (busy !== 'importing') return undefined;
    const warn = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [busy]);

  const handleTemplate = async () => {
    if (!categories.length) { toast.error(catError || 'Categories are still loading, try again in a moment'); return; }
    setBusy('template');
    try { await downloadTemplate(categories); }
    catch (err) { toast.error(`Could not create the template: ${err.message}`); }
    finally { setBusy(null); }
  };

  const handleFile = async (file) => {
    if (!file) return;
    setBusy('reading'); setChecked(null); setSaved({}); setProgress(null); setFileName(file.name);
    try {
      const rows = await readProductsFile(file);
      const result = await api.bulkProducts({ rows, dryRun: true });
      setChecked((result.rows || []).map(r => ({ ...r, source: rows.find(x => x.row === r.row) })));
    } catch (err) {
      toast.error(err.message);
      setFileName('');
    } finally {
      setBusy(null);
      if (fileInput.current) fileInput.current.value = '';
    }
  };

  const ready = useMemo(() => (checked || []).filter(r => rowState(r, saved[r.row]) === 'ready'), [checked, saved]);
  const counts = useMemo(() => {
    const c = { ready: 0, error: 0, skip: 0, saved: 0, failed: 0 };
    for (const r of checked || []) c[rowState(r, saved[r.row])]++;
    return c;
  }, [checked, saved]);

  const handleImport = async () => {
    const todo = ready.map(r => r.source);
    if (!todo.length) return;
    setBusy('importing');
    setProgress({ done: 0, total: todo.length });
    let ok = 0;
    for (let i = 0; i < todo.length && !cancelled.current; i += BATCH) {
      const batch = todo.slice(i, i + BATCH);
      let results;
      try {
        results = (await api.bulkProducts({ rows: batch, dryRun: false })).rows || [];
      } catch (err) {
        // Unknown outcome (e.g. connection dropped): uploading the same file again skips what was saved.
        results = batch.map(r => ({ row: r.row, ok: false, errors: [`${err.message} — upload the same file again to retry; saved rows are skipped`] }));
      }
      ok += results.filter(r => r.ok).length;
      if (cancelled.current) break;
      setSaved(s => ({ ...s, ...Object.fromEntries(results.map(r => [r.row, r])) }));
      setProgress({ done: Math.min(i + BATCH, todo.length), total: todo.length });
    }
    if (cancelled.current) return;
    setBusy(null);
    if (ok === todo.length) toast.success(`${ok} product${ok === 1 ? '' : 's'} added to your catalog`);
    else toast.warn(`${ok} of ${todo.length} products saved — see the rows marked "Not saved"`);
  };

  const reset = () => { setChecked(null); setSaved({}); setProgress(null); setFileName(''); setOnlyProblems(false); };

  const shown = (checked || []).filter(r => !onlyProblems || ['error', 'failed'].includes(rowState(r, saved[r.row])));
  const done = progress && progress.done === progress.total && busy !== 'importing';

  return (
    <div style={{ fontFamily: "'DM Sans', system-ui, sans-serif", display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ paddingBottom: 18, borderBottom: `1px solid ${C.border}` }}>
        <button onClick={() => navigate('/supplier-dashboard/catalog')} disabled={busy === 'importing'}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 6, border: 'none', background: 'none', color: C.muted, fontSize: 13, cursor: 'pointer', padding: 0, marginBottom: 10 }}>
          <ArrowLeft size={14} /> My Catalog
        </button>
        <h1 style={{ fontFamily: serif, fontSize: 27, fontWeight: 300, color: C.ink, margin: 0, letterSpacing: '-0.4px' }}>Bulk upload products</h1>
        <p style={{ fontSize: 13, color: C.muted, marginTop: 6 }}>List many products at once by filling in an Excel sheet. Nothing is saved until you check the preview and press Import.</p>
      </div>

      {!checked && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <Step n={1} title="Download the Excel template">
            <p style={{ fontSize: 13, color: C.muted, margin: '0 0 12px' }}>It has drop-down lists for category, unit and status, and a "How to fill" sheet with an example.</p>
            <button style={btn(false, busy === 'template')} onClick={handleTemplate} disabled={busy === 'template'}>
              {busy === 'template' ? <Loader2 size={15} style={{ animation: 'spin 0.8s linear infinite' }} /> : <Download size={15} />} Download template
            </button>
            {catError && <p style={{ color: C.red, fontSize: 12, marginTop: 8 }}>Could not load categories: {catError}</p>}
          </Step>
          <Step n={2} title="Fill one product per row">
            <ul style={{ fontSize: 13, color: C.muted, margin: 0, paddingLeft: 18, lineHeight: 1.7 }}>
              <li>Required: product name, category, description, price and minimum order quantity.</li>
              <li>Description: Alt+Enter for a new line; start a line with "- " for a bullet point. Bold text in the cell stays bold.</li>
              <li>Photos: paste public links (Google Drive set to "Anyone with the link", Dropbox or your website), separated by commas. Products without photos are saved as Draft — add photos later with Edit.</li>
              <li>Up to 1,000 products per file. Google Sheets users: File → Download → Microsoft Excel (.xlsx).</li>
            </ul>
          </Step>
          <Step n={3} title="Upload the filled file">
            <label
              onDragOver={e => e.preventDefault()}
              onDrop={e => { e.preventDefault(); if (!busy) handleFile(e.dataTransfer.files?.[0]); }}
              style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, padding: '28px 16px', border: `1.5px dashed ${C.accent}`, borderRadius: 6, background: C.accentLt, cursor: busy ? 'wait' : 'pointer', textAlign: 'center' }}>
              {busy === 'reading'
                ? <><Loader2 size={24} color={C.accent} style={{ animation: 'spin 0.8s linear infinite' }} /><span style={{ fontSize: 13, color: C.ink }}>Checking {fileName}…</span></>
                : <><Upload size={24} color={C.accent} /><span style={{ fontSize: 13, color: C.ink, fontWeight: 600 }}>Choose the Excel file or drop it here</span><span style={{ fontSize: 12, color: C.muted }}>.xlsx only</span></>}
              <input ref={fileInput} type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden disabled={!!busy}
                onChange={e => handleFile(e.target.files?.[0])} />
            </label>
          </Step>
        </div>
      )}

      {checked && (
        <>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', padding: '14px 18px', background: C.paper, border: `1.5px solid ${C.border}`, borderRadius: 6 }}>
            <FileSpreadsheet size={18} color={C.accent} />
            <span style={{ fontSize: 13, fontWeight: 600, color: C.inkSoft, marginRight: 6 }}>{fileName}</span>
            {counts.saved > 0 && <Pill kind="ok"><CheckCircle2 size={13} /> {counts.saved} saved</Pill>}
            {counts.ready > 0 && <Pill kind="ok"><CheckCircle2 size={13} /> {counts.ready} ready</Pill>}
            {counts.error + counts.failed > 0 && <Pill kind="error"><AlertCircle size={13} /> {counts.error + counts.failed} need fixing</Pill>}
            {counts.skip > 0 && <Pill kind="skip"><MinusCircle size={13} /> {counts.skip} already listed</Pill>}
            <div style={{ marginLeft: 'auto', display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {done ? (
                <button style={btn(true)} onClick={() => navigate('/supplier-dashboard/catalog')}>Go to My Catalog</button>
              ) : (
                <button style={btn(true, !ready.length || !!busy)} disabled={!ready.length || !!busy} onClick={handleImport}>
                  {busy === 'importing'
                    ? <><Loader2 size={15} style={{ animation: 'spin 0.8s linear infinite' }} /> Saving {progress?.done ?? 0} of {progress?.total}…</>
                    : <><Upload size={15} /> Import {ready.length} product{ready.length === 1 ? '' : 's'}</>}
                </button>
              )}
              <button style={btn(false, !!busy)} disabled={!!busy} onClick={reset}>Upload another file</button>
            </div>
          </div>

          {busy === 'importing' && progress && (
            <div style={{ height: 6, background: C.cream, borderRadius: 3, overflow: 'hidden' }}>
              <div style={{ height: '100%', width: `${Math.round((progress.done / progress.total) * 100)}%`, background: C.accent, transition: 'width 0.3s' }} />
            </div>
          )}
          {counts.error > 0 && !done && (
            <p style={{ fontSize: 13, color: C.muted, margin: 0 }}>
              Rows that need fixing are not imported. Import the ready rows now and fix the rest in Excel later — uploading the same file again skips products already listed.
            </p>
          )}

          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13, color: C.ink, cursor: 'pointer' }}>
            <input type="checkbox" checked={onlyProblems} onChange={e => setOnlyProblems(e.target.checked)} /> Show only rows that need fixing
          </label>

          <div style={{ background: C.paper, border: `1.5px solid ${C.border}`, borderRadius: 6, overflowX: 'auto' }}>
            <table style={{ width: '100%', minWidth: 820, borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ background: C.cream }}>
                  {['Row', 'Product', 'Category', 'Price', 'MOQ', 'Photos', 'Status', 'Result'].map(h => (
                    <th key={h} style={{ textAlign: 'left', padding: '10px 12px', fontSize: 10, fontWeight: 700, color: C.muted, textTransform: 'uppercase', letterSpacing: '0.07em', borderBottom: `1px solid ${C.border}` }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {shown.map(r => {
                  const s = saved[r.row];
                  const state = rowState(r, s);
                  const p = r.product || {};
                  const messages = s?.errors?.length ? s.errors : r.skip ? [r.skip] : r.errors;
                  return (
                    <tr key={r.row} style={{ borderBottom: `1px solid ${C.border}`, verticalAlign: 'top', background: state === 'error' || state === 'failed' ? '#FFFBFA' : undefined }}>
                      <td style={{ padding: '10px 12px', color: C.muted }}>{r.row}</td>
                      <td style={{ padding: '10px 12px', color: C.inkSoft, fontWeight: 600, maxWidth: 260 }}>{p.name || <em style={{ color: C.muted }}>—</em>}</td>
                      <td style={{ padding: '10px 12px', color: C.ink }}>{p.category_name || r.source?.category || '—'}</td>
                      <td style={{ padding: '10px 12px', color: C.ink, whiteSpace: 'nowrap' }}>{Number.isFinite(p.base_price) ? `${p.currency} ${p.base_price}` : '—'}</td>
                      <td style={{ padding: '10px 12px', color: C.ink, whiteSpace: 'nowrap' }}>{Number.isFinite(p.min_order_quantity) && p.min_order_quantity > 0 ? `${p.min_order_quantity} ${p.moq_unit}` : '—'}</td>
                      <td style={{ padding: '10px 12px', color: C.ink }}>{p.image_links?.length || 0}</td>
                      <td style={{ padding: '10px 12px', color: C.ink, textTransform: 'capitalize' }}>{p.status || '—'}</td>
                      <td style={{ padding: '10px 12px', minWidth: 240 }}>
                        {state === 'saved' && <Pill kind="ok"><CheckCircle2 size={13} /> Saved</Pill>}
                        {state === 'ready' && <Pill kind="ok"><CheckCircle2 size={13} /> Ready</Pill>}
                        {state === 'skip' && <Pill kind="skip"><MinusCircle size={13} /> Already listed</Pill>}
                        {(state === 'error' || state === 'failed') && <Pill kind="error"><AlertCircle size={13} /> {state === 'failed' ? 'Not saved' : 'Fix in Excel'}</Pill>}
                        {(state === 'error' || state === 'failed') && (
                          <ul style={{ margin: '6px 0 0', paddingLeft: 16, color: C.red, fontSize: 12, lineHeight: 1.5 }}>
                            {messages.map(m => <li key={m}>{m}</li>)}
                          </ul>
                        )}
                        {(state === 'ready' || state === 'saved') && (s?.warnings || r.warnings || []).map(w => (
                          <div key={w} style={{ display: 'flex', gap: 6, marginTop: 6, color: C.amber, fontSize: 12 }}><AlertTriangle size={13} style={{ flexShrink: 0, marginTop: 2 }} /> {w}</div>
                        ))}
                      </td>
                    </tr>
                  );
                })}
                {!shown.length && (
                  <tr><td colSpan={8} style={{ padding: 24, textAlign: 'center', color: C.muted }}>No rows need fixing.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
