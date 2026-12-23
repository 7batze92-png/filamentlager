// Frei erfassbare Projektteile mit optionalem Bezug zum Ersatzteillager.
window.FilamentProjectBom = (() => {
  'use strict';
  const core = window.FilamentBomCore;
  const el = id => document.getElementById(id);
  const node = (tag, text, className) => {
    const n = document.createElement(tag);
    if (text != null) n.textContent = text;
    if (className) n.className = className;
    return n;
  };
  const button = (label, action, className = 'small-btn') => {
    const n = node('button', label, className); n.type = 'button'; n.onclick = action; return n;
  };
  const stateLabel = state => ({ available: 'Verfügbar', missing: 'Fehlt', unknown: 'Ungeprüft' })[state] || 'Ungeprüft';
  function init({ getProjects, getParts, saveProjects, money, showNotice }) {
    if (!core) return null;
    let projectId = '', editingId = '';
    const current = () => getProjects().find(p => p.id === projectId);
    const parts = () => {
      const all = getParts(); return Array.isArray(all) ? all.filter(p => p && typeof p.id === 'string') : [];
    };
    const dialog = node('dialog', null, 'bom-dialog'); dialog.id = 'projectBomDialog';
    dialog.setAttribute('aria-labelledby', 'projectBomTitle');
    dialog.innerHTML = '<div class="modal-head"><h2 id="projectBomTitle">Projekt-Stückliste</h2><p id="projectBomSubtitle"></p></div>' +
      '<div class="bom-body"><p class="hint">Teile frei eintragen oder optional mit dem Ersatzteillager verknüpfen. Bestände werden nicht automatisch gebucht. Kosten nur einmal erfassen, entweder hier oder unter Zusatzkosten.</p>' +
      '<div id="projectBomList" class="bom-list"></div></div>' +
      '<form id="projectBomForm" class="form"><h3 class="field full" id="projectBomFormTitle">Teil hinzufügen</h3>' +
      '<div class="field full"><label for="projectBomPart">Ersatzteil verknüpfen (optional)</label><select id="projectBomPart"></select></div>' +
      '<div class="field full"><label for="projectBomName">Bezeichnung</label><input id="projectBomName" required maxlength="100" placeholder="z. B. M3-Schrauben"></div>' +
      '<div class="field"><label for="projectBomQuantity">Benötigte Menge</label><input id="projectBomQuantity" type="number" min="0.1" max="100000" required></div>' +
      '<div class="field"><label for="projectBomUnit">Einheit</label><select id="projectBomUnit"></select></div>' +
      '<div class="field"><label for="projectBomAvailability">Verfügbarkeit</label><select id="projectBomAvailability">' +
      '<option value="unknown">Ungeprüft</option><option value="available">Vorhanden</option><option value="missing">Fehlt</option></select></div>' +
      '<div class="field"><label for="projectBomStatus">Kostenstatus</label><select id="projectBomStatus">' +
      '<option value="planned">Geplant</option><option value="actual">Erfasst</option></select></div>' +
      '<div class="field"><label for="projectBomCost">Preis je Einheit (€), optional</label><input id="projectBomCost" type="number" min="0" max="1000000" step="0.01"></div>' +
      '<div class="field"><label class="bom-check"><input id="projectBomInclude" type="checkbox" checked> In Projektkosten einrechnen</label></div>' +
      '<div class="field full"><label for="projectBomNote">Notiz (optional)</label><input id="projectBomNote" maxlength="250"></div>' +
      '<p class="bom-error field full" id="projectBomError" role="alert"></p>' +
      '<div class="modal-actions"><button type="button" class="button" id="projectBomReset">Neuer Eintrag</button>' +
      '<button type="submit" class="button primary">Teil speichern</button></div></form>' +
      '<div class="modal-actions"><button type="button" class="button" id="projectBomClose">Schließen</button></div>';
    document.body.append(dialog);
    core.units.forEach(unit => el('projectBomUnit').add(new Option(unit, unit)));
    function unitStep() {
      const step = core.step(el('projectBomUnit').value);
      el('projectBomQuantity').step = String(step); el('projectBomQuantity').min = String(step);
    }
    function reset(line = null) {
      editingId = line?.id || ''; el('projectBomForm').reset(); el('projectBomError').textContent = '';
      el('projectBomFormTitle').textContent = line ? 'Teil bearbeiten' : 'Teil hinzufügen';
      const select = el('projectBomPart');
      select.replaceChildren(new Option('Freier Eintrag', ''));
      for (const part of parts()) select.add(new Option(String(part.name || 'Ersatzteil'), part.id));
      if (line?.partId && !parts().some(p => p.id === line.partId)) select.add(new Option('Verknüpfung fehlt', line.partId));
      select.value = line?.partId || '';
      el('projectBomName').value = line?.label || '';
      el('projectBomQuantity').value = line?.quantity ?? 1;
      el('projectBomUnit').value = line?.unit || 'Stück';
      el('projectBomAvailability').value = line?.availability || 'unknown';
      el('projectBomStatus').value = line?.status || 'planned';
      el('projectBomCost').value = line?.unitCost ?? '';
      el('projectBomInclude').checked = line?.includeCost !== false;
      el('projectBomNote').value = line?.note || '';
      updateFields();
    }
    function updateFields() {
      const linked = Boolean(el('projectBomPart').value);
      el('projectBomUnit').disabled = linked;
      el('projectBomAvailability').disabled = linked;
      el('projectBomCost').disabled = !el('projectBomInclude').checked;
      unitStep();
    }
    function render() {
      const p = current(), lines = core.list(p), list = el('projectBomList');
      list.replaceChildren();
      if (!lines.length) list.append(node('p', 'Noch keine Teile eingetragen.', 'hint'));
      for (const line of lines) {
        if (!line || typeof line !== 'object') continue;
        const info = core.availability(line, lines, parts());
        const row = node('article', null, 'bom-row'), head = node('div', null, 'bom-row-head');
        head.append(node('strong', line.label || 'Teil'), node('span', stateLabel(info.state), 'bom-state ' + info.state));
        row.append(head, node('p', String(line.quantity) + ' ' + (line.unit || '') +
          (line.partId ? ' · Lagerverknüpfung' : ' · Manuell') +
          (info.linked && info.available != null ? ' · ' + info.available + ' im Lager, ' + info.needed + ' benötigt' : ''), 'record-meta'));
        if (line.includeCost !== false) row.append(node('p', line.unitCost == null ? 'Preis offen' :
          money(Number(line.unitCost) * Number(line.quantity)) + ' · ' + (line.status === 'actual' ? 'Erfasst' : 'Geplant'), 'record-meta'));
        if (line.note) row.append(node('p', line.note, 'record-meta'));
        const actions = node('div', null, 'bom-row-actions');
        actions.append(button('Bearbeiten', () => { reset(line); el('projectBomName').focus(); }),
          button('Entfernen', () => {
            if (!confirm('Dieses Teil aus der Projekt-Stückliste entfernen?')) return;
            if (persist(core.list(p).filter(x => x.id !== line.id))) { reset(); render(); }
          }, 'small-btn delete'));
        row.append(actions); list.append(row);
      }
    }
    function persist(lines) {
      const p = current(); if (!p) return false;
      const previous = p.billOfMaterials; p.billOfMaterials = lines;
      try { saveProjects(); window.dispatchEvent(new Event('filament-workbench-change')); return true; }
      catch { if (previous === undefined) delete p.billOfMaterials; else p.billOfMaterials = previous;
        el('projectBomError').textContent = 'Stückliste konnte nicht gespeichert werden.'; return false; }
    }
    el('projectBomPart').onchange = () => {
      const part = parts().find(p => p.id === el('projectBomPart').value);
      if (part) {
        el('projectBomName').value = part.name || '';
        el('projectBomUnit').value = core.units.includes(part.unit) ? part.unit : 'Stück';
        el('projectBomCost').value = part.price ?? '';
        el('projectBomAvailability').value = 'unknown';
      }
      updateFields();
    };
    el('projectBomUnit').onchange = updateFields;
    el('projectBomInclude').onchange = updateFields;
    el('projectBomReset').onclick = () => reset();
    el('projectBomClose').onclick = () => dialog.close();
    el('projectBomForm').onsubmit = event => {
      event.preventDefault();
      const p = current(), partId = el('projectBomPart').value;
      if (!p) return;
      const part = parts().find(x => x.id === partId);
      const value = core.validate({ label: el('projectBomName').value, quantity: el('projectBomQuantity').value,
        unit: el('projectBomUnit').value, unitCost: el('projectBomCost').value, partId,
        availability: el('projectBomAvailability').value, status: el('projectBomStatus').value,
        includeCost: el('projectBomInclude').checked, note: el('projectBomNote').value });
      if (!value || (part && part.unit !== value.unit) || (partId && !part)) {
        el('projectBomError').textContent = 'Bitte Menge, Einheit und Verknüpfung prüfen.'; return;
      }
      const lines = core.list(p), item = { ...value, id: editingId || crypto.randomUUID() };
      if (!persist(editingId ? lines.map(x => x.id === editingId ? item : x) : [...lines, item])) return;
      reset(); render(); showNotice('Stückliste gespeichert');
    };
    function open(id) {
      projectId = id; const p = current(); if (!p) return;
      el('projectBomSubtitle').textContent = p.name || 'Projekt';
      reset(); render(); dialog.showModal();
    }
    function summary(p) {
      const lines = core.list(p).filter(Boolean);
      if (!lines.length) return '';
      const states = lines.map(line => core.availability(line, lines, parts()).state);
      return lines.length + ' Positionen · ' + states.filter(s => s === 'missing').length + ' fehlen · ' +
        states.filter(s => s === 'unknown').length + ' ungeprüft';
    }
    return { open, summary };
  }
  return { init };
})();
