// Favoriten, Suche und persönliche Navigation.
(() => {
  'use strict';
  const app = window.FilamentQuickBridge;
  if (!app) return;
  const el = id => document.getElementById(id);
  const make = (tag, text, className) => {
    const node = document.createElement(tag);
    if (text != null) node.textContent = text;
    if (className) node.className = className;
    return node;
  };
  const button = (text, action, className = 'small-btn') => {
    const node = make('button', text, className);
    node.type = 'button';
    node.addEventListener('click', action);
    return node;
  };
  const normalize = value => String(value ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('de').trim();
  const prefKey = 'filamentlager-navigation-view-v1';
  const optional = [
    { id: 'tabParts', label: 'Ersatzteile' },
    { id: 'tabPrinters', label: 'Drucker' },
    { id: 'tabStatistics', label: 'Statistik' }
  ];
  let preferences = { compact: false, hidden: [] };
  try {
    const saved = JSON.parse(localStorage.getItem(prefKey) || '{}');
    preferences = { compact: saved.compact === true,
      hidden: Array.isArray(saved.hidden) ? saved.hidden.filter(id => optional.some(item => item.id === id)) : [] };
  } catch {}

  const tools = make('div', null, 'quick-header-tools');
  const searchDialog = make('dialog', null, 'quick-dialog');
  searchDialog.id = 'quickSearchDialog';
  searchDialog.setAttribute('aria-labelledby', 'quickSearchTitle');
  searchDialog.innerHTML = '<div class="modal-head"><h2 id="quickSearchTitle">Alles durchsuchen</h2>' +
    '<p>Material, Drucke, Projekte und Bibliothek durchsuchen.</p></div>' +
    '<div class="quick-dialog-body"><label for="quickSearchInput">Suchbegriff</label>' +
    '<input id="quickSearchInput" type="search" placeholder="Name, Hersteller, Farbe …" autocomplete="off">' +
    '<div id="quickSearchResults" aria-live="polite"></div></div>' +
    '<div class="quick-dialog-actions"><button type="button" class="button" id="quickSearchClose">Schließen</button></div>';
  const viewDialog = make('dialog', null, 'quick-dialog');
  viewDialog.id = 'quickViewDialog';
  viewDialog.setAttribute('aria-labelledby', 'quickViewTitle');
  viewDialog.innerHTML = '<div class="modal-head"><h2 id="quickViewTitle">Ansicht anpassen</h2>' +
    '<p>Diese Auswahl gilt für dieses Gerät. Alle Daten bleiben erhalten.</p></div>' +
    '<form id="quickViewForm" class="quick-dialog-body"><label class="quick-check">' +
    '<input type="checkbox" id="quickCompact"> Navigation kompakt anzeigen</label>' +
    '<fieldset><legend>Bereiche in der Navigation anzeigen</legend><div id="quickViewOptions"></div></fieldset>' +
    '<div class="quick-dialog-actions"><button type="button" class="button" id="quickViewReset">Standard</button>' +
    '<button type="button" class="button" id="quickViewCancel">Abbrechen</button>' +
    '<button type="submit" class="button primary">Übernehmen</button></div></form>';
  document.body.append(searchDialog, viewDialog);

  function applyPreferences() {
    document.body.classList.toggle('quick-compact-nav', preferences.compact);
    for (const item of optional) {
      const tab = el(item.id);
      if (!tab) continue;
      if (preferences.hidden.includes(item.id) && tab.getAttribute('aria-selected') === 'true') app.navigate('dashboard');
      tab.hidden = preferences.hidden.includes(item.id);
    }
  }
  function showView() {
    el('quickCompact').checked = preferences.compact;
    const options = el('quickViewOptions');
    options.replaceChildren();
    for (const item of optional) {
      const label = make('label', null, 'quick-check');
      const input = make('input');
      input.type = 'checkbox'; input.value = item.id; input.checked = !preferences.hidden.includes(item.id);
      label.append(input, document.createTextNode(item.label)); options.append(label);
    }
    viewDialog.showModal();
  }
  el('quickViewReset').onclick = () => {
    el('quickCompact').checked = false;
    el('quickViewOptions').querySelectorAll('input').forEach(input => { input.checked = true; });
  };
  el('quickViewCancel').onclick = () => viewDialog.close();
  el('quickViewForm').onsubmit = event => {
    event.preventDefault();
    const next = { compact: el('quickCompact').checked,
      hidden: [...el('quickViewOptions').querySelectorAll('input:not(:checked)')].map(input => input.value) };
    try { localStorage.setItem(prefKey, JSON.stringify(next)); }
    catch { app.showNotice('Ansicht konnte auf diesem Gerät nicht gespeichert werden.'); return; }
    preferences = next; applyPreferences(); viewDialog.close(); app.showNotice('Ansicht gespeichert');
  };

  const materialLabel = s => [app.isResin(s) ? 'Resin' : 'Filament', s.brand, app.materialName(s), s.color,
    s.shoreHardness ? 'Shore ' + s.shoreHardness : ''].filter(Boolean).join(' · ');
  function searchRows() {
    const { spools, jobs, plans, projects, printers, settings } = app.state();
    const projectName = id => projects.find(p => p.id === id)?.name || '';
    const printerName = id => {
      const p = printers.find(p => p.id === id);
      return p ? [p.brand, p.model].filter(Boolean).join(' ') : '';
    };
    const material = id => {
      const s = spools.find(s => s.id === id);
      return s ? materialLabel(s) : '';
    };
    const products = new Map(), prints = new Map();
    for (const s of spools) if (!products.has(app.productKey(s))) products.set(app.productKey(s), s);
    for (const j of jobs) {
      const id = j.printId || j.id;
      if (!prints.has(id)) prints.set(id, []);
      prints.get(id).push(j);
    }
    return [
      ['Material', [...products.values()].map(s => ({ id: s.id, title: materialLabel(s),
        extra: app.isFavorite(s) ? 'Favorit' : '', action: () => app.searchMaterial(s.id) }))],
      ['Geplante Drucke', plans.map(p => ({ id: p.id, title: p.name || 'Druckentwurf',
        extra: [p.date, projectName(p.projectId), printerName(p.printerId), p.spoolLabel,
          material(p.spoolId), ...(p.materials || []).map(item => item.spoolLabel || material(item.spoolId))].filter(Boolean).join(' · '),
        action: () => app.openPlan(p.id) }))],
      ['Erfasste Drucke', [...prints.entries()].map(([id, entries]) => {
        const j = entries[0];
        return { id, title: j.name || 'Druckauftrag',
          extra: [j.date, projectName(j.projectId), j.printerLabel || printerName(j.printerId),
            ...entries.map(item => item.spoolLabel || material(item.spoolId))].filter(Boolean).join(' · '), action: () => app.openPrint(id) };
      })],
      ['Projekte', projects.map(p => ({ id: p.id, title: p.name || 'Projekt',
        extra: [p.status === 'completed' ? 'Abgeschlossen' : 'Aktiv', p.description].filter(Boolean).join(' · '),
        action: () => app.openProject(p.id) }))],
      ['Bibliothek', (Array.isArray(settings.printLibrary) ? settings.printLibrary : []).map(entry => ({
        id: entry.id, title: entry.title || 'Bibliothekseintrag', extra: [entry.notes, entry.url].filter(Boolean).join(' · '),
        action: () => { app.openLibrary(); window.FilamentLibraryUI?.edit(entry.id); }
      }))]
    ];
  }
  let showAll = false;
  function renderSearch() {
    const target = el('quickSearchResults'), query = normalize(el('quickSearchInput').value);
    target.replaceChildren();
    if (!query) { target.append(make('p', 'Gib einen Suchbegriff ein.', 'hint')); return; }
    const terms = query.split(/\s+/);
    let count = 0, hiddenCount = 0;
    for (const [label, rows] of searchRows()) {
      const matches = rows.filter(row => terms.every(term => normalize(row.title + ' ' + row.extra).includes(term)))
        .sort((a,b) => a.title.localeCompare(b.title, 'de', { numeric: true, sensitivity: 'base' }));
      if (!matches.length) continue;
      count += matches.length;
      const section = make('section', null, 'quick-result-group');
      section.append(make('h3', label + ' · ' + matches.length));
      const visible = showAll ? matches : matches.slice(0, 6);
      hiddenCount += matches.length - visible.length;
      for (const row of visible) {
        const result = button('', () => { searchDialog.close(); row.action(); }, 'quick-result');
        result.append(make('strong', row.title));
        if (row.extra) result.append(make('small', row.extra));
        section.append(result);
      }
      target.append(section);
    }
    if (!count) target.append(make('p', 'Keine passenden Einträge gefunden.', 'hint'));
    if (hiddenCount) target.append(button('Weitere Treffer anzeigen', () => { showAll = true; renderSearch(); }));
  }
  function showSearch() {
    showAll = false; el('quickSearchInput').value = ''; renderSearch();
    searchDialog.showModal(); el('quickSearchInput').focus();
  }
  el('quickSearchInput').addEventListener('input', () => { showAll = false; renderSearch(); });
  el('quickSearchClose').onclick = () => searchDialog.close();
  tools.append(button('⌕ Suche', showSearch, 'button'), button('Ansicht', showView, 'button'));
  document.querySelector('.top')?.append(tools);
  document.addEventListener('keydown', event => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k' && !document.querySelector('dialog[open]')) {
      event.preventDefault(); showSearch();
    }
  });
  document.addEventListener('click', event => {
    const favorite = event.target.closest('[data-favorite-spool]');
    if (favorite) app.toggleFavorite(favorite.dataset.favoriteSpool);
  });
  applyPreferences();
})();
