// Zusätzliche Werkzeuge für Datenprüfung, Materialprofile und Bedarfsplanung.
window.FilamentWorkbench = (() => {
  'use strict';
  const core = window.FilamentWorkbenchCore;
  const el = id => document.getElementById(id);
  const node = (tag, text, className) => {
    const n = document.createElement(tag);
    if (text != null) n.textContent = text;
    if (className) n.className = className;
    return n;
  };
  const button = (text, action, className = 'small-btn') => {
    const b = node('button', text, className); b.type = 'button'; b.addEventListener('click', action); return b;
  };
  const field = (label, input) => {
    const box = node('div', null, 'field');
    const caption = node('label', label); caption.htmlFor = input.id;
    box.append(caption, input); return box;
  };
  const input = (id, type = 'text') => {
    const n = node('input'); n.id = id; n.type = type; return n;
  };
  const option = (select, value, text) => select.append(new Option(text, value));
  const number = n => Number(n).toLocaleString('de-DE', { maximumFractionDigits: 2 });
  let app, editing = '', profileDialog, profileList, forecastDetails, auditResult;

  function init(bridge) {
    if (!bridge || !core) return;
    app = bridge;
    setupProfiles(); setupComparison(); setupAudit(); setupForecast();
    window.addEventListener('filament-workbench-change', () => {
      renderProfiles();
      if (forecastDetails?.open) renderForecast();
    });
  }
  function setupProfiles() {
    const panel = el('materialProfilesPanel');
    if (!panel) return;
    const header = node('div', null, 'panel-heading'), heading = node('div');
    heading.append(node('h3', 'Materialprofile'), node('p', 'Bewährte Einstellungen je Drucker und Material speichern.'));
    const actions=node('div',null,'record-actions');
    actions.append(button('Kalibrierungen vergleichen',openComparison,'button'),
      button('＋ Materialprofil', () => openProfile(), 'button primary'));
    header.append(heading, actions);
    profileList = node('div', null, 'workbench-profile-list');
    panel.append(header, node('p', 'Die Werte dienen als persönliche Referenz. Änderungen am Slicer oder Drucker erfolgen separat.', 'hint'), profileList);

    profileDialog = node('dialog'); profileDialog.id = 'workbenchProfileDialog';
    const head = node('div', null, 'modal-head'), title = node('h2', 'Materialprofil');
    title.id = 'workbenchProfileTitle'; head.append(title, node('p', 'Trage deine erprobten Werte ein. Alle Messwerte sind optional.'));
    const form = node('form', null, 'form'); form.id = 'workbenchProfileForm';
    form.innerHTML =
      '<div class="field full"><label for="wbProfileName">Profilname</label><input id="wbProfileName" maxlength="80" required placeholder="z. B. PLA – feine Schichten"></div>' +
      '<div class="field full"><label for="wbPrinter">Drucker</label><select id="wbPrinter" required></select></div>' +
      '<div class="field"><label for="wbKind">Materialgruppe</label><select id="wbKind"><option value="filament">Filament</option><option value="resin">Resin</option></select></div>' +
      '<div class="field"><label for="wbType">Materialart</label><input id="wbType" list="wbTypes" maxlength="80" required placeholder="z. B. PLA Pro"><datalist id="wbTypes"></datalist></div>' +
      '<div class="field full"><label for="wbBrand">Hersteller (optional)</label><input id="wbBrand" maxlength="80" placeholder="z. B. ELEGOO"></div>' +
      '<div class="field full"><div id="wbValueFields" class="workbench-value-fields"></div></div>' +
      '<div class="field full"><label for="wbNotes">Notizen</label><textarea id="wbNotes" maxlength="1000" rows="3" placeholder="z. B. Ergebnis des Testdrucks"></textarea></div>' +
      '<div class="modal-actions"><button type="button" class="button" id="wbCancel">Abbrechen</button><button type="submit" class="button primary">Profil speichern</button></div>';
    profileDialog.append(head, form); document.body.append(profileDialog);
    el('wbCancel').onclick = () => profileDialog.close();
    el('wbKind').onchange = () => { renderProfileFields({}); fillTypes(); };
    form.addEventListener('submit', saveProfile);
    renderProfiles();
  }
  function fillTypes() {
    const kind = el('wbKind').value;
    const types = [...new Set(app.state().spools.filter(s => (s.materialKind === 'resin' ? 'resin' : 'filament') === kind)
      .map(s => s.type).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'de'));
    el('wbTypes').replaceChildren(); types.forEach(t => option(el('wbTypes'), t, t));
  }
  function renderProfileFields(values) {
    const container = el('wbValueFields'); container.replaceChildren();
    for (const [key, label, min, max, step] of core.fields[el('wbKind').value]) {
      const control = input('wb-' + key, 'number');
      control.min = String(min); control.max = String(max); control.step = step;
      if (values[key] != null) control.value = String(values[key]);
      container.append(field(label, control));
    }
  }
  function openProfile(id = '') {
    const state = app.state();
    if (!state.printers.length) { app.showNotice('Bitte zuerst einen Drucker anlegen.'); return; }
    const profile = state.profiles.find(p => p.id === id);
    editing = profile?.id || '';
    el('workbenchProfileTitle').textContent = editing ? 'Materialprofil bearbeiten' : 'Materialprofil hinzufügen';
    el('workbenchProfileForm').reset();
    const printer = el('wbPrinter'); printer.replaceChildren(); option(printer, '', 'Drucker auswählen');
    for (const p of state.printers) option(printer, p.id, [p.brand, p.model].filter(Boolean).join(' '));
    printer.value = profile?.printerId || (state.printers.length === 1 ? state.printers[0].id : '');
    el('wbKind').value = profile?.kind || 'filament';
    el('wbProfileName').value = profile?.name || '';
    el('wbType').value = profile?.materialType || '';
    el('wbBrand').value = profile?.brand || '';
    el('wbNotes').value = profile?.notes || '';
    renderProfileFields(profile?.values || {}); fillTypes(); profileDialog.showModal();
  }
  function saveProfile(event) {
    event.preventDefault();
    const state = app.state(), kind = el('wbKind').value, values = {};
    for (const [key] of core.fields[kind]) {
      const value = el('wb-' + key).value;
      if (value !== '') values[key] = Number(value);
    }
    const profile = { id: editing || crypto.randomUUID(), name: el('wbProfileName').value.trim(),
      printerId: el('wbPrinter').value, kind, materialType: el('wbType').value.trim(),
      brand: el('wbBrand').value.trim(), notes: el('wbNotes').value.trim(), values };
    if (!state.printers.some(p => p.id === profile.printerId) || !core.profileValid(profile)) {
      app.showNotice('Bitte Profilangaben prüfen.'); return;
    }
    const next = state.profiles.filter(p => p.id !== profile.id); next.push(profile);
    try { app.saveProfiles(next); profileDialog.close(); renderProfiles(); app.showNotice('Materialprofil gespeichert.'); }
    catch { app.showNotice('Das Profil konnte nicht gespeichert werden.'); }
  }
  function renderProfiles() {
    if (!profileList) return;
    const state = app.state(); profileList.replaceChildren();
    if (!state.profiles.length) {
      profileList.append(node('div', 'Noch keine Materialprofile gespeichert.', 'tab-empty')); return;
    }
    for (const p of state.profiles) {
      if (!core.profileValid(p)) continue;
      const card = node('article', null, 'record-card'), printer = state.printers.find(item => item.id === p.printerId);
      card.append(node('h3', p.name), node('p', [printer ? printer.brand + ' ' + printer.model : 'Drucker nicht mehr vorhanden',
        p.kind === 'resin' ? 'Resin' : 'Filament', p.brand, p.materialType].filter(Boolean).join(' · '), 'record-meta'));
      const values = node('div', null, 'workbench-profile-values');
      for (const [key, label] of core.fields[p.kind]) {
        if (p.values[key] != null) values.append(node('span', label + ' · ' + number(p.values[key])));
      }
      card.append(values);
      if (p.notes) card.append(node('p', p.notes, 'record-notes'));
      const actions = node('div', null, 'record-actions');
      actions.append(button('Bearbeiten', () => openProfile(p.id)), button('Entfernen', () => {
        if (!confirm('Dieses Materialprofil entfernen?')) return;
        try { app.saveProfiles(app.state().profiles.filter(item => item.id !== p.id)); renderProfiles(); }
        catch { app.showNotice('Das Profil konnte nicht entfernt werden.'); }
      }, 'small-btn delete'));
      card.append(actions); profileList.append(card);
    }
  }
  let compareDialog, compareList, compareResult, comparison = new Set();
  function setupComparison() {
    if(!el('materialProfilesPanel')) return;
    compareDialog=node('dialog'); compareDialog.id='profileCompareDialog';
    const head=node('div',null,'modal-head');
    head.append(node('h2','Kalibrierungen vergleichen'),
      node('p','Wähle zwei oder drei erfasste Drucke mit zugeordnetem Materialprofil.'));
    const body=node('div',null,'workshop-body');
    compareList=node('div',null,'profile-compare-choices');
    compareResult=node('div',null,'profile-compare-results');
    body.append(compareList,compareResult,button('Schließen',()=>compareDialog.close(),'button'));
    compareDialog.append(head,body); document.body.append(compareDialog);
  }
  function comparisonPrints() {
    const state=app.state(), groups=new Map();
    for(const j of state.jobs) {
      const id=j.printId||j.id;
      if(!id || groups.has(id)) continue;
      const profile=j.profileSnapshot || state.profiles.find(p=>p.id===j.profileId);
      if(profile && Array.isArray(core.fields[profile.kind])) groups.set(id,{job:j,profile});
    }
    return [...groups.entries()].sort((a,b)=>String(b[1].job.date||'').localeCompare(String(a[1].job.date||'')));
  }
  function openComparison() {
    if(!compareDialog) return;
    comparison.clear(); compareList.replaceChildren();
    const rows=comparisonPrints();
    if(!rows.length) compareList.append(node('p','Ordne zuerst unter Druckaufträge → Notizen / Fotos einem Druck ein Materialprofil zu.','hint'));
    for(const [id,{job,profile}] of rows) {
      const label=node('label',null,'profile-compare-choice'), check=input('compare-'+id,'checkbox');
      label.append(check,node('span',[job.name||'Druckauftrag',job.date,profile.name].filter(Boolean).join(' · ')));
      check.addEventListener('change',()=>{
        if(check.checked && comparison.size>=3) { check.checked=false; return; }
        if(check.checked) comparison.add(id); else comparison.delete(id);
        for(const box of compareList.querySelectorAll('input')) box.disabled=comparison.size>=3&&!box.checked;
        renderComparison();
      });
      compareList.append(label);
    }
    renderComparison(); compareDialog.showModal();
  }
  function renderComparison() {
    compareResult.replaceChildren();
    if(comparison.size<2) {
      compareResult.append(node('p','Mindestens zwei Drucke für den Vergleich auswählen.','hint')); return;
    }
    for(const [id,{job,profile}] of comparisonPrints().filter(([id])=>comparison.has(id))) {
      const card=node('article',null,'record-card');
      card.append(node('h3',job.name||'Druckauftrag'),
        node('p',[job.date,job.result==='failed'?'Fehlgeschlagen':job.result==='partial'?'Teilweise gedruckt':'Erfasst',profile.name,profile.materialType].filter(Boolean).join(' · '),'record-meta'));
      for(const [key,label] of core.fields[profile.kind]) {
        const row=node('div',null,'profile-compare-value');
        row.append(node('span',label),node('strong',profile.values?.[key]==null?'—':number(profile.values[key])));
        card.append(row);
      }
      if(job.notes) card.append(node('p',job.notes,'record-notes'));
      if(job.nextSteps) card.append(node('p','Nächster Versuch: '+job.nextSteps,'record-notes'));
      if(job.needsImprovement) card.append(node('p','Verbesserung vorgemerkt','workbench-warning'));
      for(const src of (Array.isArray(job.photos)?job.photos:[]).filter(FilamentProjectWorkflow.validPhoto).slice(0,2)) {
        const image=node('img'); image.src=src; image.alt='Druckfoto'; card.append(image);
      }
      compareResult.append(card);
    }
  }
  function setupAudit() {
    const parent = el('view-panel-settings-backup') || el('settingsPanel');
    if (!parent) return;
    const card = node('section', null, 'settings-card'); card.id = 'workbenchAudit';
    card.append(node('h3', 'Datenprüfung'), node('p', 'Prüft den lokalen Datenstand auf ungültige Mengen, doppelte IDs und fehlende Verknüpfungen. Es wird nichts verändert.'));
    const actions = node('div', null, 'record-actions');
    actions.append(button('Daten prüfen', runAudit, 'button'));
    auditResult = node('div', null, 'workbench-audit-result'); auditResult.setAttribute('role', 'status');
    card.append(actions, auditResult); parent.append(card);
  }
  function runAudit() {
    const issues = core.audit(app.auditData());
    const errors = issues.filter(x => x.level === 'error').length;
    const warnings = issues.length - errors;
    auditResult.replaceChildren(node('p', issues.length ? errors + ' Fehler · ' + warnings + ' Hinweise' : 'Keine Auffälligkeiten gefunden.',
      issues.length ? 'workbench-warning' : 'workbench-ok'));
    if (!issues.length) return;
    const list = node('ul', null, 'workbench-issue-list');
    for (const issue of issues) {
      list.append(node('li', (issue.level === 'error' ? 'Fehler' : 'Hinweis') + ' · ' + issue.area + ' · ' + issue.message));
    }
    auditResult.append(list);
  }
  function setupForecast() {
    const parent = el('shoppingPanel');
    if (!parent) return;
    forecastDetails = node('details', null, 'workbench-forecast');
    const summary = node('summary', 'Verbrauchsprognose');
    const controls = node('div', null, 'workbench-forecast-controls');
    const period = node('select'); period.id = 'wbForecastDays';
    for (const days of [30, 60, 90]) option(period, days, 'Letzte ' + days + ' Tage');
    controls.append(field('Zeitraum', period));
    const filter = input('wbForecastSoon', 'checkbox'), filterLabel = node('label', null, 'workbench-check');
    filterLabel.append(filter, document.createTextNode(' Nur bis 14 Tage vor Mindestbestand')); controls.append(filterLabel);
    const result = node('div'); result.id = 'wbForecastResult';
    forecastDetails.append(summary, node('p', 'Schätzung für den frei planbaren Bestand aus erfassten Verbräuchen einschließlich Fehldrucken. Reservierungen werden abgezogen. Ohne passende Historie ist keine Prognose möglich.', 'hint'), controls, result);
    parent.insertBefore(forecastDetails, el('shoppingCount') || null);
    forecastDetails.addEventListener('toggle', () => { if (forecastDetails.open) renderForecast(); });
    period.onchange = filter.onchange = renderForecast;
  }
  function renderForecast() {
    const result = el('wbForecastResult');
    if (!result) return;
    const state = app.state();
    const { rows, skipped } = core.forecast({ ...state, today: app.today(), days: Number(el('wbForecastDays').value),
      productKey: app.productKey, label: app.productLabel, historyLabel: app.historyLabel });
    const soonOnly = el('wbForecastSoon').checked;
    const visible = rows.filter(r => !soonOnly || (r.toThreshold != null && r.toThreshold <= 14));
    result.replaceChildren();
    if (!visible.length) result.append(node('p', 'Keine passenden Materialien für diese Auswahl.', 'hint'));
    for (const row of visible) {
      const card = node('article', null, 'workbench-forecast-row');
      const label = row.toThreshold === 0 ? 'Freier Bestand am Mindestbestand' : row.toThreshold == null ? 'Keine Prognose' :
        'Mindestbestand in ca. ' + number(row.toThreshold) + ' Tagen';
      card.append(node('strong', row.label), node('span', label, 'workbench-forecast-badge'),
        node('small', 'Lager ' + number(row.stock) + ' ' + row.unit + ' · Reserviert ' + number(row.reserved) + ' ' + row.unit +
          ' · Frei ' + number(row.free) + ' ' + row.unit + ' · Ø ' + number(row.daily) + ' ' + row.unit + '/Tag'));
      if (row.reserved > row.stock) card.append(node('small', 'Reservierungen übersteigen den Bestand.', 'workbench-warning'));
      if (row.prints > 0 && row.prints < 3) card.append(node('small', 'Wenige erfasste Drucke – Schätzung unsicher.', 'workbench-warning'));
      result.append(card);
    }
    if (skipped) result.append(node('p', skipped + ' Buchung(en) ohne passende Rolle, Einheit oder Datum wurden ausgelassen.', 'hint'));
  }
  return { init };
})();
