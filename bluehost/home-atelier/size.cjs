'use strict';

// Shared by the exported browser page and the local tests, with no DOM access.
function orderRules() {
  // Store positions follow the existing showcase: cookie, macaron, cake.
  const formats = [
    { size: 35, perPack: 35, storeIndex: 1 },
    { size: 55, perPack: 12, storeIndex: 0 },
    { size: 130, perPack: 1, storeIndex: 2, withWraps: true }
  ];

  function recommend({ kind, diameter, quantity, custom }) {
    const count = Number(quantity);
    if (!/^\d+$/.test(quantity) || !Number.isSafeInteger(count) || count < 1 || count > Number.MAX_SAFE_INTEGER - 34) {
      return { error: 'quantity' };
    }
    if (custom || kind > 2) return { ask: true, count };
    if (!diameter) return { error: 'empty' };
    if (!/^\d+(?:[.,]\d{1,2})?$/.test(diameter)) return { error: 'diameter' };
    const width = Number(diameter.replace(',', '.'));
    if (width <= 0 || !Number.isSafeInteger(Math.round(width * 100))) return { error: 'diameter' };

    // The measured width is usable flat area, not a request for a custom print.
    const pack = formats.filter(item => !!item.withWraps === (kind === 2) && item.size <= width).pop();
    if (!pack) return { ask: true, count, width };
    const packs = Math.ceil(count / pack.perPack);
    const extra = (pack.perPack - (count % pack.perPack)) % pack.perPack;
    const margin = Math.round((width - pack.size) * 100) / 200;
    return { ...pack, packs, count, extra, margin, width };
  }

  // The host form orders the fields as name, contact, product, size, quantity, due date.
  // Only touch suggestion fields. User edits (including a cleared value or the same
  // number as the last suggestion) belong to the customer for this page visit.
  const editable = { 2: 'product', 3: 'size', 4: 'quantity' };
  function fill(manual, inputs, notes, purposes, next) {
    if (!manual.has('purpose')) purposes[next.purpose].props.onClick();
    for (const [position, field] of Object.entries(editable)) {
      if (!manual.has(field)) inputs[position].props.onChange({ target: { value: next[field] ?? '' } });
    }
    if (!manual.has('notes')) notes.props.onChange({ target: { value: next.notes } });
  }

  function withSelection(request, selected) {
    if (!selected) return request;
    if (!request) return selected;
    if (request.product && request.product !== selected.product) return request;
    return { ...selected, purpose: request.purpose, notes: request.notes + ' · ' + selected.notes };
  }
  return { formats, recommend, editable, fill, withSelection };
}

module.exports = orderRules;
