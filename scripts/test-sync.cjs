const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../sync-core.js');
const crypt = require('../sync-crypto.js');
const [stock, jobs, plans, projects, , , , printers, brands, settings] = core.keys;
const spool = (id, currentWeight) => ({ id, brand: 'SUNLU', type: 'PLA', currentWeight });

test('einseitige Änderungen und unabhängige Listen werden übernommen', () => {
  const base = { [stock]: [spool('a', 100)], [jobs]: [], [plans]: [], [projects]: [] };
  const local = { ...base, [plans]: [{ id: 'p', name: 'Plan' }] };
  const remote = { ...base, [projects]: [{ id: 'q', name: 'Projekt' }] };
  const result = core.merge(base, local, remote);
  assert.deepEqual(result.conflicts, []);
  assert.deepEqual(result.snapshot[plans], local[plans]);
  assert.deepEqual(result.snapshot[projects], remote[projects]);
});

test('unabhängige Einträge und Löschungen werden zusammengeführt', () => {
  const base = { [plans]: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }] };
  const local = { [plans]: [{ id: 'b', name: 'B' }, { id: 'c', name: 'C' }] };
  const remote = { [plans]: [{ id: 'a', name: 'A' }, { id: 'b', name: 'Neu' }] };
  const result = core.merge(base, local, remote);
  assert.deepEqual(result.conflicts, []);
  assert.deepEqual(result.snapshot[plans].map(x => x.name).sort(), ['C', 'Neu']);
});

test('Material und Druckbuchungen bleiben bei Konflikten zusammen', () => {
  const base = { [stock]: [spool('a', 100)], [jobs]: [] };
  const local = { [stock]: [spool('a', 90)], [jobs]: [{ id: 'l', spoolId: 'a', grams: 10 }] };
  const remote = { [stock]: [spool('a', 80)], [jobs]: [{ id: 'r', spoolId: 'a', grams: 20 }] };
  assert.deepEqual(core.merge(base, local, remote).conflicts.map(x => x.id), ['stock']);
  const result = core.merge(base, local, remote, { stock: 'remote' });
  assert.deepEqual(result.snapshot[stock], remote[stock]);
  assert.deepEqual(result.snapshot[jobs], remote[jobs]);
});

test('widersprüchliche Änderungen und Löschung werden nicht still überschrieben', () => {
  const base = { [printers]: [{ id: 'a', model: 'A' }], [settings]: { rate: 1 } };
  const local = { [printers]: [], [settings]: { rate: 2 } };
  const remote = { [printers]: [{ id: 'a', model: 'B' }], [settings]: { rate: 3 } };
  assert.deepEqual(core.merge(base, local, remote).conflicts.map(x => x.id), [printers, settings]);
});

test('Hersteller und unabhängige Einstellungen lassen sich verbinden', () => {
  const base = { [brands]: ['A'], [settings]: { rate: 1, interval: 20 } };
  const local = { [brands]: ['A', 'B'], [settings]: { rate: 2, interval: 20 } };
  const remote = { [brands]: ['A', 'C'], [settings]: { rate: 1, interval: 30 } };
  const result = core.merge(base, local, remote);
  assert.deepEqual(result.conflicts, []);
  assert.deepEqual(result.snapshot[brands], ['A', 'B', 'C']);
  assert.deepEqual(result.snapshot[settings], { rate: 2, interval: 30 });
});

test('unbekannte oder ungültige Daten werden abgelehnt', () => {
  assert.equal(core.valid({ unknown: [] }), false);
  assert.equal(core.valid({ [stock]: [{ brand: 'A', type: 'PLA', currentWeight: -1 }] }), false);
  assert.throws(() => core.merge({}, {}, { unknown: [] }));
});

test('verschlüsselte Daten sind nur mit der passenden Passphrase lesbar', async () => {
  const salt = crypt.salt();
  const key = await crypt.derive('Eine lange Testpassphrase', salt);
  const wrong = await crypt.derive('Eine andere Testpassphrase', salt);
  const payload = { version: 1, snapshot: { [stock]: [spool('ä', 42)] } };
  const box = await crypt.seal(key, payload, 'filamentlager-sync-v1');
  assert.deepEqual(await crypt.open(key, box, 'filamentlager-sync-v1'), payload);
  await assert.rejects(crypt.open(wrong, box, 'filamentlager-sync-v1'));
  await assert.rejects(crypt.open(key, box, 'anderer Kontext'));
  assert.equal(crypt.base64ToText(crypt.textToBase64('Größe 🧵')), 'Größe 🧵');
});
