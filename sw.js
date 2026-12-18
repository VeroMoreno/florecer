// La app es estática y sus datos viven en IndexedDB: funciona sin conexión.
// Si añades ficheros, ponlos en FICHEROS y sube CACHE.
const CACHE = 'florecer-v10';
const FICHEROS = ['./', './index.html', './styles.css', './app.js', './estado.js', './datos.js', './fechas.js',
  './comunes.js', './contenido.js', './iconos.js', './inicio.js', './revision.js', './roadmap.js', './evolucion.js',
  './logros.js', './ajustes.js', './copia.js', './florecer.svg', './florecer-180.png', './florecer-192.png',
  './florecer-512.png', './manifest.webmanifest'];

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

// Primero la red, para que cada versión nueva se vea al momento; sin conexión, lo guardado.
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  if (new URL(request.url).origin !== self.location.origin) return;

  // La página se guarda siempre como «./»: ?demo o ?hoy no crean copias nuevas.
  const clave = request.mode === 'navigate' ? './' : request;
  event.respondWith(
    fetch(request, { cache: 'no-cache' })
      .then((response) => {
        if (response.ok) {
          const copia = response.clone();
          caches.open(CACHE).then((cache) => cache.put(clave, copia));
        }
        return response;
      })
      .catch(() => caches.match(clave, { ignoreSearch: request.mode === 'navigate' })
        .then((guardada) => guardada ?? caches.match('./'))),
  );
});
