// Excel template and reader for bulk product upload. exceljs is large, so it is loaded only here,
// when a supplier actually downloads the template or picks a file.
import { richRunsToHtml, textToHtml } from './richText';
import { catalogCategories } from './catalog';

export const UNITS = ['pieces', 'kg', 'meters', 'liters', 'boxes', 'sets', 'pairs', 'dozen', 'tons'];
export const STATUSES = ['Active', 'Draft'];
export const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'AED'];
export const MAX_ROWS = 1000;

// key = field sent to the server; label = header in the sheet (matching ignores case, * and brackets).
export const COLUMNS = [
  { key: 'name',              label: 'Product name *',           width: 34, help: 'Required. Must be different for every product.' },
  { key: 'category',          label: 'Category *',               width: 26, help: 'Required. Pick from the drop-down list.' },
  { key: 'description',       label: 'Description *',            width: 60, help: 'Required. Alt+Enter for a new line. Start a line with "- " or "• " for a bullet point, "1. " for a numbered list. Bold / italic text in the cell stays bold / italic.' },
  { key: 'price',             label: 'Price per unit *',         width: 16, help: 'Required. Number only, e.g. 450' },
  { key: 'currency',          label: 'Currency',                 width: 11, help: 'INR if left empty.' },
  { key: 'moq',               label: 'Minimum order quantity *', width: 16, help: 'Required. Number, e.g. 100' },
  { key: 'unit',              label: 'Unit',                     width: 12, help: `pieces if left empty. One of: ${UNITS.join(', ')}` },
  { key: 'lead_time_days',    label: 'Lead time (days)',         width: 14, help: 'Optional. Whole days, e.g. 30' },
  { key: 'hs_code',           label: 'HS code',                  width: 13, help: 'Optional.' },
  { key: 'country_of_origin', label: 'Country of origin',        width: 14, help: '2-letter code. IN if left empty.' },
  { key: 'status',            label: 'Status',                   width: 11, help: 'Active (visible to buyers) or Draft. Active if left empty; products without a photo are saved as Draft.' },
  { key: 'images',            label: 'Photo links',              width: 60, help: 'Optional. Public links to photos (Google Drive "Anyone with the link", Dropbox, website). Several links: separate with a comma or new line. Up to 10.' },
];

const loadExcel = async () => (await import('exceljs')).default;

const norm = (s) => String(s || '').toLowerCase().replace(/[*()]/g, '').replace(/\s+/g, ' ').trim();
const HEADER_KEYS = new Map(COLUMNS.map((c) => [norm(c.label), c.key]));
// A few common alternative headings people type themselves.
for (const [alt, key] of Object.entries({
  name: 'name', 'product name': 'name', product: 'name', title: 'name',
  description: 'description', details: 'description',
  price: 'price', rate: 'price', 'base price': 'price',
  moq: 'moq', 'min order quantity': 'moq', 'minimum order qty': 'moq', quantity: 'moq',
  unit: 'unit', 'moq unit': 'unit', 'lead time': 'lead_time_days', 'lead time days': 'lead_time_days',
  'hs code': 'hs_code', hsn: 'hs_code', 'hsn code': 'hs_code', origin: 'country_of_origin', country: 'country_of_origin',
  images: 'images', photos: 'images', 'image links': 'images', 'photo link': 'images', 'image urls': 'images', 'image url': 'images',
})) HEADER_KEYS.set(alt, key);

