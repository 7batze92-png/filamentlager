// Prüfungen und Prognosen ohne Änderungen am Lagerbestand.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.FilamentWorkbenchCore = api;
})(globalThis, function () {
  'use strict';
  const day = 86400000;
  const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const id = value => typeof value === 'string' || typeof value === 'number' ? String(value).trim() : '';
  const finite = value => value !== '' && value != null && Number.isFinite(Number(value));
  const nonnegative = value => finite(value) && Number(value) >= 0;
  const date = value => {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
    const n = Date.parse(value + 'T00:00:00Z');
    return Number.isFinite(n) && new Date(n).toISOString().slice(0, 10) === value ? n : null;
  };
  const fields = {
    filament: [
      ['layerHeight', 'Schichthöhe (mm)', 0.001, 10, '0.001'],
      ['nozzleTemp', 'Düsentemperatur (°C)', 0, 600, '1'],
      ['bedTemp', 'Betttemperatur (°C)', 0, 300, '1'],
      ['speed', 'Druckgeschwindigkeit (mm/s)', 0, 2000, '0.1'],
      ['flow', 'Fluss (%)', 0, 300, '0.1'],
      ['pressureAdvance', 'Pressure Advance', 0, 10, '0.001']
    ],
    resin: [
      ['layerHeight', 'Schichthöhe (mm)', 0.001, 10, '0.001'],
      ['exposure', 'Belichtungszeit (s)', 0, 1000, '0.01'],
      ['bottomExposure', 'Bodenbelichtung (s)', 0, 1000, '0.01'],
      ['bottomLayers', 'Bodenschichten', 0, 1000, '1'],
      ['liftDistance', 'Hubweg (mm)', 0, 1000, '0.1'],
      ['liftSpeed', 'Hubgeschwindigkeit (mm/min)', 0, 10000, '0.1']
    ]
  };
  function profileValid(p) {
    if (!object(p) || !id(p.id) || !id(p.printerId) || !String(p.name || '').trim() ||
      !String(p.materialType || '').trim() || !Object.hasOwn(fields, p.kind)) return false;
    if (!object(p.values)) return false;
    return Object.entries(p.values).every(([key, value]) => {
      const field = fields[p.kind].find(f => f[0] === key);
      return field && finite(value) && Number(value) >= field[2] && Number(value) <= field[3] &&
        (field[4] !== '1' || Number.isInteger(Number(value)));
    });
  }
  function audit(data) {
    const issues = [], add = (level, area, message) => issues.push({ level, area, message });
    const lists = {
      spools: 'Materiallager', jobs: 'Druckverlauf', plans: 'Geplante Drucke', printers: 'Drucker',
      projects: 'Projekte', dryings: 'Trocknung', inventories: 'Inventur', profiles: 'Materialprofile'
    };
    const maps = {};
    for (const [key, label] of Object.entries(lists)) {
      const list = data[key] ?? [];
      maps[key] = new Map();
      if (!Array.isArray(list)) { add('error', label, 'Die Liste hat ein ungültiges Format.'); continue; }
      for (const item of list) {
        if (!object(item)) { add('error', label, 'Ein Eintrag hat ein ungültiges Format.'); continue; }
        const keyId = id(item.id);
        if (!keyId) { add('warning', label, 'Ein Eintrag hat keine eindeutige ID.'); continue; }
        if (maps[key].has(keyId)) add('error', label, 'Doppelte ID: ' + keyId);
        else maps[key].set(keyId, item);
      }
    }
    const name = item => String(item?.name || item?.brand || item?.spoolLabel || item?.id || 'Eintrag');
    for (const spool of maps.spools.values()) {
      const label = name(spool) + ' · ' + String(spool.type || '');
      if (!nonnegative(spool.currentWeight)) add('error', 'Materiallager', label + ' hat keine gültige Restmenge.');
      if (spool.unit && !['g', 'ml'].includes(spool.unit)) add('error', 'Materiallager', label + ' hat eine unbekannte Einheit.');
      if (spool.materialKind !== 'resin' && spool.unit === 'ml') add('warning', 'Materiallager', label + ' ist Filament in ml. Bitte Einheit prüfen.');
      if (spool.nominalWeight != null && !nonnegative(spool.nominalWeight)) add('warning', 'Materiallager', label + ' hat ein ungültiges Nenngewicht.');
      if (finite(spool.nominalWeight) && Number(spool.nominalWeight) > 0 &&
        Number(spool.currentWeight) > Number(spool.nominalWeight)) {
        add('warning', 'Materiallager', label + ' liegt über der Nennmenge. Bitte Gewicht prüfen.');
      }
    }
    function reference(item, field, target, area) {
      if (id(item[field]) && !maps[target].has(id(item[field]))) {
        add('warning', area, name(item) + ': verknüpfter Eintrag fehlt (' + field + ').');
      }
    }
    for (const job of maps.jobs.values()) {
      const quantity = job.quantity ?? job.grams;
      if (!nonnegative(quantity)) add('error', 'Druckverlauf', name(job) + ' hat keinen gültigen Verbrauch.');
      if (job.unit && !['g', 'ml'].includes(job.unit)) add('error', 'Druckverlauf', name(job) + ' hat eine unbekannte Einheit.');
      if (!id(job.spoolId)) add('warning', 'Druckverlauf', name(job) + ': Materialzuordnung fehlt.');
      reference(job, 'spoolId', 'spools', 'Druckverlauf');
      reference(job, 'printerId', 'printers', 'Druckverlauf');
      reference(job, 'projectId', 'projects', 'Druckverlauf');
      if (job.date && date(String(job.date).slice(0, 10)) === null) add('warning', 'Druckverlauf', name(job) + ': Druckdatum prüfen.');
      if (job.cost != null && !nonnegative(job.cost)) add('warning', 'Druckverlauf', name(job) + ': Kosten prüfen.');
    }
    for (const plan of maps.plans.values()) {
      const entries = Array.isArray(plan.materials) && plan.materials.length ? plan.materials : [plan];
      for (const entry of entries) {
        if (!object(entry)) { add('warning', 'Geplante Drucke', name(plan) + ': Materialeintrag ungültig.'); continue; }
        if (!id(entry.spoolId)) add('warning', 'Geplante Drucke', name(plan) + ': Materialzuordnung fehlt.');
        else if (!maps.spools.has(id(entry.spoolId))) add('warning', 'Geplante Drucke', name(plan) + ': Material ist nicht mehr im Lager.');
        if (!nonnegative(entry.quantity ?? plan.quantity)) add('warning', 'Geplante Drucke', name(plan) + ': Menge prüfen.');
      }
      reference(plan, 'printerId', 'printers', 'Geplante Drucke');
      reference(plan, 'projectId', 'projects', 'Geplante Drucke');
    }
    for (const drying of maps.dryings.values()) reference(drying, 'spoolId', 'spools', 'Trocknung');
    for (const p of maps.profiles.values()) {
      if (!profileValid(p)) add('error', 'Materialprofile', name(p) + ': Profilangaben prüfen.');
      reference(p, 'printerId', 'printers', 'Materialprofile');
    }
    return issues;
  }
  function forecast({ spools = [], jobs = [], plans = [], settings = {}, today, days = 30, productKey, label, historyLabel }) {
    const end = date(today);
    if (end === null || ![30, 60, 90].includes(days)) return { rows: [], skipped: 0 };
    const start = end - (days - 1) * day;
    const byId = new Map(), groups = new Map(), byLabel = new Map();
    const unit = item => item?.unit === 'ml' ? 'ml' : 'g';
    const labelKey = (text, u) => u + '|' + String(text || '').trim().toLocaleLowerCase('de');
    for (const spool of spools) {
      if (!object(spool) || !id(spool.id) || !nonnegative(spool.currentWeight)) continue;
      const key = productKey(spool), u = unit(spool);
      const row = groups.get(key) || { key, label: label(spool), unit: u, stock: 0, reserved: 0, used: 0, prints: new Set(),
        threshold: Math.max(0, Number(spool.materialKind === 'resin' ?
          (u === 'ml' ? settings.thresholdResinMl : settings.thresholdResinG) : settings.thresholdFilament) || 0) };
      row.stock += Number(spool.currentWeight); groups.set(key, row); byId.set(id(spool.id), { row, unit: u });
      if (historyLabel) {
        const key = labelKey(historyLabel(spool), u);
        const matches = byLabel.get(key) || new Set(); matches.add(row); byLabel.set(key, matches);
      }
    }
    let skipped = 0;
    for (const job of jobs) {
      if (!object(job)) { skipped++; continue; }
      const when = date(String(job.date || '').slice(0, 10));
      if (when === null) { skipped++; continue; }
      if (when < start || when > end) continue;
      const matches = byLabel.get(labelKey(job.spoolLabel, unit(job)));
      const historical = matches?.size === 1 ? [...matches][0] : null;
      const target = historical ? { row: historical, unit: historical.unit } : byId.get(id(job.spoolId));
      const q = job.quantity ?? job.grams;
      if (!target || unit(job) !== target.unit || !nonnegative(q)) { skipped++; continue; }
      target.row.used += Number(q);
      if (Number(q) > 0) target.row.prints.add(id(job.printId) || id(job.id) || String(when));
    }
    for (const plan of plans) {
      if (!object(plan) || plan.reserveMaterial !== true) continue;
      for (const entry of Array.isArray(plan.materials) && plan.materials.length ? plan.materials : [plan]) {
        if (!object(entry)) continue;
        const target = byId.get(id(entry.spoolId)), q = entry.quantity ?? plan.quantity;
        if (!target || unit({ unit: entry.unit || plan.unit }) !== target.unit || !nonnegative(q)) continue;
        target.row.reserved += Number(q);
      }
    }
    const rows = [...groups.values()].map(row => {
      const free = Math.max(0, row.stock - row.reserved), daily = row.used / days;
      const toThreshold = free <= row.threshold ? 0 : daily > 0 ? Math.ceil((free - row.threshold) / daily) : null;
      const toEmpty = daily > 0 ? Math.ceil(free / daily) : null;
      return { ...row, prints: row.prints.size, free, daily, toThreshold, toEmpty };
    }).sort((a, b) => (a.toThreshold ?? Infinity) - (b.toThreshold ?? Infinity) || a.label.localeCompare(b.label, 'de'));
    return { rows, skipped };
  }
  return { fields, profileValid, audit, forecast, date };
});
