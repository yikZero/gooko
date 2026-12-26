import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { groundOf, parseWindowState } from "../apps/desktop/electron/window-state.ts";
import { THEMES } from "../apps/desktop/src/theme/themes.ts";

const css = fs.readFileSync(new URL("../apps/desktop/src/styles/tokens.css", import.meta.url), "utf8");

function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((at) => {
    const v = Number.parseInt(hex.slice(at, at + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(one: string, other: string): number {
  const [a = 0, b = 0] = [luminance(one), luminance(other)].sort((x, y) => y - x);
  return (a + 0.05) / (b + 0.05);
}

// Links and warnings keep their color in every theme, while the ground under them changes.
for (const mode of ["light", "dark"] as const) {
  test(`links, warnings and buttons can be read in every theme, ${mode}`, () => {
    for (const theme of THEMES) {
      const shades = theme[mode];
      const grounds = [theme.sample[mode].page, theme.sample[mode].panel, ...(shades.card ? [shades.card] : [])];
      for (const token of ["link", "danger", "warn", "ok"]) {
        const pair = new RegExp(`--gooko-${token}: light-dark\\((#[0-9a-f]{6}), (#[0-9a-f]{6})\\)`).exec(css);
        const color = pair?.[mode === "light" ? 1 : 2];
        assert.ok(color, token);
        for (const ground of grounds) assert.ok(contrast(color, ground) >= 4.5, `${theme.id}: ${token} ${color} on ${ground}`);
      }
      if (shades.button && shades["on-button"]) assert.ok(contrast(shades.button, shades["on-button"]) >= 4.5, `${theme.id}: button`);
    }
  });
}

test("the window opens in the theme's color, and in the app's own when what was kept is not a color", () => {
  const ground = { light: "#fdf4f6", dark: "#141012" };
  assert.equal(groundOf(parseWindowState({ ground }), true), ground.dark);
  assert.equal(groundOf(parseWindowState({ ground: { light: "url(x)", dark: "#141012" } }), false), "#f8f8f9");
});
