/* 沛沛专属刷题 Service Worker：在线优先，离线回退本地缓存。 */
const CACHE = "studyhub-v1.0.15";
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
  "  "./assets/ai-figures/adrenal.jpg",
  "./assets/ai-figures/arteries.jpg",
  "./assets/ai-figures/autonomic.jpg",
  "./assets/ai-figures/bladder.jpg",
  "./assets/ai-figures/bone.jpg",
  "./assets/ai-figures/brain-section.jpg",
  "./assets/ai-figures/brainstem.jpg",
  "./assets/ai-figures/breast.jpg",
  "./assets/ai-figures/cerebellum.jpg",
  "./assets/ai-figures/cerebral-arteries.jpg",
  "./assets/ai-figures/circulation.jpg",
  "./assets/ai-figures/coronary.jpg",
  "./assets/ai-figures/cranial-nerves.jpg",
  "./assets/ai-figures/csf-circulation.jpg",
  "./assets/ai-figures/diaphragm.jpg",
  "./assets/ai-figures/diencephalon.jpg",
  "./assets/ai-figures/ear.jpg",
  "./assets/ai-figures/eye.jpg",
  "./assets/ai-figures/female-reproductive.jpg",
  "./assets/ai-figures/heart-chambers.jpg",
  "./assets/ai-figures/heart-conduction.jpg",
  "./assets/ai-figures/heart.jpg",
  "./assets/ai-figures/hip-joint.jpg",
  "./assets/ai-figures/intestines.jpg",
  "./assets/ai-figures/kidney-section.jpg",
  "./assets/ai-figures/kidney.jpg",
  "./assets/ai-figures/knee-joint.jpg",
  "./assets/ai-figures/larynx.jpg",
  "./assets/ai-figures/liver-pancreas.jpg",
  "./assets/ai-figures/lower-limb.jpg",
  "./assets/ai-figures/lung.jpg",
  "./assets/ai-figures/lymphatics.jpg",
  "./assets/ai-figures/male-reproductive.jpg",
  "./assets/ai-figures/mediastinum.jpg",
  "./assets/ai-figures/meninges-sinuses.jpg",
  "./assets/ai-figures/muscles.jpg",
  "./assets/ai-figures/nasal-sinus.jpg",
  "./assets/ai-figures/oral-pharynx.jpg",
  "./assets/ai-figures/pelvis-sex.jpg",
  "./assets/ai-figures/peritoneum.jpg",
  "./assets/ai-figures/pleura.jpg",
  "./assets/ai-figures/portal-vein.jpg",
  "./assets/ai-figures/rectum-anal.jpg",
  "./assets/ai-figures/salivary-glands.jpg",
  "./assets/ai-figures/shoulder-joint.jpg",
  "./assets/ai-figures/skeleton.jpg",
  "./assets/ai-figures/skull-anterior.jpg",
  "./assets/ai-figures/skull-base.jpg",
  "./assets/ai-figures/spinal-cord.jpg",
  "./assets/ai-figures/spinal-nerves.jpg",
  "./assets/ai-figures/spleen.jpg",
  "./assets/ai-figures/stomach.jpg",
  "./assets/ai-figures/thorax.jpg",
  "./assets/ai-figures/thyroid.jpg",
  "./assets/ai-figures/upper-limb.jpg",
  "./assets/ai-figures/veins.jpg",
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

