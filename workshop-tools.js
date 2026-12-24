// Inventur, Reservierungen, Drucknotizen, Etiketten und lokale Wiederherstellung.
window.FilamentWorkshop = (() => {
  'use strict';
  const core = window.FilamentWorkshopCore;
  const inventoryKey = 'filamentlager-inventories-v1';
  const historyDb = 'filamentlager-sicherungsverlauf-v1';
  let app, historyAvailable = false, historyQueue = Promise.resolve(), lastSnapshot = null, captureTimer;
  let inventoryVisited = new Set(), inventorySelection = '', photoDraft = [], notePrintId = '';
  let selectedLabels = new Set(), photoBusy = false;
  const el = id => document.getElementById(id);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c =>
    ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
  const uid = () => crypto.randomUUID();
  const label = s => [s.brand, app.materialName(s), s.color || 'Ohne Farbe'].join(' · ');
  const unit = s => s.unit === 'ml' ? 'ml' : 'g';
  const quantity = (n, u) => app.amount(n, u);
  const say = message => app.showNotice(message);
  const open = id => { if (!el(id).open) el(id).showModal(); };
  const close = id => { if (el(id).open) el(id).close(); };
  const validPhoto = value => typeof value === 'string' &&
    /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value) && value.length <= 100000;
  function readList(key) {
    try { const list = JSON.parse(localStorage.getItem(key) || '[]'); return Array.isArray(list) ? list : []; }
    catch { return []; }
  }
  function snapshot() {
    const result = {};
    for (const key of window.FilamentSyncCore.keys) {
      const raw = localStorage.getItem(key);
      if (raw !== null) result[key] = JSON.parse(raw);
    }
    if (!window.FilamentSyncCore.valid(result)) throw new Error('Datenstand ist ungültig.');
    return result;
  }
  function download(data, name) {
    const url = URL.createObjectURL(new Blob([JSON.stringify(core.backup(data), null, 2)], {type:'application/json'}));
    const a = document.createElement('a'); a.href = url; a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }
  function openHistoryDb() {
    return new Promise((resolve, reject) => {
      if (!window.indexedDB) { reject(new Error('Speicher nicht verfügbar')); return; }
      const req = indexedDB.open(historyDb, 1);
      req.onupgradeneeded = () => req.result.createObjectStore('snapshots', {keyPath:'id'});
      req.onsuccess = () => resolve(req.result);
      req.onerror = req.onblocked = () => reject(new Error('Sicherungsverlauf nicht verfügbar'));
    });
  }
  async function historyAction(mode, action) {
    const db = await openHistoryDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('snapshots', mode), store = tx.objectStore('snapshots');
      let result;
      try { result = action(store); } catch (error) { db.close(); reject(error); return; }
      tx.oncomplete = () => { const value = result?.result; db.close(); resolve(value); };
      tx.onerror = tx.onabort = () => { db.close(); reject(new Error('Sicherungsverlauf konnte nicht gespeichert werden.')); };
    });
  }
  const listHistory = () => historyAction('readonly', store => store.getAll());
  function queueCapture(reason = 'Automatisch', force = false) {
    const task = historyQueue.then(async () => {
      const data = snapshot();
      if (!force && lastSnapshot && window.FilamentSyncCore.equal(data, lastSnapshot)) return;
      const entry = {id:uid(), date:new Date().toISOString(), reason, data};
      const entries = (await listHistory()).sort((a,b) => b.date.localeCompare(a.date));
      const keep = new Set(), days = new Set();
      for (const [index, item] of [entry, ...entries].entries()) {
        const day = item.date.slice(0, 10);
        if (index < 30 || (!days.has(day) && days.size < 7)) keep.add(item.id);
        if (days.size < 7) days.add(day);
      }
      await historyAction('readwrite', store => {
        store.put(entry);
        for (const item of entries) if (!keep.has(item.id)) store.delete(item.id);
      });
      lastSnapshot = data; historyAvailable = true;
      updateHistoryStatus();
      return entry;
    });
    historyQueue = task.catch(() => {
      historyAvailable = false; updateHistoryStatus();
    });
    return task;
  }
  function scheduleCapture() {
    clearTimeout(captureTimer);
    captureTimer = setTimeout(() => { void queueCapture().catch(() => {}); }, 500);
  }
  function updateHistoryStatus() {
    const node = el('workshopHistoryStatus');
    if (node) node.textContent = historyAvailable
      ? 'Automatische lokale Sicherung bei Änderungen. Bis zu 30 letzte Stände und 7 Tagesstände bleiben erhalten.'
      : 'Der lokale Sicherungsverlauf wird vorbereitet oder ist in diesem Browser nicht verfügbar.';
  }
  async function showHistory() {
    open('workshopHistoryDialog');
    const list = el('workshopHistoryList'); list.textContent = 'Sicherungen werden geladen …';
    try {
      const entries = (await listHistory()).sort((a,b) => b.date.localeCompare(a.date));
      list.innerHTML = entries.length ? entries.map(item => {
        const spools = item.data['filamentlager-v1'] || [], jobs = item.data['filamentlager-jobs-v1'] || [];
        return '<article class="workshop-row"><div><strong>' +
          esc(new Date(item.date).toLocaleString('de-DE')) + '</strong><small>' + esc(item.reason) +
          ' · ' + spools.length + ' Gebinde · ' + new Set(jobs.map(j => j.printId || j.id)).size +
          ' Drucke</small></div><div class="workshop-actions">' +
          '<button type="button" class="small-btn" data-history-export="' + esc(item.id) + '">Exportieren</button>' +
          '<button type="button" class="small-btn" data-history-restore="' + esc(item.id) + '">Wiederherstellen</button></div></article>';
      }).join('') : '<p>Noch keine Sicherungen vorhanden.</p>';
    } catch { list.textContent = 'Der lokale Sicherungsverlauf ist nicht verfügbar.'; }
  }
  async function historyActionClick(id, restore) {
    try {
      const entry = (await listHistory()).find(item => item.id === id);
      if (!entry || !window.FilamentSyncCore.valid(entry.data)) throw new Error('Sicherung ungültig.');
      if (!restore) { download(entry.data, 'filamentlager-' + entry.date.replace(/[:.]/g, '-') + '.json'); return; }
      if (!confirm('Diesen gesamten Datenstand wiederherstellen? Der aktuelle Stand wird vorher lokal gesichert. Bei aktivem Abgleich kann die Änderung auf andere Geräte übertragen werden.')) return;
      await queueCapture('Vor Wiederherstellung', true);
      const previous = snapshot(), keys = window.FilamentSyncCore.keys;
      const write = data => keys.forEach(key => Object.hasOwn(data, key)
        ? localStorage.setItem(key, JSON.stringify(data[key])) : localStorage.removeItem(key));
      try { write(entry.data); } catch (error) { try { write(previous); } catch {} throw error; }
      location.reload();
    } catch { say('Wiederherstellung nicht möglich. Der aktuelle Stand wurde nicht übernommen.'); }
  }
  function renderReservations() {
    const target = el('workshopReservations');
    if (!target || !app) return;
    const result = core.reservations(app.getPlans(), app.getSpools());
    target.hidden = !result.rows.length && !result.issues.length;
    target.innerHTML = '<h3>Reserviertes Material</h3><p>Nur für die Planung. Der Lagerbestand bleibt unverändert.</p>' +
      result.rows.map(row => '<div class="workshop-row"><div><strong>' + esc(label(row.spool)) +
        '</strong><small>' + row.plans + ' geplante ' + (row.plans === 1 ? 'Druck' : 'Drucke') +
        '</small></div><div class="workshop-numbers">Bestand ' + quantity(row.available, row.unit) +
        ' · Reserviert ' + quantity(row.reserved, row.unit) + '<br>' +
        (row.shortage ? '<b class="workshop-warning">Fehlen ' + quantity(row.shortage, row.unit) + '</b>' :
          '<b>Frei ' + quantity(row.free, row.unit) + '</b>') + '</div></div>').join('') +
      result.issues.map(issue => '<p class="workshop-warning">' + esc(issue) + '</p>').join('');
  }
  function spoolOptions(select, selected = '') {
    const spools = [...app.getSpools()].sort((a,b) => label(a).localeCompare(label(b), 'de') || String(a.id).localeCompare(String(b.id)));
    select.replaceChildren(new Option('Gebinde auswählen', ''));
    for (const s of spools) {
      const suffix = String(s.id).slice(-6);
      select.add(new Option(label(s) + ' · ' + quantity(s.currentWeight, unit(s)) + ' · ' + suffix +
        (inventoryVisited.has(s.id) ? ' · geprüft' : ''), s.id));
    }
    select.value = selected;
  }
  function showInventory(id = '', fresh = true) {
    if (fresh) inventoryVisited = new Set();
    inventorySelection = id;
    spoolOptions(el('workshopInventorySpool'), id);
    fillInventory(); open('workshopInventoryDialog');
  }
  function fillInventory() {
    const s = app.getSpools().find(item => item.id === el('workshopInventorySpool').value);
    inventorySelection = s?.id || '';
    const form = el('workshopInventoryForm');
    el('workshopInventoryDate').value = app.localToday();
    el('workshopInventoryDate').max = app.localToday();
    el('workshopInventoryNote').value = '';
    el('workshopAdjust').checked = false;
    el('workshopCheckSilica').checked = false;
    el('workshopSilicaResult').value = 'ok';
    el('workshopDryingStatus').textContent = '';
    el('workshopMeasure').value = s && unit(s) === 'g' && Number(s.emptyWeight) > 0 ? 'gross' : 'none';
    el('workshopGross').value = ''; el('workshopNet').value = '';
    el('workshopTare').value = s && Number(s.emptyWeight) > 0 ? s.emptyWeight : '';
    el('workshopInventoryCurrent').textContent = s ? 'Aktueller Bestand · ' + quantity(s.currentWeight, unit(s)) : 'Wähle ein Gebinde aus.';
    el('workshopSilicaField').hidden = !s || s.materialKind === 'resin';
    el('workshopInventorySubmit').disabled = !s;
    el('workshopInventoryProgress').textContent = inventoryVisited.size + ' von ' + app.getSpools().length + ' geprüft';
    updateMeasure();
  }
  function measuredValue() {
    const s = app.getSpools().find(item => item.id === inventorySelection), mode = el('workshopMeasure').value;
    if (!s || mode === 'none') return null;
    if (mode === 'gross') return unit(s) === 'g' ? core.netWeight(el('workshopGross').value, el('workshopTare').value) : null;
    const raw = el('workshopNet').value, value = Number(raw);
    return raw !== '' && Number.isFinite(value) && value >= 0 ? core.round(value) : null;
  }
  function updateMeasure() {
    const s = app.getSpools().find(item => item.id === inventorySelection);
    const mode = el('workshopMeasure').value;
    const grossOption = el('workshopMeasure').querySelector('[value="gross"]');
    grossOption.disabled = !s || unit(s) !== 'g';
    el('workshopGrossFields').hidden = mode !== 'gross';
    el('workshopNetField').hidden = mode !== 'net';
    el('workshopNetLabel').textContent = 'Nettomenge (' + (s ? unit(s) : 'g') + ')';
    el('workshopSilicaOptions').hidden = !el('workshopCheckSilica').checked;
    const value = measuredValue();
    el('workshopMeasurement').textContent = value === null ? '' : 'Gemessenes Material · ' + quantity(value, unit(s));
    el('workshopAdjust').disabled = value === null;
    if (value === null) el('workshopAdjust').checked = false;
  }
  function saveInventory(event) {
    event.preventDefault();
    const s = app.getSpools().find(item => item.id === inventorySelection), date = el('workshopInventoryDate').value;
    if (!s || !core.validDate(date) || date > app.localToday()) { say('Bitte Gebinde und gültiges Datum wählen.'); return; }
    const measured = measuredValue(), mode = el('workshopMeasure').value;
    if (mode !== 'none' && measured === null) { say('Bitte gültige Gewichtsangaben eintragen.'); return; }
    const silica = s.materialKind !== 'resin' && el('workshopCheckSilica').checked ? el('workshopSilicaResult').value : '';
    const adjusted = measured !== null && el('workshopAdjust').checked;
    const entries = readList(inventoryKey), previous = {...s};
    entries.push({id:uid(), spoolId:s.id, label:label(s), date, unit:unit(s), previous:Number(s.currentWeight)||0,
      measured, adjusted, silicaResult:silica, note:el('workshopInventoryNote').value.trim(), createdAt:new Date().toISOString()});
    const oldLog = localStorage.getItem(inventoryKey), oldStock = localStorage.getItem('filamentlager-v1');
    try {
      localStorage.setItem(inventoryKey, JSON.stringify(entries));
      if (adjusted) s.currentWeight = measured;
      if (silica && (!s.silicaCheckedAt || date >= s.silicaCheckedAt)) {
        s.silicaCheckedAt = date; s.silicaResult = silica;
      }
      app.saveSpools();
    } catch {
      for (const key of Object.keys(s)) if (!Object.hasOwn(previous, key)) delete s[key];
      Object.assign(s, previous);
      try { oldLog === null ? localStorage.removeItem(inventoryKey) : localStorage.setItem(inventoryKey, oldLog); } catch {}
      try { oldStock === null ? localStorage.removeItem('filamentlager-v1') : localStorage.setItem('filamentlager-v1', oldStock); } catch {}
      say('Inventur konnte nicht gespeichert werden. Bitte Speicher prüfen.'); return;
    }
    inventoryVisited.add(s.id);
    const next = app.getSpools().find(item => !inventoryVisited.has(item.id));
    spoolOptions(el('workshopInventorySpool'), next?.id || '');
    fillInventory();
    say(next ? 'Inventur gespeichert. Nächstes Gebinde auswählen.' : 'Alle Gebinde dieser Runde geprüft.');
  }
  function showInventoryLog() {
    const entries = readList(inventoryKey).reverse();
    el('workshopInventoryLogList').innerHTML = entries.length ? entries.map(e =>
      '<article class="workshop-row"><div><strong>' + esc(e.label) + '</strong><small>' + esc(app.formatDate(e.date)) +
      (e.measured == null ? '' : ' · Gemessen ' + quantity(e.measured, e.unit)) +
      (e.adjusted ? ' · Bestand korrigiert' : '') + (e.silicaResult ? ' · Silica: ' + esc(silicaLabel(e.silicaResult)) : '') +
      (e.note ? ' · ' + esc(e.note) : '') + '</small></div></article>').join('') : '<p>Noch keine Inventur erfasst.</p>';
    open('workshopInventoryLogDialog');
  }
  function silicaLabel(value) { return ({ok:'In Ordnung', replaced:'Gewechselt / regeneriert', issue:'Auffällig'})[value] || ''; }
  function findPrint(id) { return app.getJobs().find(j => String(j.printId || j.id) === String(id)); }
  function showNotes(id) {
    const job = findPrint(id); if (!job) return;
    notePrintId = id; photoDraft = (Array.isArray(job.photos) ? job.photos : []).filter(validPhoto).slice(0, 2);
    el('workshopNoteTitle').textContent = job.name || 'Druckauftrag';
    el('workshopNoteText').value = job.notes || '';
    el('workshopImprove').checked = Boolean(job.needsImprovement);
    el('workshopNext').value = job.nextSteps || '';
    const select=el('workshopProfile'); select.replaceChildren(new Option('Kein Materialprofil',''));
    const profiles=window.FilamentWorkbenchBridge?.state().profiles || [];
    for (const p of profiles) if (!job.printerId || p.printerId===job.printerId || p.id===job.profileId)
      select.add(new Option(p.name+' · '+p.materialType,p.id));
    if(job.profileId && !profiles.some(p=>p.id===job.profileId))
      select.add(new Option((job.profileSnapshot?.name||'Entferntes Profil')+' · nicht mehr vorhanden',job.profileId));
    select.value=job.profileId||'';
    el('workshopPhotoFile').value = ''; renderPhotos(); open('workshopNotesDialog');
  }
  function renderPhotos() {
    el('workshopPhotos').innerHTML = photoDraft.map((src,i) => '<div><img alt="Druckfoto ' + (i+1) +
      '" src="' + src + '"><button type="button" class="small-btn" data-remove-photo="' + i + '">Entfernen</button></div>').join('');
  }
  function imageData(file) {
    return new Promise((resolve, reject) => {
      if (!file || !/^image\//.test(file.type) || file.size > 20000000) { reject(new Error()); return; }
      const url = URL.createObjectURL(file), image = new Image();
      image.onload = () => {
        try {
          const scale = Math.min(1, 640 / Math.max(image.naturalWidth, image.naturalHeight));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
          canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
          const ctx = canvas.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0,0,canvas.width,canvas.height);
          ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
          let data = '';
          for (const quality of [.72,.56,.4,.25,.12]) {
            data = canvas.toDataURL('image/jpeg', quality);
            if (validPhoto(data)) break;
          }
          if (!validPhoto(data)) throw new Error();
          resolve(data);
        } catch { reject(new Error()); } finally { URL.revokeObjectURL(url); }
      };
      image.onerror = () => { URL.revokeObjectURL(url); reject(new Error()); };
      image.src = url;
    });
  }
  async function addPhotos(files) {
    if (photoBusy) return;
    photoBusy = true; el('workshopNoteSave').disabled = true;
    try {
      for (const file of files) {
        if (photoDraft.length >= 2) { say('Pro Druck sind höchstens zwei Fotos möglich.'); break; }
        photoDraft.push(await imageData(file));
      }
    } catch { say('Foto konnte nicht gelesen werden. Bitte JPEG, PNG oder WebP wählen.'); }
    finally { photoBusy = false; el('workshopNoteSave').disabled = false; el('workshopPhotoFile').value = ''; renderPhotos(); }
  }
  function saveNotes(event) {
    event.preventDefault(); if (photoBusy) return;
    const job = findPrint(notePrintId); if (!job) { say('Druck nicht gefunden.'); return; }
    const otherBytes = app.getJobs().filter(j => j !== job).reduce((sum,j) =>
      sum + (Array.isArray(j.photos) ? j.photos.filter(validPhoto).reduce((n,p) => n + p.length, 0) : 0), 0);
    if (otherBytes + photoDraft.reduce((n,p) => n + p.length, 0) > 300000) {
      say('Fotolimit für den sicheren Abgleich erreicht. Bitte zuerst Fotos entfernen.'); return;
    }
    const old = {...job}, oldJobs = localStorage.getItem('filamentlager-jobs-v1');
    const profileId=el('workshopProfile').value;
    if(profileId!==job.profileId) {
      const profile=(window.FilamentWorkbenchBridge?.state().profiles||[]).find(p=>p.id===profileId);
      job.profileId=profileId;
      if(profile) job.profileSnapshot={...profile,values:{...profile.values}};
      else if(!profileId) delete job.profileSnapshot;
    }
    Object.assign(job, {notes:el('workshopNoteText').value.trim(), needsImprovement:el('workshopImprove').checked,
      nextSteps:el('workshopNext').value.trim(), photos:[...photoDraft]});
    try { app.saveJobs(); close('workshopNotesDialog'); say('Drucknotizen gespeichert'); }
    catch { for (const key of Object.keys(job)) if (!Object.hasOwn(old,key)) delete job[key]; Object.assign(job,old);
      try { oldJobs === null ? localStorage.removeItem('filamentlager-jobs-v1') : localStorage.setItem('filamentlager-jobs-v1', oldJobs); } catch {}
      say('Speicher voll. Drucknotizen wurden nicht gespeichert.'); }
  }
  function labelUrl(id) {
    const base = location.protocol === 'https:' && location.hostname !== 'localhost'
      ? location.origin + location.pathname : 'https://7batze92-png.github.io/filamentlager/';
    return base + '#rolle=' + encodeURIComponent(id);
  }
  function qr(id) {
    const code = qrcode(0, 'M'); code.addData(labelUrl(id), 'Byte'); code.make();
    return code.createSvgTag({cellSize:4, margin:16, scalable:true});
  }
  function showLabels(id = '') {
    selectedLabels = new Set(id ? [id] : []);
    const spools = [...app.getSpools()].sort((a,b) => label(a).localeCompare(label(b), 'de'));
    el('workshopLabelList').innerHTML = spools.map(s => '<label class="workshop-label-choice"><input type="checkbox" value="' +
      esc(s.id) + '" ' + (selectedLabels.has(s.id) ? 'checked' : '') + '> ' + esc(label(s)) +
      ' · ' + esc(String(s.id).slice(-6)) + '</label>').join('') || '<p>Keine Gebinde vorhanden.</p>';
    el('workshopLabelPrint').disabled = !selectedLabels.size;
    open('workshopLabelsDialog');
  }
  function printLabels() {
    const spools = app.getSpools().filter(s => selectedLabels.has(s.id));
    if (!spools.length) return;
    el('workshopPrintSheet').innerHTML = spools.map(s => '<article class="workshop-print-label">' + qr(s.id) +
      '<div><strong>' + esc(s.brand) + '</strong><br>' + esc(app.materialName(s)) + '<br>' +
      esc(s.color || 'Ohne Farbe') + '<br><small>ID ' + esc(String(s.id).slice(-6)) + '</small></div></article>').join('');
    close('workshopLabelsDialog'); window.print();
  }
  function openScanned(id = new URLSearchParams(location.hash.slice(1)).get('rolle')) {
    if (!id) return;
    const s = app.getSpools().find(item => String(item.id) === id);
    app.openInventory();
    el('workshopScanContent').innerHTML = s ? '<h3>' + esc(label(s)) + '</h3><p>Verfügbar · <b>' +
      quantity(s.currentWeight, unit(s)) + '</b></p><p>' + (s.openedAt ? 'Anbruch · ' + esc(app.formatDate(s.openedAt)) :
        s.opened ? 'Angebrochen · Datum fehlt' : 'Verschlossen oder Anbruch nicht erfasst') + '</p>' +
      '<div class="workshop-actions"><button type="button" class="small-btn" data-scan-consume="' + esc(s.id) +
      '">Druckverbrauch erfassen</button>' +
      (!window.FilamentQuickBridge.isResin(s) ? '<button type="button" class="small-btn" data-scan-weigh="' + esc(s.id) +
      '">Wiegen</button>' : '') +
      (window.FilamentQuickBridge.canOpen(s.id) ? '<button type="button" class="small-btn" data-scan-open="' + esc(s.id) +
      '">' + (window.FilamentQuickBridge.isResin(s) ? 'Flasche öffnen' : 'Rolle öffnen') + '</button>' : '') +
      '<button type="button" class="small-btn" data-scan-inventory="' + esc(s.id) +
      '">Inventur / Silica prüfen</button><button type="button" class="small-btn" data-label-spool="' + esc(s.id) +
      '">Etikett drucken</button></div>' :
      '<p>Dieses Gebinde ist auf diesem Gerät nicht vorhanden. Bitte den Abgleich prüfen.</p>';
    open('workshopScanDialog');
    if(new URLSearchParams(location.hash.slice(1)).has('rolle'))history.replaceState(null, '', location.pathname + location.search);
  }
  function dialog(id, title, content) {
    const node = document.createElement('dialog'); node.id = id; node.className = 'workshop-dialog';
    node.innerHTML = '<div class="modal-head"><h2>' + title + '</h2></div>' + content;
    document.body.append(node);
  }
  function init(bridge) {
    app = bridge;
    const inventory = el('spoolSubpanel'), plan = el('planForm');
    const toolbar = document.createElement('div'); toolbar.className = 'workshop-toolbar';
    toolbar.innerHTML = '<button type="button" class="button" id="workshopInventoryStart">Inventur starten</button>' +
      '<button type="button" class="button" id="workshopInventoryLog">Inventurprotokoll</button>' +
      '<button type="button" class="button" id="workshopLabels">QR-Etiketten</button>';
    inventory.prepend(toolbar);
    const reservation = document.createElement('section'); reservation.id = 'workshopReservations';
    reservation.className = 'workshop-section'; reservation.hidden = true;
    el('plannedStockSummary').after(reservation);
    const reserve = document.createElement('label'); reserve.className = 'workshop-check full';
    reserve.innerHTML = '<input id="planReserve" type="checkbox" checked> Material für diesen Plan reservieren';
    plan.querySelector('.modal-actions').before(reserve);
    const settings = el('view-panel-settings-backup') || el('settingsPanel');
    const historyPanel = document.createElement('section'); historyPanel.className = 'settings-card workshop-section';
    historyPanel.innerHTML = '<h3>Sicherungsverlauf</h3><p id="workshopHistoryStatus"></p>' +
      '<div class="workshop-actions"><button type="button" class="button" id="workshopHistoryOpen">Verlauf ansehen</button>' +
      '<button type="button" class="button" id="workshopHistorySave">Stand jetzt sichern</button></div>' +
      '<p class="hint">Der Verlauf bleibt in diesem Browser. Wichtige Stände zusätzlich exportieren.</p>';
    settings.append(historyPanel);
    dialog('workshopHistoryDialog', 'Sicherungsverlauf', '<div class="workshop-body" id="workshopHistoryList"></div>' + closeButton('workshopHistoryDialog'));
    dialog('workshopInventoryDialog', 'Inventur und Silica-Gel-Prüfung',
      '<form class="workshop-body" id="workshopInventoryForm"><p>Prüfe ein Gebinde nach dem anderen. Der Bestand ändert sich nur bei ausdrücklicher Korrektur.</p>' +
      '<label>Gebinde<select id="workshopInventorySpool" required></select></label>' +
      '<p id="workshopInventoryCurrent"></p><small id="workshopInventoryProgress"></small>' +
      '<label>Prüfdatum<input type="date" id="workshopInventoryDate" required></label>' +
      '<label>Erfassung<select id="workshopMeasure"><option value="none">Nur Sichtprüfung</option><option value="gross">Gesamtgewicht minus Leergewicht</option><option value="net">Nettomenge direkt</option></select></label>' +
      '<div id="workshopGrossFields"><label>Gesamtgewicht (g)<input id="workshopGross" type="number" min="0" step="0.1"></label>' +
      '<label>Leergewicht (g)<input id="workshopTare" type="number" min="0" step="0.1"></label></div>' +
      '<label id="workshopNetField"><span id="workshopNetLabel">Nettomenge</span><input id="workshopNet" type="number" min="0" step="0.1"></label>' +
      '<p id="workshopMeasurement"></p><label class="workshop-check"><input id="workshopAdjust" type="checkbox"> Gemessene Menge als Lagerbestand übernehmen</label>' +
      '<div id="workshopSilicaField"><label class="workshop-check"><input id="workshopCheckSilica" type="checkbox"> Silica-Gel geprüft</label>' +
      '<label id="workshopSilicaOptions">Ergebnis<select id="workshopSilicaResult"><option value="ok">In Ordnung</option>' +
      '<option value="replaced">Gewechselt / regeneriert</option><option value="issue">Auffällig – Prüfung bleibt fällig</option></select></label>' +
      '<details><summary>Trocknungsbezug</summary><p class="hint">Setzt nur den Bezug für die Prüffrist auf heute. Eine Trocknung mit Temperatur und Dauer kannst du im Trocknungsprotokoll erfassen.</p>' +
      '<button type="button" class="small-btn" id="workshopResetDrying">Trocknungsbezug auf heute setzen</button>' +
      '<small id="workshopDryingStatus" role="status"></small></details></div>' +
      '<label>Notiz (optional)<textarea id="workshopInventoryNote" maxlength="1000" rows="2"></textarea></label>' +
      '<div class="workshop-actions"><button type="button" class="button" data-workshop-close="workshopInventoryDialog">Schließen</button>' +
      '<button type="submit" class="button primary" id="workshopInventorySubmit">Prüfung speichern</button></div></form>');
    dialog('workshopInventoryLogDialog', 'Inventurprotokoll', '<div class="workshop-body" id="workshopInventoryLogList"></div>' + closeButton('workshopInventoryLogDialog'));
    dialog('workshopNotesDialog', 'Notizen und Druckfotos',
      '<form class="workshop-body" id="workshopNotesForm"><h3 id="workshopNoteTitle"></h3>' +
      '<label>Verwendetes Materialprofil (optional)<select id="workshopProfile"></select></label>' +
      '<label>Notizen<textarea id="workshopNoteText" rows="4" maxlength="3000" placeholder="Was ist beim Druck aufgefallen?"></textarea></label>' +
      '<label class="workshop-check"><input id="workshopImprove" type="checkbox"> Verbesserungsbedarf</label>' +
      '<label>Nächster Versuch<textarea id="workshopNext" rows="3" maxlength="1500" placeholder="Was möchtest du beim nächsten Druck ändern?"></textarea></label>' +
      '<label>Druckfotos (maximal zwei kleine Vorschaubilder)<input id="workshopPhotoFile" type="file" accept="image/jpeg,image/png,image/webp" multiple></label>' +
      '<div id="workshopPhotos" class="workshop-photos"></div><small>Fotos werden verkleinert und beim aktivierten Abgleich verschlüsselt übertragen.</small>' +
      '<div class="workshop-actions"><button type="button" class="button" data-workshop-close="workshopNotesDialog">Abbrechen</button>' +
      '<button type="submit" class="button primary" id="workshopNoteSave">Speichern</button></div></form>');
    dialog('workshopLabelsDialog', 'QR-Etiketten vorbereiten',
      '<div class="workshop-body"><p>Wähle einzelne Gebinde. Der QR-Code öffnet das zugehörige Gebinde in dieser App.</p>' +
      '<div id="workshopLabelList" class="workshop-label-list"></div><div class="workshop-actions">' +
      '<button type="button" class="button" data-workshop-close="workshopLabelsDialog">Schließen</button>' +
      '<button type="button" class="button primary" id="workshopLabelPrint">Etiketten drucken</button></div></div>');
    dialog('workshopScanDialog', 'Gebinde vom QR-Etikett', '<div class="workshop-body" id="workshopScanContent"></div>' + closeButton('workshopScanDialog'));
    const printSheet = document.createElement('div'); printSheet.id = 'workshopPrintSheet'; document.body.append(printSheet);
    el('workshopInventoryStart').onclick = () => showInventory();
    el('workshopInventoryLog').onclick = showInventoryLog;
    el('workshopLabels').onclick = () => showLabels();
    el('workshopHistoryOpen').onclick = showHistory;
    el('workshopHistorySave').onclick = async () => {
      try { await queueCapture('Manuell', true); say('Stand lokal gesichert'); await showHistory(); }
      catch { say('Sicherung konnte nicht gespeichert werden.'); }
    };
    el('workshopInventorySpool').onchange = fillInventory;
    for (const id of ['workshopMeasure','workshopGross','workshopTare','workshopNet','workshopCheckSilica']) {
      el(id).addEventListener('input', updateMeasure); el(id).addEventListener('change', updateMeasure);
    }
    el('workshopInventoryForm').onsubmit = saveInventory;
    el('workshopResetDrying').onclick = () => {
      if (!inventorySelection || !confirm('Den Trocknungsbezug dieser Rolle auf heute setzen? Dadurch beginnt die Prüffrist erneut.')) return;
      if (app.resetDryingReference(inventorySelection)) {
        el('workshopDryingStatus').textContent = 'Trocknungsbezug auf heute gesetzt.';
      }
    };
    el('workshopNotesForm').onsubmit = saveNotes;
    el('workshopPhotoFile').onchange = e => void addPhotos([...e.target.files]);
    el('workshopLabelList').onchange = e => {
      if (e.target.checked) selectedLabels.add(e.target.value); else selectedLabels.delete(e.target.value);
      el('workshopLabelPrint').disabled = !selectedLabels.size;
    };
    el('workshopLabelPrint').onclick = printLabels;
    document.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.workshopClose) close(b.dataset.workshopClose);
      if (b.dataset.historyExport) void historyActionClick(b.dataset.historyExport, false);
      if (b.dataset.historyRestore) void historyActionClick(b.dataset.historyRestore, true);
      if (b.dataset.workshopPrint) showNotes(b.dataset.workshopPrint);
      if (b.dataset.removePhoto !== undefined) { photoDraft.splice(Number(b.dataset.removePhoto),1); renderPhotos(); }
      if (b.dataset.labelSpool) { close('workshopScanDialog'); showLabels(b.dataset.labelSpool); }
      if (b.dataset.scanConsume) { close('workshopScanDialog'); window.FilamentQuickBridge.consume(b.dataset.scanConsume); }
      if (b.dataset.scanWeigh) { close('workshopScanDialog'); window.FilamentQuickBridge.weigh(b.dataset.scanWeigh); }
      if (b.dataset.scanOpen) { close('workshopScanDialog'); window.FilamentQuickBridge.openRoll(b.dataset.scanOpen); }
      if (b.dataset.inventorySpool || b.dataset.scanInventory) {
        close('workshopScanDialog'); showInventory(b.dataset.inventorySpool || b.dataset.scanInventory);
      }
    });
    renderReservations(); updateHistoryStatus();
    void (async () => {
      try {
        const entries = (await listHistory()).sort((a,b) => b.date.localeCompare(a.date));
        lastSnapshot = entries[0]?.data || null; historyAvailable = true; updateHistoryStatus();
        await queueCapture('Automatisch');
      } catch { historyAvailable = false; updateHistoryStatus(); }
    })();
    document.addEventListener('click', scheduleCapture, true);
    document.addEventListener('submit', scheduleCapture, true);
    window.addEventListener('storage', scheduleCapture);
    setInterval(() => { void queueCapture().catch(() => {}); }, 10000);
    document.addEventListener('visibilitychange', () => { if (document.hidden) void queueCapture().catch(() => {}); });
    window.addEventListener('hashchange', () => openScanned());
    openScanned();
  }
  function closeButton(id) {
    return '<div class="workshop-actions"><button type="button" class="button" data-workshop-close="' + id + '">Schließen</button></div>';
  }
  return { init, renderReservations, scheduleCapture, openLabel: id => openScanned(id) };
})();
