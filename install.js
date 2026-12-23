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
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(error => {
      console.warn("字字岛离线缓存注册失败", error);
    });
  });
}
