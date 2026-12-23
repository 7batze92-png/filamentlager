// Projektteile und Verfügbarkeit, ohne automatische Lagerbuchungen.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.FilamentBomCore = api;
})(globalThis, function () {
  'use strict';
  const units = ['Stück', 'Satz', 'Packung', 'Flasche', 'm', 'ml'];
  const step = unit => ['m', 'ml'].includes(unit) ? 0.1 : 1;
  const list = project => Array.isArray(project?.billOfMaterials) ? project.billOfMaterials : [];
  function validate(draft) {
    const label = String(draft?.label || '').trim().slice(0, 100), unit = draft?.unit;
    const quantity = Number(draft?.quantity), price = draft?.unitCost === '' || draft?.unitCost == null ? null : Number(draft.unitCost);
    if (!label || !units.includes(unit) || !Number.isFinite(quantity) || quantity <= 0 || quantity > 100000 ||
      Math.abs(quantity / step(unit) - Math.round(quantity / step(unit))) > 0.000001 ||
      (price !== null && (!Number.isFinite(price) || price < 0 || price > 1000000))) return null;
    return { label, unit, quantity: Math.round(quantity * 10) / 10, unitCost: price,
      includeCost: draft.includeCost !== false, status: draft.status === 'actual' ? 'actual' : 'planned',
      partId: typeof draft.partId === 'string' ? draft.partId : '',
      availability: ['available', 'missing'].includes(draft.availability) ? draft.availability : 'unknown',
      note: String(draft.note || '').trim().slice(0, 250) };
  }
  function availability(line, lines, parts) {
    if (!line.partId) return { state: ['available', 'missing'].includes(line.availability) ? line.availability : 'unknown' };
    const part = parts.find(p => p.id === line.partId);
    if (!part || part.unit !== line.unit || !Number.isFinite(Number(part.quantity))) return { state: 'unknown', linked: true };
    const needed = lines.filter(x => x && x.partId === line.partId && x.unit === line.unit)
      .reduce((n, x) => n + (Number(x.quantity) || 0), 0);
    const available = Math.max(0, Number(part.quantity));
    return { state: available + 0.000001 >= needed ? 'available' : 'missing', linked: true,
      available, needed: Math.round(needed * 10) / 10 };
  }
  function incomplete(project) {
    return list(project).some(line => line && line.includeCost !== false && (line.unitCost == null || line.unitCost === ''));
  }
  return { units, step, list, validate, availability, incomplete };
});
