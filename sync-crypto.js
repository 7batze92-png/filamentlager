// Verschlüsselung für die optionale GitHub-Synchronisierung.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.FilamentSyncCrypto = api;
})(globalThis, function () {
  'use strict';
  const encoder = new TextEncoder(), decoder = new TextDecoder();
  const iterations = 600000;
  function encode(bytes) {
    let text = '';
    const data = new Uint8Array(bytes);
    for (let i = 0; i < data.length; i += 8192) text += String.fromCharCode(...data.subarray(i, i + 8192));
    return btoa(text);
  }
  function decode(text) {
    if (typeof text !== 'string' || text.length > 8000000) throw new Error('Ungültige verschlüsselte Daten.');
    return Uint8Array.from(atob(text), ch => ch.charCodeAt(0));
  }
  const salt = () => encode(crypto.getRandomValues(new Uint8Array(16)));
  async function derive(passphrase, saltText) {
    const rawSalt = decode(saltText);
    if (rawSalt.length !== 16) throw new Error('Ungültige Verschlüsselungsdaten.');
    const material = await crypto.subtle.importKey('raw', encoder.encode(passphrase), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: rawSalt, iterations, hash: 'SHA-256' }, material,
      { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function deviceKey() {
    return crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function seal(key, value, context) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: encoder.encode(context) }, key,
      encoder.encode(JSON.stringify(value)));
    return { iv: encode(iv), ciphertext: encode(ciphertext) };
  }
  async function open(key, box, context) {
    const iv = decode(box?.iv);
    if (iv.length !== 12) throw new Error('Ungültige Verschlüsselungsdaten.');
    const plaintext = await crypto.subtle.decrypt({ name: 'AES-GCM', iv, additionalData: encoder.encode(context) }, key, decode(box?.ciphertext));
    return JSON.parse(decoder.decode(plaintext));
  }
  function textToBase64(text) { return encode(encoder.encode(text)); }
  function base64ToText(text) { return decoder.decode(decode(text)); }
  return { salt, derive, deviceKey, seal, open, textToBase64, base64ToText };
});
