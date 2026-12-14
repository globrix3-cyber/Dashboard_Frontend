import { useState, useEffect, useCallback } from 'react';
import { toast } from 'react-toastify';
import { Plus, Pencil, Trash2, ArrowUp, ArrowDown, Check, X, Loader2, Tags } from 'lucide-react';
import { api } from '../services/api';

const C = {
  ink: '#5B4632', inkSoft: '#2B2016', muted: '#79634E', border: '#E3D5C1',
  cream: '#F5F0E7', paper: '#FDF9F1', accent: '#C8792C', red: '#B42318', redLt: '#FEF2F2',
};
const serif = "'Canela', 'Cormorant Garamond', Georgia, serif";
const input = {
  flex: 1, minWidth: 0, padding: '10px 12px', borderRadius: 3, border: `1.5px solid ${C.border}`,
  background: C.paper, fontSize: 14, color: C.inkSoft, fontFamily: "'DM Sans', sans-serif", outline: 'none',
};
const iconBtn = (disabled, danger) => ({
  width: 32, height: 32, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
  borderRadius: 6, border: `1px solid ${danger ? '#F3C5C0' : C.border}`, background: danger ? C.redLt : C.paper,
  color: danger ? C.red : C.ink, cursor: disabled ? 'not-allowed' : 'pointer', opacity: disabled ? 0.4 : 1,
});

