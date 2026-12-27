import { createTetrisMode } from "./tetris-mode.js";

const pauseBtn = document.getElementById("pause-btn");
const restartBtn = document.getElementById("restart-btn");
const installBtn = document.getElementById("install-btn");
const overlay = document.getElementById("overlay");
const overlayTitle = document.getElementById("overlay-title");
const overlayMessage = document.getElementById("overlay-message");
const overlayBtn = document.getElementById("overlay-btn");

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

let activeMode = null;
let lastTimestamp = 0;
let deferredInstallPrompt = null;

function syncShell() {
  if (!activeMode) return;
  const status = activeMode.getStatus();
  pauseBtn.hidden = !activeMode.canPause;
  pauseBtn.textContent = status.paused ? "Resume" : "Pause";
  pauseBtn.disabled = status.gameOver;

  const overlayState = activeMode.getOverlay();
  if (overlayState) {
    overlay.hidden = false;
    overlayTitle.textContent = overlayState.title;
    overlayMessage.textContent = overlayState.message;
    overlayBtn.textContent = overlayState.button;
  } else {
    overlay.hidden = true;
  }
}

const tetrisMode = createTetrisMode({
  reducedMotion,
  onChange: syncShell
});

activeMode = tetrisMode;

// iOS Safari ignores user-scalable=no in browser tabs, so block its pinch gesture
// here too. Two thumbs on the controls would otherwise zoom the page.
for (const type of ["gesturestart", "gesturechange"]) {
  document.addEventListener(type, (e) => e.preventDefault(), { passive: false });
}

pauseBtn.addEventListener("click", () => {
  if (activeMode?.canPause) {
    activeMode.togglePause();
    lastTimestamp = performance.now();
    syncShell();
  }
});

restartBtn.addEventListener("click", () => {
  activeMode?.restart();
  lastTimestamp = performance.now();
  syncShell();
});

overlayBtn.addEventListener("click", () => {
  activeMode?.onOverlayAction();
  lastTimestamp = performance.now();
  syncShell();
});

window.addEventListener("keydown", (event) => {
  activeMode?.handleKey(event);
  syncShell();
});

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  deferredInstallPrompt = event;
  installBtn.hidden = false;
});
window.addEventListener("appinstalled", () => {
  deferredInstallPrompt = null;
  installBtn.hidden = true;
});

installBtn.addEventListener("click", async () => {
  if (!deferredInstallPrompt) return;
  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
  installBtn.hidden = true;
});

function gameLoop(timestamp) {
  const deltaMs = Math.min(100, Math.max(0, timestamp - lastTimestamp));
  lastTimestamp = timestamp;

  if (activeMode?.update(deltaMs)) {
    syncShell();
  }
  requestAnimationFrame(gameLoop);
}

// Register service worker for offline PWA support
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch((err) => {
      console.warn("Service worker registration failed:", err);
    });
  });
}

activeMode.activate();
syncShell();
lastTimestamp = performance.now();
requestAnimationFrame(gameLoop);
