// A theme worked out from a few choices. Every theme has the same steps of lightness from ground to ground, in OKLCH,
// where equal steps look equal; its hue only tints them. What is read gets as much strength as its contrast needs.
import { oklchHex } from "../../../../src/shared/assistant-color.ts";

export interface ThemeChoice {
  /** The hue of the grays, and how much of it (OKLCH chroma of the page): 0 is a pure gray, 0.02 clearly a color. */
  readonly hue: number;
  readonly tint: number;
  readonly accentHue: number;
  /** 0: the accent is ink. */
  readonly accentChroma: number;
  readonly button: "ink" | "accent";
  readonly bubble: "ink" | "accent";
  readonly panel: "white" | "tinted";
  /** How far the grounds are apart: 1 is the black and white app's. */
  readonly layers: number;
}

export type Shades = Readonly<Record<string, string>>;
export interface Palette {
  readonly light: Shades;
  readonly dark: Shades;
}

const TEXT = 4.7;
const byte = (hex: string, at: number) => Number.parseInt(hex.slice(at, at + 2), 16);
const channels = (hex: string) => [byte(hex, 1), byte(hex, 3), byte(hex, 5)] as const;

function luminance(rgb: readonly number[]): number {
  const [r = 0, g = 0, b = 0] = rgb.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast; `strength` is the first color's opacity over the second. */
export function contrastOf(color: string, ground: string, strength = 1): number {
  const under = channels(ground);
  const seen = channels(color).map((v, i) => v * strength + under[i]! * (1 - strength));
  const [a, b] = [luminance(seen), luminance(under)].sort((x, y) => y - x);
  return (a! + 0.05) / (b! + 0.05);
}

/** The least strength, in whole percent, at which the tone reads well enough on every ground. */
function strengthFor(tone: string, grounds: readonly string[], least: number): number {
  for (let percent = 40; percent < 100; percent += 1) {
    if (grounds.every((ground) => contrastOf(tone, ground, percent / 100) >= least)) return percent;
  }
  return 100;
}

/** The lightest shade of a hue that still has this contrast with a ground. */
function deepEnough(chroma: number, hue: number, ground: string, least: number, from: number): string {
  for (let lightness = from; lightness > 0.2; lightness -= 0.005) {
    const color = oklchHex(lightness, chroma, hue);
    if (contrastOf(color, ground) >= least) return color;
  }
  return oklchHex(0.2, chroma, hue);
}

const mix = (percent: number) => `color-mix(in srgb, var(--gooko-tone) ${percent}%, transparent)`;

function lightShades({ hue, tint, accentHue, accentChroma, button, bubble, panel, layers }: ThemeChoice): Shades {
  const ground = (below: number, chroma: number) => oklchHex(1 - below * layers, chroma * tint, hue);
  const tone = oklchHex(0.14 + 6 * tint * Math.min(1, tint / 0.01), 4.5 * tint, hue);
  const page = ground(0.021, 1);
  const inner = panel === "white" ? "#ffffff" : oklchHex(0.993, 0.4 * tint, hue);
  const tray = ground(0.033, 1.1);
  const grounds = [page, inner, tray];
  const colored = accentChroma > 0;
  const accent = colored ? deepEnough(accentChroma, accentHue, tray, 4.6, 0.62) : oklchHex(0.21, 1.7 * tint, hue);
  const accentButton = colored && button === "accent";
  const accentBubble = colored && bubble === "accent";
  const bubbleLightness = 0.146 + Math.min(0.15, 9 * Math.max(0, tint - 0.004));
  const bubbleColor = accentBubble ? deepEnough(accentChroma, accentHue, "#ffffff", 5.8, 0.6) : oklchHex(bubbleLightness, 2.4 * tint, hue);
  return {
    tone,
    page,
    panel: inner,
    card: "#ffffff",
    tray,
    "tray-hover": ground(0.054, 1.8),
    "composer-tray": tray,
    "composer-card": "#ffffff",
    raised: "#ffffff",
    popover: "#ffffff",
    "code-bg": ground(0.015, 0.7),
    text: mix(strengthFor(tone, grounds, 5.6)),
    muted: mix(strengthFor(tone, grounds, TEXT)),
    accent,
    button: accentButton ? deepEnough(accentChroma, accentHue, "#ffffff", 4.8, 0.62) : oklchHex(0.24 + Math.min(0.06, 3 * tint), 2.2 * tint, hue),
    "on-button": "#ffffff",
    bubble: bubbleColor,
    "bubble-hover": accentBubble ? deepEnough(accentChroma, accentHue, "#ffffff", 6.8, 0.58) : oklchHex(bubbleLightness + 0.06, 2.4 * tint, hue),
    "on-bubble-muted": accentBubble ? "rgba(255, 255, 255, 0.86)" : "rgba(255, 255, 255, 0.62)",
  };
}

function darkShades({ hue, tint, accentHue, accentChroma, button, bubble, layers }: ThemeChoice): Shades {
  const ground = (above: number, chroma: number) => oklchHex(0.192 + above * layers, 1.2 * chroma * tint, hue);
  const tone = oklchHex(1 - 2.5 * tint, 1.6 * tint, hue);
  const page = oklchHex(0.165, 1.2 * tint, hue);
  const card = ground(0.031, 1.3);
  const tray = ground(0.04, 1.35);
  const popover = ground(0.052, 1.45);
  const grounds = [page, ground(0, 1), tray, popover];
  const colored = accentChroma > 0;
  const accentButton = colored && button === "accent";
  const accentBubble = colored && bubble === "accent";
  return {
    tone,
    page,
    panel: ground(0, 1),
    card,
    tray,
    "tray-hover": ground(0.07, 1.6),
    "composer-tray": ground(0.057, 1.5),
    "composer-card": card,
    raised: ground(0.101, 2),
    popover,
    "code-bg": card,
    text: mix(strengthFor(tone, grounds, 6.6)),
    muted: mix(strengthFor(tone, grounds, 5.1)),
    accent: colored ? oklchHex(0.8, 0.62 * accentChroma, accentHue) : oklchHex(0.967, 0.4 * tint, hue),
    button: accentButton ? oklchHex(0.84, 0.5 * accentChroma, accentHue) : oklchHex(0.95, 1.4 * tint, hue),
    "on-button": accentButton ? oklchHex(0.24, 0.4 * accentChroma, accentHue) : oklchHex(0.18, 1.2 * tint, hue),
    bubble: accentBubble ? oklchHex(0.38, 0.48 * accentChroma, accentHue) : oklchHex(0.287, 2.5 * tint, hue),
    "bubble-hover": accentBubble ? oklchHex(0.43, 0.48 * accentChroma, accentHue) : oklchHex(0.322, 2.5 * tint, hue),
    "on-bubble-muted": accentBubble ? "rgba(255, 255, 255, 0.7)" : "rgba(255, 255, 255, 0.62)",
  };
}

export const paletteOf = (choice: ThemeChoice): Palette => ({ light: lightShades(choice), dark: darkShades(choice) });
