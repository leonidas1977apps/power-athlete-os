// Offline app-shell cache. The build fills in VERSION and FILES (see vite.config.ts).
const VERSION = 'e76039d8b35c';
const FILES = ["./","./assets/ai-BopzYcs2.js","./assets/claude-HdSrQ8wz.js","./assets/esm-C5bvE22S.js","./assets/index-BN6KU5-k.js","./assets/index-Bm17csZO.css","./assets/node.browser-BV1Wu9aF.js","./assets/node.browser-BgNFARKP.js","./assets/node.browser-xeDuzJSh.js","./assets/photoEstimate-CS3qhYvy.js","./assets/readDocument-DNaYqsBM.js","./assets/watchImport-CRQs4iHH.js","./icons/apple-touch-icon.png","./icons/icon-192.png","./icons/icon-512.png","./icons/maskable-512.png","./index.html","./manifest.json"];
const CACHE = `athlete-os-${VERSION}`;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))),
  );
});

// An update waits until you tap "Update now" (or fully close the app), so a running page never loses its files.
self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('athlete-os-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Tapping a reminder brings the app forward.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(self.clients.matchAll({ type: 'window' }).then((open) => (open[0] ? open[0].focus() : self.clients.openWindow('./'))));
});

// Cache first: the app never needs the network once installed.
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      // ignoreVary: module scripts send an Origin header the precache request did not, and `Vary: Origin` would miss offline.
      const hit = await cache.match(request, { ignoreSearch: true, ignoreVary: true });
      if (hit) return hit;
      if (request.mode === 'navigate') {
        const shell = await cache.match('./index.html');
        if (shell) return shell;
      }
      const response = await fetch(request);
      // Self-heal: other apps on the same github.io address can clear this cache.
      if (response.ok && FILES.some((f) => new URL(f, self.location.href).pathname === new URL(request.url).pathname)) await cache.put(request, response.clone());
      return response;
    }),
  );
});
