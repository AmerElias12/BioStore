// Offline shell: the app's own files are served from cache when the network is down.
// Data always comes from the network. Bump VERSION when releasing a new build.
const VERSION = 'biostore-v4';
const SHELL = ['./', 'index.html', 'css/app.css', 'config.js', 'manifest.webmanifest',
  'js/app.js', 'js/ui.js', 'js/i18n.js', 'js/export.js', 'js/store-demo.js', 'js/store-supabase.js',
  'vendor/preact-htm.js', 'vendor/supabase.js', 'vendor/JsBarcode.code128.min.js', 'vendor/html5-qrcode.min.js',
  'vendor/xlsx.full.min.js', 'icons/icon.svg', 'icons/icon-192.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// Network first for our own files (so updates show up), cache as the fallback.
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then((res) => {
    const copy = res.clone();
    caches.open(VERSION).then((c) => c.put(e.request, copy));
    return res;
  }).catch(() => caches.match(e.request).then((r) => r || caches.match('index.html'))));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const target = e.notification.data?.url || '#/notifications';
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then((list) => {
    for (const c of list) { c.navigate(c.url.split('#')[0] + target); return c.focus(); }
    return self.clients.openWindow('./' + target);
  }));
});