function download(buffer, filename) {
  const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** The admin's catalogue categories in their order; otherwise the full tree (each main category, then its sub-categories). */
export function categoryNames(categories) {
  const catalog = catalogCategories(categories);
  if (catalog.length) return catalog.map((c) => c.name);
  const top = categories.filter((c) => !c.parent_id);
  const out = [];
  for (const t of top) {
    out.push(t.name);
    for (const c of categories) if (c.parent_id === t.id) out.push(c.name);
  }
  for (const c of categories) if (!out.includes(c.name)) out.push(c.name);
  return out;
}

export async function downloadTemplate(categories) {
  const ExcelJS = await loadExcel();
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Globrixa';

  const ws = wb.addWorksheet('Products', { views: [{ state: 'frozen', ySplit: 1 }] });
  ws.columns = COLUMNS.map((c) => ({ header: c.label, key: c.key, width: c.width }));
  const header = ws.getRow(1);
  header.height = 30;
  header.eachCell((cell, n) => {
    cell.font = { bold: true, color: { argb: 'FF2B2016' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLUMNS[n - 1].label.includes('*') ? 'FFF0DCC0' : 'FFF5F0E7' } };
    cell.alignment = { vertical: 'middle', wrapText: true };
    cell.note = COLUMNS[n - 1].help;
  });
  ws.getColumn('description').alignment = { wrapText: true, vertical: 'top' };
  ws.getColumn('images').alignment = { wrapText: true, vertical: 'top' };

  // Drop-down lists live on a hidden sheet.
  const lists = wb.addWorksheet('Lists', { state: 'veryHidden' });
  const names = categoryNames(categories);
  names.forEach((n, i) => { lists.getCell(i + 1, 1).value = n; });
  UNITS.forEach((n, i) => { lists.getCell(i + 1, 2).value = n; });
  STATUSES.forEach((n, i) => { lists.getCell(i + 1, 3).value = n; });
  CURRENCIES.forEach((n, i) => { lists.getCell(i + 1, 4).value = n; });

  const col = (key) => ws.getColumn(key).letter;
  const range = (key) => `${col(key)}2:${col(key)}${MAX_ROWS + 1}`;
  const pick = (listCol, count, what) => ({
    type: 'list', allowBlank: true, formulae: [`Lists!$${listCol}$1:$${listCol}$${count}`],
    showErrorMessage: true, errorStyle: 'stop', errorTitle: `Choose a ${what}`, error: `Please pick a ${what} from the drop-down list.`,
  });
  const number = (min, what, operator = 'greaterThanOrEqual', type = 'decimal') => ({
    type, operator, allowBlank: true, formulae: [min],
    showErrorMessage: true, errorStyle: 'stop', errorTitle: 'Number only', error: what,
  });
  ws.dataValidations.add(range('category'), pick('A', names.length, 'category'));
  ws.dataValidations.add(range('unit'), pick('B', UNITS.length, 'unit'));
  ws.dataValidations.add(range('status'), pick('C', STATUSES.length, 'status'));
  ws.dataValidations.add(range('currency'), { ...pick('D', CURRENCIES.length, 'currency'), showErrorMessage: false });
  ws.dataValidations.add(range('price'), number(0, 'Enter the price as a number, e.g. 450'));
  ws.dataValidations.add(range('moq'), number(0, 'Enter the minimum order quantity as a number above 0', 'greaterThan'));
  ws.dataValidations.add(range('lead_time_days'), number(0, 'Enter the lead time in whole days, e.g. 30', 'greaterThanOrEqual', 'whole'));

  // Instructions and an example, on their own sheet so the example is never imported.
  const help = wb.addWorksheet('How to fill');
  help.columns = [{ width: 28 }, { width: 100 }];
  help.addRow(['Globrixa — bulk product upload']).font = { bold: true, size: 14 };
  help.addRow(['Fill one product per row on the "Products" sheet. Columns marked * are required. Then upload the file on My Catalog → Bulk upload.']);
  help.addRow(['Nothing is saved until you check the preview and press Import.']);
  help.addRow([]);
  help.addRow(['Column', 'How to fill']).font = { bold: true };
  for (const c of COLUMNS) help.addRow([c.label, c.help]);
  help.addRow([]);
  help.addRow(['Example row']).font = { bold: true };
  const example = {
    name: 'Handmade Jute Tote Bag — Natural', category: names.find((n) => /jute/i.test(n)) || names[0],
    description: 'Eco-friendly jute tote with cotton handles.\n- Size: 40 x 35 x 12 cm\n- Load capacity: 10 kg\n- Custom logo printing available',
    price: 180, currency: 'INR', moq: 200, unit: 'pieces', lead_time_days: 25, hs_code: '42022220', country_of_origin: 'IN', status: 'Active',
    images: 'https://drive.google.com/file/d/…/view, https://drive.google.com/file/d/…/view',
  };
  for (const c of COLUMNS) {
    const row = help.addRow([c.label, example[c.key]]);
    row.getCell(2).alignment = { wrapText: true, horizontal: 'left' };
  }
  help.getColumn(2).alignment = { wrapText: true, vertical: 'top' };

  download(await wb.xlsx.writeBuffer(), 'globrixa-products-template.xlsx');
}

// One cell -> plain string (or HTML for descriptions with formatting).
function cellValue(value, key) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === 'string') return key === 'description' ? textToHtml(value) : value.trim();
  if (Array.isArray(value.richText)) {
    if (key === 'description') {
      return richRunsToHtml(value.richText.map((r) => ({
        text: r.text, bold: r.font?.bold, italic: r.font?.italic, underline: Boolean(r.font?.underline),
      })));
    }
    return value.richText.map((r) => r.text).join('').trim();
  }
  if (value.hyperlink) return key === 'images' ? value.hyperlink : String(value.text ?? value.hyperlink).trim();
  if ('result' in value) return cellValue(value.result, key);
  if (value.error) return '';
  return String(value.text ?? '').trim();
}

