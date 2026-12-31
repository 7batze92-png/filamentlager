const CACHE_NAME = 'filamentlager-pwa-v71';
const APP_FILES = [
  './',
  './outcome.css?v=71',
  './outcome-core.js?v=71',
  './outcome-ui.js?v=71',
  './advanced.css?v=71',
  './advanced-core.js?v=71',
  './advanced-ui.js?v=71',
  './index.html',
  './filament-catalog.js',
  './printer-tools.js',
  './project-tools.js?v=71',
  './project-workflow-core.js',
  './project-bom-core.js',
  './project-bom.js',
  './calendar-core.js',
  './calendar-tools.js',
  './planning-tools.css',
  './project-report.js?v=71',
  './manufacturer-prices.js',
  './manufacturer-price-tools.js',
  './inventory-insights.js?v=71',
  './shopping-picker.js',
  './statistics-ui.js?v=71',
  './statistics.css',
  './workspace-views.js?v=71',
  './workspace-views.css',
  './workspace-polish.css',
  './roll-stock-core.js',
  './roll-stock.css',
  './dashboard-ui.js',
  './dashboard-ui.css',
  './jsQR.js',
  './jsQR-LICENSE.txt',
  './workshop-pro-core.js',
  './workshop-pro-ui.js?v=71',
  './workshop-pro.css?v=71',
  './insights-core.js?v=71',
  './insights-tools.js',
  './insights-tools.css',
  './personal-core.js?v=71',
  './personal-journal.js',
  './personal-tools.js?v=71',
  './personal-tools.css',
  './studio-theme.css',
  './studio-sections.css',
  './studio-sections.js',
  './assets/section-illustrations.svg',
  './assets/filament-spool.svg',
  './price-comparison.js',
  './sync-core.js',
  './sync-crypto.js',
  './sync-expiry.js',
  './sync-ui.js',
  './workbench-core.js',
  './workbench-ui.js?v=71',
  './workbench.css',
  './workshop-core.js',
  './workshop-tools.js',
  './workshop-tools.css',
  './spare-parts-core.js',
  './spare-parts.js',
  './spare-parts.css',
  './print-library-core.js',
  './print-library.js',
  './print-library.css',
  './quick-tools.css',
  './quick-tools.js',
  './qrcode-generator.js',
  './qrcode-LICENSE.txt',
  './app.webmanifest',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/apple-touch-icon.png'
];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_FILES.map(path => new Request(path, {cache: 'reload'})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('filamentlager-pwa-') && key !== CACHE_NAME).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const requestUrl = new URL(event.request.url);
  if (requestUrl.origin !== self.location.origin) return;
  if (event.request.mode === 'navigate') {
    event.respondWith(fetch(event.request, {cache: 'no-cache'}).catch(async () =>
      (await caches.match(event.request)) || (await caches.match('./index.html')) || (await caches.match('./')) || Response.error()
    ));
    return;
  }
  event.respondWith(caches.match(event.request).then(cached => cached || fetch(event.request).then(response => {
    if (response.ok) caches.open(CACHE_NAME).then(cache => cache.put(event.request, response.clone()));
    return response;
  })));
});

