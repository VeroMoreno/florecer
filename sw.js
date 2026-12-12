// La app es estática y sus datos viven en IndexedDB: funciona sin conexión.
// Se sirve lo cacheado y se refresca por detrás. Si cambias ficheros, sube CACHE.
const CACHE = 'florecer-v5';
const FICHEROS = ['./', './index.html', './styles.css', './app.js', './fechas.js', './datos.js',
  './contenido.js', './iconos.js', './florecer.svg', './florecer-180.png', './florecer-192.png', './florecer-512.png', './manifest.webmanifest'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FICHEROS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  if (new URL(request.url).origin !== self.location.origin) return;

  event.respondWith(
    caches.match(request, { ignoreSearch: request.mode === 'navigate' }).then((cached) => {
      // La página se guarda siempre como «./»: ?demo o ?hoy no crean copias nuevas.
      const clave = request.mode === 'navigate' ? './' : request;
      const network = fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(clave, copy));
          }
          return response;
        })
        .catch(() => cached ?? (request.mode === 'navigate' ? caches.match('./') : undefined));
      return cached ?? network;
    }),
  );
});
