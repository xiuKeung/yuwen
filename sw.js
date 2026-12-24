"use strict";

importScripts("./offline-manifest.js");
const scope = self.registration.scope;
const cacheName = "zizidao-files:" + scope;
const legacyPrefix = "zizidao:" + scope + ":";
const entries = new Map(Object.entries(offlineHashes).map(([file, hash]) => {
  const url = new URL(file, scope).href;
  return [url, { file, url, hash, key: url + "?offline-sha256=" + hash }];
}));
const home = new URL("index.html", scope).href;

self.addEventListener("install", event => event.waitUntil(self.skipWaiting()));
self.addEventListener("activate", event => event.waitUntil(self.clients.claim()));

async function matchesContent(response, hash) {
  const digest = await crypto.subtle.digest("SHA-256", await response.clone().arrayBuffer());
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("") === hash;
}

async function legacyCaches() {
  return (await caches.keys()).filter(name => name.startsWith(legacyPrefix)).reverse();
}

async function recoverLegacy(entry, cache, names) {
  for (const cacheName of names) {
    const response = await caches.match(entry.url, { cacheName });
    if (response && await matchesContent(response, entry.hash)) {
      await cache.put(entry.key, response.clone());
      return response;
    }
  }
}

self.addEventListener("fetch", event => {
  if (event.request.method !== "GET" || event.request.headers.has("X-Zizidao-Offline-Download")) return;
  const url = new URL(event.request.url);
  url.search = "";
  const entry = entries.get(event.request.mode === "navigate" && url.href === scope ? home : url.href);
  if (!entry) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    const saved = await cache.match(entry.key);
    if (saved) return saved;
    const legacy = await legacyCaches();
    const recovered = await recoverLegacy(entry, cache, legacy);
    if (recovered) return recovered;
    try {
      return await fetch(event.request);
    } catch (error) {
      const previous = (await cache.keys(entry.url, { ignoreSearch: true })).pop();
      if (previous) return cache.match(previous);
      for (const cacheName of legacy) {
        const older = await caches.match(entry.url, { cacheName });
        if (older) return older;
      }
      throw error;
    }
  })());
});

const subscribers = new Set();
let downloading;
async function inspect() {
  const cache = await caches.open(cacheName);
  const stored = new Set((await cache.keys()).map(request => request.url));
  const legacy = await legacyCaches();
  const missing = [];
  for (const entry of entries.values()) {
    if (!stored.has(entry.key) && !await recoverLegacy(entry, cache, legacy)) missing.push(entry);
  }
  return { cache, missing, legacy };
}

async function downloadFiles() {
  const { cache, missing, legacy } = await inspect();
  let count = entries.size - missing.length;
  for (const entry of missing) {
    for (const port of subscribers) {
      port.postMessage({ type: "progress", count, total: entries.size, file: entry.file });
    }
    const response = await fetch(entry.url, { cache: "reload" });
    if (!response.ok || !await matchesContent(response, entry.hash)) throw new Error("offline-file-mismatch");
    await cache.put(entry.key, response);
    count++;
  }
  // Only discard superseded files after the entire current edition is available.
  if (self.serviceWorker?.state === "activated") {
    const valid = new Set(Array.from(entries.values(), entry => entry.key));
    const obsolete = (await cache.keys()).filter(request => !valid.has(request.url));
    await Promise.all(obsolete.map(request => cache.delete(request)));
    await Promise.all(legacy.map(name => caches.delete(name)));
  }
}

self.addEventListener("message", event => {
  const port = event.ports[0];
  if (!port || !["offline-status", "offline-download"].includes(event.data)) return;
  event.waitUntil((async () => {
    try {
      if (event.data === "offline-download") {
        subscribers.add(port);
        downloading ||= downloadFiles().finally(() => { downloading = undefined; });
        await downloading;
        port.postMessage({ type: "result", missing: 0 });
      } else {
        const { missing } = await inspect();
        port.postMessage({ type: "result", missing: missing.length });
      }
    } catch {
      port.postMessage({ type: "error" });
    } finally {
      subscribers.delete(port);
      port.close();
    }
  })());
});
