// Shared document visibility sync (`data-window-paused`), so hidden/minimized Electron windows stop CSS animations to
// save battery.

let initialized = false;

function syncPauseAttr(): void {
  if (typeof document === "undefined") return;
  const hidden = document.visibilityState === "hidden";
  if (hidden) document.documentElement.setAttribute("data-window-paused", "");
  else document.documentElement.removeAttribute("data-window-paused");
}

export function initWindowPauseSync(): void {
  if (initialized || typeof document === "undefined") return;
  initialized = true;
  syncPauseAttr();
  document.addEventListener("visibilitychange", syncPauseAttr);
}
