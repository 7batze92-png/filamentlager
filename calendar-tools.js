// Termine als Kalenderdatei exportieren. Der Lagerbestand bleibt unverändert.
window.FilamentCalendarTools = (() => {
  'use strict';
  const el = id => document.getElementById(id);
  const node = (tag, text, cls) => {
    const n = document.createElement(tag);
    if (text != null) n.textContent = text;
    if (cls) n.className = cls;
    return n;
  };
  function init(app) {
    const core = window.FilamentCalendarCore;
    if (!core || !app) return;
    const dialog = node('dialog', null, 'calendar-dialog');
    dialog.id = 'calendarDialog';
    dialog.setAttribute('aria-labelledby', 'calendarTitle');
    dialog.innerHTML = '<div class="modal-head"><h2 id="calendarTitle">Wartungskalender exportieren</h2>' +
      '<p>Termine als Kalenderdatei (.ics) für deinen Kalender auf PC oder iPhone.</p></div>' +
      '<div class="calendar-body"><div class="calendar-options">' +
      '<label><input id="calendarSilica" type="checkbox"> Silica-Gel-Prüfungen</label>' +
      '<label><input id="calendarMaintenance" type="checkbox"> Druckerwartung</label></div>' +
      '<label class="calendar-range" for="calendarHorizon">Zeitraum<select id="calendarHorizon">' +
      '<option value="7">7 Tage</option><option value="30" selected>30 Tage</option>' +
      '<option value="90">90 Tage</option><option value="365">365 Tage</option></select></label>' +
      '<h3>Vorschau</h3><p id="calendarCount" role="status"></p><div id="calendarPreview" class="calendar-preview"></div>' +
      '<p class="hint">Überfällige Termine werden für heute exportiert. Zukünftige Stundenintervalle lassen sich ohne weitere Druckzeiten nicht datieren. Bereits erreichte Stundenintervalle erscheinen für heute.</p>' +
      '<p class="hint">Die Datei anschließend im Kalender öffnen und importieren. Änderungen in der App aktualisieren bereits importierte Termine nicht automatisch. Bei erneutem Import können Duplikate entstehen.</p></div>' +
      '<div class="modal-actions"><button type="button" class="button" id="calendarCancel">Schließen</button>' +
      '<button type="button" class="button primary" id="calendarDownload">Kalenderdatei herunterladen</button></div>';
    document.body.append(dialog);
    const typeList = () => [
      ...(el('calendarSilica').checked ? ['silica'] : []),
      ...(el('calendarMaintenance').checked ? ['maintenance'] : [])
    ];
    function rows() {
      const state = app.state();
      return core.events({ ...state, today: app.today(), interval: state.settings.silicaIntervalDays,
        lastDrying: app.lastDrying, isResin: app.isResin, label: app.label,
        silicaInfo: window.FilamentWorkshopCore.silicaInfo, hours: app.hours,
        horizon: Number(el('calendarHorizon').value), types: typeList() });
    }
    const dateText = value => value.split('-').reverse().join('.');
    function preview() {
      const entries = rows(), list = el('calendarPreview');
      list.replaceChildren();
      el('calendarCount').textContent = entries.length + (entries.length === 1 ? ' Termin' : ' Termine');
      el('calendarDownload').disabled = !entries.length;
      for (const row of entries.slice(0, 10)) {
        const item = node('div', null, 'calendar-preview-row');
        item.append(node('span', row.title), node('strong', dateText(row.date) + (row.due < row.date ? ' · überfällig' : '')));
        list.append(item);
      }
      if (entries.length > 10) list.append(node('p', 'Weitere Termine: ' + (entries.length - 10), 'hint'));
    }
    function open(types) {
      el('calendarSilica').checked = types.includes('silica');
      el('calendarMaintenance').checked = types.includes('maintenance');
      el('calendarHorizon').value = '30';
      preview(); dialog.showModal();
    }
    for (const [selector, types] of [
      ['#dashboardPanel > .panel-heading', ['silica', 'maintenance']],
      ['#dryingPanel > .panel-heading', ['silica']],
      ['#printersPanel .maintenance-section', ['maintenance']]
    ]) {
      const parent = document.querySelector(selector); if (!parent) continue;
      const button = node('button', 'Kalender exportieren', 'small-btn calendar-open');
      button.type = 'button'; button.onclick = () => open(types);
      if (parent.matches('.maintenance-section')) parent.insertBefore(button, parent.querySelector('#maintenanceList'));
      else parent.append(button);
    }
    for (const id of ['calendarSilica', 'calendarMaintenance', 'calendarHorizon']) el(id).onchange = preview;
    el('calendarCancel').onclick = () => dialog.close();
    el('calendarDownload').onclick = () => {
      const entries = rows(); if (!entries.length) return;
      const blob = new Blob([core.calendar(entries)], { type: 'text/calendar;charset=utf-8' });
      const url = URL.createObjectURL(blob), link = node('a');
      link.href = url; link.download = 'filamentlager-wartung.ics'; document.body.append(link);
      link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 30000);
      dialog.close(); app.notice('Kalenderdatei erstellt');
    };
  }
  return { init };
})();
