(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.FilamentLibraryCore = api;
})(globalThis, function () {
  'use strict';
  const model = /\.(stl|3mf)$/i;
  const print = /\.(gcode|gco|g|ctb|cbddlp|goo|photon|pws|pwmo|pwms|phz|cxdlp|fdg|sl1s?|uvj|lys)$/i;
  function parseCsv(text) {
    text = String(text).replace(/^\uFEFF/, '');
    const first = text.split(/\r?\n/, 1)[0], separator = first.includes(';') && !first.includes(',') ? ';' : ',';
    const rows = []; let row = [], field = '', quoted = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (quoted) {
        if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
        else if (c === '"') quoted = false;
        else field += c;
      } else if (c === '"' && !field) quoted = true;
      else if (c === separator) { row.push(field); field = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        row.push(field); if (row.some(Boolean)) rows.push(row); row = []; field = '';
      } else field += c;
    }
    if (quoted) throw new Error('Die CSV-Datei enthält ein offenes Anführungszeichen.');
    row.push(field); if (row.some(Boolean)) rows.push(row);
    if (!rows.length) return [];
    const headers = rows.shift().map(s => s.trim());
    if (!headers.includes('Bibliothek')) throw new Error('Die Spalte „Bibliothek“ fehlt in der CSV-Datei.');
    return rows.map(values => Object.fromEntries(headers.map((h, i) => [h, values[i] || ''])));
  }
  function safePath(value) {
    const path = String(value || '').replace(/\\/g, '/');
    const parts = path.split('/');
    return path.length <= 1000 && parts.length >= 2 && parts.every(p =>
      p && p !== '.' && p !== '..' && !/[\x00-\x1f:]/.test(p)) ? parts : null;
  }
  function fileKind(name) {
    return /\.gcode\.3mf$/i.test(name) || print.test(name) ? 'print' : model.test(name) ? 'model' : '';
  }
  async function catalog(rows, hash) {
    const groups = new Map(), seen = new Set();
    for (const row of rows) {
      const parts = safePath(row.Bibliothek);
      if (!parts) continue;
      const name = parts[parts.length - 1], kind = fileKind(name), path = parts.join('/'), key = path.toLowerCase();
      if (!kind || seen.has(key)) continue;
      seen.add(key);
      const folder = parts.slice(0, -1).join('/'), groupKey = folder.toLowerCase().normalize('NFC');
      if (!groups.has(groupKey)) groups.set(groupKey, { title: parts[parts.length - 2].slice(0, 160), files: [] });
      groups.get(groupKey).files.push({ path, name, kind });
    }
    const entries = [], files = {};
    for (const [key, group] of groups) {
      const id = 'lib-' + (await hash(key)).slice(0, 32);
      entries.push({ id, title: group.title, kind: 'local',
        models: group.files.filter(f => f.kind === 'model').length,
        prints: group.files.filter(f => f.kind === 'print').length });
      files[id] = group.files;
    }
    return { entries, files };
  }
  function mergeCatalog(existing, incoming) {
    const map = new Map((Array.isArray(existing) ? existing : []).filter(e => e && e.id).map(e => [e.id, e]));
    for (const entry of incoming) {
      const previous = map.get(entry.id);
      map.set(entry.id, { ...previous, ...entry, ...(previous?.customTitle ? { title: previous.title } : {}) });
    }
    return [...map.values()];
  }
  function safeUrl(value) {
    try {
      const url = new URL(String(value || '').trim());
      return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? url.href : '';
    } catch { return ''; }
  }
  function draft(entry, id, date) {
    return { id, name: entry.title, date, quantity: 0, unit: 'g', spoolId: '', printerId: '',
      durationHours: 0, reserveMaterial: false, libraryId: entry.id, draft: true,
      createdAt: new Date().toISOString() };
  }
  return { parseCsv, safePath, fileKind, catalog, mergeCatalog, safeUrl, draft };
});
