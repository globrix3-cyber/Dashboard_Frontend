import { useEffect, useRef, useState } from 'react';
import { Bold, Italic, Underline, List, ListOrdered } from 'lucide-react';
import { descriptionHtml, isHtmlCode, sanitizeHtml, textToHtml } from '../utils/richText';

// Small formatting editor for product descriptions: bold / italic / underline / bullet and numbered lists.
// Ctrl+B, Ctrl+I, Ctrl+U work as usual. Pasting from Word, Google Docs, WhatsApp or a web page keeps
// bold, italics and bullet points; lines starting with • - * or 1. become lists.
export default function RichTextEditor({ value, onChange, placeholder, minHeight = 140 }) {
  const ref = useRef(null);
  const lastEmitted = useRef(null);
  const [active, setActive] = useState({});
  const [focused, setFocused] = useState(false);
  const [empty, setEmpty] = useState(!value);

  // Load the stored description into the editor (and whenever it changes from outside, e.g. edit page load).
  useEffect(() => {
    if (!ref.current || value === lastEmitted.current) return;
    ref.current.innerHTML = descriptionHtml(value || '');
    lastEmitted.current = value;
    setEmpty(!ref.current.textContent.trim());
  }, [value]);

  const emit = () => {
    const html = sanitizeHtml(ref.current.innerHTML);
    const out = ref.current.textContent.trim() ? html : '';
    lastEmitted.current = out;
    setEmpty(!out);
    onChange(out);
  };

  const refreshActive = () => {
    try {
      setActive({
        bold: document.queryCommandState('bold'),
        italic: document.queryCommandState('italic'),
        underline: document.queryCommandState('underline'),
        ul: document.queryCommandState('insertUnorderedList'),
        ol: document.queryCommandState('insertOrderedList'),
      });
    } catch { /* not supported */ }
  };

  const run = (cmd) => {
    ref.current.focus();
    document.execCommand(cmd, false, null);
    emit();
    refreshActive();
  };

  const onPaste = (e) => {
    e.preventDefault();
    const html = e.clipboardData.getData('text/html');
    const text = e.clipboardData.getData('text/plain');
    // Pasted HTML code (as plain text) is treated as formatting, not shown as code.
    const clean = isHtmlCode(text) ? sanitizeHtml(text) : html ? sanitizeHtml(html) : textToHtml(text);
    document.execCommand('insertHTML', false, clean || '');
    emit();
  };

  const tools = [
    { cmd: 'bold', icon: <Bold size={15} />, label: 'Bold (Ctrl+B)', on: active.bold },
    { cmd: 'italic', icon: <Italic size={15} />, label: 'Italic (Ctrl+I)', on: active.italic },
    { cmd: 'underline', icon: <Underline size={15} />, label: 'Underline (Ctrl+U)', on: active.underline },
    { cmd: 'insertUnorderedList', icon: <List size={15} />, label: 'Bullet points', on: active.ul },
    { cmd: 'insertOrderedList', icon: <ListOrdered size={15} />, label: 'Numbered list', on: active.ol },
  ];

  return (
    <div style={{ border: `1.5px solid ${focused ? '#5B4632' : 'var(--border-soft)'}`, borderRadius: 10, background: 'var(--warm-white)', overflow: 'hidden' }}>
      <div role="toolbar" aria-label="Text formatting" style={{ display: 'flex', gap: 4, padding: '6px 8px', borderBottom: '1px solid var(--border-soft)', background: '#F8F1E5' }}>
        {tools.map(({ cmd, icon, label, on }) => (
          <button key={cmd} type="button" className="gx-btn-gold" title={label} aria-label={label} aria-pressed={!!on}
            onMouseDown={(e) => { e.preventDefault(); run(cmd); }}
            style={{ width: 32, height: 30, border: 'none', borderRadius: 6, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
              background: on ? '#5B4632' : 'transparent', color: on ? '#FDF9F1' : '#5B4632' }}>
            {icon}
          </button>
        ))}
      </div>
      <div style={{ position: 'relative' }}>
        {empty && !focused && (
          <div style={{ position: 'absolute', top: 10, left: 14, right: 14, color: '#A8957F', fontSize: 14, pointerEvents: 'none' }}>{placeholder}</div>
        )}
        <div
          ref={ref}
          className="gx-rich-text"
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          aria-label="Description"
          onInput={emit}
          onPaste={onPaste}
          onKeyUp={refreshActive}
          onMouseUp={refreshActive}
          onFocus={() => { setFocused(true); refreshActive(); }}
          onBlur={() => setFocused(false)}
          style={{ minHeight, padding: '10px 14px', fontSize: 14, lineHeight: 1.6, color: 'var(--ink)', fontFamily: "'DM Sans', sans-serif", outline: 'none', overflowY: 'auto', maxHeight: 420 }}
        />
      </div>
    </div>
  );
}
