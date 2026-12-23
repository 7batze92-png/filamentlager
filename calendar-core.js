// Kalenderexport für Silica-Prüfungen und Wartungen ohne externe Dienste.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.FilamentCalendarCore = api;
})(globalThis, function () {
  'use strict';
  const day = 86400000;
  const validDate = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) &&
    Number.isFinite(Date.parse(s + 'T00:00:00Z')) &&
    new Date(s + 'T00:00:00Z').toISOString().slice(0, 10) === s;
  const addDays = (s, n) => new Date(Date.parse(s + 'T00:00:00Z') + n * day).toISOString().slice(0, 10);
  const positive = n => Number.isFinite(Number(n)) ? Math.max(0, Number(n)) : 0;
  const dateText = s => validDate(s) ? s.split('-').reverse().join('.') : '';
  function events({ spools = [], printers = [], today, interval, lastDrying, isResin, label, silicaInfo, hours, horizon = 30, types = ['silica', 'maintenance'] }) {
    if (!validDate(today)) return [];
    const end = addDays(today, [7, 30, 90, 365].includes(Number(horizon)) ? Number(horizon) : 30);
    const rows = new Map(), enabled = new Set(types);
    function put(id, kind, due, title, description) {
      if (!id || !validDate(due) || due > end || rows.has(id)) return;
      rows.set(id, { id, kind, due, date: due < today ? today : due, title, description });
    }
    if (enabled.has('silica')) for (const spool of spools) {
      if (!spool?.id || isResin(spool)) continue;
      const info = silicaInfo(spool, lastDrying(spool), interval, today);
      if (!info) continue;
      put('silica:' + spool.id, 'silica', info.dueDate, 'Silica-Gel prüfen · ' + label(spool),
        (info.issue ? 'Silica-Gel wurde als auffällig markiert. ' : '') +
        'Behälter und Trockenmittel prüfen. Fällig am ' + dateText(info.dueDate) + '.');
    }
    if (enabled.has('maintenance')) for (const printer of printers) {
      if (!printer?.id) continue;
      const currentHours = positive(hours(printer.id));
      for (const task of Array.isArray(printer.maintenanceTasks) ? printer.maintenanceTasks : []) {
        if (!task?.id || !task.name) continue;
        const base = task.lastDate || task.startDate;
        const days = Math.floor(positive(task.intervalDays)), cycle = positive(task.intervalHours);
        const dueDate = validDate(base) && days > 0 && days <= 36500 ? addDays(base, days) : '';
        const hoursDue = cycle > 0 && positive(task.lastHours ?? task.startHours) + cycle <= currentHours + 0.00001;
        const due = hoursDue && (!dueDate || dueDate > today) ? today : dueDate;
        if (!due) continue;
        put('maintenance:' + printer.id + ':' + task.id, 'maintenance', due,
          'Wartung · ' + [printer.brand, printer.model].filter(Boolean).join(' ') + ' · ' + task.name,
          'Wartungsaufgabe prüfen.' + (dueDate ? ' Termin ' + dateText(dueDate) + '.' : '') +
          (hoursDue ? ' Betriebsstundenintervall erreicht.' : ''));
      }
    }
    return [...rows.values()].sort((a, b) => a.date.localeCompare(b.date) || a.due.localeCompare(b.due) || a.title.localeCompare(b.title, 'de'));
  }
  const escape = s => String(s ?? '').replace(/\\/g, '\\\\').replace(/\r\n|\r|\n/g, '\\n').replace(/;/g, '\\;').replace(/,/g, '\\,');
  const bytes = s => new TextEncoder().encode(s).length;
  function fold(line) {
    let result = '', chunk = '', size = 0;
    for (const char of line) {
      const length = bytes(char);
      if (size + length > 75) { result += chunk + '\r\n'; chunk = ' '; size = 1; }
      chunk += char; size += length;
    }
    return result + chunk;
  }
  const stamp = date => date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const localStamp = d => [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('') +
    'T' + [d.getHours(), d.getMinutes(), d.getSeconds()].map(x => String(x).padStart(2, '0')).join('');
  function calendar(rows, now = new Date()) {
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Filamentlager//Wartung//DE', 'CALSCALE:GREGORIAN'];
    for (const row of rows) {
      if (!validDate(row.date) || !row.id) continue;
      const [y, m, d] = row.date.split('-').map(Number);
      let start = new Date(y, m - 1, d, 9, 0, 0);
      if (start <= now) start = new Date(now.getTime() + 5 * 60000);
      const end = new Date(start.getTime() + 15 * 60000);
      lines.push('BEGIN:VEVENT', 'UID:' + encodeURIComponent(row.id) + '@filamentlager.local',
        'DTSTAMP:' + stamp(now), 'DTSTART:' + localStamp(start), 'DTEND:' + localStamp(end),
        'SUMMARY:' + escape(row.title), 'DESCRIPTION:' + escape(row.description),
        'BEGIN:VALARM', 'TRIGGER:PT0M', 'ACTION:DISPLAY', 'DESCRIPTION:' + escape(row.title),
        'END:VALARM', 'END:VEVENT');
    }
    lines.push('END:VCALENDAR');
    return lines.map(fold).join('\r\n') + '\r\n';
  }
  return { validDate, events, calendar, escape, fold };
});
