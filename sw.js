/**
 * संजय एग्रीकल्चर वर्क्स — 100% ऑफलाइन Service Worker (v13 + Khata Portal, Slip Photo & Sun Mode)
 */
const CACHE_NAME = "sanjay-agri-v18";
const ASSETS = [
  "./",
  "./index.html",
  "./book.html",
  "./khata.html",
  "./style.css",
  "./manifest.json",
  "./config.js",
  "./api-bridge.js",
  "./js_core.js",
  "./js_booking.js",
  "./js_kutai.js",
  "./js_khata.js",
  "./js_reports.js",
  "./js_machines.js",
  "./js_pro.js",
  "./js_parts.js",
  "./js_suite.js",
  "./js_addons.js"
];

self.addEventListener("install", function (e) {
  e.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.addAll(ASSETS);
    }).catch(function () {})
  );
  self.skipWaiting();
});

self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.filter(function (k) { return k !== CACHE_NAME; })
            .map(function (k) { return caches.delete(k); })
      );
    })
  );
  self.clients.claim();
});

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;

  var url = req.url || "";
  if (
    url.indexOf("script.google.com") !== -1 ||
    url.indexOf("googleusercontent.com") !== -1 ||
    url.indexOf("api.qrserver.com") !== -1 ||
    url.indexOf("quickchart.io") !== -1
  ) {
    return;
  }

  e.respondWith(
    fetch(req)
      .then(function (res) {
        if (res && res.status === 200 && req.url.indexOf(self.location.origin) === 0) {
          var copy = res.clone();
          caches.open(CACHE_NAME).then(function (cache) {
            cache.put(req, copy);
          });
        }
        return res;
      })
      .catch(function () {
        return caches.match(req, { ignoreSearch: true }).then(function (cached) {
          return cached || caches.match("./index.html");
        });
      })
  );
});
