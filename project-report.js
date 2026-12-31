// Druckansicht für Projektberichte. Der Browser kann sie als PDF speichern.
window.FilamentProjectReport = (() => {
  'use strict';
  let report;
  function cleanup() {
    document.body.classList.remove('project-report-print');
    report?.remove(); report = null;
    window.removeEventListener('afterprint', cleanup);
  }
  function print(data, f) {
    cleanup();
    const { esc, money, amount, formatDate, formatDuration, jobQuantity, jobUnit, jobSpoolLabel } = f;
    const { project: p, completed, planned, actual, estimates, finance, extraCosts } = data;
    const photos = items => (Array.isArray(items) ? items : []).filter(FilamentProjectWorkflow.validPhoto).slice(0, 2)
      .map((src, i) => '<img alt="Druckfoto ' + (i+1) + '" src="' + src + '">').join('');
    const line = (name, value) => '<div class="report-line"><span>' + esc(name) + '</span><strong>' + esc(value) + '</strong></div>';
    const prints = completed.map((g, i) => {
      const first = g.entries[0] || {};
      const materials = g.entries.map(j => line(jobSpoolLabel(j), amount(jobQuantity(j), jobUnit(j)))).join('');
      return '<section class="report-entry"><h3>' + esc(g.name) + '</h3><p>' + esc(formatDate(g.date)) +
        ' · ' + (g.result === 'failed' ? 'Fehlgeschlagen' : g.result === 'partial' ? 'Teilweise gedruckt' : 'Erfasst') + ' · ' + esc(formatDuration(g.hours)) +
        (first.printerLabel ? ' · ' + esc(first.printerLabel) : '') + '</p>' + materials +
        line('Druckkosten', money(actual[i].total) + (actual[i].incomplete ? ' · unvollständig' : '')) +
        (first.notes ? '<p><b>Notizen</b><br>' + esc(first.notes).replace(/\n/g, '<br>') + '</p>' : '') +
        (first.nextSteps ? '<p><b>Nächste Schritte</b><br>' + esc(first.nextSteps).replace(/\n/g, '<br>') + '</p>' : '') +
        (first.needsImprovement ? '<p>Verbesserung vorgemerkt</p>' : '') +
        '<div class="report-photos">' + photos(first.photos) + '</div></section>';
    }).join('');
    const plans = planned.map((p, i) => '<section class="report-entry"><h3>' + esc(p.name || 'Geplanter Druck') +
      '</h3><p>' + esc(formatDate(p.date)) + ' · Geplant · ' + esc(formatDuration(p.durationHours)) + '</p>' +
      line('Geschätzte Druckkosten', money(estimates[i].total) + (estimates[i].incomplete ? ' · unvollständig' : '')) + '</section>').join('');
    const extras = extraCosts.filter(c => c && ['actual','planned'].includes(c.status)).map(c => line(c.label + ' · ' + (c.status === 'planned' ? 'Geplant' : 'Erfasst'),
      money(FilamentProjectWorkflow.lineCents(c)/100))).join('');
    const parts = (Array.isArray(p.billOfMaterials) ? p.billOfMaterials : []).filter(Boolean).map(c =>
      line(c.label + ' · ' + c.quantity + ' ' + c.unit,
        c.includeCost === false ? 'Nicht eingerechnet' : c.unitCost == null ? 'Preis offen' :
          money(FilamentProjectWorkflow.lineCents(c)/100) + ' · ' + (c.status === 'actual' ? 'Erfasst' : 'Geplant'))).join('');
    report = document.createElement('article'); report.id = 'projectPrintReport';
    report.innerHTML = '<header><p>Filamentlager · Projektbericht</p><h1>' + esc(p.name) + '</h1>' +
      (p.description ? '<p>' + esc(p.description) + '</p>' : '') +
      (p.status === 'completed' ? '<p>Abgeschlossen am ' + esc(formatDate(p.completedAt)) + '</p>' : '') +
      '</header><section><h2>Kostenübersicht</h2>' + line('Drucke und Zusatzkosten erfasst', money(finance.actualTotal)) +
      line('Gesamtprognose einschließlich Planung', money(finance.forecast)) +
      (finance.limit === null ? '' : line('Budget', money(finance.limit)) + line('Budget nach Planung', money(finance.remaining))) +
      '<h3>Zusatzkosten</h3>' + (extras || '<p>Keine Zusatzkosten erfasst.</p>') +
      '<h3>Stückliste</h3>' + (parts || '<p>Keine Teile eingetragen.</p>') + '</section>' +
      '<section><h2>Erfasste Drucke</h2>' + (prints || '<p>Keine Drucke erfasst.</p>') + '</section>' +
      '<section><h2>Geplante Drucke</h2>' + (plans || '<p>Keine geplanten Drucke.</p>') + '</section>';
    document.body.append(report); document.body.classList.add('project-report-print');
    window.addEventListener('afterprint', cleanup);
    try { window.print(); } catch (error) { cleanup(); throw error; }
  }
  return { print, cleanup };
})();
