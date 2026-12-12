// Service worker — Licorera al Día
const CACHE = "licorera-v1";
const SHELL = ["/", "/index.html", "/admin.html", "/css/styles.css", "/css/admin.css", "/js/common.js", "/js/i18n.js", "/js/app.js", "/js/admin.js", "/js/scanner.js", "/manifest.webmanifest", "/img/icon-192.png", "/img/icon-512.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  if (url.pathname.startsWith("/api/")) {
    if (url.pathname.startsWith("/api/img/")) {
      e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request).then((res) => { const cp = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, cp)); return res; })));
    }
    return;
  }
  // Red primero para tener siempre la última versión; si no hay internet, copia guardada
  e.respondWith(
    fetch(e.request).then((res) => { const cp = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, cp)); return res; })
      .catch(() => caches.match(e.request).then((r) => r || caches.match("/index.html")))
  );
});
