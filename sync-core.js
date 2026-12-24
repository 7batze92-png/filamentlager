// Reine Funktionen für den Abgleich. Unbekannte Speicherfelder werden nie überschrieben.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.FilamentSyncCore = api;
})(globalThis, function () {
  'use strict';
  const keys = [
    'filamentlager-v1', 'filamentlager-jobs-v1', 'filamentlager-planned-jobs-v1',
    'filamentlager-projects-v1', 'filamentlager-shopping-v1', 'filamentlager-price-offers-v1',
    'filamentlager-drying-v1', 'filamentlager-printers-v1', 'filamentlager-manufacturers-v1',
    'filamentlager-settings-v1', 'filamentlager-tare-profiles-v1', 'filamentlager-inventories-v1'
  ];
  const labels = ['Materialbestand, erfasste Drucke und Inventur', 'Materialbestand und erfasste Drucke',
    'Geplante Drucke', 'Projekte', 'Einkaufsliste', 'Preisangebote', 'Trocknungen',
    'Drucker', 'Hersteller', 'Einstellungen', 'Spulengewichte', 'Inventurprotokoll'];
  const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const canonical = value => {
    if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
    if (object(value)) return '{' + Object.keys(value).sort().map(k => JSON.stringify(k) + ':' + canonical(value[k])).join(',') + '}';
    return JSON.stringify(value) ?? 'undefined';
  };
  const equal = (a, b) => canonical(a) === canonical(b);
  const pick = (source, names) => Object.fromEntries(names.filter(k => Object.hasOwn(source || {}, k)).map(k => [k, source[k]]));
  function valid(snapshot) {
    if (!object(snapshot) || Object.keys(snapshot).some(k => !keys.includes(k))) return false;
    return Object.entries(snapshot).every(([key, value]) => {
      if (key === keys[9] || key === keys[10]) return object(value);
      if (!Array.isArray(value)) return false;
      if (key === keys[8]) return value.every(item => typeof item === 'string');
      if (key === keys[0]) return value.every(item => object(item) && typeof item.brand === 'string' &&
        typeof item.type === 'string' && Number.isFinite(Number(item.currentWeight)) && Number(item.currentWeight) >= 0);
      return value.every(object);
    });
  }
  function choose(base, local, remote) {
    if (equal(local, remote)) return { value: local };
    if (equal(local, base)) return { value: remote };
    if (equal(remote, base)) return { value: local };
    return null;
  }
  function mergeObject(base, local, remote) {
    const result = {};
    for (const key of new Set([...Object.keys(base), ...Object.keys(local), ...Object.keys(remote)])) {
      const choice = choose(base[key], local[key], remote[key]);
      if (!choice) return null;
      if (choice.value !== undefined) Object.defineProperty(result, key, { value: choice.value, enumerable: true, writable: true, configurable: true });
    }
    return { value: result };
  }
  function mergeArray(base, local, remote) {
    const identity = item => typeof item === 'string' ? 's:' + item :
      object(item) && (typeof item.id === 'string' || typeof item.id === 'number') && String(item.id) ? 'i:' + item.id : null;
    function index(list) {
      const map = new Map();
      for (const item of list) {
        const id = identity(item);
        if (!id || map.has(id)) return null;
        map.set(id, item);
      }
      return map;
    }
    const b = index(base), l = index(local), r = index(remote);
    if (!b || !l || !r) return null;
    const result = [];
    for (const id of new Set([...l.keys(), ...r.keys(), ...b.keys()])) {
      const choice = choose(b.get(id), l.get(id), r.get(id));
      if (!choice) return null;
      if (choice.value !== undefined) result.push(choice.value);
    }
    return { value: result };
  }
  function mergeSettings(base, local, remote) {
    const b = { ...base }, l = { ...local }, r = { ...remote }, lists = {};
    for (const field of ['spareParts', 'printLibrary', 'projectTemplates', 'dashboardWidgets']) {
      if (Array.isArray(l[field]) && Array.isArray(r[field]) && (b[field] === undefined || Array.isArray(b[field]))) {
        const merged = mergeArray(b[field] || [], l[field], r[field]);
        if (!merged) return null;
        lists[field] = merged.value; delete b[field]; delete l[field]; delete r[field];
      }
    }
    if (object(l.favoriteProducts) && object(r.favoriteProducts) &&
      (b.favoriteProducts === undefined || object(b.favoriteProducts))) {
      const merged = mergeObject(b.favoriteProducts || {}, l.favoriteProducts, r.favoriteProducts);
      if (!merged) return null;
      lists.favoriteProducts = merged.value;
      delete b.favoriteProducts; delete l.favoriteProducts; delete r.favoriteProducts;
    }
    const other = mergeObject(b, l, r);
    return other ? { value: { ...other.value, ...lists } } : null;
  }
  function merge(base, local, remote, decisions = {}) {
    if (!valid(local) || !valid(remote) || (base !== null && !valid(base))) throw new Error('Ungültiger Datenstand.');
    // Ein geleerter Browserspeicher kann auch alle anderen Listen betreffen.
    // Deshalb bei verschwundenem Lager den gesamten Stand nur nach Auswahl übernehmen.
    if (Array.isArray(base?.[keys[0]]) && base[keys[0]].length > 0) {
      const localHasStock = Array.isArray(local[keys[0]]) && local[keys[0]].length > 0;
      const remoteHasStock = Array.isArray(remote[keys[0]]) && remote[keys[0]].length > 0;
      if (localHasStock !== remoteHasStock) {
        if (decisions['empty-stock'] === 'local') return { snapshot: local, conflicts: [] };
        if (decisions['empty-stock'] === 'remote') return { snapshot: remote, conflicts: [] };
        return { snapshot: {}, conflicts: [{ id: 'empty-stock', label: 'Materialbestand vollständig leer · gesamten Datenstand wählen' }] };
      }
    }
    // Ältere Clients kennen das Inventurprotokoll noch nicht. Ein fehlendes Feld
    // darf einen bereits synchronisierten Verlauf nicht löschen.
    if (base && Object.hasOwn(base, keys[11]) && !Object.hasOwn(remote, keys[11])) {
      remote = { ...remote, [keys[11]]: base[keys[11]] };
    }
    // Ältere App-Versionen kennen diese Listen noch nicht. Ein fehlendes Feld
    // darf sie nicht löschen. Eine leere Liste bleibt eine ausdrückliche Löschung.
    const settingsKey = keys[9], baseSettings = base?.[settingsKey];
    for (const field of ['printProfiles', 'spareParts', 'printLibrary', 'favoriteProducts', 'projectTemplates', 'dashboardWidgets']) {
      if (object(baseSettings) && Object.hasOwn(baseSettings, field)) {
        if (object(local[settingsKey]) && !Object.hasOwn(local[settingsKey], field)) {
          local = { ...local, [settingsKey]: { ...local[settingsKey], [field]: baseSettings[field] } };
        }
        if (object(remote[settingsKey]) && !Object.hasOwn(remote[settingsKey], field)) {
          remote = { ...remote, [settingsKey]: { ...remote[settingsKey], [field]: baseSettings[field] } };
        }
      }
    }
    const result = {}, conflicts = [];
    const groups = [{ id: 'stock', names: [keys[0], keys[1], keys[11]], label: labels[0] },
      ...keys.slice(2, 11).map((key, index) => ({ id: key, names: [key], label: labels[index + 2] }))];
    for (const group of groups) {
      const b = pick(base, group.names), l = pick(local, group.names), r = pick(remote, group.names);
      let choice = choose(b, l, r);
      if (!choice && group.names.length === 1) {
        const key = group.names[0], bv = b[key], lv = l[key], rv = r[key];
        if (Array.isArray(lv) && Array.isArray(rv) && (bv === undefined || Array.isArray(bv))) {
          const merged = mergeArray(bv || [], lv, rv);
          if (merged) choice = { value: { [key]: merged.value } };
        } else if (object(lv) && object(rv) && (bv === undefined || object(bv))) {
          const merged = key === settingsKey ? mergeSettings(bv || {}, lv, rv) : mergeObject(bv || {}, lv, rv);
          if (merged) choice = { value: { [key]: merged.value } };
        }
      }
      if (!choice) {
        if (decisions[group.id] === 'local') choice = { value: l };
        else if (decisions[group.id] === 'remote') choice = { value: r };
        else { conflicts.push({ id: group.id, label: group.label }); continue; }
      }
      Object.assign(result, choice.value);
    }
    return { snapshot: result, conflicts };
  }
  return { keys, valid, equal, merge };
});