export default function AdminCategoriesPage() {
  const [cats, setCats]       = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState(null);
  const [newName, setNewName] = useState('');
  const [busy, setBusy]       = useState(null);   // id of the row being changed, or 'add'
  const [editing, setEditing] = useState(null);   // { id, name }

  const load = useCallback(async () => {
    try {
      const data = await api.admin.getCategories();
      setCats(Array.isArray(data) ? data : []);
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const run = async (key, action, success) => {
    setBusy(key);
    try {
      await action();
      if (success) toast.success(success);
      await load();
      return true;
    } catch (err) {
      toast.error(err.message);
      return false;
    } finally {
      setBusy(null);
    }
  };

  const add = async (e) => {
    e.preventDefault();
    const name = newName.trim();
    if (name.length < 2) { toast.error('Enter a category name'); return; }
    if (await run('add', () => api.admin.addCategory(name), `"${name}" added — it now shows on the website`)) setNewName('');
  };

  const saveRename = async () => {
    const name = editing.name.trim();
    const current = cats.find(c => c.id === editing.id);
    if (!current || name === current.name) { setEditing(null); return; }
    if (await run(editing.id, () => api.admin.renameCategory(editing.id, name), 'Category renamed')) setEditing(null);
  };

  const remove = (c) => {
    if (c.product_count > 0) {
      toast.info(`"${c.name}" has ${c.product_count} product${c.product_count === 1 ? '' : 's'}. Move them to another category first (Edit on each product), then remove it.`);
      return;
    }
    if (!window.confirm(`Remove the category "${c.name}" from the website?`)) return;
    run(c.id, () => api.admin.removeCategory(c.id), `"${c.name}" removed`);
  };

  const move = (c, direction) => run(c.id, () => api.admin.moveCategory(c.id, direction));

  return (
    <div style={{ fontFamily: "'DM Sans', system-ui, sans-serif", maxWidth: 820 }}>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontFamily: serif, fontSize: 27, fontWeight: 300, color: C.ink, margin: 0, letterSpacing: '-0.4px' }}>Categories</h1>
        <p style={{ fontSize: 13, color: C.muted, marginTop: 6 }}>
          The categories buyers see on the products page and sellers pick when listing. Changes show on the website straight away; use the arrows to set the order.
        </p>
        <div style={{ height: 1, marginTop: 16, background: C.border }} />
      </div>

      <form onSubmit={add} style={{ display: 'flex', gap: 10, marginBottom: 20, flexWrap: 'wrap' }}>
        <input value={newName} onChange={e => setNewName(e.target.value)} placeholder="New category name, e.g. Ceramic Vases" maxLength={80}
          aria-label="New category name" style={{ ...input, minWidth: 220 }} />
        <button type="submit" disabled={busy === 'add'} className="gx-btn-gold" style={{
          display: 'inline-flex', alignItems: 'center', gap: 8, padding: '10px 20px', borderRadius: 3, border: 'none',
          background: C.accent, color: C.inkSoft, fontWeight: 700, fontSize: 13, cursor: busy === 'add' ? 'wait' : 'pointer',
        }}>
          {busy === 'add' ? <Loader2 size={15} style={{ animation: 'spin 0.8s linear infinite' }} /> : <Plus size={15} />} Add category
        </button>
      </form>

      {loading ? (
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', color: C.muted, padding: 30 }}>
          <Loader2 size={18} style={{ animation: 'spin 0.8s linear infinite' }} /> Loading categories…
        </div>
      ) : error ? (
        <div style={{ padding: 16, borderRadius: 6, background: C.redLt, color: C.red, fontSize: 14 }}>
          {error} <button onClick={load} style={{ marginLeft: 10, border: `1px solid ${C.red}`, background: 'none', color: C.red, borderRadius: 4, padding: '3px 10px', cursor: 'pointer' }}>Retry</button>
        </div>
      ) : !cats.length ? (
        <div style={{ padding: 40, textAlign: 'center', color: C.muted, border: `1.5px dashed ${C.border}`, borderRadius: 6 }}>
          <Tags size={24} style={{ marginBottom: 8 }} /><div>No categories yet — add the first one above.</div>
        </div>
      ) : (
        <div style={{ background: C.paper, border: `1.5px solid ${C.border}`, borderRadius: 6, overflow: 'hidden' }}>
          {cats.map((c, i) => {
            const rowBusy = busy === c.id;
            const isEditing = editing?.id === c.id;
            return (
              <div key={c.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 16px', borderTop: i ? `1px solid ${C.border}` : 'none', opacity: rowBusy ? 0.6 : 1 }}>
                <span style={{ width: 22, fontSize: 12, color: C.muted, flexShrink: 0 }}>{i + 1}</span>
                {isEditing ? (
                  <input autoFocus value={editing.name} maxLength={80} aria-label={`New name for ${c.name}`}
                    onChange={e => setEditing({ ...editing, name: e.target.value })}
                    onKeyDown={e => { if (e.key === 'Enter') saveRename(); if (e.key === 'Escape') setEditing(null); }}
                    style={input} />
                ) : (
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 14.5, fontWeight: 600, color: C.inkSoft }}>{c.name}</div>
                    <div style={{ fontSize: 12, color: C.muted, marginTop: 2 }}>
                      {c.product_count ? `${c.product_count} product${c.product_count === 1 ? '' : 's'} (${c.live_count} live)` : 'No products yet'}
                    </div>
                  </div>
                )}
                {isEditing ? (
                  <>
                    <button type="button" title="Save" aria-label="Save name" onClick={saveRename} disabled={rowBusy} style={iconBtn(rowBusy)}><Check size={15} /></button>
                    <button type="button" title="Cancel" aria-label="Cancel" onClick={() => setEditing(null)} style={iconBtn(false)}><X size={15} /></button>
                  </>
                ) : (
                  <>
                    <button type="button" title="Move up" aria-label={`Move ${c.name} up`} onClick={() => move(c, 'up')} disabled={!!busy || i === 0} style={iconBtn(!!busy || i === 0)}><ArrowUp size={15} /></button>
                    <button type="button" title="Move down" aria-label={`Move ${c.name} down`} onClick={() => move(c, 'down')} disabled={!!busy || i === cats.length - 1} style={iconBtn(!!busy || i === cats.length - 1)}><ArrowDown size={15} /></button>
                    <button type="button" title="Rename" aria-label={`Rename ${c.name}`} onClick={() => setEditing({ id: c.id, name: c.name })} disabled={!!busy} style={iconBtn(!!busy)}><Pencil size={14} /></button>
                    <button type="button" title={c.product_count ? 'Move its products to another category first' : 'Remove'} aria-label={`Remove ${c.name}`}
                      onClick={() => remove(c)} disabled={!!busy} style={iconBtn(!!busy, true)}><Trash2 size={14} /></button>
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
