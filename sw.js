// Offline app-shell cache. The build fills in VERSION and FILES (see vite.config.ts).
const VERSION = 'bdeda605e0ed';
const FILES = ["./","./assets/ai-BPDaCe9X.js","./assets/chat-L1Rm_Jry.js","./assets/claude-BNb431pK.js","./assets/esm-C5bvE22S.js","./assets/index-BHF38Dd4.js","./assets/index-DY8eZYSN.css","./assets/node.browser-B655kptb.js","./assets/node.browser-C9BkZido.js","./assets/node.browser-xeDuzJSh.js","./assets/photoEstimate-CZItoW-F.js","./assets/readDocument-fWP1DgGP.js","./assets/sdk-CFTWvJ38.js","./assets/watchImport-DU8cgWp2.js","./coach/coach-intro.mp4","./coach/intro.m4a","./coach/intro.vtt","./coach/poster.jpg","./coaches/ava-face.jpg","./coaches/ava.jpg","./coaches/finn-face.jpg","./coaches/finn.jpg","./coaches/isla-face.jpg","./coaches/isla.jpg","./coaches/kai-face.jpg","./coaches/kai.jpg","./coaches/luca-face.jpg","./coaches/luca.jpg","./coaches/marcus-face.jpg","./coaches/marcus.jpg","./coaches/mia-face.jpg","./coaches/mia.jpg","./coaches/zara-face.jpg","./coaches/zara.jpg","./ex/LICENSE.txt","./ex/SOURCE.txt","./ex/band-pull-apart-540.mp4","./ex/band-pull-apart.webp","./ex/barbell-hip-thrust-540.mp4","./ex/barbell-hip-thrust.webp","./ex/barbell-romanian-deadlift-540.mp4","./ex/barbell-romanian-deadlift.webp","./ex/bodyweight-squat-540.mp4","./ex/bodyweight-squat.webp","./ex/cable-crossover-540.mp4","./ex/cable-crossover.webp","./ex/cable-external-rotation-540.mp4","./ex/cable-external-rotation.webp","./ex/cable-lateral-raise-540.mp4","./ex/cable-lateral-raise.webp","./ex/cable-rear-delt-fly-540.mp4","./ex/cable-rear-delt-fly.webp","./ex/dead-bug-540.mp4","./ex/dead-bug.webp","./ex/dumbbell-reverse-lunge-540.mp4","./ex/dumbbell-reverse-lunge.webp","./ex/glute-bridge-540.mp4","./ex/glute-bridge.webp","./ex/goblet-squat-540.mp4","./ex/goblet-squat.webp","./ex/hip-adduction-machine-540.mp4","./ex/hip-adduction-machine.webp","./ex/incline-dumbbell-press-540.mp4","./ex/incline-dumbbell-press.webp","./ex/incline-dumbbell-row-540.mp4","./ex/incline-dumbbell-row.webp","./ex/leg-extension-540.mp4","./ex/leg-extension.webp","./ex/leg-press-540.mp4","./ex/leg-press.webp","./ex/machine-chest-press-540.mp4","./ex/machine-chest-press.webp","./ex/pallof-press-540.mp4","./ex/pallof-press.webp","./ex/plank-540.mp4","./ex/plank.webp","./ex/push-up-540.mp4","./ex/push-up.webp","./ex/seated-cable-row-540.mp4","./ex/seated-cable-row.webp","./ex/seated-calf-raise-540.mp4","./ex/seated-calf-raise.webp","./ex/seated-dumbbell-shoulder-press-540.mp4","./ex/seated-dumbbell-shoulder-press.webp","./ex/seated-leg-curl-540.mp4","./ex/seated-leg-curl.webp","./ex/standing-calf-raise-machine-540.mp4","./ex/standing-calf-raise-machine.webp","./ex/v-bar-lat-pulldown-540.mp4","./ex/v-bar-lat-pulldown.webp","./ex/wide-grip-lat-pulldown-540.mp4","./ex/wide-grip-lat-pulldown.webp","./icons/apple-touch-icon.png","./icons/icon-192.png","./icons/icon-512.png","./icons/maskable-512.png","./index.html","./manifest.json"];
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

// Video players ask for a slice of a file, which the cache only holds whole.
async function part(hit, range) {
  const data = await hit.arrayBuffer();
  const [, from, to] = /bytes=(\d*)-(\d*)/.exec(range) || [];
  const start = from ? Number(from) : Math.max(0, data.byteLength - Number(to));
  const end = from && to ? Math.min(Number(to), data.byteLength - 1) : data.byteLength - 1;
  return new Response(data.slice(start, end + 1), { status: 206, headers: {
    'Content-Type': hit.headers.get('Content-Type') || 'video/mp4', 'Content-Range': `bytes ${start}-${end}/${data.byteLength}`, 'Content-Length': String(end - start + 1), 'Accept-Ranges': 'bytes' } });
}

// Cache first: the app never needs the network once installed.
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      // ignoreVary: module scripts send an Origin header the precache request did not, and `Vary: Origin` would miss offline.
      const hit = await cache.match(request, { ignoreSearch: true, ignoreVary: true });
      if (hit) return request.headers.has('range') ? part(hit, request.headers.get('range')) : hit;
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
