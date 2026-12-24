(function () {
  'use strict';
  const core = window.FilamentLibraryCore;
  const bridge = window.FilamentLibraryBridge;
  if (!core || !bridge) return;
  const $ = id => document.getElementById(id);
  const panel = $('printLibraryPanel');
  if (!panel) return;
  const dialog = $('libraryEditor'), list = $('libraryList');
  const state = { handle: null, files: {}, editing: '', photo: '', pendingPhoto: null, limit: 24 };
  const entries = () => bridge.entries();
  const make = (tag, text, cls) => {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  };
  const button = (label, action, cls = 'small-btn') => {
    const b = make('button', label, cls); b.type = 'button'; b.addEventListener('click', action); return b;
  };
  const notify = message => bridge.notice(message);
  function database() {
    return new Promise((resolve, reject) => {
      if (!('indexedDB' in window)) return reject(new Error('Lokaler Dateizugriff ist hier nicht verfügbar.'));
      const request = indexedDB.open('filamentlager-print-library-v1', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('state');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }
  async function localRead() {
    const db = await database();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('state', 'readonly'), r = tx.objectStore('state').get('catalog');
      r.onsuccess = () => resolve(r.result || {}); r.onerror = () => reject(r.error);
      tx.oncomplete = () => db.close(); tx.onerror = () => db.close();
    });
  }
  async function localWrite(data) {
    const db = await database();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('state', 'readwrite'); tx.objectStore('state').put(data, 'catalog');
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onerror = tx.onabort = () => { db.close(); reject(tx.error || new Error('Lokaler Speicher nicht verfügbar.')); };
    });
  }
  async function hash(value) {
    const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
    return [...new Uint8Array(bytes)].map(n => n.toString(16).padStart(2, '0')).join('');
  }
  function status(message) { $('libraryStatus').textContent = message; }
  function render() {
    const query = $('librarySearch').value.trim().toLocaleLowerCase('de');
    const filter = $('libraryFilter').value;
    const all = entries();
    const filtered = all.filter(e => (filter === 'all' || (filter === 'online' ? e.kind === 'online' : e.kind === 'local')) &&
      [e.title, e.notes, e.url].join(' ').toLocaleLowerCase('de').includes(query))
      .sort((a, b) => String(a.title).localeCompare(String(b.title), 'de', { numeric: true, sensitivity: 'base' }));
    $('libraryCount').textContent = filtered.length + ' von ' + all.length + ' Einträgen';
    list.replaceChildren();
    if (!filtered.length) list.append(make('p', all.length ? 'Keine passenden Einträge gefunden.' :
      'Verbinde auf dem PC den sortierten Ordner oder füge einen Link hinzu.', 'library-empty'));
    for (const entry of filtered.slice(0, state.limit)) {
      const card = make('article', undefined, 'library-card');
      const head = make('div', undefined, 'library-card-head');
      if (/^data:image\/jpeg;base64,[a-z0-9+/=]+$/i.test(entry.photo || '')) {
        const img = make('img'); img.src = entry.photo; img.alt = ''; img.className = 'library-cover'; head.append(img);
      }
      const title = make('div', undefined, 'library-title');
      title.append(make('small', entry.kind === 'online' ? 'Weblink' : 'Lokale Dateien', 'library-kind'),
        make('h3', entry.title));
      if (entry.kind === 'local') title.append(make('p', (entry.models || 0) + ' Modelle · ' + (entry.prints || 0) + ' Druckdateien'));
      head.append(title); card.append(head);
      const actions = make('div', undefined, 'library-actions');
      actions.append(button('Druck planen', () => {
        try { bridge.plan(entry); bridge.openPlans(); notify('Als geplanter Entwurf hinzugefügt. Material und Drucker kannst du später ergänzen.'); }
        catch (error) { notify(error.message || 'Plan konnte nicht gespeichert werden.'); }
      }, 'small-btn library-primary'));
      const url = core.safeUrl(entry.url);
      if (url) {
        const a = make('a', 'Webseite', 'small-btn'); a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer'; actions.append(a);
      }
      actions.append(button('Bearbeiten', () => edit(entry.id)));
      actions.append(button('Dateiversionen' + (entry.versions?.length ? ' · ' + entry.versions.length : ''), () => window.FilamentInsightsUI?.versions(entry.id)));
      card.append(actions);
      const files = state.files[entry.id];
      if (entry.kind === 'local' && Array.isArray(files) && files.length) {
        const detail = make('details', undefined, 'library-files');
        detail.append(make('summary', 'Dateien anzeigen'));
        const ul = make('ul');
        for (const file of files) {
          const li = make('li'); li.append(make('span', (file.kind === 'print' ? 'Druckdatei · ' : 'Modell · ') + file.name));
          if (state.handle) li.append(button('Herunterladen', () => download(file))); ul.append(li);
        }
        if (!state.handle) detail.append(make('p', 'Für Dateizugriff den Ordner auf diesem PC verbinden.'));
        detail.append(ul); card.append(detail);
      }
      if (entry.notes) {
        const detail = make('details', undefined, 'library-files');
        detail.append(make('summary', 'Notizen'), make('p', entry.notes)); card.append(detail);
      }
      list.append(card);
    }
    if (filtered.length > state.limit) list.append(button('Weitere anzeigen', () => { state.limit += 24; render(); }));
  }
  async function download(file) {
    try {
      if (!state.handle) throw new Error('Verbinde zuerst auf diesem PC den Bibliotheksordner.');
      if (state.handle.requestPermission && await state.handle.requestPermission({ mode: 'read' }) !== 'granted')
        throw new Error('Der Lesezugriff wurde nicht freigegeben.');
      const parts = core.safePath(file.path);
      if (!parts) throw new Error('Ungültiger Dateipfad.');
      let dir = state.handle;
      for (const part of parts.slice(0, -1)) dir = await dir.getDirectoryHandle(part);
      const fileHandle = await dir.getFileHandle(parts.at(-1)), blob = await fileHandle.getFile();
      const url = URL.createObjectURL(blob), a = make('a'); a.href = url; a.download = blob.name; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch (error) { notify(error.name === 'NotFoundError' ? 'Datei im verbundenen Ordner nicht gefunden.' : error.message); }
  }
  async function importCsv(text, handle) {
    const result = await core.catalog(core.parseCsv(text), hash);
    if (!result.entries.length) throw new Error('Keine passenden 3D-Druckdateien in der Liste gefunden.');
    const merged = core.mergeCatalog(entries(), result.entries);
    // Dateinamen und Ordnerpfade bleiben in diesem Browser.
    await localWrite({ handle: handle || null, files: result.files });
    state.handle = handle || null; state.files = result.files;
    bridge.save(merged); state.limit = 24; render();
    status(result.entries.length + ' Einträge übernommen. ' + (handle ? 'Ordner lesend verbunden.' : 'Für Dateizugriff den Ordner verbinden.'));
  }
  async function connectFolder() {
    if (!window.showDirectoryPicker) { notify('Dieser Browser unterstützt keinen Ordnerzugriff. Nutze den CSV-Import.'); return; }
    try {
      const handle = await window.showDirectoryPicker({ mode: 'read', id: 'filament-print-library' });
      const manifest = await handle.getFileHandle('Zuordnung.csv');
      await importCsv(await (await manifest.getFile()).text(), handle);
    } catch (error) {
      if (error.name === 'AbortError') return;
      notify(error.name === 'NotFoundError' ? 'Im gewählten Ordner fehlt Zuordnung.csv.' : error.message);
    }
  }
  function edit(id = '', incomingUrl = '') {
    const entry = entries().find(e => e.id === id);
    state.editing = id; state.photo = entry?.photo || ''; state.pendingPhoto = null;
    $('libraryForm').reset();
    $('libraryEditorTitle').textContent = entry ? 'Bibliothek bearbeiten' : 'Link hinzufügen';
    $('libraryTitle').value = entry?.title || '';
    $('libraryUrl').value = entry?.url || incomingUrl;
    $('libraryNotes').value = entry?.notes || '';
    $('libraryPlanNow').checked = !entry;
    $('libraryPlanOption').hidden = !!entry;
    $('libraryDelete').hidden = !entry;
    $('libraryRemovePhoto').hidden = !state.photo;
    $('libraryPhotoStatus').textContent = state.photo ? 'Vorschaubild gespeichert' : '';
    dialog.showModal();
  }
  async function thumbnail(file) {
    if (!file.type.startsWith('image/') || file.size > 20 * 1024 * 1024) throw new Error('Bitte ein Bild bis 20 MB auswählen.');
    const bitmap = await createImageBitmap(file);
    try {
      const scale = Math.min(1, 320 / Math.max(bitmap.width, bitmap.height));
      const canvas = make('canvas'); canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const ctx = canvas.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      let data = '';
      for (const quality of [0.72, 0.55, 0.4, 0.25]) {
        data = canvas.toDataURL('image/jpeg', quality);
        if (data.length <= 28000) return data;
      }
      throw new Error('Das Vorschaubild ist zu groß.');
    } finally { bitmap.close(); }
  }
  $('libraryPhoto').addEventListener('change', () => {
    const file = $('libraryPhoto').files[0];
    if (!file) return;
    state.pendingPhoto = thumbnail(file).then(data => {
      $('libraryPhotoStatus').textContent = 'Vorschaubild vorbereitet'; return data;
    }).catch(error => { $('libraryPhotoStatus').textContent = error.message; throw error; });
    state.pendingPhoto.catch(() => {});
  });
  $('libraryRemovePhoto').addEventListener('click', () => {
    state.photo = ''; state.pendingPhoto = null; $('libraryPhoto').value = '';
    $('libraryPhotoStatus').textContent = 'Bild entfernt'; $('libraryRemovePhoto').hidden = true;
  });
  $('libraryForm').addEventListener('submit', async event => {
    event.preventDefault();
    const title = $('libraryTitle').value.trim(), rawUrl = $('libraryUrl').value.trim(), url = core.safeUrl(rawUrl);
    const current = entries().find(e => e.id === state.editing);
    if (!title || (rawUrl && !url) || ((!state.editing || current?.kind === 'online') && !url)) { notify('Bitte einen Namen und einen gültigen Weblink angeben.'); return; }
    try {
      const photo = state.pendingPhoto ? await state.pendingPhoto : state.photo;
      const existing = entries().find(e => e.id === state.editing);
      const entry = { ...existing, id: existing?.id || 'web-' + crypto.randomUUID(), title, url,
        ...(existing?.kind === 'local' ? { customTitle: true } : {}),
        kind: existing?.kind || 'online', notes: $('libraryNotes').value.trim(), photo };
      const next = core.mergeCatalog(entries(), [entry]);
      if (next.reduce((n, e) => n + (e.photo?.length || 0), 0) > 120000) throw new Error('Der Platz für Vorschaubilder ist ausgeschöpft. Bitte ein anderes Bild entfernen.');
      bridge.save(next);
      if (!existing && $('libraryPlanNow').checked) bridge.plan(entry);
      dialog.close(); render(); notify('Bibliothek gespeichert.');
    } catch (error) { notify(error.message || 'Eintrag konnte nicht gespeichert werden.'); }
  });
  $('libraryDelete').addEventListener('click', () => {
    if (!state.editing || !confirm('Diesen Bibliothekseintrag entfernen? Die Dateien auf dem PC und Druckaufträge bleiben erhalten.')) return;
    try { bridge.save(entries().filter(e => e.id !== state.editing)); dialog.close(); render(); notify('Eintrag entfernt.'); }
    catch (error) { notify(error.message); }
  });
  $('libraryCancel').addEventListener('click', () => dialog.close());
  $('libraryAdd').addEventListener('click', () => edit());
  $('libraryConnect').addEventListener('click', connectFolder);
  if (!window.showDirectoryPicker) $('libraryConnect').hidden = true;
  $('libraryCsv').addEventListener('change', async () => {
    const file = $('libraryCsv').files[0]; if (!file) return;
    try { await importCsv(await file.text(), null); }
    catch (error) { notify(error.message || 'CSV konnte nicht importiert werden.'); }
    finally { $('libraryCsv').value = ''; }
  });
  $('librarySearch').addEventListener('input', () => { state.limit = 24; render(); });
  $('libraryFilter').addEventListener('change', () => { state.limit = 24; render(); });
  localRead().then(data => {
    state.handle = data.handle || null; state.files = data.files || {};
    status(state.handle ? 'Bibliotheksordner auf diesem Gerät verbunden.' : 'Ordnerzugriff ist nur auf diesem Gerät verfügbar.');
    render();
  }).catch(() => { status('Lokaler Ordnerzugriff ist in diesem Browser nicht verfügbar.'); });
  render();
  function receiveLink() {
    const fragment = new URLSearchParams(location.hash.slice(1));
    if (!fragment.has('add-print-url')) return;
    const url = core.safeUrl(fragment.get('add-print-url'));
    history.replaceState(null, '', location.pathname + location.search);
    if (url) { bridge.openLibrary(); edit('', url); }
    else notify('Der übergebene Link ist ungültig.');
  }
  window.addEventListener('hashchange', receiveLink);
  receiveLink();
  window.FilamentLibraryUI = { edit, refresh:render, localFiles:id=>state.files[id]||[], download };
})();
