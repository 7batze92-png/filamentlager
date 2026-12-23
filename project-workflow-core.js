// Kosten und Verlustanteile werden ausgewertet, ohne Lagerbuchungen auszuführen.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.FilamentProjectWorkflow = api;
})(globalThis, function () {
  'use strict';
  const categories = ['Schrauben / Befestigung', 'Elektronik', 'Zukaufteile', 'Verbrauchsmaterial', 'Sonstiges'];
  const wasteFields = [
    ['purge', 'Spülmaterial'], ['support', 'Stützstrukturen'], ['other', 'Sonstige Verluste']
  ];
  const numeric = v => v !== '' && v != null && Number.isFinite(Number(v)) && Number(v) >= 0;
  const nonnegative = v => numeric(v) ? Number(v) : 0;
  const cents = v => Math.round((nonnegative(v) + Number.EPSILON) * 100);
  const lineCents = line => Math.round(nonnegative(line?.quantity) * cents(line?.unitCost));
  function costs(project) {
    let actual = 0, planned = 0;
    const extras = Array.isArray(project?.extraCosts) ? project.extraCosts : [];
    const parts = Array.isArray(project?.billOfMaterials) ? project.billOfMaterials.filter(line => line && line.includeCost !== false) : [];
    for (const line of [...extras, ...parts]) {
      if (!line || typeof line !== 'object') continue;
      if (line.status === 'planned') planned += lineCents(line);
      else if (line.status === 'actual') actual += lineCents(line);
    }
    return { actual: actual / 100, planned: planned / 100 };
  }
  function budget(project, printActual, printPlanned) {
    const extra = costs(project), actual = (cents(printActual) + cents(extra.actual)) / 100;
    const forecast = (cents(actual) + cents(printPlanned) + cents(extra.planned)) / 100;
    const limit = numeric(project?.budget) ? cents(project.budget) / 100 : null;
    return { ...extra, actualTotal: actual, forecast, limit,
      remaining: limit === null ? null : Math.round((limit - forecast) * 100) / 100 };
  }
  function waste(values, total, unit) {
    const result = { unit: unit === 'ml' ? 'ml' : 'g' };
    for (const [key] of wasteFields) {
      const value = values?.[key];
      if (value !== '' && value != null && (!numeric(value) || Number(value) > 1000000)) return null;
      result[key] = Math.round(nonnegative(value) * 10) / 10;
    }
    if (wasteTotal(result) > nonnegative(total) + 0.00001) return null;
    return result;
  }
  function wasteTotal(value) {
    return Math.round(wasteFields.reduce((n, [key]) => n + nonnegative(value?.[key]), 0) * 10) / 10;
  }
  function wasteSummary(jobs) {
    const seen = new Set(), rows = { g: { purge: 0, support: 0, other: 0 }, ml: { purge: 0, support: 0, other: 0 } };
    for (const job of jobs) {
      const id = job.printId || job.id;
      if (!id || seen.has(id)) continue;
      const value = job.waste;
      if (!value) continue;
      seen.add(id);
      const row = rows[value.unit === 'ml' ? 'ml' : 'g'];
      for (const [key] of wasteFields) row[key] = Math.round((row[key] + nonnegative(value[key])) * 10) / 10;
    }
    return rows;
  }
  function validPhoto(value) {
    return typeof value === 'string' && value.length <= 100000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value);
  }
  return { categories, wasteFields, numeric, nonnegative, cents, lineCents, costs, budget,
    waste, wasteTotal, wasteSummary, validPhoto };
});
