"use strict";

importScripts("./resources.js");
const scope = self.registration.scope;
const urls = new Set(offlineFiles.map(file => new URL(file, scope).href));
const home = new URL("index.html", scope).href;

self.addEventListener("install", event => event.waitUntil(self.skipWaiting()));
self.addEventListener("activate", event => event.waitUntil(self.clients.claim()));

self.addEventListener("fetch", event => {
  if (event.request.method !== "GET" || event.request.headers.has("X-Zizidao-Offline-Download")) return;
  const url = new URL(event.request.url);
  url.search = "";
  const key = event.request.mode === "navigate" && url.href === scope ? home : url.href;
  if (!urls.has(key)) return;
  event.respondWith((async () => {
    const saved = await caches.match(key, { cacheName: offlineCacheName(scope) });
    if (saved) return saved;
    try {
      return await fetch(event.request);
    } catch (error) {
      // Keep previously downloaded editions usable if the network drops during an update.
      const previous = (await caches.keys()).filter(name => name.startsWith(`zizidao:${scope}:`)).reverse();
      for (const name of previous) {
        const older = await caches.match(key, { cacheName: name });
        if (older) return older;
      }
      throw error;
    }
  })());
});
