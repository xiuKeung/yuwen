"use strict";

const practiceAssets = {
  audio: "vendor/pinyin-audio-bank.js",
  pinyin: "vendor/pinyin-pro-3.29.5.js",
  writer: "vendor/hanzi-writer.min.js",
  strokes: "vendor/workshop-strokes.js"
};

const offlineFiles = [
  "index.html", "styles.css", "resources.js", "app.js", "workshop.js", "workshop-handwriting.js",
  "calendar.js", "textbook.js", "dictionary.js", "exercises.js", "pronunciation.js",
  "install.js", "manifest.webmanifest", "icons/zizidao-180.png", "icons/zizidao-192.png",
  "icons/zizidao-512.png", ...Object.values(practiceAssets)
];

function offlineCacheName(scope) {
  return `zizidao:${scope}:v58`;
}

const pendingScripts = new Map();
function loadPracticeAsset(key) {
  if (!pendingScripts.has(key)) {
    pendingScripts.set(key, new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = practiceAssets[key];
      script.onload = resolve;
      script.onerror = () => {
        pendingScripts.delete(key);
        script.remove();
        reject(new Error("asset-unavailable"));
      };
      document.head.append(script);
    }));
  }
  return pendingScripts.get(key);
}
