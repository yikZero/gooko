// The built-in themes (Settings → General → Appearance). Each is a few choices; the colors are worked out in palette.ts,
// and every other color follows from those (styles/tokens.css). Blue is never an accent (it says "link"), nor is a red
// near `danger`: docs/design-system.md §3.
import { paletteOf, type Shades, type ThemeChoice } from "./palette.ts";

export type ThemeId = "ink" | "paper" | "slate" | "sakura";

/** What a picture of the theme is drawn with. */
export interface ThemeSample {
  readonly page: string;
  readonly panel: string;
  readonly tone: string;
  readonly bubble: string;
  readonly accent: string;
}

export interface Theme {
  readonly id: ThemeId;
  /** Without the `--gooko-` prefix; empty for the app's own colors, which are in styles/tokens.css. */
  readonly light: Shades;
  readonly dark: Shades;
  readonly sample: { readonly light: ThemeSample; readonly dark: ThemeSample };
}

const sampleOf = ({ page = "", panel = "", tone = "", bubble = "", accent = "" }: Shades): ThemeSample => ({ page, panel, tone, bubble, accent });

function theme(id: ThemeId, choice: ThemeChoice): Theme {
  const { light, dark } = paletteOf(choice);
  return { id, light, dark, sample: { light: sampleOf(light), dark: sampleOf(dark) } };
}

const INK: Theme = {
  id: "ink",
  light: {},
  dark: {},
  sample: {
    light: { page: "#f8f8f9", panel: "#ffffff", tone: "#000000", bubble: "#0a0a0c", accent: "#18181b" },
    dark: { page: "#0e0e10", panel: "#141416", tone: "#ffffff", bubble: "#2a2a2f", accent: "#f4f4f5" },
  },
};

export const THEMES: readonly Theme[] = [
  INK,
  theme("paper", { hue: 78, darkHue: 55, tint: 0.0045, accentHue: 62, accentChroma: 0.12, colored: false, panel: "tinted" }),
  theme("slate", { hue: 255, tint: 0.006, accentHue: 255, accentChroma: 0, colored: false, panel: "white" }),
  theme("sakura", { hue: 355, tint: 0.01, accentHue: 0, accentChroma: 0.2, colored: true, panel: "white" }),
];

/** The theme by this name; the app's own for a name it doesn't know. */
export const themeOf = (id: string | null): Theme => THEMES.find((one) => one.id === id) ?? INK;

let painted: readonly string[] = [];

/** On <html> only: the build rewrites `light-dark()` in the stylesheets so that the rest follows from there. */
export function paintTheme({ light, dark }: Theme): void {
  const { style } = document.documentElement;
  for (const property of painted) style.removeProperty(property);
  painted = Object.keys(light).map((token) => `--gooko-${token}`);
  for (const [token, value] of Object.entries(light)) style.setProperty(`--gooko-${token}`, `light-dark(${value}, ${dark[token]})`);
}
