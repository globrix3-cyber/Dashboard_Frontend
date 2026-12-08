import DOMPurify from 'dompurify';

// Product descriptions: suppliers can use bold, italic, underline and bullet / numbered lists.
// Descriptions are stored as a small, safe subset of HTML. Older descriptions are plain text;
// they are shown with their line breaks, and lines starting with •, -, * or "1." become lists.

const ALLOWED = new Set(['B', 'STRONG', 'I', 'EM', 'U', 'UL', 'OL', 'LI', 'P', 'BR']);
const DROP_WITH_CONTENT = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'TEMPLATE', 'NOSCRIPT', 'HEAD', 'TITLE', 'META', 'LINK', 'SVG', 'MATH']);
const BLOCKS = new Set(['DIV', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'SECTION', 'ARTICLE', 'BLOCKQUOTE', 'PRE', 'TABLE', 'TR', 'HEADER', 'FOOTER']);

const looksLikeHtml = (s) => /<\/?(p|br|ul|ol|li|b|strong|i|em|u)\b[^>]*>/i.test(s || '');

// True when text is HTML code (e.g. copied from ChatGPT's HTML output) rather than ordinary words.
export const isHtmlCode = (s) => looksLikeHtml(s);

// HTML code pasted as text can end up escaped (&lt;p&gt;…). Turn it back into real tags so it shows
// as formatting, not as code. Only the allowed tags are touched; everything else stays escaped.
const ESCAPED_TAG = /&lt;\/?(p|br|ul|ol|li|b|strong|i|em|u)\s*\/?&gt;/i;
const unescapeTags = (s) => (ESCAPED_TAG.test(s)
  ? s.replace(/&lt;(\/?)(p|br|ul|ol|li|b|strong|i|em|u)\s*(\/?)&gt;/gi, '<$1$2$3>')
  : s);

const escapeHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const BULLET = /^\s*(?:[•·▪●◦‣∙*–-])\s+(.*)$/;
const NUMBERED = /^\s*\d{1,3}[.)]\s+(.*)$/;

/** Plain text (as typed or pasted) -> safe HTML with paragraphs and lists. */
export function textToHtml(text) {
  const lines = String(text || '').replace(/\r\n?/g, '\n').split('\n');
  const out = [];
  let list = null; // { tag, items }
  let para = [];
  const flushPara = () => { if (para.length) { out.push(`<p>${para.map(escapeHtml).join('<br>')}</p>`); para = []; } };
  const flushList = () => { if (list) { out.push(`<${list.tag}>${list.items.map((i) => `<li>${escapeHtml(i)}</li>`).join('')}</${list.tag}>`); list = null; } };
  for (const line of lines) {
    const b = line.match(BULLET), n = !b && line.match(NUMBERED);
    if (b || n) {
      flushPara();
      const tag = b ? 'ul' : 'ol';
      if (!list || list.tag !== tag) { flushList(); list = { tag, items: [] }; }
      list.items.push((b || n)[1]);
    } else if (!line.trim()) {
      flushPara(); flushList();
    } else {
      flushList(); para.push(line);
    }
  }
  flushPara(); flushList();
  return out.join('');
}

// Private-use characters mark formatting while textToHtml escapes and lays out the text.
const MARKS = { b: ['\uE000', '\uE001', 'strong'], i: ['\uE002', '\uE003', 'em'], u: ['\uE004', '\uE005', 'u'] };
const RUN_FLAG = { b: 'bold', i: 'italic', u: 'underline' };
const LINE_START = /^(\s*(?:[•·▪●◦‣∙*–-]|\d{1,3}[.)])\s+)/;

/**
 * Spreadsheet rich text (runs of { text, bold, italic, underline }) -> safe HTML with bold,
 * italics, paragraphs and lists, same layout rules as typed text.
 */
