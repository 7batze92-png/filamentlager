// Berechnungen ohne Seiteneffekte für Inventur, Reservierung und Sicherungen.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.FilamentWorkshopCore = api;
})(globalThis, function () {
  'use strict';
  const day = 86400000;
  const validDate = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value + 'T00:00:00Z')) &&
    new Date(value + 'T00:00:00Z').toISOString().slice(0, 10) === value;
  const addDays = (date, days) => new Date(Date.parse(date + 'T00:00:00Z') + days * day).toISOString().slice(0, 10);
  const round = value => Math.round((Number(value) + Number.EPSILON) * 10) / 10;

  function silicaInfo(spool, dryingDate, interval, today) {
    if (!validDate(today)) return null;
    const dry = validDate(dryingDate) ? dryingDate : '';
    const checked = validDate(spool?.silicaCheckedAt) ? spool.silicaCheckedAt : '';
    const usable = checked && (!dry || checked >= dry);
    const issue = Boolean(usable && spool.silicaResult === 'issue');
    const reference = usable && ['ok', 'replaced'].includes(spool.silicaResult) ? checked : dry;
    if (!reference && !issue) return null;
    const dueDate = issue ? checked : addDays(reference, Math.max(1, Math.min(365, Number(interval) || 30)));
    const days = Math.round((Date.parse(dueDate + 'T00:00:00Z') - Date.parse(today + 'T00:00:00Z')) / day);
    return { reference, checked: usable ? checked : '', issue, dueDate, days };
  }

  function reservations(plans, spools) {
    const stock = new Map(spools.map(spool => [String(spool.id), spool]));
    const rows = new Map(), issues = [];
    for (const plan of plans) {
      if (plan.reserveMaterial !== true) continue;
      const entries = Array.isArray(plan.materials) && plan.materials.length ? plan.materials : [plan];
      for (const entry of entries) {
        const id = String(entry.spoolId || ''), spool = stock.get(id);
        const unit = (entry.unit || plan.unit) === 'ml' ? 'ml' : 'g';
        const stockUnit = spool?.unit === 'ml' ? 'ml' : 'g';
        const quantity = Number(entry.quantity ?? plan.quantity);
        if (!spool || unit !== stockUnit || !Number.isFinite(quantity) || quantity <= 0) {
          issues.push((plan.name || 'Geplanter Druck') + ' · Material oder Einheit prüfen');
          continue;
        }
        const row = rows.get(id) || { spool, unit, reserved: 0, available: Math.max(0, Number(spool.currentWeight) || 0), plans: new Set() };
        row.reserved = round(row.reserved + quantity);
        row.plans.add(plan.id);
        rows.set(id, row);
      }
    }
    return { rows: [...rows.values()].map(row => ({ ...row, plans: row.plans.size,
      free: round(Math.max(0, row.available - row.reserved)), shortage: round(Math.max(0, row.reserved - row.available)) })), issues };
  }

  function netWeight(gross, tare) {
    if (gross === '' || tare === '' || gross == null || tare == null) return null;
    const g = Number(gross), t = Number(tare);
    return Number.isFinite(g) && Number.isFinite(t) && t >= 0 && g >= t ? round(g - t) : null;
  }

  const backupFields = {
    spools: 'filamentlager-v1', jobs: 'filamentlager-jobs-v1',
    plannedJobs: 'filamentlager-planned-jobs-v1', projects: 'filamentlager-projects-v1',
    shoppingEntries: 'filamentlager-shopping-v1', priceOffers: 'filamentlager-price-offers-v1',
    dryingEntries: 'filamentlager-drying-v1', printers: 'filamentlager-printers-v1',
    manufacturers: 'filamentlager-manufacturers-v1', settings: 'filamentlager-settings-v1',
    tareProfiles: 'filamentlager-tare-profiles-v1', inventories: 'filamentlager-inventories-v1'
  };
  function backup(snapshot, date = new Date().toISOString()) {
    const result = { app: 'Filamentlager', version: 11, exportedAt: date };
    for (const [field, key] of Object.entries(backupFields)) {
      if (Object.hasOwn(snapshot, key)) result[field] = snapshot[key];
    }
    return result;
  }
  return { validDate, silicaInfo, reservations, netWeight, round, backup };
});
