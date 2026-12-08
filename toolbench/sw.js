const CACHE = 'toolbench-v3';
const ASSETS = [
  "/",
  "/index.html",
  "/privacy.html",
  "/app.js",
  "/manifest.json",
  "/logo.svg",
  "/favicon.ico",
  "/icon-180.png",
  "/vendor/pdf-lib.min.js",
  "/vendor/pdf.min.js",
  "/vendor/pdf.worker.min.js",
  "/vendor/qrcode.min.js",
  "/images/hero.svg",
  "/images/hero-still.svg",
  "/images/pdf.svg",
  "/images/pdf-still.svg",
  "/images/images.svg",
  "/images/images-still.svg",
  "/images/exam.svg",
  "/images/exam-still.svg",
  "/images/money.svg",
  "/images/money-still.svg",
  "/images/everyday.svg",
  "/images/everyday-still.svg"
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// Only the public files listed above are cached. API and admin pages never are.
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || !ASSETS.includes(url.pathname)) return;
  e.respondWith(fetch(e.request).then((res) => {
    if (res.ok) {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(url.pathname, copy));
    }
    return res;
  }).catch(() => caches.match(url.pathname)));
});
