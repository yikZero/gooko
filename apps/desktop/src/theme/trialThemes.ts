// Themes to try on the design system's page (design-system.html), not in the app yet. Each is a few choices; the colors
// are worked out in palette.ts, and every other color follows from those (styles/tokens.css). Blue is never an accent
// (it says "link"), nor is a red near `danger`: docs/design-system.md §3.
import { paletteOf, type Shades, type ThemeChoice } from "./palette.ts";

export interface TrialTheme {
  readonly name: string;
  readonly light: Shades;
  readonly dark: Shades;
}

const theme = (name: string, choice: ThemeChoice): TrialTheme => ({ name, ...paletteOf(choice) });

export const TRIAL_THEMES: readonly TrialTheme[] = [
  // The app as it is: styles/tokens.css.
  { name: "Ink", light: {}, dark: {} },
  theme("Paper", { hue: 78, tint: 0.0045, accentHue: 62, accentChroma: 0.12, colored: false, panel: "tinted" }),
  theme("Slate", { hue: 255, tint: 0.006, accentHue: 255, accentChroma: 0, colored: false, panel: "white" }),
  theme("Sakura", { hue: 355, tint: 0.01, accentHue: 0, accentChroma: 0.2, colored: true, panel: "white" }),
];

/** What a theme sets, by name without the `--gooko-` prefix. */
export const themeValues = ({ light, dark }: TrialTheme): Shades =>
  Object.fromEntries(Object.entries(light).map(([token, value]) => [token, `light-dark(${value}, ${dark[token]})`]));
