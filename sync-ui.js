// Optionaler, verschlüsselter Abgleich über ein separates privates GitHub-Repository.
(function () {
  'use strict';
  const core = window.FilamentSyncCore, crypt = window.FilamentSyncCrypto, expiry = window.FilamentSyncExpiry;
  if (!core || !crypt || !expiry) return;
  const $ = id => document.getElementById(id);
  const file = 'filamentlager-sync-v1.enc.json';
  const remoteContext = 'filamentlager-sync-v1', deviceContext = 'filamentlager-device-v1';
  const dbName = 'filamentlager-private-sync-v1';
  let vault = null, staged = null, pending = null, busy = false, lastWrite = 0, retryAt = 0;
  let lastSeen = null, dirtyAt = 0, externalChange = false, status = 'Ausgeschaltet', expiryFormLoaded = false;
  const dirtyForms = new WeakSet();
  const secure = () => window.isSecureContext && !!window.crypto?.subtle && !!window.indexedDB &&
    (location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname));
  const snapshot = () => {
    const data = {};
    for (const key of core.keys) {
      const raw = localStorage.getItem(key);
      if (raw !== null) data[key] = JSON.parse(raw);
    }
    if (!core.valid(data)) throw new Error('Die lokalen Daten sind ungültig. Bitte zuerst eine Sicherung prüfen.');
    return data;
  };
  function apply(data) {
    if (!core.valid(data)) throw new Error('Ungültiger Datenstand.');
    const previous = snapshot();
    const write = value => {
      for (const key of core.keys) {
        if (Object.hasOwn(value, key)) localStorage.setItem(key, JSON.stringify(value[key]));
        else localStorage.removeItem(key);
      }
    };
    try { write(data); } catch (error) {
      try { write(previous); } catch { /* Die Wiederherstellung bleibt in der lokalen Sicherung. */ }
      throw new Error('Der lokale Speicher konnte nicht vollständig aktualisiert werden.');
    }
  }
  function openDb() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(dbName, 1);
      request.onupgradeneeded = () => request.result.createObjectStore('vault');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(new Error('Der geschützte Gerätespeicher ist nicht verfügbar.'));
      request.onblocked = () => reject(new Error('Bitte andere Filamentlager-Fenster schließen.'));
    });
  }
  async function dbAction(action, value) {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('vault', action === 'get' ? 'readonly' : 'readwrite');
      const store = tx.objectStore('vault');
      const request = action === 'get' ? store.get('connection') :
        action === 'put' ? store.put(value, 'connection') : store.delete('connection');
      tx.oncomplete = () => { const result = request.result; db.close(); resolve(result); };
      tx.onerror = tx.onabort = () => { db.close(); reject(new Error('Geräteeinstellungen konnten nicht gespeichert werden.')); };
    });
  }
  async function loadVault() {
    const record = await dbAction('get');
    if (!record) return null;
    const config = await crypt.open(record.deviceKey, record.box, deviceContext);
    if (config.version !== 1 || !validRepo(config.repo) || typeof config.token !== 'string' ||
      !config.salt || !core.valid(config.baseline) || !record.syncKey) {
      throw new Error('Die gespeicherte Verbindung ist ungültig.');
    }
    return { config, deviceKey: record.deviceKey, syncKey: record.syncKey,
      credentialVersion: record.credentialVersion || '' };
  }
  async function putVaultRecord(record, expectedVersion) {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('vault', 'readwrite'), store = tx.objectStore('vault');
      const request = store.get('connection');
      let stale = false;
      request.onsuccess = () => {
        const current = request.result;
        if (expectedVersion === undefined ? !!current :
          !current || (current.credentialVersion || '') !== expectedVersion) {
          stale = true; tx.abort(); return;
        }
        store.put(record, 'connection');
      };
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onerror = tx.onabort = () => {
        db.close();
        reject(new Error(stale ? 'Die Verbindung wurde in einem anderen Fenster geändert. Bitte die App neu laden.' :
          'Geräteeinstellungen konnten nicht gespeichert werden.'));
      };
    });
  }
  async function saveVault(value, expectedVersion = value.credentialVersion) {
    const deviceKey = value.deviceKey || await crypt.deviceKey();
    const credentialVersion = value.credentialVersion || '';
    const box = await crypt.seal(deviceKey, value.config, deviceContext);
    await putVaultRecord({ deviceKey, syncKey: value.syncKey, box, credentialVersion }, expectedVersion);
    value.deviceKey = deviceKey; value.credentialVersion = credentialVersion;
  }
  function validRepo(repo) {
    return typeof repo === 'string' && /^[a-z\d][a-z\d-]*\/[a-z\d_.-]+$/i.test(repo) &&
      !['.', '..'].includes(repo.split('/')[1]);
  }
  async function request(repo, token, path, options = {}) {
    const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 20000);
    try {
      return await fetch('https://api.github.com/repos/' + repo + path, {
        ...options, signal: controller.signal, cache: 'no-store', redirect: 'error',
        headers: { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + token,
          'X-GitHub-Api-Version': '2022-11-28', ...(options.body ? { 'Content-Type': 'application/json' } : {}) }
      });
    } catch { throw new Error('GitHub ist gerade nicht erreichbar. Deine lokalen Daten bleiben erhalten.'); }
    finally { clearTimeout(timer); }
  }
  function httpError(response) {
    if (response.status === 401) return new Error('GitHub hat den Zugriffsschlüssel abgelehnt. Bitte einen neuen einrichten.');
    if (response.status === 403 || response.status === 429) {
      const error = new Error('GitHub begrenzt den Zugriff oder die Berechtigung fehlt. Bitte später prüfen.');
      const seconds = Number(response.headers.get('retry-after')) || 0;
      const reset = response.headers.get('x-ratelimit-remaining') === '0' ? Number(response.headers.get('x-ratelimit-reset')) * 1000 : 0;
      error.retryAt = Math.max(Date.now() + Math.max(180, seconds) * 1000, reset);
      return error;
    }
    if (response.status === 409 || response.status === 422) return new Error('Der Stand wurde inzwischen geändert oder GitHub hat die Datei abgelehnt. Bitte erneut prüfen.');
    return new Error('GitHub konnte den Vorgang nicht abschließen (HTTP ' + response.status + ').');
  }
  async function readRemote(repo, token, onMetadata) {
    const metadata = await request(repo, token, '');
    if (!metadata.ok) throw httpError(metadata);
    onMetadata?.(metadata);
    const info = await metadata.json();
    if (info.private !== true || info.visibility !== 'private' || info.archived) {
      throw new Error('Bitte ein aktives, privates Repository verwenden. Öffentliche Repositories sind gesperrt.');
    }
    const response = await request(repo, token, '/contents/' + file);
    if (response.status === 404) return null;
    if (!response.ok) throw httpError(response);
    const content = await response.json();
    if (content.type !== 'file' || content.encoding !== 'base64' || typeof content.content !== 'string' || !content.sha) {
      throw new Error('Die GitHub-Datei kann nicht gelesen werden.');
    }
    const envelope = JSON.parse(crypt.base64ToText(content.content.replace(/\s/g, '')));
    if (envelope.format !== 'filamentlager-sync' || envelope.version !== 1 || !envelope.salt || !envelope.box) {
      throw new Error('Die GitHub-Datei hat ein unbekanntes Format. Es wird nichts überschrieben.');
    }
    return { sha: content.sha, envelope, encodedContent: content.content.replace(/\s/g, '') };
  }
  async function decryptRemote(remote, key) {
    try {
      const payload = await crypt.open(key, remote.envelope.box, remoteContext);
      if (payload.version !== 1 || !core.valid(payload.snapshot)) throw new Error();
      return payload.snapshot;
    } catch { throw new Error('Der GitHub-Stand lässt sich nicht entschlüsseln oder ist ungültig. Prüfe die Passphrase.'); }
  }
  async function writeRemote(connection, data, sha) {
    const box = await crypt.seal(connection.syncKey, { version: 1, snapshot: data }, remoteContext);
    const envelope = JSON.stringify({ format: 'filamentlager-sync', version: 1, salt: connection.config.salt, box });
    if (new TextEncoder().encode(envelope).length > 900000) {
      throw new Error('Der Datenstand ist für diesen GitHub-Abgleich zu groß. Bitte eine Sicherung exportieren.');
    }
    const body = { message: 'Filamentlager: verschlüsselter Abgleich', content: crypt.textToBase64(envelope) };
    if (sha) body.sha = sha;
    const response = await request(connection.config.repo, connection.config.token, '/contents/' + file,
      { method: 'PUT', body: JSON.stringify(body) });
    if (!response.ok) throw httpError(response);
    lastWrite = Date.now();
  }
  function safeToReload() {
    if (document.querySelector('dialog[open]')) return false;
    return ![...document.forms].some(form => dirtyForms.has(form));
  }
  function setStatus(text) {
    status = text;
    if ($('syncStatus')) $('syncStatus').textContent = text;
    if ($('syncBadge')) {
      $('syncBadge').textContent = 'Abgleich · ' + text;
      $('syncBadge').hidden = !vault;
    }
  }
  function reportedExpiry(response) {
    return expiry.fromHeader(response.headers.get('GitHub-Authentication-Token-Expiration'));
  }
  function expiryInput(dateId, neverId) {
    return $(neverId).checked ? 'never' : expiry.normalize($(dateId).value);
  }
  function showExpiryForm() {
    if (!vault || expiryFormLoaded || !$('syncExpiryDate')) return;
    const value = expiry.normalize(vault.config.tokenExpiry);
    $('syncExpiryDate').value = value === 'never' ? '' : value;
    $('syncExpiryNever').checked = value === 'never';
    $('syncExpiryDate').disabled = value === 'never';
    expiryFormLoaded = true;
  }
  function renderExpiry() {
    const banner = $('syncExpiryReminder'), summary = $('syncExpirySummary');
    if (!banner || !summary) return;
    const value = expiry.normalize(vault?.config.tokenExpiry), result = expiry.status(value);
    if ($('syncExpiryCalendar')) $('syncExpiryCalendar').disabled = !value || value === 'never' || result.kind === 'expired';
    summary.textContent = !vault ? '' : value === 'never' ? 'Kein Ablaufdatum hinterlegt.' :
      value ? 'Ablaufdatum ' + expiry.format(value) : 'Ablaufdatum noch nicht hinterlegt.';
    const visible = !!vault && ['unknown', 'soon', 'expired'].includes(result.kind);
    banner.hidden = !visible;
    if (!visible) return;
    const title = result.kind === 'unknown' ? 'GitHub-Schlüssel · Ablaufdatum fehlt' :
      result.kind === 'expired' ? 'GitHub-Schlüssel · Ablaufdatum überschritten' :
      result.days === 0 ? 'GitHub-Schlüssel läuft heute ab' :
      'GitHub-Schlüssel läuft in ' + result.days + (result.days === 1 ? ' Tag' : ' Tagen') + ' ab';
    const detail = result.kind === 'unknown' ? 'Hinterlege das Datum aus deinen GitHub-Einstellungen für eine Erinnerung.' :
      'Datum ' + expiry.format(value) + ' · Erneuere den Schlüssel in den Einstellungen.';
    if (banner.dataset.message === title + detail) return;
    banner.dataset.message = title + detail;
    $('syncExpiryTitle').textContent = title;
    $('syncExpiryDetail').textContent = detail;
    banner.dataset.tone = result.kind;
  }
  async function saveExpiry() {
    const feedback = $('syncExpiryFeedback');
    if (!vault) return;
    if (busy) { feedback.textContent = 'Der Abgleich läuft gerade. Bitte gleich erneut speichern.'; return; }
    const value = expiryInput('syncExpiryDate', 'syncExpiryNever');
    if (!value) { feedback.textContent = 'Bitte ein gültiges Datum oder „Kein Ablaufdatum“ auswählen.'; return; }
    busy = true;
    try {
      const next = { ...vault, config: { ...vault.config, tokenExpiry: value } };
      await saveVault(next); vault = next;
      feedback.textContent = 'Erinnerung auf diesem Gerät gespeichert.';
      renderExpiry();
    } catch (error) { feedback.textContent = error.message || 'Das Datum konnte nicht gespeichert werden.'; }
    finally { busy = false; }
  }
  async function rotateToken() {
    const feedback = $('syncRotateFeedback'), input = $('syncRotateToken');
    if (!vault) return;
    if (busy) { feedback.textContent = 'Der Abgleich läuft gerade. Bitte erneut versuchen.'; return; }
    const token = input.value.trim(), tokenExpiry = expiryInput('syncRotateExpiry', 'syncRotateNever');
    if (!token) { feedback.textContent = 'Bitte den neuen GitHub-Schlüssel eintragen.'; return; }
    if (!tokenExpiry) { feedback.textContent = 'Bitte das Ablaufdatum des neuen Schlüssels angeben.'; return; }
    if (tokenExpiry !== 'never' && expiry.status(tokenExpiry).kind === 'expired') {
      feedback.textContent = 'Das Ablaufdatum liegt in der Vergangenheit.'; return;
    }
    busy = true;
    feedback.textContent = 'Neuer Schlüssel wird geprüft …';
    try {
      const remote = await readRemote(vault.config.repo, token);
      if (!remote || remote.envelope.salt !== vault.config.salt) {
        throw new Error('Der bisherige verschlüsselte GitHub-Stand wurde nicht gefunden. Es wurde nichts übernommen.');
      }
      await decryptRemote(remote, vault.syncKey);
      // Schreibrecht mit exakt derselben verschlüsselten Datei prüfen. Die SHA
      // verhindert das Überschreiben zwischenzeitlicher Änderungen.
      const response = await request(vault.config.repo, token, '/contents/' + file, {
        method: 'PUT', body: JSON.stringify({ message: 'Filamentlager: Schlüsselzugriff prüfen',
          content: remote.encodedContent, sha: remote.sha })
      });
      if (!response.ok) throw httpError(response);
      const next = { ...vault, credentialVersion: crypto.randomUUID(), config: { ...vault.config, token, tokenExpiry } };
      await saveVault(next, vault.credentialVersion); vault = next;
      input.value = ''; $('syncRotateExpiry').value = ''; $('syncRotateNever').checked = false;
      $('syncRotateExpiry').disabled = false;
      expiryFormLoaded = false; showExpiryForm(); renderExpiry();
      feedback.textContent = 'Neuer Schlüssel geprüft und auf diesem Gerät gespeichert. Daten und Passphrase bleiben erhalten.';
      retryAt = 0; setStatus('Schlüssel gewechselt');
    } catch (error) {
      feedback.textContent = (error.message || 'Schlüsselwechsel fehlgeschlagen.') + ' Der bisherige Schlüssel bleibt gespeichert.';
    } finally { busy = false; }
    if (!input.value) void sync();
  }
  function exportExpiryCalendar() {
    const feedback = $('syncExpiryFeedback');
    if (!vault) return;
    const value = expiryInput('syncExpiryDate', 'syncExpiryNever');
    if (value !== expiry.normalize(vault.config.tokenExpiry)) {
      feedback.textContent = 'Bitte das Ablaufdatum zuerst speichern.'; return;
    }
    const calendar = expiry.calendarReminder(value);
    if (!calendar) { feedback.textContent = 'Für dieses Ablaufdatum kann kein Termin erstellt werden.'; return; }
    try {
      const url = URL.createObjectURL(new Blob([calendar], { type: 'text/calendar;charset=utf-8' }));
      const link = document.createElement('a');
      link.href = url; link.download = 'filamentlager-schluessel-erinnerung.ics';
      document.body.append(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      feedback.textContent = 'Kalenderdatei erstellt. Öffne sie und füge den Termin deinem Kalender hinzu.';
    } catch { feedback.textContent = 'Die Kalenderdatei konnte nicht erstellt werden.'; }
  }
  function setMode() {
    if (!$('syncSetup')) return;
    $('syncSetup').hidden = !!vault;
    $('syncConnected').hidden = !vault;
    $('syncCheck').hidden = !!staged;
    for (const id of ['syncRepo', 'syncToken', 'syncPass']) $(id).disabled = !!staged;
    $('syncSetupExpiryNever').disabled = !!staged;
    $('syncSetupExpiryDate').disabled = !!staged || $('syncSetupExpiryNever').checked;
    $('syncStage').hidden = !staged;
    $('syncConflict').hidden = !pending;
    $('syncRecovery').hidden = !vault?.config.recovery;
    if ($('syncBadge')) $('syncBadge').hidden = !vault;
    if (!vault) expiryFormLoaded = false;
    showExpiryForm(); renderExpiry();
  }
  function counts(data) {
    const n = key => Array.isArray(data[key]) ? data[key].length : 0;
    return n(core.keys[0]) + ' Materialeinträge, ' + n(core.keys[1]) + ' Druckeinträge, ' +
      n(core.keys[2]) + ' geplante Drucke';
  }
  function showStage() {
    const local = snapshot();
    $('syncStageText').textContent = staged.remote ?
      'GitHub enthält bereits Daten. Dieses Gerät hat ' + counts(local) + '. GitHub hat ' + counts(staged.remoteData) + '.' :
      'Das private Repository ist bereit. Dieses Gerät hat ' + counts(local) + '.';
    $('syncMergeFirst').hidden = !staged.remote;
    $('syncUseRemote').hidden = !staged.remote;
    $('syncUseLocal').textContent = staged.remote ? 'Nur diesen Gerätestand verwenden' : 'Ersten Stand hochladen';
    setMode();
  }
  function clearStage() {
    staged = null; pending = null;
    if ($('syncConflict')) $('syncConflict').hidden = true;
    setMode();
  }
  async function checkSetup() {
    if (busy) return;
    busy = true;
    try {
      const repo = $('syncRepo').value.trim(), token = $('syncToken').value.trim(), pass = $('syncPass').value;
      if (!validRepo(repo)) throw new Error('Bitte GitHub-Benutzername/Repository eingeben.');
      if (!token || pass.length < 14) throw new Error('Bitte Zugriffsschlüssel und eine Passphrase mit mindestens 14 Zeichen eingeben.');
      const enteredExpiry = expiryInput('syncSetupExpiryDate', 'syncSetupExpiryNever');
      setStatus('Verbindung wird geprüft');
      let detectedExpiry = '';
      const remote = await readRemote(repo, token, response => { detectedExpiry = reportedExpiry(response); });
      const salt = remote ? remote.envelope.salt : crypt.salt();
      const syncKey = await crypt.derive(pass, salt);
      const remoteData = remote ? await decryptRemote(remote, syncKey) : null;
      staged = { config: { version: 1, repo, token, salt, baseline: null,
        tokenExpiry: enteredExpiry || detectedExpiry }, syncKey, remote, remoteData };
      $('syncPass').value = '';
      setStatus('Verbindung geprüft');
      showStage();
    } catch (error) { setStatus(error.message || 'Verbindung konnte nicht geprüft werden.'); }
    finally { busy = false; }
  }
  function presentConflicts(item, conflicts) {
    pending = { ...item, conflicts };
    const list = $('syncConflictList');
    list.replaceChildren();
    for (const conflict of conflicts) {
      const label = document.createElement('label');
      label.className = 'field';
      const title = document.createElement('span');
      title.textContent = conflict.label;
      const select = document.createElement('select');
      select.dataset.group = conflict.id;
      const whole = conflict.id === 'empty-stock';
      for (const [value, text] of [['', 'Bitte auswählen'], ['local', whole ? 'Gesamter Gerätestand' : 'Stand dieses Geräts'],
        ['remote', whole ? 'Gesamter GitHub-Stand' : 'GitHub-Stand']]) {
        select.add(new Option(text, value));
      }
      label.append(title, select); list.append(label);
    }
    $('syncConflict').hidden = false;
    setStatus('Auswahl erforderlich');
    setMode();
  }
  async function finishInitial(mode) {
    if (busy || !staged) return;
    busy = true;
    try {
      const current = snapshot(), remote = await readRemote(staged.config.repo, staged.config.token);
      if ((remote?.sha || '') !== (staged.remote?.sha || '')) {
        clearStage(); throw new Error('Der GitHub-Stand hat sich geändert. Bitte die Verbindung erneut prüfen.');
      }
      let target = current;
      if (mode === 'remote') target = staged.remoteData;
      if (mode === 'merge') {
        const merged = core.merge(null, current, staged.remoteData);
        if (merged.conflicts.length) {
          presentConflicts({ initial: true, local: current, remote: staged.remoteData, sha: remote?.sha }, merged.conflicts);
          return;
        }
        target = merged.snapshot;
      }
      await commitInitial(target, current, remote);
    } catch (error) { setStatus(error.message || 'Einrichtung fehlgeschlagen.'); }
    finally { busy = false; }
  }
  async function commitInitial(target, current, remote) {
    const connection = staged;
    if (!target || !core.valid(target)) throw new Error('Ungültiger Datenstand.');
    if (!core.equal(snapshot(), current)) throw new Error('Die lokalen Daten wurden geändert. Bitte erneut prüfen.');
    if (!remote || !core.equal(target, connection.remoteData)) await writeRemote(connection, target, remote?.sha);
    const config = { ...connection.config, baseline: target, recovery: current, lastSync: new Date().toISOString() };
    const next = { config, syncKey: connection.syncKey };
    await saveVault(next);
    vault = next; staged = null; pending = null;
    $('syncToken').value = ''; $('syncPass').value = '';
    setMode();
    if (!core.equal(snapshot(), current)) {
      vault.config.baseline = current;
      await saveVault(vault);
      retryAt = 0; void sync();
      throw new Error('Während der Einrichtung wurde lokal etwas geändert. Der Abgleich wird erneut geprüft.');
    }
    if (!core.equal(current, target)) {
      apply(target); location.reload(); return;
    }
    lastSeen = snapshot(); dirtyAt = 0;
    setStatus('Synchronisiert'); setMode();
  }
  async function sync() {
    if (!vault || busy || externalChange || document.hidden || Date.now() < retryAt) return;
    busy = true;
    try {
      const local = snapshot(), base = vault.config.baseline;
      let detectedExpiry = '';
      const remote = await readRemote(vault.config.repo, vault.config.token, response => { detectedExpiry = reportedExpiry(response); });
      if (!remote || remote.envelope.salt !== vault.config.salt) {
        throw new Error('Die GitHub-Datei fehlt oder wurde neu eingerichtet. Bitte Verbindung prüfen.');
      }
      const remoteData = await decryptRemote(remote, vault.syncKey);
      const merged = core.merge(base, local, remoteData);
      if (merged.conflicts.length) {
        if (!pending || pending.sha !== remote.sha || !core.equal(pending.local, local)) {
          presentConflicts({ initial: false, local, remote: remoteData, sha: remote.sha }, merged.conflicts);
        }
        dirtyAt = 0;
        return;
      }
      if (pending) { pending = null; setMode(); }
      if (!core.equal(snapshot(), local)) return;
      const target = merged.snapshot;
      if (!core.equal(target, local) && !safeToReload()) {
        dirtyAt = 0; retryAt = Date.now() + 10000;
        setStatus('Änderungen warten auf Abschluss der Eingabe'); return;
      }
      if (!core.equal(target, remoteData)) {
        if (Date.now() - lastWrite < 60000) { setStatus('Abgleich vorgemerkt'); return; }
        await writeRemote(vault, target, remote.sha);
      }
      if (!core.equal(snapshot(), local)) { setStatus('Lokale Änderung wird erneut geprüft'); return; }
      const changed = !core.equal(target, local);
      if (changed) {
        const recoveryConfig = { ...vault.config, recovery: local };
        await saveVault({ ...vault, config: recoveryConfig });
        if (!core.equal(snapshot(), local) || !safeToReload()) return;
        document.documentElement.inert = true;
        try { apply(target); } catch (error) { document.documentElement.inert = false; throw error; }
      }
      const next = { ...vault, config: { ...vault.config, baseline: target,
        ...(!expiry.normalize(vault.config.tokenExpiry) && detectedExpiry ? { tokenExpiry: detectedExpiry } : {}),
        ...(changed ? { recovery: local } : {}), lastSync: new Date().toISOString() } };
      try {
        await saveVault(next); vault = next;
        if (detectedExpiry && !expiryFormLoaded) showExpiryForm();
        else if (detectedExpiry && !$('syncExpiryDate').value && !$('syncExpiryNever').checked &&
          expiry.normalize(next.config.tokenExpiry) === detectedExpiry && document.activeElement !== $('syncExpiryDate')) {
          expiryFormLoaded = false; showExpiryForm();
        }
        renderExpiry();
      }
      finally { if (changed) location.reload(); }
      lastSeen = target; dirtyAt = 0; retryAt = 0;
      setStatus('Synchronisiert');
      if (changed) location.reload();
    } catch (error) {
      retryAt = error.retryAt || Date.now() + 180000;
      setStatus(error.message || 'Abgleich fehlgeschlagen. Lokale Daten bleiben erhalten.');
    } finally { busy = false; }
  }
  async function resolveConflicts() {
    if (busy || !pending) return;
    const decisions = {};
    for (const select of $('syncConflictList').querySelectorAll('select')) {
      if (!select.value) { select.reportValidity(); setStatus('Bitte für jeden Konflikt einen Stand wählen.'); return; }
      decisions[select.dataset.group] = select.value;
    }
    busy = true;
    try {
      const item = pending, local = snapshot(), connection = item.initial ? staged : vault;
      if (!connection) { pending = null; setMode(); return; }
      const remote = await readRemote(connection.config.repo, connection.config.token);
      if (!remote || remote.sha !== item.sha || !core.equal(local, item.local)) {
        pending = null; setMode(); clearStage();
        if (!item.initial) { setStatus('Stand geändert. Der Abgleich wird erneut geprüft.'); retryAt = 0; }
        else setStatus('Stand geändert. Bitte Verbindung erneut prüfen.');
        return;
      }
      const result = core.merge(item.initial ? null : vault.config.baseline, local, item.remote, decisions);
      if (result.conflicts.length) throw new Error('Bitte alle Konflikte auswählen.');
      if (item.initial) { await commitInitial(result.snapshot, local, remote); return; }
      if (!safeToReload()) throw new Error('Bitte zuerst offene Eingaben abschließen.');
      if (!core.equal(result.snapshot, item.remote)) await writeRemote(vault, result.snapshot, remote.sha);
      const next = { ...vault, config: { ...vault.config, recovery: local, baseline: result.snapshot,
        lastSync: new Date().toISOString() } };
      await saveVault({ ...vault, config: { ...vault.config, recovery: local } });
      if (!core.equal(snapshot(), local)) throw new Error('Lokale Daten haben sich geändert. Bitte den Abgleich erneut prüfen.');
      document.documentElement.inert = true;
      try { apply(result.snapshot); } catch (error) { document.documentElement.inert = false; throw error; }
      try { await saveVault(next); vault = next; pending = null; }
      finally { location.reload(); }
    } catch (error) { setStatus(error.message || 'Auswahl konnte nicht übernommen werden.'); }
    finally { busy = false; }
  }
  function downloadRecovery() {
    const data = vault?.config.recovery;
    if (!data || !core.valid(data)) return;
    const [spools, jobs, plannedJobs, projects, shoppingEntries, priceOffers, dryingEntries, printers, manufacturers, settings, tareProfiles, inventories] =
      core.keys.map(key => data[key]);
    const backup = { app: 'Filamentlager', version: 10, exportedAt: new Date().toISOString(),
      spools: spools || [], jobs: jobs || [], plannedJobs: plannedJobs || [], projects: projects || [],
      shoppingEntries: shoppingEntries || [], priceOffers: priceOffers || [], dryingEntries: dryingEntries || [],
      printers: printers || [], manufacturers: manufacturers || [], settings: settings || {}, tareProfiles: tareProfiles || {},
      inventories: inventories || [] };
    const url = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' }));
    const link = document.createElement('a'); link.href = url; link.download = 'filamentlager-vor-abgleich.json'; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  function tick() {
    renderExpiry();
    if (!vault || document.hidden) return;
    try {
      const current = snapshot();
      if (lastSeen && !core.equal(current, lastSeen)) {
        lastSeen = current; dirtyAt = Date.now(); retryAt = 0; setStatus('Änderungen vorgemerkt');
      }
      if (externalChange && safeToReload()) { location.reload(); return; }
      if (dirtyAt && Date.now() - dirtyAt >= 10000 && Date.now() >= retryAt) void sync();
    } catch (error) { setStatus(error.message); }
  }
  function expiryFields(dateId, neverId) {
    return '<div class="field full"><label for="' + dateId + '">Ablaufdatum des GitHub-Schlüssels</label>' +
      '<input type="date" id="' + dateId + '">' +
      '<label class="sync-expiry-checkbox"><input type="checkbox" id="' + neverId + '"> Kein Ablaufdatum</label>' +
      '<span class="hint">Datum in den <a href="https://github.com/settings/personal-access-tokens" target="_blank" rel="noopener noreferrer">GitHub-Schlüsseleinstellungen</a> nachsehen. ' +
      'Die Erinnerung wird auf diesem Gerät gespeichert.</span></div>';
  }
  function buildUI() {
    const panel = $('view-panel-settings-backup') || $('settingsPanel');
    if (!panel) return;
    const card = document.createElement('div'); card.className = 'settings-card'; card.id = 'syncCard';
    card.innerHTML = '<h3>Automatischer Abgleich</h3>' +
      '<p>Optional über ein separates privates GitHub-Repository. Daten werden vor dem Hochladen verschlüsselt. ' +
      'Der Abgleich läuft beim Öffnen, bei Änderungen und regelmäßig während die App geöffnet ist.</p>' +
      '<p role="status" aria-live="polite">Status: <strong id="syncStatus">Ausgeschaltet</strong></p>' +
      '<div id="syncSetup"><div class="form" style="padding:0">' +
      '<div class="field full"><label for="syncRepo">Privates Repository</label>' +
      '<input id="syncRepo" placeholder="Benutzername/Repository" autocomplete="off"></div>' +
      '<div class="field full"><label for="syncToken">GitHub-Zugriffsschlüssel</label>' +
      '<input id="syncToken" type="password" autocomplete="off" placeholder="Fine-grained Personal Access Token"></div>' +
      '<div class="field full"><label for="syncPass">Gemeinsame Passphrase</label>' +
      '<input id="syncPass" type="password" autocomplete="new-password" placeholder="Mindestens 14 Zeichen">' +
      '<span class="hint">Auf beiden Geräten dieselbe Passphrase verwenden. Ohne sie lässt sich ein neuer Zugang nicht wiederherstellen.</span></div>' +
      expiryFields('syncSetupExpiryDate', 'syncSetupExpiryNever') + '</div>' +
      '<div class="record-actions"><button type="button" class="button" id="syncCheck">Verbindung prüfen</button></div>' +
      '<div id="syncStage" hidden><p id="syncStageText"></p><div class="record-actions">' +
      '<button type="button" class="button primary" id="syncMergeFirst">Zusammenführen</button>' +
      '<button type="button" class="button" id="syncUseRemote">GitHub-Stand übernehmen</button>' +
      '<button type="button" class="button" id="syncUseLocal">Ersten Stand hochladen</button>' +
      '<button type="button" class="small-btn" id="syncCancelStage">Abbrechen</button></div></div></div>' +
      '<div id="syncConnected" hidden><p id="syncExpirySummary"></p><details class="sync-expiry-settings">' +
      '<summary>Erinnerung zum Ablaufdatum einstellen</summary><div class="form" style="padding:0">' +
      expiryFields('syncExpiryDate', 'syncExpiryNever') + '</div><div class="record-actions">' +
      '<button type="button" class="button" id="syncExpirySave">Erinnerung speichern</button>' +
      '<button type="button" class="button" id="syncExpiryCalendar">Kalenderdatei erstellen</button></div>' +
      '<p class="hint">Der Kalender erinnert 14 Tage vor Ablauf auch bei geschlossener App. ' +
      'Die Datei einmal im Kalender öffnen und den Termin hinzufügen. Bei einem neuen Schlüssel den alten Termin ersetzen.</p>' +
      '<p id="syncExpiryFeedback" role="status" aria-live="polite"></p></details>' +
      '<details id="syncRotateDetails" class="sync-expiry-settings"><summary>GitHub-Schlüssel wechseln</summary>' +
      '<div class="form" style="padding:0"><div class="field full"><label for="syncRotateToken">Neuer GitHub-Zugriffsschlüssel</label>' +
      '<input id="syncRotateToken" type="password" autocomplete="off" placeholder="Neuen Schlüssel eintragen"></div>' +
      expiryFields('syncRotateExpiry', 'syncRotateNever') + '</div>' +
      '<p class="hint">Prüft Lesen, Entschlüsselung und Schreibrecht mit der unveränderten verschlüsselten Datei. ' +
      'Die bestehenden Lagerdaten und die Passphrase bleiben erhalten.</p><div class="record-actions">' +
      '<button type="button" class="button" id="syncRotateSave">Prüfen und übernehmen</button>' +
      '<button type="button" class="small-btn" id="syncRotateCancel">Abbrechen</button></div>' +
      '<p id="syncRotateFeedback" role="status" aria-live="polite"></p></details><div class="record-actions">' +
      '<button type="button" class="button" id="syncNow">Jetzt abgleichen</button>' +
      '<button type="button" class="button" id="syncDisconnect">Verbindung entfernen</button>' +
      '<button type="button" class="small-btn" id="syncRecovery" hidden>Stand vor letztem Abgleich sichern</button></div></div>' +
      '<div id="syncConflict" hidden><p>Bei widersprüchlichen Änderungen oder einem vollständig leeren Materialbestand bitte den gewünschten Stand auswählen. ' +
      'Beim Materialbestand gehören auch die zugehörigen Druckbuchungen dazu.</p><div id="syncConflictList" class="form"></div>' +
      '<div class="record-actions"><button type="button" class="button primary" id="syncResolve">Auswahl übernehmen</button></div></div>';
    panel.append(card);
    const banner = document.createElement('aside'); banner.id = 'syncExpiryReminder'; banner.hidden = true;
    banner.setAttribute('aria-label', 'GitHub-Schlüssel-Erinnerung');
    banner.innerHTML = '<div><strong id="syncExpiryTitle"></strong><p id="syncExpiryDetail"></p></div>' +
      '<button type="button" class="small-btn" id="syncExpiryOpen">Einstellungen öffnen</button>';
    $('dashboardPanel')?.querySelector('.panel-heading')?.after(banner);
    for (const [dateId, neverId] of [['syncSetupExpiryDate', 'syncSetupExpiryNever'], ['syncExpiryDate', 'syncExpiryNever']]) {
      $(neverId).addEventListener('change', () => { $(dateId).disabled = $(neverId).checked; });
    }
    $('syncExpirySave').addEventListener('click', saveExpiry);
    $('syncExpiryCalendar').addEventListener('click', exportExpiryCalendar);
    $('syncRotateNever').addEventListener('change', () => { $('syncRotateExpiry').disabled = $('syncRotateNever').checked; });
    $('syncRotateSave').addEventListener('click', () => void rotateToken());
    $('syncRotateCancel').addEventListener('click', () => {
      if (busy) return;
      $('syncRotateToken').value = ''; $('syncRotateExpiry').value = ''; $('syncRotateNever').checked = false;
      $('syncRotateExpiry').disabled = false; $('syncRotateFeedback').textContent = '';
      $('syncRotateDetails').open = false;
    });
    $('syncExpiryOpen').addEventListener('click', () => {
      $('tabSettings')?.click(); $('view-tab-settings-backup')?.click();
      const details = card.querySelector('.sync-expiry-settings');
      if (details) details.open = true;
      card.scrollIntoView({ behavior: 'smooth' });
      $('syncExpiryDate')?.focus({ preventScroll: true });
    });
    const badge = document.createElement('button'); badge.type = 'button'; badge.id = 'syncBadge';
    badge.className = 'small-btn'; badge.hidden = true;
    document.querySelector('.top')?.append(badge);
    badge.addEventListener('click', () => {
      $('tabSettings')?.click(); $('view-tab-settings-backup')?.click(); card.scrollIntoView({ behavior: 'smooth' });
    });
    $('syncCheck').addEventListener('click', checkSetup);
    $('syncMergeFirst').addEventListener('click', () => void finishInitial('merge'));
    $('syncUseRemote').addEventListener('click', () => {
      if (confirm('Den Stand dieses Geräts durch den GitHub-Stand ersetzen? Der bisherige Stand wird als Wiederherstellung gespeichert.')) void finishInitial('remote');
    });
    $('syncUseLocal').addEventListener('click', () => {
      if (!staged?.remote || confirm('Den GitHub-Stand durch diesen Gerätestand ersetzen?')) void finishInitial('local');
    });
    $('syncCancelStage').addEventListener('click', () => { clearStage(); setStatus('Ausgeschaltet'); });
    $('syncResolve').addEventListener('click', resolveConflicts);
    $('syncNow').addEventListener('click', () => { retryAt = 0; void sync(); });
    $('syncRecovery').addEventListener('click', downloadRecovery);
    $('syncDisconnect').addEventListener('click', async () => {
      if (busy || !confirm('Die Verbindung auf diesem Gerät entfernen? Lagerdaten und GitHub-Datei bleiben erhalten.')) return;
      try {
        await dbAction('delete'); vault = null; pending = null; staged = null; dirtyAt = 0;
        setStatus('Ausgeschaltet'); setMode();
      } catch (error) { setStatus(error.message); }
    });
    setMode();
    $('syncCheck').disabled = true;
    if (!secure()) {
      setStatus('Bitte die HTTPS-Version der App öffnen. Lokale Datei-Ansichten werden nicht synchronisiert.');
      $('syncCheck').disabled = true; return;
    }
    loadVault().then(value => {
      vault = value; lastSeen = snapshot();
      $('syncCheck').disabled = false;
      setMode(); setStatus(vault ? 'Abgleich wird geprüft' : 'Ausgeschaltet');
      if (vault) void sync();
    }).catch(error => { setStatus(error.message || 'Gespeicherte Verbindung konnte nicht geladen werden.'); });
  }
  document.addEventListener('input', event => { if (event.target.form) dirtyForms.add(event.target.form); }, true);
  document.addEventListener('change', event => { if (event.target.form) dirtyForms.add(event.target.form); }, true);
  document.addEventListener('submit', event => { if (event.target instanceof HTMLFormElement) dirtyForms.delete(event.target); }, true);
  document.addEventListener('reset', event => { if (event.target instanceof HTMLFormElement) dirtyForms.delete(event.target); }, true);
  document.addEventListener('close', event => {
    if (event.target instanceof HTMLDialogElement) {
      for (const form of event.target.querySelectorAll('form')) dirtyForms.delete(form);
    }
  }, true);
  window.addEventListener('storage', event => {
    if (core.keys.includes(event.key)) { externalChange = true; setStatus('Änderung in anderem Fenster erkannt'); }
  });
  window.addEventListener('focus', () => { retryAt = 0; void sync(); });
  window.addEventListener('online', () => { retryAt = 0; void sync(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { retryAt = 0; void sync(); } });
  setInterval(tick, 3000);
  setInterval(() => { if (!document.hidden) void sync(); }, 180000);
  buildUI();
})();
