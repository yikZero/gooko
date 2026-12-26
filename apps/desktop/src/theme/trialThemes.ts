// Themes to try on the design system's page (design-system.html), not in the app yet. Each is a few choices; the colors
// are worked out in palette.ts, and every other color follows from those (styles/tokens.css).
import { paletteOf, type ThemeChoice } from "./palette.ts";

export interface TrialTheme {
  readonly name: string;
  readonly choice: ThemeChoice;
}

const ink = { hue: 286, tint: 0.0035, accentHue: 286, accentChroma: 0, button: "ink", bubble: "ink", panel: "white", layers: 1 } as const;

export const TRIAL_THEMES: readonly TrialTheme[] = [
  { name: "Ink", choice: ink },
  { name: "Paper", choice: { ...ink, hue: 80, tint: 0.012, accentHue: 62, accentChroma: 0.12, panel: "tinted" } },
  { name: "Slate", choice: { ...ink, hue: 258, tint: 0.009, accentHue: 262, accentChroma: 0.17, button: "accent", bubble: "accent", panel: "tinted" } },
  { name: "Sakura", choice: { ...ink, hue: 350, tint: 0.016, accentHue: 0, accentChroma: 0.2, button: "accent", bubble: "accent", panel: "tinted" } },
];

/** What a theme sets, by name without the `--gooko-` prefix. */
export function themeValues(choice: ThemeChoice): Readonly<Record<string, string>> {
  const { light, dark } = paletteOf(choice);
  return Object.fromEntries(Object.entries(light).map(([token, value]) => [token, `light-dark(${value}, ${dark[token]})`]));
}
