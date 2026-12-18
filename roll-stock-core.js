(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.FilamentRollStock = api;
})(globalThis, function () {
  'use strict';

  function state(roll) {
    if (roll.opened === true || (roll.opened == null && Boolean(roll.openedAt))) return 'opened';
    const nominal = Number(roll.nominalWeight), current = Number(roll.currentWeight);
    // Unklare Altbestände bleiben einzeln sichtbar, bis ihr Status geprüft wurde.
    if (roll.openedAt || !Number.isFinite(nominal) || nominal <= 0 ||
      !Number.isFinite(current) || Math.abs(current - nominal) > 0.051) return 'check';
    return 'sealed';
  }
  function partition(rolls) {
    const result = { opened: [], sealed: [], check: [] };
    rolls.forEach((roll, index) => result[state(roll)].push({ roll, number: index + 1 }));
    return result;
  }
  function nextSealed(items) {
    return [...items].sort((a, b) => {
      const dateA = a.roll.purchaseDate || a.roll.addedAt || '9999-12-31';
      const dateB = b.roll.purchaseDate || b.roll.addedAt || '9999-12-31';
      return dateA.localeCompare(dateB) || a.number - b.number;
    })[0] || null;
  }
  function opened(roll, date) {
    if (state(roll) !== 'sealed' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
    return { ...roll, opened: true, openedAt: date };
  }
  function copies(template, count, makeId) {
    if (!Number.isInteger(count) || count < 1 || count > 100) throw Error('Bitte 1 bis 100 Rollen angeben.');
    if (count > 1 && state(template) !== 'sealed') throw Error('Mehrere Rollen müssen voll und verschlossen sein.');
    return Array.from({ length: count }, (_, index) => ({ ...template, id: index ? makeId() : template.id }));
  }
  return { state, partition, nextSealed, opened, copies };
});
