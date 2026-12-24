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
  let operation = 0;
  let registration;
  function ask(worker, type, progress) {
    return new Promise((resolve, reject) => {
      const channel = new MessageChannel();
      // A tab opened during migration may still have the older worker.
      const timeout = type === "offline-status" && setTimeout(() => {
        channel.port1.close();
        reject(new Error("worker-unavailable"));
      }, 30000);
      channel.port1.onmessage = ({ data }) => {
        if (data.type === "progress") {
          progress(data);
          return;
        }
        clearTimeout(timeout);
        channel.port1.close();
        if (data.type === "error") reject(new Error("offline-unavailable"));
        else resolve(data);
      };
      worker.postMessage(type, [channel.port2]);
    });
  }
  async function sync(save = false) {
    const current = ++operation;
    download.disabled = true;
    download.textContent = save ? "正在下载…" : "正在检查离线资源…";
    status.textContent = "";
    try {
      registration ||= navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" })
        .then(() => navigator.serviceWorker.ready)
        .catch(error => { registration = undefined; throw error; });
      const { active } = await registration;
      const { missing } = await ask(active, save ? "offline-download" : "offline-status", data => {
        if (operation !== current) return;
        const block = pinyinBlockFiles.indexOf(data.file);
        const label = block < 0 ? "" : ` · 朗读音频第 ${block + 1} / ${pinyinBlockFiles.length} 段`;
        status.textContent = `已保存 ${data.count} / ${data.total}${label}`;
      });
      if (operation !== current) return;
      download.disabled = !missing;
      download.textContent = missing ? "下载离线资源" : "已可离线使用";
      status.textContent = missing ? `待下载 ${missing} 个文件` : "";
    } catch {
      if (operation !== current) return;
      download.disabled = false;
      download.textContent = save ? "重试离线下载" : "重新检查离线资源";
      status.textContent = save ? "下载未完成，重试会接着下载。" : "离线存储暂不可用，可继续在线练习。";
    }
  }
  navigator.serviceWorker.addEventListener("controllerchange", () => sync());
  download.onclick = () => sync(download.textContent !== "重新检查离线资源");
  sync();
}
