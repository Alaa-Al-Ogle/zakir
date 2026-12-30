const CACHE_NAME = 'zakir-v19';
const PDFJS = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './extras.css',
  './storage.js',
  './i18n.js',
  './app.js',
  './account.js',
  './features.js',
  './products.js',
  './library.js',
  './manifest.json',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      cache.addAll(ASSETS).then(() =>
        // مكتبة PDF خارجية: فشل تحميلها لا يوقف التثبيت
        cache.addAll([PDFJS + 'pdf.min.js', PDFJS + 'pdf.worker.min.js']).catch(() => {})
      )
    )
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// الشبكة أولاً حتى تصل التحديثات، والنسخة المخزنة عند انقطاع الإنترنت
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  // API responses hold private data: never cache them
  if (new URL(event.request.url).pathname.startsWith('/api/')) return;
  event.respondWith(
    fetch(event.request).then((response) => {
      if (response.ok) {
        const copy = response.clone();
        event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy)));
      }
      return response;
    }).catch(() =>
      caches.match(event.request).then((cached) => cached || Response.error())
    )
  );
});
