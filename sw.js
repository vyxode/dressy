// Service worker de dressy: guarda la web, los modelos 3D y three.js para que abra al instante y sin conexión.
// Responde con lo guardado y lo actualiza por detrás: los cambios del repo se ven en la visita siguiente.
const CACHE = 'dressy-v1';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith('http')) return;
  e.respondWith(caches.open(CACHE).then(async (cache) => {
    const guardada = await cache.match(e.request);
    const red = fetch(e.request)
      .then((r) => { if (r.ok || r.type === 'opaque') cache.put(e.request, r.clone()); return r; })
      .catch(() => guardada ?? Response.error());
    if (!guardada) return red;
    e.waitUntil(red);
    return guardada;
  }));
});
