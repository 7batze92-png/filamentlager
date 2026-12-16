// Ersatzteile werden getrennt von Filament und Resin gezählt.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.FilamentSparePartsCore = api;
})(globalThis, function () {
  'use strict';
  const categories = ['Düsen & Hotend', 'Druckplatten', 'Resin-Folien & Wannen', 'Mechanische Teile',
    'Elektronik', 'Reinigung & Verbrauch', 'Sonstiges'];
  const units = ['Stück', 'Satz', 'Packung', 'Flasche', 'm', 'ml'];
  const step = unit => ['m', 'ml'].includes(unit) ? 0.1 : 1;
  const round = n => Math.round((n + Number.EPSILON) * 10) / 10;
  const text = (value, max) => String(value ?? '').trim().slice(0, max);
  const quantity = (value, unit) => {
    if (value === '' || value == null || !units.includes(unit)) return null;
    const n = Number(value);
    if (!Number.isFinite(n) || n < 0 || n > 1000000) return null;
    if (Math.abs(n / step(unit) - Math.round(n / step(unit))) > 0.000001) return null;
    return round(n);
  };
  function validate(draft) {
    const name = text(draft.name, 100), category = draft.category, unit = draft.unit;
    const stock = quantity(draft.quantity, unit), minimum = quantity(draft.minimum, unit);
    const price = draft.price === '' || draft.price == null ? null : Number(draft.price);
    if (!name || !categories.includes(category) || !units.includes(unit) || stock === null || minimum === null ||
      (price !== null && (!Number.isFinite(price) || price < 0 || price > 1000000))) return null;
    const compatible = [...new Set((Array.isArray(draft.compatible) ? draft.compatible : [])
      .map(value => text(value, 120)).filter(Boolean))].slice(0, 100);
    return { name, category, unit, quantity: stock, minimum, price, compatible, notes: text(draft.notes, 1000) };
  }
  function adjust(part, direction, value) {
    if (!part || !['add', 'use'].includes(direction)) return null;
    const delta = quantity(value, part.unit), current = quantity(part.quantity, part.unit);
    if (delta === null || delta <= 0 || current === null) return null;
    const next = round(current + (direction === 'add' ? delta : -delta));
    return next < 0 || next > 1000000 ? null : { ...part, quantity: next };
  }
  const low = part => Number.isFinite(Number(part?.quantity)) && Number.isFinite(Number(part?.minimum)) &&
    Number(part.quantity) <= Number(part.minimum);
  return { categories, units, step, quantity, validate, adjust, low };
});
