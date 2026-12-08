// Excel exports (SheetJS). Usage = stock that left the storeroom for a lab or person:
// movements of kind issue/use count as usage, returns subtract from it.
const USAGE_KINDS = ['issue', 'use', 'return'];

export const usageRows = (movements) => movements.filter((m) => USAGE_KINDS.includes(m.kind));

// Aggregate usage into {key -> {qty, cost, n}} per item.
export function aggregate(rows, itemsById, keyFn) {
  const out = new Map();
  for (const m of rows) {
    const k = keyFn(m);
    const it = itemsById.get(m.item_id);
    const q = -m.change;
    const r = out.get(k) || { qty: 0, cost: 0, n: 0, priced: true };
    r.qty += q; r.n += 1;
    if (it?.unit_price != null) r.cost += q * it.unit_price; else r.priced = false;
    out.set(k, r);
  }
  return out;
}

const safeSheet = (s, used) => {
  let base = String(s).replace(/[\\/?*[\]:]/g, ' ').slice(0, 28).trim() || 'Sheet';
  let name = base, i = 2;
  while (used.has(name)) name = `${base} ${i++}`;
  used.add(name);
  return name;
};

const day = (s) => new Date(s).toLocaleDateString('en-GB');

function itemLines(rows, ctx) {
  // one line per (person, item)
  const agg = aggregate(rows, ctx.itemsById, (m) => `${m.member_email}|${m.item_id}`);
  return [...agg.entries()].map(([k, v]) => {
    const [email, itemId] = k.split('|');
    const it = ctx.itemsById.get(+itemId) || {};
    return { Person: ctx.memberName(email), Email: email, Item: it.name, Code: it.code, Category: it.category,
      Unit: it.unit, Quantity: +v.qty.toFixed(3), 'Unit price (NIS)': it.unit_price ?? '',
      'Cost (NIS)': it.unit_price != null ? Math.round(v.qty * it.unit_price * 100) / 100 : '' };
  }).sort((a, b) => (a.Person || '').localeCompare(b.Person || '') || (a.Item || '').localeCompare(b.Item || ''));
}

/** Usage workbook: Summary + one sheet per lab (or per person when only one is selected) + all transactions. */
export function exportUsage({ movements, ctx, period, title }) {
  const XLSX = window.XLSX;
  const rows = usageRows(movements);
  const wb = XLSX.utils.book_new();
  const used = new Set();

  const byLab = aggregate(rows, ctx.itemsById, (m) => m.lab_id || '');
  const summary = [...byLab.entries()].map(([lab, v]) => ({
    Lab: ctx.labName(lab) || '(no lab)', 'Lab code': lab, PI: ctx.labPi(lab), Transactions: v.n,
    'Units used': +v.qty.toFixed(2), 'Cost (NIS)': Math.round(v.cost), 'All items priced': v.priced ? 'yes' : 'no',
  })).sort((a, b) => b['Cost (NIS)'] - a['Cost (NIS)']);
  const head = [[title || 'BioStore usage report'], [`Period: ${period}`], [`Exported: ${new Date().toLocaleString('en-GB')}`], []];
  const ws = XLSX.utils.aoa_to_sheet(head);
  XLSX.utils.sheet_add_json(ws, summary, { origin: 'A5' });
  ws['!cols'] = [{ wch: 34 }, { wch: 9 }, { wch: 24 }, { wch: 13 }, { wch: 11 }, { wch: 11 }, { wch: 15 }];
  XLSX.utils.book_append_sheet(wb, ws, safeSheet('Summary', used));

  for (const lab of [...byLab.keys()].sort()) {
    const lines = itemLines(rows.filter((m) => (m.lab_id || '') === lab), ctx);
    const s = XLSX.utils.json_to_sheet(lines);
    s['!cols'] = [{ wch: 22 }, { wch: 26 }, { wch: 40 }, { wch: 9 }, { wch: 24 }, { wch: 9 }, { wch: 9 }, { wch: 15 }, { wch: 11 }];
    XLSX.utils.book_append_sheet(wb, s, safeSheet(ctx.labName(lab) || 'No lab', used));
  }

  const tx = rows.slice().sort((a, b) => a.created_at.localeCompare(b.created_at)).map((m) => {
    const it = ctx.itemsById.get(m.item_id) || {};
    return { Date: day(m.created_at), Item: it.name, Code: it.code, Quantity: -m.change, Unit: it.unit,
      Type: m.kind, Lab: ctx.labName(m.lab_id), Person: ctx.memberName(m.member_email),
      Order: m.order_id ? '#' + m.order_id : '', Note: m.note || '' };
  });
  const s = XLSX.utils.json_to_sheet(tx);
  s['!cols'] = [{ wch: 11 }, { wch: 40 }, { wch: 9 }, { wch: 9 }, { wch: 9 }, { wch: 8 }, { wch: 30 }, { wch: 22 }, { wch: 8 }, { wch: 30 }];
  XLSX.utils.book_append_sheet(wb, s, safeSheet('Transactions', used));

  XLSX.writeFile(wb, `BioStore usage ${(title || '').replace(/[^\w\- ]/g, '')} ${new Date().toISOString().slice(0, 10)}.xlsx`.replace(/\s+/g, ' '));
}

export function exportStock({ items, ctx, onlyLow }) {
  const XLSX = window.XLSX;
  const rows = items.filter((it) => it.active !== false && (!onlyLow || (it.min_qty != null && +it.quantity <= +it.min_qty)))
    .map((it) => {
      const v = ctx.vendorsById.get(it.vendor_id);
      return { Code: it.code, Item: it.name, 'Hebrew name': it.name_he || '', Category: it.category, Specification: it.spec,
        Unit: it.unit, 'In stock': +it.quantity, Minimum: it.min_qty ?? '',
        ...(onlyLow ? { 'Suggested order': Math.max(1, (it.min_qty ?? 0) * 2 - it.quantity) } : {}),
        Storage: it.storage || '', Shelf: it.shelf || '', Vendor: v ? (v.name_en ? `${v.name_en} (${v.name})` : v.name) : '',
        'Vendor e-mail': v?.email || '', 'Catalog no.': it.catalog_no || '', 'Unit price (NIS)': it.unit_price ?? '',
        Expiry: it.expiry || '' };
    });
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = Object.keys(rows[0] || { a: 1 }).map((k) => ({ wch: ['Item', 'Specification', 'Vendor'].includes(k) ? 36 : 13 }));
  XLSX.utils.book_append_sheet(wb, ws, onlyLow ? 'Reorder list' : 'Stock');
  XLSX.writeFile(wb, `BioStore ${onlyLow ? 'reorder list' : 'stock'} ${new Date().toISOString().slice(0, 10)}.xlsx`);
}
