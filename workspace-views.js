// Ansichten und Suche für die Arbeitsbereiche. Die Lagerdaten bleiben unverändert.
window.WorkspaceViews = (() => {
  const el = id => document.getElementById(id);
  const normalize = value => String(value || '').toLocaleLowerCase('de').trim();

  function completedCards(jobs, f) {
    const groups = new Map();
    for (const job of jobs) {
      const key = job.printId || job.id;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(job);
    }
    const prints = [...groups.entries()].sort((a, b) =>
      (b[1][0].date || '').localeCompare(a[1][0].date || '') ||
      (b[1][0].createdAt || '').localeCompare(a[1][0].createdAt || ''));
    return prints.map(([id, entries]) => {
      const job = entries[0], failed = entries.some(j => j.result === 'failed'), partial = !failed && entries.some(j => j.result === 'partial');
      const materials = entries.map(j => '<div class="workspace-material">' +
        '<span>' + f.esc(f.jobSpoolLabel(j)) + '</span><b>' +
        f.amount(f.jobQuantity(j), f.jobUnit(j)) + '</b></div>').join('');
      const knownCosts = entries.filter(j => j.cost != null && Number.isFinite(Number(j.cost)));
      const total = knownCosts.reduce((sum, j) => sum + Number(j.cost), 0);
      const cost = !knownCosts.length ? 'Kosten unbekannt' :
        f.money(total) + (knownCosts.length < entries.length ? ' · teilweise erfasst' : '');
      const machine = knownCosts.reduce((sum, j) => sum + (Number(j.machineCost) || 0), 0);
      const electricity = knownCosts.reduce((sum, j) => sum + (Number(j.electricityCost) || 0), 0);
      const breakdown = knownCosts.length ? '<details class="workspace-cost-detail"><summary>Kostenaufteilung</summary>' +
        '<div>Material · ' + f.money(Math.max(0, total - machine - electricity - (Number(job.advanced?.postCost)||0))) + '</div>' +
        '<div>Maschine · ' + f.money(machine) + '</div><div>Strom · ' + f.money(electricity) + '</div><div>Nacharbeit · '+f.money(Number(job.advanced?.postCost)||0)+'</div></details>' : '';
      const project = f.projectLabel(job.projectId);
      return '<article class="record-card workspace-print-card" data-print-id="'+f.esc(id)+'" data-result="' + (failed ? 'failed' : partial ? 'partial' : 'success') + '">' +
        '<div class="workspace-card-heading"><h3>' + f.esc(job.name || 'Druckauftrag') + '</h3>' +
        '<span class="workspace-status ' + (failed ? 'failed' : partial ? 'partial' : 'success') + '">' +
        (failed ? 'Fehlgeschlagen' : partial ? 'Teilweise gedruckt' : 'Vollständig gedruckt') + '</span></div>' +
        '<div class="record-meta">' + f.formatDate(job.date) +
        (job.printerLabel ? ' · ' + f.esc(job.printerLabel) : '') +
        (job.durationHours ? ' · ' + f.formatDuration(job.durationHours) : '') +
        (project ? ' · Projekt ' + f.esc(project) : '') +
        (job.source === 'gcode' ? ' · ELEGOO G-Code' : '') + '</div>' +
        (job.outcome?.usable!=null?'<div class="record-meta">Nutzbar · '+Number(job.outcome.usable)+' voll · '+Number(job.outcome.conditional)+' bedingt · '+Number(job.outcome.unusable)+' unbrauchbar / nicht fertig</div>':'') +
        (job.outcome?.usable>0&&knownCosts.length===entries.length?'<div class="record-meta">'+f.money(total/Number(job.outcome.usable))+' je voll brauchbarem Teil</div>':'') +
        (job.outcome?.note?'<div class="record-meta">Nutzbarkeitsnotiz · '+f.esc(job.outcome.note)+'</div>':'') +
        ([1,2,3,4,5].includes(Number(job.quality?.rating)) ? '<div class="record-meta">Qualität · ' + Number(job.quality.rating) + ' / 5</div>' : '') +
        (job.modelRef?.name?'<div class="record-meta">Modell · '+f.esc(job.modelRef.name)+'</div>':'') +
        '<div class="workspace-materials">' + materials + '</div>' +
        (job.needsImprovement || job.notes || job.nextSteps || job.photos?.length ? '<div class="workshop-print-notes">' +
          (job.needsImprovement ? '<b class="workshop-warning">Verbesserungsbedarf</b>' : '') +
          (job.notes ? '<small>' + f.esc(job.notes) + '</small>' : '') +
          (job.photos?.length ? '<small>' + job.photos.length + ' Foto(s)</small>' : '') + '</div>' : '') +
        '<div class="workspace-print-footer"><strong>' + cost + '</strong>' +
        '<div class="workshop-actions"><button type="button" class="small-btn" data-outcome-print="'+f.esc(id)+'">Nutzbarkeit</button><button type="button" class="small-btn" data-workshop-print="' + f.esc(id) + '">Notizen / Fotos</button>' +
        '<button type="button" class="small-btn" data-quality-print="' + f.esc(id) + '">Qualität bewerten</button>' +
        '<button type="button" class="small-btn" data-check-print="' + f.esc(id) + '">Checkliste</button>' +
        '<button type="button" class="small-btn" data-repeat-job="' + f.esc(id) + '">Wiederholen</button>' +
        '<button type="button" class="small-btn" data-edit-job="' + f.esc(id) + '">Bearbeiten</button></div></div>' + breakdown + '</article>';
    }).join('');
  }

  const openViews = new Map();
  function tabs(panelId, definitions) {
    const parent = el(panelId);
    if (!parent || !definitions.every(d => d.nodes.every(Boolean))) return;
    const nav = document.createElement('div');
    nav.className = 'workspace-tabs';
    nav.setAttribute('role', 'tablist');
    nav.setAttribute('aria-label', panelId === 'printersPanel' ? 'Druckerbereiche' :
      panelId === 'settingsPanel' ? 'Einstellungsbereiche' : 'Druckaufträge');
    const panels = [], buttons = [];
    for (const d of definitions) {
      const button = document.createElement('button');
      button.type = 'button'; button.className = 'workspace-tab'; button.id = 'view-tab-' + d.key;
      button.setAttribute('role', 'tab'); button.setAttribute('aria-controls', 'view-panel-' + d.key);
      button.textContent = d.label;
      const panel = document.createElement('div');
      panel.className = 'workspace-view'; panel.id = 'view-panel-' + d.key;
      panel.setAttribute('role', 'tabpanel'); panel.setAttribute('aria-labelledby', button.id);
      panels.push(panel); buttons.push(button); nav.append(button);
    }
    const anchor = definitions[0].nodes[0];
    parent.insertBefore(nav, anchor);
    panels.forEach(panel => parent.insertBefore(panel, anchor));
    definitions.forEach((d, i) => d.nodes.forEach(node => panels[i].append(node)));
    const activate = index => {
      parent.dataset.workspaceView = definitions[index].key;
      buttons.forEach((button, i) => {
        button.setAttribute('aria-selected', String(i === index));
        button.tabIndex = i === index ? 0 : -1;
        panels[i].hidden = i !== index;
      });
      if (panelId === 'printersPanel') el('addPrinterBtn').hidden = index !== 0;
    };
    buttons.forEach((button, i) => {
      button.addEventListener('click', () => activate(i));
      button.addEventListener('keydown', e => {
        const n = buttons.length;
        const next = e.key === 'ArrowRight' ? (i + 1) % n :
          e.key === 'ArrowLeft' ? (i + n - 1) % n :
          e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : -1;
        if (next < 0) return;
        e.preventDefault(); activate(next); buttons[next].focus();
      });
      openViews.set(definitions[i].key, () => activate(i));
    });
    activate(0);
  }

  function responsiveNavigation() {
    const nav = document.querySelector('.shell > .tabs');
    if (!nav) return;
    nav.id = 'mainNavigation';
    const toggle = document.createElement('button');
    toggle.type = 'button'; toggle.className = 'mobile-nav-toggle';
    toggle.setAttribute('aria-controls', nav.id);
    nav.before(toggle);
    const narrow = window.matchMedia('(max-width: 600px)');
    let activeId = '';
    function setOpen(open) {
      nav.dataset.expanded = String(open);
      toggle.setAttribute('aria-expanded', String(open));
      const selected = nav.querySelector('[aria-selected="true"] b');
      toggle.textContent = open ? 'Bereiche schließen −' : 'Bereiche · ' + (selected?.textContent || 'Dashboard') + ' ＋';
    }
    function update() {
      const id = nav.querySelector('[aria-selected="true"]')?.id || '';
      if (id !== activeId) { activeId = id; setOpen(false); }
      else if (nav.dataset.expanded !== 'true') setOpen(false);
    }
    toggle.addEventListener('click', () => setOpen(nav.dataset.expanded !== 'true'));
    nav.addEventListener('click', event => {
      if (narrow.matches && event.target.closest('.tab-button')) { setOpen(false); toggle.focus({ preventScroll: true }); }
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && narrow.matches && nav.dataset.expanded === 'true') {
        setOpen(false); toggle.focus({ preventScroll: true });
      }
    });
    new MutationObserver(update).observe(nav, { subtree: true, attributes: true, attributeFilter: ['aria-selected'] });
    narrow.addEventListener('change', () => setOpen(false));
    update();
  }

  function listTools(id, placeholder, options = {}) {
    const list = el(id);
    if (!list) return;
    const tools = document.createElement('div');
    tools.className = 'workspace-list-tools';
    const label = document.createElement('label');
    label.className = 'workspace-search';
    const input = document.createElement('input');
    input.type = 'search'; input.placeholder = placeholder; input.setAttribute('aria-label', placeholder);
    label.append(input); tools.append(label);
    let status;
    if (options.results) {
      status = document.createElement('select');
      status.setAttribute('aria-label', 'Druckergebnis filtern');
      for (const [value, text] of [['', 'Alle Ergebnisse'], ['success', 'Vollständig gedruckt'], ['partial', 'Teilweise gedruckt'], ['failed', 'Fehlgeschlagen']]) {
        status.add(new Option(text, value));
      }
      tools.append(status);
    }
    const count = document.createElement('span');
    count.className = 'workspace-count'; count.setAttribute('aria-live', 'polite'); tools.append(count);
    const empty = document.createElement('div');
    empty.className = 'tab-empty workspace-no-results'; empty.textContent = 'Keine passenden Einträge gefunden.'; empty.hidden = true;
    const more = document.createElement('button');
    more.type = 'button'; more.className = 'small-btn workspace-more'; more.textContent = 'Weitere anzeigen'; more.hidden = true;
    list.before(tools); list.after(empty, more);
    let limit = 12;
    function update() {
      const cards = [...list.children].filter(node => !node.matches('.tab-empty, .empty, .shopping-hidden, .project-views'));
      const query = normalize(input.value), result = status?.value || '';
      let matches = 0;
      for (const card of cards) {
        const match = (!query || normalize(card.textContent).includes(query)) && (!result || card.dataset.result === result);
        if (match) matches++;
        card.hidden = !match || matches > limit;
      }
      count.textContent = cards.length ? (query || result ? matches + ' von ' + cards.length : cards.length + ' Einträge') : '';
      empty.hidden = !cards.length || matches > 0;
      more.hidden = matches <= limit;
      more.textContent = 'Weitere anzeigen (' + Math.max(0, matches - limit) + ')';
    }
    input.addEventListener('input', () => { limit = 12; update(); });
    status?.addEventListener('change', () => { limit = 12; update(); });
    more.addEventListener('click', () => { limit += 12; update(); });
    new MutationObserver(update).observe(list, { childList: true });
    update();
  }

  function inventoryView() {
    const panel = el('spoolSubpanel'), grid = el('grid');
    if (!panel || !grid) return;
    const bar = document.createElement('div');
    bar.className = 'inventory-view-bar';
    bar.innerHTML = '<span>Ansicht</span><div role="group" aria-label="Lageransicht">' +
      '<button type="button" data-mode="list">Liste</button><button type="button" data-mode="cards">Karten</button></div>';
    grid.before(bar);
    let mode = 'list';
    try { if (localStorage.getItem('filamentlager-inventory-view') === 'cards') mode = 'cards'; } catch {}
    const seen = new WeakSet();
    function prepareInventoryCards() {
      grid.querySelectorAll('.card').forEach(card => {
        const details = card.querySelector('.roll-list');
        const rolls = [...card.querySelectorAll('.roll-row')];
        card.classList.toggle('single-roll', rolls.length === 1 && !card.querySelector('.sealed-roll-group'));
        if (mode !== 'list' || !details) return;
        // Einzelne Gebinde zeigen ihre Angaben direkt. Verschlossene weitere
        // Rollen bleiben in ihrer eigenen Zeile aufklappbar.
        if (details.classList.contains('roll-overview') && card.querySelector('.sealed-roll-group')) return;
        if (rolls.length === 1) {
          details.open = true;
          rolls[0].open = true;
          const actions = rolls[0].querySelector('.card-actions');
          const add = card.querySelector(':scope > .card-actions [data-add-roll]');
          if (actions && add && !actions.querySelector('.inventory-list-add')) {
            const copy = add.cloneNode(true);
            copy.classList.add('inventory-list-add');
            actions.append(copy);
          }
        } else if (!seen.has(details)) details.open = true;
        seen.add(details);
      });
    }
    function select(next) {
      mode = next; panel.dataset.inventoryView = mode;
      bar.querySelectorAll('button').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.mode === mode)));
      try { localStorage.setItem('filamentlager-inventory-view', mode); } catch {}
      prepareInventoryCards();
    }
    bar.addEventListener('click', e => { const button = e.target.closest('[data-mode]'); if (button) select(button.dataset.mode); });
    new MutationObserver(prepareInventoryCards).observe(grid, { childList: true });
    select(mode);
  }

  function init() {
    responsiveNavigation();
    const printers = el('printersPanel'), jobs = el('jobsPanel'), recent = el('recentJobs');
    if (printers && !el('materialProfilesPanel')) {
      const profiles = document.createElement('section');
      profiles.id = 'materialProfilesPanel'; printers.append(profiles);
    }
    if (printers) tabs('printersPanel', [
      { key: 'printer-profiles', label: 'Druckerprofile', nodes: [el('printerList')] },
      { key: 'printer-maintenance', label: 'Wartungsplan', nodes: [printers.querySelector('.maintenance-section')] },
      { key: 'material-profiles', label: 'Materialprofile', nodes: [el('materialProfilesPanel')] }
    ]);
    if (jobs && recent) {
      recent.previousElementSibling.textContent = 'Erfasste Drucke';
      tabs('jobsPanel', [
        { key: 'jobs-planned', label: 'Geplant', nodes: [jobs.querySelector('.planned-section')] },
        { key: 'jobs-completed', label: 'Erfasst', nodes: [recent.previousElementSibling, recent] },
        { key: 'jobs-projects', label: 'Projekte', nodes: [jobs.querySelector('.projects-section')] },
        { key: 'jobs-library', label: 'Bibliothek', nodes: [el('printLibraryPanel')] }
      ]);
    }
    const settings = el('settingsPanel'), cards = settings ? [...settings.querySelectorAll(':scope > .settings-card')] : [];
    if (cards.length === 3) tabs('settingsPanel', [
      { key: 'settings-backup', label: 'Sicherung', nodes: [cards[0]] },
      { key: 'settings-rates', label: 'Grenzwerte & Strom', nodes: [cards[1]] },
      { key: 'settings-slicer', label: 'Slicer', nodes: [cards[2]] }
    ]);
    document.addEventListener('click', e => {
      const target = e.target.closest('[data-workspace-open]');
      if (target) openViews.get(target.dataset.workspaceOpen)?.();
    });
    inventoryView();
    listTools('dryingList', 'Trocknungen suchen …');
    listTools('shoppingList', 'Einkäufe suchen …');
    listTools('printerList', 'Drucker suchen …');
    listTools('maintenanceList', 'Wartungsplan durchsuchen …');
    listTools('plannedJobsList', 'Geplante Drucke suchen …');
    listTools('recentJobs', 'Erfasste Drucke suchen …', { results: true });
    listTools('projectList', 'Projekte suchen …');
  }
  return { init, completedCards };
})();
