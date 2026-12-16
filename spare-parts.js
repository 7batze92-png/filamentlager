// Manuelles Ersatzteil- und Verbrauchsmateriallager.
window.FilamentSpareParts = (() => {
  'use strict';
  const core = window.FilamentSparePartsCore;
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
  const number = value => Number(value).toLocaleString('de-DE', { maximumFractionDigits: 1 });
  let app, editing = '', adjustment = null, compatible = [];

  function records() {
    const raw = app.state().settings.spareParts;
    if (raw === undefined) return [];
    if (!Array.isArray(raw)) return null;
    const ids = new Set();
    for (const part of raw) {
      if (!part || typeof part.id !== 'string' || !part.id || ids.has(part.id) ||
        typeof part.name !== 'string' || (part.notes != null && typeof part.notes !== 'string') ||
        (part.compatible != null && (!Array.isArray(part.compatible) || part.compatible.some(x => typeof x !== 'string'))) ||
        !core.validate(part)) return null;
      ids.add(part.id);
    }
    return raw;
  }
  function save(parts) {
    try { app.saveParts(parts); render(); return true; }
    catch {
      app.showNotice('Ersatzteile konnten nicht gespeichert werden. Bitte eine Sicherung prüfen.');
      return false;
    }
  }
  function init(bridge) {
    if (!bridge || !core || !el('partsPanel')) return;
    app = bridge;
    el('partsPanel').innerHTML =
      '<div class="panel-heading"><div><h2>Ersatzteillager</h2><p>Teile und Verbrauchsmaterial mit Mindestbestand verwalten.</p></div>' +
      '<button type="button" class="button primary" id="partAdd">＋ Ersatzteil hinzufügen</button></div>' +
      '<div class="parts-summary"><div><span>Positionen</span><strong id="partsCount">0</strong></div>' +
      '<div><span>Am oder unter Mindestbestand</span><strong id="partsLow">0</strong></div></div>' +
      '<div class="parts-filters"><input id="partsSearch" type="search" aria-label="Ersatzteile suchen" placeholder="Teil oder Druckermodell suchen …">' +
      '<select id="partsCategory" aria-label="Ersatzteile filtern"></select>' +
      '<label class="parts-check"><input id="partsLowOnly" type="checkbox"> Nur niedriger Bestand</label></div>' +
      '<div id="partsList" class="parts-list" aria-live="polite"></div>';
    const filter = el('partsCategory'); filter.add(new Option('Alle Kategorien', ''));
    core.categories.forEach(c => filter.add(new Option(c, c)));
    el('partAdd').onclick = () => openEditor();
    el('partsSearch').oninput = render; filter.onchange = render; el('partsLowOnly').onchange = render;
    createDialogs();
    window.addEventListener('filament-workbench-change', render);
    render();
  }
  function createDialogs() {
    const editor = node('dialog'); editor.id = 'partEditor'; editor.setAttribute('aria-labelledby', 'partEditorTitle');
    editor.innerHTML =
      '<div class="modal-head"><h2 id="partEditorTitle">Ersatzteil hinzufügen</h2><p>Angaben gelten für diese Lagerposition.</p></div>' +
      '<form class="form" id="partForm">' +
      '<div class="field full"><label for="partName">Bezeichnung</label><input id="partName" required maxlength="100" placeholder="z. B. Düse 0,4 mm"></div>' +
      '<div class="field"><label for="partCategory">Kategorie</label><select id="partCategory"></select></div>' +
      '<div class="field"><label for="partUnit">Einheit</label><select id="partUnit"></select></div>' +
      '<div class="field"><label for="partQuantity">Bestand</label><input id="partQuantity" type="number" min="0" max="1000000" required></div>' +
      '<div class="field"><label for="partMinimum">Mindestbestand</label><input id="partMinimum" type="number" min="0" max="1000000" required></div>' +
      '<div class="field full"><label for="partPrice">Preis je Einheit (€), optional</label><input id="partPrice" type="number" min="0" max="1000000" step="0.01"></div>' +
      '<div class="field full"><label for="partPrinter">Passend für, optional</label>' +
      '<div class="parts-inline"><select id="partPrinter"></select><button type="button" class="small-btn" id="partPrinterAdd">Hinzufügen</button></div>' +
      '<div id="partCompatible" class="parts-chips"></div><span class="hint">Druckermodelle werden manuell als Hinweis gespeichert.</span></div>' +
      '<div class="field full"><label for="partNotes">Notizen</label><textarea id="partNotes" maxlength="1000" rows="3"></textarea></div>' +
      '<p id="partError" class="parts-error" role="alert"></p>' +
      '<div class="modal-actions"><button type="button" class="button" id="partCancel">Abbrechen</button><button type="submit" class="button primary">Speichern</button></div></form>';
    document.body.append(editor);
    core.categories.forEach(c => el('partCategory').add(new Option(c, c)));
    core.units.forEach(u => el('partUnit').add(new Option(u, u)));
    el('partUnit').onchange = updateSteps;
    el('partCancel').onclick = () => editor.close();
    el('partPrinterAdd').onclick = () => {
      const value = el('partPrinter').value;
      if (value && !compatible.includes(value)) { compatible.push(value); renderCompatible(); }
    };
    el('partForm').onsubmit = saveEditor;

    const move = node('dialog'); move.id = 'partMoveDialog'; move.setAttribute('aria-labelledby', 'partMoveTitle');
    move.innerHTML =
      '<div class="modal-head"><h2 id="partMoveTitle">Bestand ändern</h2><p id="partMoveInfo"></p></div>' +
      '<form class="form" id="partMoveForm"><div class="field full"><label for="partMoveAmount" id="partMoveLabel">Menge</label>' +
      '<input id="partMoveAmount" type="number" required min="0.1"></div><p id="partMoveError" class="parts-error" role="alert"></p>' +
      '<div class="modal-actions"><button type="button" class="button" id="partMoveCancel">Abbrechen</button>' +
      '<button type="submit" class="button primary">Bestand ändern</button></div></form>';
    document.body.append(move);
    el('partMoveCancel').onclick = () => move.close();
    el('partMoveForm').onsubmit = saveMove;
  }
  function updateSteps() {
    const step = core.step(el('partUnit').value);
    for (const id of ['partQuantity', 'partMinimum']) el(id).step = String(step);
  }
  function renderCompatible() {
    const box = el('partCompatible'); box.replaceChildren();
    for (const name of compatible) {
      const chip = node('span', null, 'parts-chip'); chip.append(node('span', name));
      const remove = button('×', () => { compatible = compatible.filter(x => x !== name); renderCompatible(); }, 'parts-chip-remove');
      remove.setAttribute('aria-label', name + ' entfernen'); chip.append(remove); box.append(chip);
    }
  }
  function openEditor(id = '') {
    const all = records();
    if (!all) { app.showNotice('Die gespeicherten Ersatzteile sind ungültig. Bitte eine Sicherung prüfen.'); return; }
    const part = all.find(p => p.id === id);
    if (id && !part) return;
    editing = part?.id || '';
    el('partForm').reset(); el('partError').textContent = '';
    el('partEditorTitle').textContent = editing ? 'Ersatzteil bearbeiten' : 'Ersatzteil hinzufügen';
    el('partName').value = part?.name || '';
    el('partCategory').value = part?.category || core.categories[0];
    el('partUnit').value = part?.unit || 'Stück'; updateSteps();
    el('partQuantity').value = String(part?.quantity ?? 1);
    el('partMinimum').value = String(part?.minimum ?? 1);
    el('partPrice').value = part?.price == null ? '' : String(part.price);
    el('partNotes').value = part?.notes || '';
    compatible = Array.isArray(part?.compatible) ? [...part.compatible] : [];
    const select = el('partPrinter'); select.replaceChildren(new Option('Gespeicherten Drucker wählen', ''));
    const names = [...new Set(app.state().printers.map(p => [p.brand, p.model].filter(Boolean).join(' ')).filter(Boolean))];
    names.forEach(name => select.add(new Option(name, name)));
    select.disabled = !names.length; el('partPrinterAdd').disabled = !names.length;
    renderCompatible(); el('partEditor').showModal();
  }
  function saveEditor(event) {
    event.preventDefault();
    const all = records();
    if (!all) { el('partError').textContent = 'Gespeicherte Einträge sind ungültig.'; return; }
    const part = core.validate({
      name: el('partName').value, category: el('partCategory').value, unit: el('partUnit').value,
      quantity: el('partQuantity').value, minimum: el('partMinimum').value, price: el('partPrice').value,
      compatible, notes: el('partNotes').value
    });
    if (!part) { el('partError').textContent = 'Bitte Bezeichnung, Mengen und Preis prüfen.'; return; }
    const previous = all.find(p => p.id === editing);
    if (editing && !previous) { el('partError').textContent = 'Der Eintrag wurde inzwischen entfernt.'; return; }
    const next = { ...previous, ...part, id: editing || crypto.randomUUID() };
    const updated = editing ? all.map(p => p.id === editing ? next : p) : [...all, next];
    if (save(updated)) { el('partEditor').close(); app.showNotice('Ersatzteil gespeichert.'); }
  }
  function openMove(id, direction) {
    const part = records()?.find(p => p.id === id);
    if (!part) return;
    adjustment = { id, direction };
    el('partMoveTitle').textContent = direction === 'add' ? 'Zugang buchen' : 'Verbrauch buchen';
    el('partMoveInfo').textContent = part.name + ' · Bestand ' + number(part.quantity) + ' ' + part.unit;
    el('partMoveLabel').textContent = 'Menge (' + part.unit + ')';
    const input = el('partMoveAmount'), step = core.step(part.unit);
    input.min = String(step); input.step = String(step); input.value = String(step);
    if (direction === 'use') input.max = String(part.quantity);
    else input.max = String(1000000 - Number(part.quantity));
    el('partMoveError').textContent = ''; el('partMoveDialog').showModal();
  }
  function saveMove(event) {
    event.preventDefault();
    const all = records(), part = all?.find(p => p.id === adjustment?.id);
    const next = core.adjust(part, adjustment?.direction, el('partMoveAmount').value);
    if (!all || !next) { el('partMoveError').textContent = 'Menge prüfen. Der Bestand darf nicht negativ werden.'; return; }
    if (save(all.map(p => p.id === part.id ? next : p))) {
      el('partMoveDialog').close(); adjustment = null; app.showNotice('Bestand aktualisiert.');
    }
  }
  function remove(id) {
    const all = records(), part = all?.find(p => p.id === id);
    if (!part || !confirm('„' + part.name + '“ aus dem Ersatzteillager entfernen?')) return;
    if (save(all.filter(p => p.id !== id))) app.showNotice('Ersatzteil entfernt.');
  }
  function render() {
    if (!app || !el('partsList')) return;
    const all = records(), list = el('partsList');
    list.replaceChildren();
    el('partAdd').disabled = !all;
    if (!all) {
      el('partsCount').textContent = '—'; el('partsLow').textContent = '—';
      list.append(node('p', 'Gespeicherte Ersatzteile sind ungültig. Bitte eine Sicherung prüfen.', 'parts-error')); return;
    }
    el('partsCount').textContent = String(all.length);
    el('partsLow').textContent = String(all.filter(core.low).length);
    const query = el('partsSearch').value.trim().toLocaleLowerCase('de');
    const category = el('partsCategory').value, lowOnly = el('partsLowOnly').checked;
    const filtered = all.filter(p => (!category || p.category === category) && (!lowOnly || core.low(p)) &&
      (!query || [p.name, p.category, ...(p.compatible || []), p.notes || ''].join(' ').toLocaleLowerCase('de').includes(query)))
      .sort((a, b) => Number(core.low(b)) - Number(core.low(a)) || a.name.localeCompare(b.name, 'de'));
    if (!filtered.length) {
      list.append(node('div', all.length ? 'Keine passenden Ersatzteile gefunden.' : 'Noch keine Ersatzteile erfasst.', 'tab-empty')); return;
    }
    for (const p of filtered) {
      const card = node('article', null, 'parts-card' + (core.low(p) ? ' parts-low' : ''));
      const head = node('div', null, 'parts-card-head'), title = node('div');
      title.append(node('small', p.category), node('h3', p.name)); head.append(title);
      head.append(node('span', p.quantity === 0 ? 'Leer' : core.low(p) ? 'Niedriger Bestand' : 'Auf Lager', 'parts-status'));
      card.append(head);
      const details = node('div', null, 'parts-details');
      for (const [label, value] of [['Bestand', number(p.quantity) + ' ' + p.unit],
        ['Mindestbestand', number(p.minimum) + ' ' + p.unit],
        ['Preis je Einheit', p.price == null ? '—' : Number(p.price).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' })]]) {
        const cell = node('div'); cell.append(node('small', label), node('strong', value)); details.append(cell);
      }
      card.append(details);
      if (p.compatible?.length) card.append(node('p', 'Passend für · ' + p.compatible.join(', '), 'parts-note'));
      if (p.notes) card.append(node('p', p.notes, 'parts-note'));
      const actions = node('div', null, 'parts-actions');
      const use = button('Verbrauchen', () => openMove(p.id, 'use')); use.disabled = Number(p.quantity) === 0;
      actions.append(button('Zugang', () => openMove(p.id, 'add')), use,
        button('Bearbeiten', () => openEditor(p.id)), button('Entfernen', () => remove(p.id)));
      card.append(actions); list.append(card);
    }
  }
  return { init };
})();