/**
 * Reads the uploaded workbook. Returns { rows, unknownHeaders } where each row is
 * { row: <sheet row number>, name, category, ... }. Throws an Error with a readable message.
 */
export async function readProductsFile(file) {
  if (!/\.xlsx$/i.test(file.name)) {
    throw new Error('Please upload an Excel .xlsx file (in Google Sheets: File → Download → Microsoft Excel).');
  }
  if (file.size > 15 * 1024 * 1024) throw new Error('The file is larger than 15 MB.');
  const ExcelJS = await loadExcel();
  const wb = new ExcelJS.Workbook();
  try {
    await wb.xlsx.load(await file.arrayBuffer());
  } catch {
    throw new Error('This file could not be read. Save it again as an Excel .xlsx file and retry.');
  }
  const ws = wb.getWorksheet('Products') || wb.worksheets.find((w) => !/hidden/i.test(w.state || '') && w.name !== 'How to fill');
  if (!ws) throw new Error('No "Products" sheet found in this file.');

  // Header row: the first row with a recognised "name" column.
  let headerRow = null;
  for (let r = 1; r <= Math.min(ws.rowCount, 10) && !headerRow; r++) {
    const keys = [];
    ws.getRow(r).eachCell({ includeEmpty: true }, (cell, c) => { keys[c] = HEADER_KEYS.get(norm(cellValue(cell.value, 'header'))); });
    if (keys.includes('name')) headerRow = { r, keys };
  }
  if (!headerRow) throw new Error('Could not find the header row. Use the Globrixa template (first row: Product name, Category, …).');

  const missing = ['name', 'category', 'description', 'price', 'moq'].filter((k) => !headerRow.keys.includes(k));
  if (missing.length) {
    const labels = missing.map((k) => COLUMNS.find((c) => c.key === k).label.replace(' *', ''));
    throw new Error(`Missing column${missing.length > 1 ? 's' : ''}: ${labels.join(', ')}. Use the Globrixa template.`);
  }

  const rows = [];
  for (let r = headerRow.r + 1; r <= ws.rowCount; r++) {
    const row = { row: r };
    let filled = false;
    ws.getRow(r).eachCell({ includeEmpty: false }, (cell, c) => {
      const key = headerRow.keys[c];
      if (!key) return;
      const v = cellValue(cell.value, key);
      if (v) { row[key] = v; filled = true; }
    });
    if (!filled) continue;
    rows.push(row);
    if (rows.length > MAX_ROWS) throw new Error(`At most ${MAX_ROWS} products per file. Split it into smaller files.`);
  }
  if (!rows.length) throw new Error('The "Products" sheet has no product rows yet.');
  return rows;
}
