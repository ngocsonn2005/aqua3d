const CACHE_NAME = 'aquarium-pro-3d-v3.2';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './assets/favicon.svg',
  './src/styles/tokens.css',
  './src/styles/base.css',
  './src/styles/components.css',
  './src/styles/layout.css',
  './src/js/config/tankConfig.js',
  './src/js/config/speciesConfig.js',
  './src/js/config/aquascapeConfig.js',
  './src/js/core/state.js',
  './src/js/core/events.js',
  './src/js/core/audio.js',
  './src/js/three/textures.js',
  './src/js/three/fishGeometry.js',
  './src/js/three/roomScene.js',
  './src/js/three/aquascapeManager.js',
  './src/js/three/sceneBuilder.js',
  './src/js/simulation/fishBehavior.js',
  './src/js/simulation/cleanupCrew.js',
  './src/js/simulation/ecosystem.js',
  './src/js/simulation/autoCare.js',
  './src/js/simulation/lifeCycle.js',
  './src/js/simulation/economy.js',
  './src/js/simulation/challenges.js',
  './src/js/ui/chart.js',
  './src/js/ui/shopModal.js',
  './src/js/ui/panelRenderer.js',
  './src/js/ui/bindings.js',
  './src/js/main.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
    )).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.match(req).then((cached) => cached || fetch(req).then((res) => {
      if (res && res.status === 200) {
        const clone = res.clone();
        caches.open(CACHE_NAME).then((c) => c.put(req, clone));
      }
      return res;
    }).catch(() => caches.match('./index.html')))
  );
});
