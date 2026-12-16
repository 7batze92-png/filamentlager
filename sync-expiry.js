// Datumsberechnung für die lokale Erinnerung an den GitHub-Schlüssel.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.FilamentSyncExpiry = api;
})(globalThis, function () {
  'use strict';
  const dayMs = 86400000;
  function dateNumber(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
    const [year, month, day] = value.split('-').map(Number);
    if (year < 1000) return null;
    const stamp = Date.UTC(year, month - 1, day);
    return new Date(stamp).toISOString().slice(0, 10) === value ? stamp : null;
  }
  function normalize(value) {
    return value === 'never' ? value : dateNumber(value) !== null ? value : '';
  }
  function fromHeader(value) {
    if (typeof value !== 'string') return '';
    const match = value.match(/^(\d{4}-\d{2}-\d{2})(?:\s|T|$)/);
    return match && dateNumber(match[1]) !== null ? match[1] : '';
  }
  function today(now = new Date()) {
    return [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'),
      String(now.getDate()).padStart(2, '0')].join('-');
  }
  function status(value, current = today()) {
    const expiry = normalize(value), currentDay = dateNumber(current);
    if (expiry === 'never') return { kind: 'none' };
    if (!expiry || currentDay === null) return { kind: 'unknown' };
    const days = Math.round((dateNumber(expiry) - currentDay) / dayMs);
    return { kind: days < 0 ? 'expired' : days <= 14 ? 'soon' : 'ok', days };
  }
  function format(value) {
    const stamp = dateNumber(value);
    return stamp === null ? '' : new Intl.DateTimeFormat('de-DE', {
      day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC'
    }).format(new Date(stamp));
  }
  return { normalize, fromHeader, today, status, format };
});
