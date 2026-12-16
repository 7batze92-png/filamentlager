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
  // Ein Kalendertermin ermöglicht eine Erinnerung auch bei geschlossener App.
  function calendarReminder(value, now = new Date()) {
    const expiryDay = dateNumber(value);
    if (expiryDay === null || status(value, today(now)).kind === 'expired') return '';
    const reminderDay = new Date(expiryDay - 14 * dayMs).toISOString().slice(0, 10);
    const [year, month, day] = reminderDay.split('-').map(Number);
    let start = new Date(year, month - 1, day, 9, 0, 0);
    if (start <= now) start = new Date(now.getTime() + 60000);
    if (today(start) > value) return '';
    const end = new Date(start.getTime() + 15 * 60000);
    const localStamp = date => today(date).replace(/-/g, '') + 'T' +
      [date.getHours(), date.getMinutes(), date.getSeconds()].map(n => String(n).padStart(2, '0')).join('');
    const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
    const lines = [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Filamentlager//Schluessel-Erinnerung//DE',
      'CALSCALE:GREGORIAN', 'BEGIN:VEVENT', 'UID:filamentlager-token-' + value + '@filamentlager.invalid',
      'DTSTAMP:' + stamp, 'DTSTART:' + localStamp(start), 'DTEND:' + localStamp(end),
      'SUMMARY:GitHub-Schlüssel für Filamentlager erneuern',
      'DESCRIPTION:Der Schlüssel läuft am ' + format(value) + ' ab. Bitte vor Ablauf erneuern.',
      'BEGIN:VALARM', 'TRIGGER:PT0M', 'ACTION:DISPLAY',
      'DESCRIPTION:GitHub-Schlüssel für Filamentlager erneuern', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'
    ];
    // Kalenderzeilen nach UTF-8-Bytes falten, ohne Zeichen zu teilen.
    const encoder = new TextEncoder();
    return lines.map(line => {
      let result = '', length = 0;
      for (const char of line) {
        const size = encoder.encode(char).length;
        if (length + size > 75) { result += '\r\n '; length = 1; }
        result += char; length += size;
      }
      return result;
    }).join('\r\n') + '\r\n';
  }
  return { normalize, fromHeader, today, status, format, calendarReminder };
});
