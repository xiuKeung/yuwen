"use strict";

const installButton = document.querySelector("#install-app");
const installHelp = document.querySelector("#install-help");
const displayMode = window.matchMedia("(display-mode: standalone)");
let installPrompt;
let installed = false;

function syncInstallButton() {
  installButton.hidden = installed || displayMode.matches || Boolean(navigator.standalone);
}

function showInstallHelp() {
  const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent)
    || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const help = installHelp.querySelector("p");
  if (!/^https?:$/.test(location.protocol) || !window.isSecureContext) {
    help.textContent = "请用 HTTPS 网页地址打开字字岛，再添加到主屏幕。在本机测试也可以使用 localhost。";
  } else if (isIos) {
    help.textContent = "用 Safari 打开字字岛，点「分享」→「添加到主屏幕」。如果看到「作为网页 App 打开」，请打开它。";
  } else {
    help.textContent = "打开浏览器菜单，选择「安装应用」或「添加到主屏幕」。在 Mac 的 Safari 中可选择「文件」→「添加到程序坞」。";
  }
  installHelp.showModal();
}

window.addEventListener("beforeinstallprompt", event => {
  event.preventDefault();
  installPrompt = event;
});

installButton.addEventListener("click", async () => {
  if (!installPrompt) {
    showInstallHelp();
    return;
  }

  const prompt = installPrompt;
  installPrompt = undefined;
  installButton.disabled = true;
  try {
    await prompt.prompt();
    const choice = await prompt.userChoice;
    if (choice.outcome === "accepted") {
      installed = true;
      syncInstallButton();
    }
  } catch {
    showInstallHelp();
  } finally {
    installButton.disabled = false;
  }
});

window.addEventListener("appinstalled", () => {
  installPrompt = undefined;
  installed = true;
  syncInstallButton();
});
displayMode.addEventListener("change", syncInstallButton);
syncInstallButton();

if ("serviceWorker" in navigator && window.isSecureContext && /^https?:$/.test(location.protocol)) {
  const download = document.querySelector("#download-offline");
  const status = document.querySelector("#offline-status");
  download.hidden = false;
  let registration;
  async function inspect() {
    registration ||= navigator.serviceWorker.register("./sw.js").then(() => navigator.serviceWorker.ready)
      .catch(error => { registration = undefined; throw error; });
    const { scope } = await registration;
    const cache = await caches.open(offlineCacheName(scope));
    const files = offlineFiles.map(file => new URL(file, scope).href);
    const stored = new Set((await cache.keys()).map(request => request.url));
    return { scope, cache, files, missing: files.filter(url => !stored.has(url)) };
  }
  function complete() {
    download.disabled = true;
    download.textContent = "已可离线使用";
    status.textContent = "";
  }
  inspect().then(({ missing }) => {
    if (!missing.length) complete();
  }).catch(() => {
    status.textContent = "离线存储暂不可用，可继续在线练习。";
  });

  download.onclick = async () => {
    download.disabled = true;
    download.textContent = "正在下载…";
    try {
      const { scope, cache, files, missing } = await inspect();
      let count = files.length - missing.length;
      for (const url of missing) {
        const block = pinyinBlockFiles.findIndex(path => url.endsWith("/" + path));
        const label = block < 0 ? "" : ` · 朗读音频第 ${block + 1} / ${pinyinBlockFiles.length} 段`;
        status.textContent = `已保存 ${count} / ${files.length}${label}`;
        const response = await fetch(url, { cache: "no-cache", headers: { "X-Zizidao-Offline-Download": "1" } });
        if (!response.ok) throw new Error("download-failed");
        await cache.put(url, response);
        count++;
      }
      complete();
      const older = (await caches.keys()).filter(name =>
        name.startsWith(`zizidao:${scope}:`) && name !== offlineCacheName(scope));
      await Promise.all(older.map(name => caches.delete(name)));
    } catch {
      download.disabled = false;
      download.textContent = "重试离线下载";
      status.textContent = "下载未完成，重试会接着下载。";
    }
  };
}
