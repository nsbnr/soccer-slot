// オフライン用。ネットにつながるときは新しい版を取り、だめならキャッシュを使う
const CACHE = 'soccer-slot-v49';
const FILES = ['./', 'index.html', 'style.css', 'logic.js', 'sound.js', 'lcd.js', 'practice.js', 'practice3d.js', 'vendor/three.module.min.js', 'app.js', 'manifest.json', 'icon-180.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  e.respondWith(
    fetch(e.request)
      .then(res => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
