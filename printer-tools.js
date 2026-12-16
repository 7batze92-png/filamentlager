// Wartung und Stromkosten. Alle Daten bleiben in der lokalen Sicherung der App.
window.createPrinterTools = function (ctx) {
  const { getPrinters, getJobs, getSettings, savePrinters, esc, money, localToday, formatDate, showNotice } = ctx;
  const el = id => document.getElementById(id);
  const uid = () => crypto.randomUUID();
  const positive = n => Number.isFinite(Number(n)) ? Math.max(0, Number(n)) : 0;
  const roundMoney = n => Math.round((n + Number.EPSILON) * 100) / 100;
  const hoursText = n => positive(n).toLocaleString('de-DE', { maximumFractionDigits: 2 });
  const findPrinter = id => getPrinters().find(p => p.id === id);
  const normalizeModel = value => String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  function powerPreset(brand, model) {
    const b = normalizeModel(brand);
    let m = normalizeModel(model);
    if (b && m.startsWith(b)) m = m.slice(b.length);
    if (b === 'elegoo' && ['centauricarbon2', 'centauricarbon2combo'].includes(m)) {
      return { watts: 110, materials: { PLA: 110, PETG: 180, TPU: 110 }, note: 'PLA/TPU 110 W, PETG 180 W · Praxistest', url: 'https://drucktipps3d.de/centauri-carbon-2-combo-elegoos-erster-multifarbdrucker/' };
    }
    if (b === 'sovol' && m === 'sv01') return { watts: 103, materials: {}, note: '103 W · Praxistest', url: 'https://makerfun3d.com/first-look-sovol-3d-sv01-3d-direct-drive-3d-printer' };
    if (b === 'elegoo' && m === 'mars2pro') return { watts: 30, materials: {}, note: '30 W · Richtwert aus einem Messbericht', url: 'https://www.reddit.com/r/ElegooMars/comments/1grbkcz/wattage_of_mars_2_pro/' };
    if (b === 'elegoo' && ['saturn', 'saturn1', 'saturn1generation', 'saturnerstegeneration', 'saturnfirstgeneration', 'saturn4k'].includes(m)) {
      return { watts: 60, materials: {}, note: '60 W · vorläufige Schätzung', url: 'https://www.3dpricetag.com/guides/3d-printing-electricity-costs' };
    }
    return null;
  }
  function energy(printer, hours, materials = []) {
    const baseWatts = positive(printer?.averageWatts);
    const profiles = printer?.materialWatts || {};
    const entries = Array.isArray(materials) ? materials.filter(m => positive(m.quantity) > 0) : [];
    const sum = entries.reduce((n, m) => n + positive(m.quantity), 0);
    const watts = sum ? entries.reduce((n, m) => {
      const type = String(m.type || '').toUpperCase().match(/^(PLA|PETG|TPU)\b/)?.[1];
      return n + (positive(profiles[type]) || baseWatts) * positive(m.quantity);
    }, 0) / sum : baseWatts;
    const rate = positive(getSettings().electricityRate);
    const kWh = watts * positive(hours) / 1000;
    return { watts, rate, kWh, cost: roundMoney(kWh * rate), configured: watts > 0 && rate > 0 };
  }
  function trackedHours(printerId) {
    const prints = new Map();
    for (const job of getJobs()) {
      if (job.printerId !== printerId) continue;
      const key = job.printId || job.id;
      const hours = positive(job.durationHours), minuteHours = Math.round(hours * 60) / 60;
      const duration = Math.abs(hours - minuteHours) <= 0.00005001 ? minuteHours : hours;
      prints.set(key, Math.max(prints.get(key) || 0, duration));
    }
    return Math.round([...prints.values()].reduce((a, b) => a + b, 0) * 10000) / 10000;
  }
  const roundHours = n => Math.round(n * 10000) / 10000;
  const totalMinutes = n => Math.round(positive(n) * 60);
  function formatOperatingHours(value) {
    const minutes = totalMinutes(value);
    return hoursText(Math.floor(minutes / 60)) + ' h ' + (minutes % 60) + ' min';
  }
  function fillHoursMinutes(hoursId, minutesId, value) {
    const minutes = totalMinutes(value);
    el(hoursId).value = Math.floor(minutes / 60);
    el(minutesId).value = minutes % 60;
  }
  function readHoursMinutes(hoursId, minutesId, original = 0) {
    const minutes = positive(el(hoursId).value) * 60 + positive(el(minutesId).value);
    // Beim unveränderten Speichern ältere, genauer erfasste Werte erhalten.
    return minutes === totalMinutes(original) ? original : roundHours(minutes / 60);
  }
  function operatingHours(printerId) {
    const printer = findPrinter(printerId);
    return roundHours(positive(printer?.operatingHoursBase) + trackedHours(printerId));
  }
  function setOperatingHours(printer, total) {
    const tracked = trackedHours(printer.id);
    if (!Number.isFinite(total) || totalMinutes(total) < totalMinutes(tracked) || total < 0) return false;
    total = Math.max(total, tracked);
    const base = roundHours(total - tracked);
    // Vor der ersten Kalibrierung verwendeten Wartungspläne nur die erfassten Stunden.
    // Ihre Zählerstände werden einmalig auf den Gesamtzähler umgestellt.
    if (printer.operatingHoursBase == null && base > 0 && Array.isArray(printer.maintenanceTasks)) {
      const shift = value => roundHours(positive(value) + base);
      printer.maintenanceTasks = printer.maintenanceTasks.map(task => ({
        ...task,
        ...(task.startHours != null ? { startHours: shift(task.startHours) } : {}),
        ...(task.lastHours != null ? { lastHours: shift(task.lastHours) } : {}),
        ...(Array.isArray(task.log) ? { log: task.log.map(entry => ({
          ...entry, ...(entry.hours != null ? { hours: shift(entry.hours) } : {})
        })) } : {})
      }));
    }
    printer.operatingHoursBase = base;
    return true;
  }
  const dayNumber = date => /^\d{4}-\d{2}-\d{2}$/.test(date || '') ? Date.parse(date + 'T00:00:00Z') / 86400000 : NaN;
  function status(task, hours, today = localToday()) {
    const baseDay = dayNumber(task.lastDate || task.startDate);
    const nowDay = dayNumber(today);
    const days = positive(task.intervalDays);
    const cycleHours = positive(task.intervalHours);
    const baseHours = positive(task.lastHours ?? task.startHours);
    const daysLeft = days && Number.isFinite(baseDay) ? baseDay + days - nowDay : null;
    const hoursLeft = cycleHours ? Math.round((baseHours + cycleHours - hours) * 10000) / 10000 : null;
    const due = (daysLeft !== null && daysLeft <= 0) || (hoursLeft !== null && hoursLeft <= 0);
    const soon = !due && ((daysLeft !== null && daysLeft <= Math.min(7, Math.max(1, Math.floor(days * .1)))) || (hoursLeft !== null && hoursLeft <= Math.min(10, Math.max(.1, cycleHours * .1))));
    const parts = [];
    if (daysLeft !== null) parts.push(daysLeft < 0 ? Math.abs(daysLeft) + ' Tage überfällig' : daysLeft === 0 ? 'Heute fällig' : 'In ' + daysLeft + ' Tagen');
    if (hoursLeft !== null) parts.push(hoursLeft <= 0 ? 'Stundenintervall erreicht' : 'In ' + formatOperatingHours(hoursLeft) + ' Druckzeit');
    return { level: due ? 'due' : soon ? 'soon' : 'ok', parts };
  }
  function templates(printer) {
    return /resin|sla|msla|dpl/i.test(printer.technology || '') ? [
      ['Druckplatte reinigen und prüfen', 7, 0],
      ['Wanne und Folie auf Schäden prüfen', 30, 50],
      ['Z-Achse prüfen und nach Herstellerangabe warten', 90, 150]
    ] : [
      ['Druckplatte reinigen und prüfen', 7, 0],
      ['Düse und Extruder prüfen', 30, 100],
      ['Führungen und Riemen prüfen', 90, 250]
    ];
  }
  const taskList = p => Array.isArray(p.maintenanceTasks) ? p.maintenanceTasks.filter(t => t && typeof t === 'object' && t.id) : [];
  function badge(s) {
    return '<span class="maintenance-badge ' + s.level + '">' + (s.level === 'due' ? 'Fällig' : s.level === 'soon' ? 'Demnächst' : 'Im Intervall') + '</span>';
  }
  function render() {
    const list = el('maintenanceList'), dashboard = el('maintenanceDashboard');
    if (!list || !dashboard) return;
    const printers = getPrinters();
    list.innerHTML = printers.length ? printers.map(p => {
      const hours = operatingHours(p.id), tasks = taskList(p);
      const rows = tasks.map(t => {
        const s = status(t, hours);
        const log = Array.isArray(t.log) ? t.log : [];
        return '<article class="maintenance-task"><div class="maintenance-task-head"><strong>' + esc(t.name) + '</strong>' + badge(s) + '</div>' +
          '<div class="record-meta">' + esc(s.parts.join(' · ')) + '</div>' +
          '<div class="record-meta">' + (t.lastDate ? 'Zuletzt erledigt: ' + formatDate(t.lastDate) : 'Planstart: ' + formatDate(t.startDate)) + '</div>' +
          (log.length ? '<details class="maintenance-log"><summary>Wartungsverlauf (' + log.length + ')</summary>' + log.map((l,i) => '<div>' + formatDate(l.date) + ' · Zählerstand ' + formatOperatingHours(l.hours) + ' <button class="small-btn" data-maint-log-delete="' + esc(t.id) + '" data-log-index="' + i + '" data-printer="' + esc(p.id) + '">Entfernen</button></div>').reverse().join('') + '</details>' : '') +
          '<div class="record-actions"><button class="small-btn" data-maint-done="' + esc(t.id) + '" data-printer="' + esc(p.id) + '">Erledigt eintragen</button>' +
          '<button class="small-btn" data-maint-edit="' + esc(t.id) + '" data-printer="' + esc(p.id) + '">Bearbeiten</button>' +
          '<button class="small-btn delete" data-maint-delete="' + esc(t.id) + '" data-printer="' + esc(p.id) + '">Entfernen</button></div></article>';
      }).join('');
      return '<section class="record-card maintenance-printer"><h3>' + esc(p.brand + ' ' + p.model) + '</h3>' +
        '<div class="record-meta">' + formatOperatingHours(hours) + ' Betriebszeit gesamt · ' + formatOperatingHours(trackedHours(p.id)) + ' erfasste Druckzeit</div>' +
        (rows || '<p class="hint">Noch keine Wartungsaufgaben eingetragen.</p>') +
        '<div class="record-actions"><button class="small-btn" data-maint-add="' + esc(p.id) + '">＋ Aufgabe</button>' +
        (!tasks.length ? '<button class="small-btn" data-maint-template="' + esc(p.id) + '">Vorschläge übernehmen</button>' : '') + '</div></section>';
    }).join('') : '<div class="tab-empty">Füge zuerst einen Drucker hinzu.</div>';
    const alerts = printers.flatMap(p => taskList(p).map(t => ({ p, t, s: status(t, operatingHours(p.id)) })))
      .filter(x => x.s.level !== 'ok').sort((a, b) => (a.s.level === 'due' ? 0 : 1) - (b.s.level === 'due' ? 0 : 1));
    dashboard.hidden = !alerts.length;
    dashboard.innerHTML = alerts.length ? '<h3>Wartung am Drucker</h3>' + alerts.map(x =>
      '<div class="maintenance-task-head"><span>' + esc(x.p.brand + ' ' + x.p.model + ' · ' + x.t.name) + '</span>' + badge(x.s) + '</div>'
    ).join('') + '<button class="small-btn" data-goto="printers" data-workspace-open="printer-maintenance">Wartungsplan öffnen</button>' : '';
  }
  const dialog = '<dialog id="maintenanceDialog"><div class="modal-head"><h2 id="maintenanceTitle">Wartungsaufgabe</h2><p id="maintenanceSubtitle"></p></div>' +
    '<form class="form" id="maintenanceForm"><input type="hidden" id="maintenancePrinter"><input type="hidden" id="maintenanceId">' +
    '<div class="field full"><label for="maintenanceName">Wartungsaufgabe</label><input id="maintenanceName" required maxlength="120"></div>' +
    '<div class="field"><label for="maintenanceDays">Intervall in Tagen</label><input id="maintenanceDays" type="number" min="1" max="3650" step="1" placeholder="Optional"></div>' +
    '<div class="field"><label for="maintenanceHours">Intervall in Druckstunden</label><input id="maintenanceHours" type="number" min="0.1" max="100000" step="0.1" placeholder="Optional"></div>' +
    '<div class="field full hint">Mindestens ein Intervall angeben. Bei zwei Intervallen gilt das zuerst erreichte. Die Werte nach Herstellerangaben anpassen.</div>' +
    '<div class="modal-actions"><button type="button" class="button" id="maintenanceCancel">Abbrechen</button><button type="submit" class="button primary">Speichern</button></div></form></dialog>' +
    '<dialog id="maintenanceDoneDialog"><div class="modal-head"><h2>Wartung erledigt</h2><p id="maintenanceDoneTitle"></p></div>' +
    '<form class="form" id="maintenanceDoneForm"><input type="hidden" id="donePrinter"><input type="hidden" id="doneTask">' +
    '<div class="field"><label for="doneDate">Wartungsdatum</label><input id="doneDate" type="date" required></div>' +
    '<div class="field"><label for="doneHours">Betriebszeit bei Wartung</label><div class="duration-inputs"><input id="doneHours" type="number" min="0" step="1" aria-label="Stunden bei Wartung" required><input id="doneMinutes" type="number" min="0" max="59" step="1" aria-label="Minuten bei Wartung" required></div></div>' +
    '<div class="modal-actions"><button type="button" class="button" id="doneCancel">Abbrechen</button><button type="submit" class="button primary">Erledigung speichern</button></div></form></dialog>';
  document.body.insertAdjacentHTML('beforeend', dialog);
  function openTask(p, t) {
    el('maintenanceForm').reset();
    el('maintenancePrinter').value = p.id; el('maintenanceId').value = t?.id || '';
    el('maintenanceTitle').textContent = t ? 'Wartungsaufgabe bearbeiten' : 'Wartungsaufgabe hinzufügen';
    el('maintenanceSubtitle').textContent = p.brand + ' ' + p.model;
    el('maintenanceName').value = t?.name || '';
    el('maintenanceDays').value = t?.intervalDays || '';
    el('maintenanceHours').value = t?.intervalHours || '';
    el('maintenanceDays').setCustomValidity('');
    el('maintenanceDialog').showModal();
  }
  el('maintenanceList').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const p = findPrinter(b.dataset.printer || b.dataset.maintAdd || b.dataset.maintTemplate);
    if (!p) return;
    const tasks = taskList(p);
    if (b.dataset.maintAdd) return openTask(p);
    if (b.dataset.maintTemplate) {
      if (tasks.length) return;
      p.maintenanceTasks = templates(p).map(([name, intervalDays, intervalHours]) => ({
        id: uid(), name, intervalDays, intervalHours, startDate: localToday(), startHours: operatingHours(p.id), log: []
      }));
      savePrinters(); showNotice('Wartungsvorschläge übernommen'); return;
    }
    const t = tasks.find(x => x.id === (b.dataset.maintEdit || b.dataset.maintDone || b.dataset.maintDelete || b.dataset.maintLogDelete));
    if (!t) return;
    if (b.dataset.maintLogDelete) {
      if (confirm('Diesen Wartungseintrag entfernen?')) {
        t.log = (Array.isArray(t.log) ? t.log : []).filter((_, i) => i !== Number(b.dataset.logIndex));
        const latest = t.log.slice().sort((a,b) => (a.date || '').localeCompare(b.date || '') || positive(a.hours)-positive(b.hours)).at(-1);
        t.lastDate = latest?.date || ''; t.lastHours = latest ? positive(latest.hours) : null;
        savePrinters(); showNotice('Wartungseintrag entfernt');
      }
      return;
    }
    if (b.dataset.maintEdit) return openTask(p, t);
    if (b.dataset.maintDelete) {
      if (confirm('Wartungsaufgabe einschließlich ihres Verlaufs entfernen?')) {
        p.maintenanceTasks = tasks.filter(x => x.id !== t.id); savePrinters(); showNotice('Wartungsaufgabe entfernt');
      }
      return;
    }
    if (b.dataset.maintDone) {
      el('donePrinter').value = p.id; el('doneTask').value = t.id;
      el('maintenanceDoneTitle').textContent = t.name;
      el('doneDate').value = localToday(); el('doneDate').max = localToday();
      fillHoursMinutes('doneHours', 'doneMinutes', operatingHours(p.id));
      el('doneHours').setCustomValidity('');
      el('maintenanceDoneDialog').showModal();
    }
  });
  el('maintenanceDays').addEventListener('input', () => el('maintenanceDays').setCustomValidity(''));
  el('maintenanceHours').addEventListener('input', () => el('maintenanceDays').setCustomValidity(''));
  el('maintenanceForm').addEventListener('submit', e => {
    e.preventDefault();
    const p = findPrinter(el('maintenancePrinter').value); if (!p) return;
    const days = positive(el('maintenanceDays').value), hours = positive(el('maintenanceHours').value);
    if (!days && !hours) { el('maintenanceDays').setCustomValidity('Bitte mindestens ein Intervall eingeben.'); el('maintenanceDays').reportValidity(); return; }
    const tasks = taskList(p), old = tasks.find(t => t.id === el('maintenanceId').value);
    const task = { ...(old || { id: uid(), startDate: localToday(), startHours: operatingHours(p.id), log: [] }),
      name: el('maintenanceName').value.trim(), intervalDays: days, intervalHours: hours };
    if (!task.name) return;
    p.maintenanceTasks = old ? tasks.map(t => t.id === old.id ? task : t) : [...tasks, task];
    savePrinters(); el('maintenanceDialog').close(); showNotice('Wartungsaufgabe gespeichert');
  });
  el('maintenanceDoneForm').addEventListener('submit', e => {
    e.preventDefault();
    const p = findPrinter(el('donePrinter').value), t = p && taskList(p).find(x => x.id === el('doneTask').value);
    if (!t) return;
    const current = operatingHours(p.id), hours = readHoursMinutes('doneHours', 'doneMinutes', current);
    if (totalMinutes(hours) > totalMinutes(current)) {
      el('doneHours').setCustomValidity('Der Zählerstand darf den aktuellen Gesamtzähler nicht überschreiten.');
      el('doneHours').reportValidity(); return;
    }
    const date = el('doneDate').value;
    t.log = [...(Array.isArray(t.log) ? t.log : []), { date, hours }];
    const latest = t.log.slice().sort((a,b) => (a.date || '').localeCompare(b.date || '') || positive(a.hours)-positive(b.hours)).at(-1);
    t.lastDate = latest.date; t.lastHours = positive(latest.hours);
    savePrinters(); el('maintenanceDoneDialog').close(); showNotice('Wartung gespeichert');
  });
  for (const id of ['doneHours', 'doneMinutes']) el(id).addEventListener('input', () => el('doneHours').setCustomValidity(''));
  el('maintenanceCancel').onclick = () => el('maintenanceDialog').close();
  el('doneCancel').onclick = () => el('maintenanceDoneDialog').close();
  return { render, energy, trackedHours, operatingHours, setOperatingHours, formatOperatingHours,
    fillHoursMinutes, readHoursMinutes, powerPreset };
};
