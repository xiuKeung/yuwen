"use strict";

const practiceAssets = {
  audio: "vendor/pinyin-hg/pinyin-index.js",
  pinyin: "vendor/pinyin-pro-3.29.5.js",
  writer: "vendor/hanzi-writer.min.js",
  strokes: "vendor/workshop-strokes.js"
};

const pinyinBlockFiles = Array.from({ length: 21 }, (_, index) =>
  `vendor/pinyin-hg/pinyin-blocks/${String(index + 1).padStart(2, "0")}.js`
);

const offlineFiles = [
  "index.html", "styles.css", "resources.js", "app.js", "workshop-words.js", "workshop.js", "workshop-handwriting.js",
  "assets/storybook-directory.webp", "assets/storybook-pond.webp", "assets/storybook-tank.webp",
  "assets/storybook-river.webp", "assets/storybook-bridge.webp", "assets/storybook-rabbit.webp", "assets/storybook-rabbit-front.webp", "assets/storybook-rabbit-turn.webp",
  "bubbles.js", "word-path.js", "calendar.js", "textbook.js", "radicals.js", "dictionary.js", "exercises.js", "pronunciation.js",
  "install.js", "manifest.webmanifest", "icons/zizidao-180.png",
  "icons/zizidao-v2-any-192.png", "icons/zizidao-v2-any-512.png",
  "icons/zizidao-v2-maskable-192.png", "icons/zizidao-v2-maskable-512.png", "vendor/pinyin-audio-LICENSE.txt", "vendor/shtooka-words/index.js", "vendor/shtooka-words/sources.json",
  ...Object.values(practiceAssets), ...pinyinBlockFiles, ...Object.values(shtookaWordFiles)
];

const pendingScripts = new Map();
function loadPracticeAsset(key) {
  return loadPracticeScript(practiceAssets[key]);
}

function loadPracticeScript(path, priority = "auto") {
  if (!pendingScripts.has(path)) {
    pendingScripts.set(path, new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.fetchPriority = priority;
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

function warmPracticeScripts() {
  const connection = navigator.connection;
  if (document.hidden || connection?.saveData || ["slow-2g", "2g", "3g"].includes(connection?.effectiveType)) return;
  for (const path of ["bubbles.js", "word-path.js", "workshop-handwriting.js"]) {
    // A failed background request can be retried when the child opens the activity.
    loadPracticeScript(path, "low").catch(() => {});
  }
}
