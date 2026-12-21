/* 沛沛专属刷题 Service Worker：在线优先，离线回退本地缓存。 */
const CACHE = "studyhub-v1.0.17";
const ASSETS = [
  "./",
  "./index.html",
  "./style.css",
  "./subjects/registry.js",
  "./subjects/history/config.js",
  "./subjects/anatomy/config.js",
  "./subjects/anatomy/glossary.js",
  "./app.js",
  "./manifest.webmanifest",
  "./icon.svg",
  "./icon-180.png",
  "./icon-192.png",
  "./icon-512.png",
  "./assets/ai-figures/abdomen-muscles.jpg",
  "./assets/ai-figures/abdominal-aorta.jpg",
  "./assets/ai-figures/adrenal.jpg",
  "./assets/ai-figures/ankle-joint.jpg",
  "./assets/ai-figures/arteries.jpg",
  "./assets/ai-figures/auditory-pathway.jpg",
  "./assets/ai-figures/autonomic.jpg",
  "./assets/ai-figures/back-muscles.jpg",
  "./assets/ai-figures/biliary.jpg",
  "./assets/ai-figures/bladder-side.jpg",
  "./assets/ai-figures/bladder.jpg",
  "./assets/ai-figures/bone.jpg",
  "./assets/ai-figures/bony-labyrinth.jpg",
  "./assets/ai-figures/brachial-plexus.jpg",
  "./assets/ai-figures/brain-meninges.jpg",
  "./assets/ai-figures/brain-sagittal.jpg",
  "./assets/ai-figures/brain-section.jpg",
  "./assets/ai-figures/brainstem-cerebellum.jpg",
  "./assets/ai-figures/brainstem.jpg",
  "./assets/ai-figures/breast.jpg",
  "./assets/ai-figures/carotid.jpg",
  "./assets/ai-figures/cavernous-sinus.jpg",
  "./assets/ai-figures/cecum-appendix.jpg",
  "./assets/ai-figures/celiac.jpg",
  "./assets/ai-figures/cerebellum-sagittal.jpg",
  "./assets/ai-figures/cerebellum-under.jpg",
  "./assets/ai-figures/cerebellum.jpg",
  "./assets/ai-figures/cerebral-arteries.jpg",
  "./assets/ai-figures/cerebral-artery-lateral.jpg",
  "./assets/ai-figures/cerebrum-inferior.jpg",
  "./assets/ai-figures/cerebrum-lateral.jpg",
  "./assets/ai-figures/cerebrum-medial.jpg",
  "./assets/ai-figures/chest-muscles.jpg",
  "./assets/ai-figures/circulation.jpg",
  "./assets/ai-figures/coronary-types.jpg",
  "./assets/ai-figures/coronary.jpg",
  "./assets/ai-figures/cortex-map.jpg",
  "./assets/ai-figures/corticospinal.jpg",
  "./assets/ai-figures/cranial-nerve-nuclei.jpg",
  "./assets/ai-figures/cranial-nerves.jpg",
  "./assets/ai-figures/csf-circulation.jpg",
  "./assets/ai-figures/diaphragm.jpg",
  "./assets/ai-figures/diencephalon.jpg",
  "./assets/ai-figures/ear.jpg",
  "./assets/ai-figures/elbow-joint.jpg",
  "./assets/ai-figures/esophagus.jpg",
  "./assets/ai-figures/eye-muscles.jpg",
  "./assets/ai-figures/eye.jpg",
  "./assets/ai-figures/facial-nerve.jpg",
  "./assets/ai-figures/female-reproductive.jpg",
  "./assets/ai-figures/femur.jpg",
  "./assets/ai-figures/foot-arch.jpg",
  "./assets/ai-figures/foot-bones.jpg",
  "./assets/ai-figures/forearm-bones.jpg",
  "./assets/ai-figures/fundus.jpg",
  "./assets/ai-figures/hand-bones.jpg",
  "./assets/ai-figures/head-muscles.jpg",
  "./assets/ai-figures/heart-chambers.jpg",
  "./assets/ai-figures/heart-conduction.jpg",
  "./assets/ai-figures/heart-position.jpg",
  "./assets/ai-figures/heart-posterior.jpg",
  "./assets/ai-figures/heart-valves.jpg",
  "./assets/ai-figures/heart.jpg",
  "./assets/ai-figures/hip-bone-external.jpg",
  "./assets/ai-figures/hip-bone-internal.jpg",
  "./assets/ai-figures/hip-joint.jpg",
  "./assets/ai-figures/humerus.jpg",
  "./assets/ai-figures/inner-ear.jpg",
  "./assets/ai-figures/internal-capsule.jpg",
  "./assets/ai-figures/intervertebral.jpg",
  "./assets/ai-figures/intestines.jpg",
  "./assets/ai-figures/kidney-section.jpg",
  "./assets/ai-figures/kidney.jpg",
  "./assets/ai-figures/knee-joint-overview.jpg",
  "./assets/ai-figures/knee-joint.jpg",
  "./assets/ai-figures/lacrimal.jpg",
  "./assets/ai-figures/language-area.jpg",
  "./assets/ai-figures/larynx-cartilage.jpg",
  "./assets/ai-figures/larynx-cavity.jpg",
  "./assets/ai-figures/larynx.jpg",
  "./assets/ai-figures/lateral-ventricle.jpg",
  "./assets/ai-figures/left-heart.jpg",
  "./assets/ai-figures/limbic-system.jpg",
  "./assets/ai-figures/liver-diaphragmatic.jpg",
  "./assets/ai-figures/liver-pancreas.jpg",
  "./assets/ai-figures/liver-visceral.jpg",
  "./assets/ai-figures/lower-limb.jpg",
  "./assets/ai-figures/lower-veins.jpg",
  "./assets/ai-figures/lumbar-plexus.jpg",
  "./assets/ai-figures/lumbar-vertebra.jpg",
  "./assets/ai-figures/lung-form.jpg",
  "./assets/ai-figures/lung.jpg",
  "./assets/ai-figures/lymph-trunk.jpg",
  "./assets/ai-figures/lymphatics.jpg",
  "./assets/ai-figures/male-reproductive.jpg",
  "./assets/ai-figures/male-urethra.jpg",
  "./assets/ai-figures/mediastinum.jpg",
  "./assets/ai-figures/meninges-sinuses.jpg",
  "./assets/ai-figures/muscles.jpg",
  "./assets/ai-figures/nasal-lateral-wall.jpg",
  "./assets/ai-figures/nasal-sinus.jpg",
  "./assets/ai-figures/newborn-skull.jpg",
  "./assets/ai-figures/omentum-sac.jpg",
  "./assets/ai-figures/oral-pharynx.jpg",
  "./assets/ai-figures/ossicles.jpg",
  "./assets/ai-figures/pain-pathway.jpg",
  "./assets/ai-figures/pancreas-islet.jpg",
  "./assets/ai-figures/pelvis-sex.jpg",
  "./assets/ai-figures/perineum-male.jpg",
  "./assets/ai-figures/peritoneum.jpg",
  "./assets/ai-figures/pharynx.jpg",
  "./assets/ai-figures/phrenic.jpg",
  "./assets/ai-figures/pleura.jpg",
  "./assets/ai-figures/portal-caval.jpg",
  "./assets/ai-figures/portal-vein.jpg",
  "./assets/ai-figures/prostate.jpg",
  "./assets/ai-figures/rectum-anal.jpg",
  "./assets/ai-figures/right-atrium.jpg",
  "./assets/ai-figures/salivary-glands.jpg",
  "./assets/ai-figures/scapula-both.jpg",
  "./assets/ai-figures/segmental-innervation.jpg",
  "./assets/ai-figures/shoulder-joint.jpg",
  "./assets/ai-figures/skeleton.jpg",
  "./assets/ai-figures/skull-anterior.jpg",
  "./assets/ai-figures/skull-base-external.jpg",
  "./assets/ai-figures/skull-base.jpg",
  "./assets/ai-figures/skull-lateral.jpg",
  "./assets/ai-figures/small-intestine.jpg",
  "./assets/ai-figures/spinal-cord.jpg",
  "./assets/ai-figures/spinal-meninges.jpg",
  "./assets/ai-figures/spinal-nerves.jpg",
  "./assets/ai-figures/spleen.jpg",
  "./assets/ai-figures/stomach.jpg",
  "./assets/ai-figures/subclavian.jpg",
  "./assets/ai-figures/sympathetic.jpg",
  "./assets/ai-figures/testis.jpg",
  "./assets/ai-figures/thalamus.jpg",
  "./assets/ai-figures/thoracic-aorta.jpg",
  "./assets/ai-figures/thoracic-duct.jpg",
  "./assets/ai-figures/thoracic-vertebra.jpg",
  "./assets/ai-figures/thorax.jpg",
  "./assets/ai-figures/thyroid-front.jpg",
  "./assets/ai-figures/thyroid.jpg",
  "./assets/ai-figures/tibia-fibula.jpg",
  "./assets/ai-figures/tmj.jpg",
  "./assets/ai-figures/tongue-sagittal.jpg",
  "./assets/ai-figures/tongue.jpg",
  "./assets/ai-figures/trachea-bronchi.jpg",
  "./assets/ai-figures/trigeminal.jpg",
  "./assets/ai-figures/tympanic-medial.jpg",
  "./assets/ai-figures/tympanic-wall.jpg",
  "./assets/ai-figures/upper-limb.jpg",
  "./assets/ai-figures/upper-veins.jpg",
  "./assets/ai-figures/uterus-fixation.jpg",
  "./assets/ai-figures/vagus.jpg",
  "./assets/ai-figures/veins.jpg",
  "./assets/ai-figures/ventricle-projection.jpg",
  "./assets/ai-figures/vertebrae.jpg",
  "./assets/ai-figures/visual-pathway.jpg",
  "./assets/ai-figures/wrist-joint.jpg",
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

