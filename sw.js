/* Service Worker: hält die App offline lauffähig.
   Das Tablet soll auch bei wackligem WLAN sofort starten – die Antworten
   liegen dann in der Warteschlange und gehen später raus (siehe app.js). */

var CACHE = 'kaffee-feedback-v1';

var DATEIEN = [
  './',
  './index.html',
  './qr.html',
  './manifest.webmanifest',
  './assets/styles.css',
  './assets/config.js',
  './assets/app.js',
  './assets/qr.css',
  './assets/qr.js',
  './assets/vendor/qrcode.min.js',
  './assets/logo.png',
  './assets/fonts/figtree-latin.woff2',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/apple-touch-icon.png',
  './assets/icons/favicon-32.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE)
      .then(function (cache) { return cache.addAll(DATEIEN); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (namen) {
        return Promise.all(namen.map(function (name) {
          return name === CACHE ? null : caches.delete(name);
        }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;

  /* Alles Fremde (vor allem der Google-Endpunkt) geht direkt ins Netz. */
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) {
    return;
  }

  /* Eigene Dateien: erst Cache, im Hintergrund auffrischen. */
  event.respondWith(
    caches.match(req).then(function (treffer) {
      var netz = fetch(req).then(function (res) {
        if (res && res.ok) {
          var kopie = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, kopie); });
        }
        return res;
      }).catch(function () { return treffer; });
      return treffer || netz;
    })
  );
});
