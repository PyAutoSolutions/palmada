// Keeps a copy of the app so it opens without internet, as many schools have none.
// Network first: people online always get the newest version.
const CACHE = "palmada-6";
const FILES = [
  "./index.html",
  "./css/style.css",
  "./js/app.js",
  "./js/audio.js",
  "./js/charts.js",
  "./js/dsp.js",
  "./js/i18n.js",
  "./js/map.js",
  "./js/materials.js",
  "./js/report.js",
  "./js/recorder-worklet.js",
  "./js/room.js",
  "./js/scene.js",
  "./js/words.js",
  "./icon.svg", "./icon-180.png", "./icon-512.png",
  "./manifest.webmanifest",
  "./audio/voice-es.wav",
  "./audio/voice-en.wav",
  "./audio/words-es.wav",
  "./audio/words-en.wav",
  "./fonts/bodoni-moda.woff2",
  "./fonts/hanken-grotesk.woff2",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll([...FILES, "./"])).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith("palmada-") && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(e.request).then((res) => {
      if (res.ok) {
        const copy = res.clone();
        e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request, copy)));
      }
      return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: true })),
  );
});
