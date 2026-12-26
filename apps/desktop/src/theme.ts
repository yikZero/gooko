// Light, dark or following the system, and which of the built-in themes (theme/themes.ts). tokens.css switches with a
// `.dark` class (and data-theme) on <html>; the Electron window's own chrome follows through window.gooko.setTheme.
import { useSyncExternalStore } from "react";
import { paintTheme, type ThemeId, themeOf } from "./theme/themes.ts";

export type ThemeMode = "system" | "light" | "dark";
const KEY = "gooko.theme";
const PALETTE_KEY = "gooko.palette";
const media = window.matchMedia("(prefers-color-scheme: dark)");
const listeners = new Set<() => void>();

export const themeMode = (): ThemeMode => {
  const value = localStorage.getItem(KEY);
  return value === "light" || value === "dark" ? value : "system";
};

const themeId = (): ThemeId => themeOf(localStorage.getItem(PALETTE_KEY)).id;

let unfreezeRaf1 = 0;
let unfreezeRaf2 = 0;
let paintedId: ThemeId | undefined;

function apply(freezeTransitions = false): void {
  const mode = themeMode();
  const dark = mode === "dark" || (mode === "system" && media.matches);
  const root = document.documentElement;
  const nextTheme = dark ? "dark" : "light";
  const palette = themeOf(themeId());
  const themeChanged = root.dataset.theme !== nextTheme || paintedId !== palette.id;

  if (freezeTransitions && themeChanged) {
    cancelAnimationFrame(unfreezeRaf1);
    cancelAnimationFrame(unfreezeRaf2);
    unfreezeRaf1 = 0;
    unfreezeRaf2 = 0;
    root.dataset.themeSwitching = "";
  }

  root.classList.toggle("dark", dark);
  root.dataset.theme = nextTheme;
  if (paintedId !== palette.id) paintTheme(palette);
  paintedId = palette.id;

  window.gooko?.setTheme?.(mode, { light: palette.sample.light.page, dark: palette.sample.dark.page });
  for (const listener of listeners) listener();

  if (freezeTransitions && themeChanged) {
    // Keep transitions disabled through the next painted frame (covering both CSS variables and React commits),
    // then restore them on the following frame without forcing a synchronous layout reflow.
    unfreezeRaf1 = requestAnimationFrame(() => {
      unfreezeRaf1 = 0;
      unfreezeRaf2 = requestAnimationFrame(() => {
        unfreezeRaf2 = 0;
        delete root.dataset.themeSwitching;
      });
    });
  }
}

export function setThemeMode(mode: ThemeMode): void {
  localStorage.setItem(KEY, mode);
  apply(true);
}

export function setThemeId(id: ThemeId): void {
  localStorage.setItem(PALETTE_KEY, id);
  apply(true);
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export function useThemeMode(): ThemeMode {
  return useSyncExternalStore(subscribe, themeMode);
}

export function useThemeId(): ThemeId {
  return useSyncExternalStore(subscribe, themeId);
}

export const isDarkNow = () => document.documentElement.classList.contains("dark");

export function useIsDark(): boolean {
  return useSyncExternalStore(subscribe, isDarkNow);
}

export const POINTER_KEY = "gooko.pointerCursor";
export const applyPointer = (on: boolean) => document.documentElement.classList.toggle("pointer-cursor", on);

media.addEventListener("change", () => {
  if (themeMode() === "system") apply(true);
});
apply();
applyPointer(localStorage.getItem(POINTER_KEY) === "1");