export function richRunsToHtml(runs) {
  let text = '';
  for (const run of runs) {
    const pieces = String(run.text || '').replace(/[\uE000-\uE005]/g, '').replace(/\r\n?/g, '\n').split('\n');
    pieces.forEach((piece, n) => {
      if (n > 0) text += '\n';
      if (!piece) return;
      const atLineStart = text === '' || text.endsWith('\n');
      const lead = atLineStart ? (piece.match(LINE_START)?.[1] || '') : '';
      let body = piece.slice(lead.length);
      if (body.trim()) {
        for (const k of ['u', 'i', 'b']) if (run[RUN_FLAG[k]]) body = MARKS[k][0] + body + MARKS[k][1];
      }
      text += lead + body;
    });
  }
  let html = textToHtml(text);
  for (const [open, close, tag] of Object.values(MARKS)) html = html.split(open).join(`<${tag}>`).split(close).join(`</${tag}>`);
  return sanitizeHtml(html);
}

/** Keep only the allowed tags (no attributes at all); everything else becomes its text. */
export function sanitizeHtml(html) {
  html = unescapeTags(html || '');
  if (typeof DOMParser === 'undefined') return escapeHtml(toPlainText(html));
  const doc = new DOMParser().parseFromString(`<body>${html || ''}</body>`, 'text/html');

  // Word / Google Docs mark bold and italics with styles instead of tags.
  doc.body.querySelectorAll('[style]').forEach((el) => {
    const st = el.getAttribute('style') || '';
    const bold = /font-weight\s*:\s*(bold|[6-9]00)/i.test(st) && !/^(B|STRONG|H\d)$/.test(el.tagName);
    const italic = /font-style\s*:\s*italic/i.test(st) && !/^(I|EM)$/.test(el.tagName);
    let inner = el.innerHTML;
    if (bold) inner = `<strong>${inner}</strong>`;
    if (italic) inner = `<em>${inner}</em>`;
    if (bold || italic) el.innerHTML = inner;
  });
  // Google Docs wraps the whole paste in <b style="font-weight:normal">: not really bold.
  doc.body.querySelectorAll('b[style*="font-weight:normal"], b[style*="font-weight: normal"]').forEach((el) => el.replaceWith(...el.childNodes));

  const clean = (node, target) => {
    for (const child of [...node.childNodes]) {
      if (child.nodeType === 3) { target.appendChild(doc.createTextNode(child.textContent)); continue; }
      if (child.nodeType !== 1) continue;
      const tag = child.tagName;
      if (DROP_WITH_CONTENT.has(tag)) continue;
      if (ALLOWED.has(tag)) {
        const el = doc.createElement(tag === 'B' ? 'strong' : tag === 'I' ? 'em' : tag.toLowerCase());
        clean(child, el);
        target.appendChild(el);
      } else if (BLOCKS.has(tag)) {
        const p = doc.createElement('p');
        clean(child, p);
        target.appendChild(p);
      } else {
        clean(child, target); // span, font, a, etc.: keep the text, drop the tag
      }
    }
  };
  const root = doc.createElement('div');
  clean(doc.body, root);

  // Tidy: no empty paragraphs/formatting, no paragraphs nested inside paragraphs or list items.
  root.querySelectorAll('li > p, p > p').forEach((p) => p.replaceWith(...p.childNodes));
  for (let i = 0; i < 3; i++) {
    root.querySelectorAll('p, strong, em, u, li, ul, ol').forEach((el) => { if (!el.textContent.trim() && !el.querySelector('br')) el.remove(); });
  }
  return root.innerHTML.replace(/(<br>\s*){3,}/g, '<br><br>').trim();
}

/** Safe HTML for showing a stored description (old plain text or new formatted text). */
export function descriptionHtml(desc) {
  if (!desc) return '';
  const d = unescapeTags(String(desc));
  const html = looksLikeHtml(d) ? sanitizeHtml(d) : textToHtml(d);
  // Final pass with a proven sanitizer: only these tags, no attributes, before anything reaches the page.
  return DOMPurify.sanitize(html, { ALLOWED_TAGS: ['strong', 'em', 'u', 'ul', 'ol', 'li', 'p', 'br'], ALLOWED_ATTR: [] });
}

/** Description as plain text (search previews, page meta, validation). */
export function toPlainText(desc) {
  if (!desc) return '';
  if (!looksLikeHtml(desc)) return String(desc);
  return String(desc)
    .replace(/<li[^>]*>/gi, '\n• ').replace(/<\/(p|li|ul|ol)>|<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
    .replace(/\n{3,}/g, '\n\n').trim();
}
