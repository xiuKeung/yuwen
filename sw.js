"use strict";

const cachePrefix = `zizidao:${self.registration.scope}:`;
const cacheName = `${cachePrefix}v38`;
const assetUrls = [
  "./index.html",
  "./styles.css",
  "./app.js",
  "./workshop.js",
  "./workshop-handwriting.js",
  "./pinyin-handwriting.js",
  "./calendar.js",
  "./textbook.js",
  "./exercises.js",
  "./vendor/pinyin-pro-3.29.5.js",
  "./vendor/pinyin-audio-bank.js",
  "./vendor/hanzi-writer.min.js",
  "./vendor/workshop-strokes.js",
  "./pronunciation.js",
  "./install.js",
  "./manifest.webmanifest",
  "./icons/zizidao-180.png",
  "./icons/zizidao-192.png",
  "./icons/zizidao-512.png"
].map(path => new URL(path, self.registration.scope).href);
const homeUrl = new URL("./index.html", self.registration.scope).href;

self.addEventListener("install", event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(assetUrls)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(key => key.startsWith(cachePrefix) && key !== cacheName).map(key => caches.delete(key))
  )).then(() => self.clients.claim()));
});

self.addEventListener("fetch", event => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  url.search = "";
  url.hash = "";
  const assetUrl = request.mode === "navigate" && url.href === self.registration.scope
    ? homeUrl : url.href;
  if (!assetUrls.includes(assetUrl)) return;

  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    let response;
    try {
      response = await fetch(request);
    } catch {
      return await cache.match(assetUrl) || Response.error();
    }
    if (response.ok) await cache.put(assetUrl, response.clone()).catch(() => {});
    return response;
  })());
});
