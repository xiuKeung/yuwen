"use strict";

const practiceAssets = {
  words: "vendor/mandarin-words.js",
  audio: "vendor/pinyin-index.js",
  pinyin: "vendor/pinyin-pro-3.29.5.js",
  writer: "vendor/hanzi-writer.min.js",
  strokes: "vendor/workshop-strokes.js"
};

const pinyinBlockFiles = Array.from({ length: 21 }, (_, index) =>
  `vendor/pinyin-blocks/${String(index + 1).padStart(2, "0")}.js`
);

const offlineFiles = [
  "index.html", "styles.css", "resources.js", "app.js", "workshop.js", "workshop-handwriting.js",
  "calendar.js", "textbook.js", "dictionary.js", "exercises.js", "pronunciation.js",
  "install.js", "manifest.webmanifest", "icons/zizidao-180.png", "icons/zizidao-192.png",
  "icons/zizidao-512.png", ...Object.values(practiceAssets), ...pinyinBlockFiles
];

function offlineCacheName(scope) {
  return `zizidao:${scope}:v63`;
}

const pendingScripts = new Map();
function loadPracticeAsset(key) {
  return loadPracticeScript(practiceAssets[key]);
}

function loadPracticeScript(path) {
  if (!pendingScripts.has(path)) {
    pendingScripts.set(path, new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = path;
      script.onload = resolve;
      script.onerror = () => {
        pendingScripts.delete(path);
        script.remove();
        reject(new Error("asset-unavailable"));
      };
      document.head.append(script);
    }));
  }
  return pendingScripts.get(path);
}
