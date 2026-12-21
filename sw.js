/* 沛沛专属刷题 Service Worker：在线优先，离线回退本地缓存。 */
const CACHE = "studyhub-v1.0.12";
const ASSETS = [
  "./",
  "./index.html",
  "./style.css",
  "./subjects/registry.js",
  "./subjects/history/config.js",
  "./subjects/anatomy/config.js",
  "./app.js",
  "./manifest.webmanifest",
  "./icon.svg",
  "./icon-180.png",
  "./icon-192.png",
  "./icon-512.png",
  "./assets/ai-figures/arteries.jpg",
  "./assets/ai-figures/bone.jpg",
  "./assets/ai-figures/brain-section.jpg",
  "./assets/ai-figures/brainstem.jpg",
  "./assets/ai-figures/circulation.jpg",
  "./assets/ai-figures/ear.jpg",
  "./assets/ai-figures/eye.jpg",
  "./assets/ai-figures/female-reproductive.jpg",
  "./assets/ai-figures/heart-conduction.jpg",
  "./assets/ai-figures/heart.jpg",
  "./assets/ai-figures/intestines.jpg",
  "./assets/ai-figures/kidney.jpg",
  "./assets/ai-figures/knee-joint.jpg",
  "./assets/ai-figures/larynx.jpg",
  "./assets/ai-figures/liver-pancreas.jpg",
  "./assets/ai-figures/lung.jpg",
  "./assets/ai-figures/male-reproductive.jpg",
  "./assets/ai-figures/muscles.jpg",
  "./assets/ai-figures/skeleton.jpg",
  "./assets/ai-figures/skull-base.jpg",
  "./assets/ai-figures/spinal-cord.jpg",
  "./assets/ai-figures/spleen.jpg",
  "./assets/ai-figures/stomach.jpg",
  "./assets/ai-figures/thyroid.jpg",
  "./assets/ai-figures/vertebrae.jpg",
  "./assets/ai-figures/opium-war.jpg",
  "./assets/ai-figures/xinhai.jpg",
  "./assets/ai-figures/long-march.jpg",
  "./assets/ai-figures/anti-japanese.jpg",
  "./assets/ai-figures/may-fourth.jpg",
  "./assets/ai-figures/founding-ceremony.jpg"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return cache.addAll(ASSETS);
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        if (key !== CACHE) return caches.delete(key);
      }));
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener("fetch", function (event) {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req).then(function (res) {
        const copy = res.clone();
        caches.open(CACHE).then(function (cache) { cache.put("./index.html", copy); });
        return res;
      }).catch(function () {
        return caches.match("./index.html").then(function (hit) {
          return hit || caches.match("./");
        });
      })
    );
    return;
  }

  event.respondWith(
    fetch(req).then(function (res) {
      if (res && res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then(function (cache) { cache.put(req, copy); });
      }
      return res;
    }).catch(function () {
      return caches.match(req).then(function (hit) {
        return hit || new Response("", { status: 504, statusText: "offline" });
      });
    })
  );
});
