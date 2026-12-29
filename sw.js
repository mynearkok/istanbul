/* MyNear콕 — lightweight network-first service worker.
 * Always try the network first so app updates show up immediately;
 * fall back to the cached copy only when offline.
 * Same-origin GET only — external API calls (Places, Overpass, translate…)
 * are never cached. */
const CACHE = "mynearkok-sw-v10";

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    try {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
    } catch (e) {}
    try { await self.clients.claim(); } catch (e) {}
  })());
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  let url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return;

  event.respondWith((async () => {
    try {
      const res = await fetch(req);
      if (res && res.ok && res.type === "basic") {
        try {
          const cache = await caches.open(CACHE);
          cache.put(req, res.clone());
        } catch (e) {}
      }
      return res;
    } catch (e) {
      try {
        const hit = await caches.match(req, { ignoreSearch: true });
        if (hit) return hit;
        if (req.mode === "navigate") {
          const idx = (await caches.match("./")) || (await caches.match("./index.html"));
          if (idx) return idx;
        }
      } catch (e2) {}
      return new Response("오프라인 상태예요. 전에 열어 본 화면만 볼 수 있어요.", {
        status: 503,
        headers: { "Content-Type": "text/plain; charset=utf-8" }
      });
    }
  })());
});
