/* 沛沛专属刷题 Service Worker：在线优先，离线回退本地缓存。 */
const CACHE = "studyhub-v1.0.34";
const ASSETS = [
  "./",
  "./index.html",
  "./style.css",
  "./subjects/registry.js",
  "./subjects/history/config.js",
  "./subjects/anatomy/config.js",
  "./subjects/cs/config.js",
  "./subjects/anatomy/glossary.js",
  "./app.js?v=1.0.34",
  "./manifest.webmanifest",
  "./icon.svg",
  "./icon-180.png",
  "./icon-192.png",
  "./icon-512.png"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      // 逐个容错预缓存：个别文件偶发 503 不拖垮整个 SW 安装
      return Promise.all(ASSETS.map(function (asset) {
        return cache.add(asset).catch(function () { return null; });
      }));
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      const hadOld = keys.some(function (key) {
        return key !== CACHE && key.indexOf("studyhub-") === 0;
      });
      return Promise.all(keys.map(function (key) {
        if (key !== CACHE) return caches.delete(key);
      })).then(function () { return hadOld; });
    }).then(function (hadOld) {
      return self.clients.claim().then(function () {
        if (!hadOld) return;
        return self.clients.matchAll({ type: "window" }).then(function (clients) {
          clients.forEach(function (client) {
            if (client && client.navigate) client.navigate(client.url).catch(function () {});
          });
        });
      });
    })
  );
});

function delay(ms) { return new Promise(function (resolve) { setTimeout(resolve, ms); }); }

function fetchStaticRetry(req, ms, retriesLeft) {
  return fetchWithTimeout(req, ms).then(function (res) {
    if (res && res.ok) return res;
    if (retriesLeft <= 0) return res;
    return delay(400).then(function () { return fetchStaticRetry(req, ms, retriesLeft - 1); });
  }, function (err) {
    if (retriesLeft <= 0) throw err;
    return delay(400).then(function () { return fetchStaticRetry(req, ms, retriesLeft - 1); });
  });
}

function fetchWithTimeout(req, ms) {
  return new Promise(function (resolve, reject) {
    let done = false;
    const timer = setTimeout(function () {
      if (done) return;
      done = true;
      reject(new Error("fetch timeout"));
    }, ms);
    fetch(req).then(function (res) {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve(res);
    }, function (err) {
      if (done) return;
      done = true;
      clearTimeout(timer);
      reject(err);
    });
  });
}

self.addEventListener("fetch", function (event) {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.indexOf("usage-config.json") !== -1) return;

  if (req.mode === "navigate") {
    event.respondWith((async function () {
      try {
        const res = await fetchWithTimeout(req, 3000);
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then(function (cache) { cache.put("./index.html", copy); });
          return res;
        }
        throw new Error("bad navigation response");
      } catch (e) {
        const cache = await caches.open(CACHE);
        const hit = (await cache.match("./index.html")) || (await cache.match("./"));
        if (hit) return hit;
        return fetch(req);
      }
    })());
    return;
  }

  event.respondWith((async function () {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(req);
    const refresh = function () {
      const p = fetch(req).then(function (res) {
        if (res && res.ok) cache.put(req, res.clone());
        return res;
      });
      return p;
    };
    if (cached) {
      // 缓存优先：手机端秒开；后台静默更新缓存里的旧文件
      event.waitUntil(refresh().catch(function () {}));
      return cached;
    }
    try {
      const res = await fetchStaticRetry(req, 12000, 3);
      if (res && res.ok) cache.put(req, res.clone());
      return res;
    } catch (e) {
      return new Response("", { status: 504, statusText: "timeout" });
    }
  })());
});
