// A theme worked out from a few choices. Every theme has the same steps of lightness from ground to ground, in OKLCH,
// where equal steps look equal; its hue only tints them. As in Radix Colors and Tailwind, a ground holds very little of
// it (0.002 to 0.01) and a dark one about twice as much, which looks the same. What is read gets as much strength as its
// contrast needs.
import { assistantTint, oklchHex } from "../../../../src/shared/assistant-color.ts";

export interface ThemeChoice {
  /** The hue of the grays, and how much of it (OKLCH chroma of the page in light): 0.002 is not seen, 0.01 is. */
  readonly hue: number;
  /** The hue of the dark grays when it is another: a dark yellow looks olive. */
  readonly darkHue?: number;
  readonly tint: number;
  readonly accentHue: number;
  /** 0: the accent is ink. */
  readonly accentChroma: number;
  /** The button and the person's bubble, in Gooko's own chat too, take the accent's hue; otherwise they are ink, and Gooko's navy stays. */
  readonly colored: boolean;
  /** Behind what is read, in light. */
  readonly panel: "white" | "tinted";
}

export type Shades = Readonly<Record<string, string>>;
interface Palette {
  readonly light: Shades;
  readonly dark: Shades;
}

const byte = (hex: string, at: number) => Number.parseInt(hex.slice(at, at + 2), 16);
const channels = (hex: string) => [byte(hex, 1), byte(hex, 3), byte(hex, 5)] as const;

function luminance(rgb: readonly number[]): number {
  const [r = 0, g = 0, b = 0] = rgb.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast; `strength` is the first color's opacity over the second. */
function contrastOf(color: string, ground: string, strength = 1): number {
  const under = channels(ground);
  const seen = channels(color).map((v, i) => v * strength + under[i]! * (1 - strength));
  const [a, b] = [luminance(seen), luminance(under)].sort((x, y) => y - x);
  return (a! + 0.05) / (b! + 0.05);
}

/** How well words read on a ground by APCA (Lc, 0 to 106): WCAG's number is too kind to gray words on black. */
function lightnessContrast(color: string, ground: string, strength: number): number {
  const seen = (rgb: readonly number[]) => {
    const [r = 0, g = 0, b = 0] = rgb.map((v) => (v / 255) ** 2.4);
    const y = 0.2126729 * r + 0.7151522 * g + 0.072175 * b;
    return y > 0.022 ? y : y + (0.022 - y) ** 1.414;
  };
  const under = channels(ground);
  const words = seen(channels(color).map((v, i) => v * strength + under[i]! * (1 - strength)));
  const behind = seen(under);
  const lc = behind > words ? behind ** 0.56 - words ** 0.57 : words ** 0.62 - behind ** 0.65;
  return Math.max(0, lc * 114 - 2.7);
}

/** The least strength, in whole percent, at which the tone reads well enough on every ground by both measures. */
function strengthFor(tone: string, grounds: readonly string[], least: number, leastLc: number): number {
  for (let percent = 40; percent < 100; percent += 1) {
    const strength = percent / 100;
    if (grounds.every((ground) => contrastOf(tone, ground, strength) >= least && lightnessContrast(tone, ground, strength) >= leastLc)) return percent;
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

/** Words and buttons of a tinted theme hold more of its hue than its grounds do, a nearly gray one's hardly any. */
const deepChroma = (tint: number) => tint * Math.min(7, 2 + 500 * tint);

function lightShades({ hue, tint, accentHue, accentChroma, colored, panel }: ThemeChoice): Shades {
  const ground = (lightness: number, chroma: number) => oklchHex(lightness, chroma * tint, hue);
  const tone = oklchHex(0.14 + 8 * (tint - 0.002), deepChroma(tint), hue);
  const page = ground(0.979, 1);
  const tray = ground(0.967, 1.5);
  const inner = panel === "white" ? "#ffffff" : ground(0.993, 0.5);
  const grounds = [page, inner, tray];
  const own = assistantTint(accentHue).light;
  return {
    tone,
    page,
    panel: inner,
    card: "#ffffff",
    tray,
    "tray-hover": ground(0.946, 2.2),
    "composer-tray": tray,
    "composer-card": "#ffffff",
    raised: "#ffffff",
    popover: "#ffffff",
    "code-bg": ground(0.985, 0.7),
    text: mix(strengthFor(tone, grounds, 5.7, 62)),
    muted: mix(strengthFor(tone, grounds, 4.8, 50)),
    accent: accentChroma > 0 ? deepEnough(accentChroma, accentHue, tray, 4.6, 0.62) : oklchHex(0.27, deepChroma(tint), hue),
    button: colored ? deepEnough(accentChroma, accentHue, "#ffffff", 4.8, 0.62) : oklchHex(0.27, deepChroma(tint), hue),
    "on-button": "#ffffff",
    bubble: colored ? own.bubble : oklchHex(0.24, deepChroma(tint), hue),
    "bubble-hover": colored ? own.bubbleHover : oklchHex(0.3, deepChroma(tint), hue),
    ...(colored ? { "bubble-main": own.bubble, "bubble-main-hover": own.bubbleHover, "bubble-main-edge": "transparent" } : {}),
    "on-bubble-muted": "rgba(255, 255, 255, 0.74)",
  };
}

function darkShades({ hue: lightHue, darkHue: hue = lightHue, tint, accentHue, accentChroma, colored }: ThemeChoice): Shades {
  const ground = (lightness: number, chroma: number) => oklchHex(lightness, chroma * tint, hue);
  const tone = oklchHex(1 - 4 * tint, 3 * tint, hue);
  const page = ground(0.165, 2);
  const panel = ground(0.192, 2);
  const card = ground(0.223, 2.8);
  const tray = ground(0.232, 2.8);
  const popover = ground(0.244, 3);
  const grounds = [page, panel, tray, popover];
  const own = assistantTint(accentHue).dark;
  return {
    tone,
    page,
    panel,
    card,
    tray,
    "tray-hover": ground(0.262, 3.5),
    "composer-tray": ground(0.249, 3.2),
    "composer-card": ground(0.226, 2.6),
    raised: ground(0.293, 4.2),
    popover,
    "code-bg": ground(0.226, 2.6),
    text: mix(strengthFor(tone, grounds, 5.7, 62)),
    muted: mix(strengthFor(tone, grounds, 4.8, 50)),
    accent: accentChroma > 0 ? oklchHex(0.8, 0.62 * accentChroma, accentHue) : tone,
    button: colored ? oklchHex(0.84, 0.5 * accentChroma, accentHue) : oklchHex(0.95, 3 * tint, hue),
    "on-button": colored ? oklchHex(0.24, 0.4 * accentChroma, accentHue) : oklchHex(0.18, 2 * tint, hue),
    bubble: colored ? own.bubble : oklchHex(0.3, 5 * tint, hue),
    "bubble-hover": colored ? own.bubbleHover : oklchHex(0.335, 5 * tint, hue),
    ...(colored ? { "bubble-main": own.bubble, "bubble-main-hover": own.bubbleHover, "bubble-main-edge": "rgba(255, 255, 255, 0.08)" } : {}),
    "on-bubble-muted": "rgba(255, 255, 255, 0.7)",
  };
}

export const paletteOf = (choice: ThemeChoice): Palette => ({ light: lightShades(choice), dark: darkShades(choice) });
