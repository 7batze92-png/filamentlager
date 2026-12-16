// Dashboard-Ansichten aus dem vorhandenen Lager und Druckverlauf.
window.DashboardUI = (() => {
  const el = id => document.getElementById(id);
  const colors = ['#a6e45b', '#72b6ff', '#f1bc64', '#b69cff', '#68d4c2', '#f28fa8', '#9eb6df'];
  function color(label) {
    let hash = 0;
    for (const char of label) hash = (hash * 31 + char.codePointAt(0)) >>> 0;
    return colors[hash % colors.length];
  }
  function empty(text) {
    return '<p class="dashboard-empty">' + text + '</p>';
  }
  function bar(label, value, total, display, esc) {
    const share = total > 0 ? Math.min(100, Math.max(0, 100 * value / total)) : 0;
    return '<div class="dashboard-bar-row"><div class="dashboard-bar-label"><span>' + esc(label) +
      '</span><strong>' + display + '</strong></div><div class="dashboard-track" aria-hidden="true">' +
      '<span style="width:' + share + '%;background:' + color(label) + '"></span></div></div>';
  }
  function countRows(rows) {
    const grouped = new Map();
    for (const row of rows) {
      const current = grouped.get(row.label) || { label: row.label, rolls: 0 };
      current.rolls += row.rolls;
      grouped.set(row.label, current);
    }
    return [...grouped.values()].sort((a, b) => b.rolls - a.rolls || a.label.localeCompare(b.label, 'de'));
  }
  function countChart(rows, esc, limit = Infinity) {
    const total = rows.reduce((sum, row) => sum + row.rolls, 0);
    if (!rows.length) return empty('Noch keine Rollen oder Gebinde im Lager.');
    return rows.slice(0, limit).map(row => bar(row.label, row.rolls, total,
      row.rolls.toLocaleString('de-DE'), esc)).join('') +
      (rows.length > limit ? '<small class="dashboard-more-note">Weitere ' + (rows.length - limit) + ' Materialarten</small>' : '');
  }
  function quantityChart(rows, { amount, esc }, limit = Infinity) {
    const units = ['g', 'ml'];
    const groups = units.map(unit => {
      const items = rows.filter(row => row.unit === unit)
        .sort((a, b) => b.quantity - a.quantity || a.label.localeCompare(b.label, 'de'));
      if (!items.length) return '';
      const total = items.reduce((sum, row) => sum + row.quantity, 0);
      return '<div class="dashboard-unit"><h4>' + (unit === 'g' ? 'Masse · Gramm' : 'Volumen · Milliliter') + '</h4>' +
        items.slice(0, limit).map(row => bar(row.label, row.quantity, total, amount(row.quantity, unit), esc)).join('') +
        (items.length > limit ? '<small class="dashboard-more-note">Weitere ' + (items.length - limit) + ' Materialarten</small>' : '') + '</div>';
    }).join('');
    return groups || empty('Noch keine Mengen erfasst.');
  }
  function renderInventory(rows, kinds, format) {
    const { esc } = format, counts = countRows(rows), total = kinds.filament + kinds.resin;
    const split = total ? '<div class="dashboard-split-track" aria-hidden="true">' +
      '<span style="width:' + (100 * kinds.filament / total) + '%"></span>' +
      '<span style="width:' + (100 * kinds.resin / total) + '%"></span></div>' : '';
    el('rollTypeSummary').innerHTML = split + '<div class="dashboard-kind-counts"><span>Filament <b>' +
      kinds.filament + '</b></span><span>Resin <b>' + kinds.resin + '</b></span></div>';
    el('dashboardRollPreview').innerHTML = countChart(counts, esc, 4);
    el('dashboardRollDetails').innerHTML = countChart(counts, esc);
    el('weightTypeSummary').innerHTML = quantityChart(rows, format, 4);
    el('dashboardStockDetails').innerHTML = quantityChart(rows, format);
  }
  function renderConsumption(rows, format) {
    const clean = rows.map(row => ({ ...row, label: row.label.replace(/\s*\((g|ml)\)$/, '') }));
    el('consumedTypeSummary').innerHTML = quantityChart(clean, format);
  }
  function init() {
    const buttons = [...document.querySelectorAll('[data-dashboard-tab]')];
    if (!buttons.length) return;
    function activate(name, focus = false) {
      const selected = buttons.find(button => button.dataset.dashboardTab === name);
      if (!selected) return;
      for (const button of buttons) {
        const active = button === selected;
        button.setAttribute('aria-selected', String(active)); button.tabIndex = active ? 0 : -1;
        el(button.getAttribute('aria-controls')).hidden = !active;
      }
      if (focus) selected.focus();
    }
    buttons.forEach((button, index) => {
      button.addEventListener('click', () => activate(button.dataset.dashboardTab));
      button.addEventListener('keydown', e => {
        const n = buttons.length, next = e.key === 'ArrowRight' ? (index + 1) % n :
          e.key === 'ArrowLeft' ? (index + n - 1) % n : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : -1;
        if (next >= 0) { e.preventDefault(); activate(buttons[next].dataset.dashboardTab, true); }
      });
    });
    document.querySelectorAll('[data-dashboard-go]').forEach(button =>
      button.addEventListener('click', () => activate(button.dataset.dashboardGo, true)));
    document.querySelectorAll('[data-dashboard-open-inventory]').forEach(button =>
      button.addEventListener('click', () => el('subtabSpools')?.click()));
    activate('overview');
  }
  return { renderInventory, renderConsumption, init };
})();
