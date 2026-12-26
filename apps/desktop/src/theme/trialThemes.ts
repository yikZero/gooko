// Themes to try on the design system's page (design-system.html), not in the app yet. They show how little one has to
// say: the tone, the grounds, the accent, the button and the bubble; every other color follows (styles/tokens.css).

export interface TrialTheme {
  readonly name: string;
  /** Without the `--gooko-` prefix. */
  readonly values: Readonly<Record<string, string>>;
}

const strength = (percent: number) => `color-mix(in srgb, var(--gooko-tone) ${percent}%, transparent)`;

/** A colored tone is lighter than black at the same strength: words that stand second need more of it (4.5:1). */
const words = (text: number, muted: number) => ({
  text: [strength(text), strength(62)] as const,
  muted: [strength(muted), strength(54)] as const,
});

const theme = (name: string, values: Readonly<Record<string, readonly [light: string, dark: string]>>): TrialTheme => ({
  name,
  values: Object.fromEntries(Object.entries(values).map(([key, [light, dark]]) => [key, `light-dark(${light}, ${dark})`])),
});

export const TRIAL_THEMES: readonly TrialTheme[] = [
  { name: "Ink", values: {} },
  theme("Paper", {
    tone: ["#2b1d0e", "#fff3e0"],
    ...words(70, 65),
    page: ["#f6f1e8", "#14110d"],
    panel: ["#fffdf8", "#1a1713"],
    card: ["#fffefb", "#221e19"],
    tray: ["#f5efe4", "#25211b"],
    "tray-hover": ["#eee6d8", "#2d2821"],
    "composer-tray": ["#f5efe4", "#29241e"],
    "composer-card": ["#fffefb", "#221e19"],
    raised: ["#fffefb", "#37312a"],
    popover: ["#fffefb", "#28231d"],
    "code-bg": ["#fbf7ef", "#221e19"],
    accent: ["#b0532a", "#f0a37c"],
    button: ["#3a2917", "#f3e7d5"],
    "on-button": ["#fffaf2", "#1a1713"],
    bubble: ["#3a2917", "#3a3128"],
    "bubble-hover": ["#4a3722", "#453a30"],
  }),
  theme("Slate", {
    tone: ["#0b1a2e", "#eaf2ff"],
    ...words(66, 61),
    page: ["#f1f4f9", "#0b0f15"],
    panel: ["#fcfdff", "#11161e"],
    card: ["#ffffff", "#181f29"],
    tray: ["#eff3f9", "#1a212c"],
    "tray-hover": ["#e5ebf4", "#212a37"],
    "composer-tray": ["#eff3f9", "#1e2632"],
    "composer-card": ["#ffffff", "#181f29"],
    raised: ["#ffffff", "#2a3443"],
    popover: ["#ffffff", "#1d2530"],
    "code-bg": ["#f8fafd", "#181f29"],
    accent: ["#2f5fd0", "#8fb4ff"],
    button: ["#1c3f94", "#dce8ff"],
    "on-button": ["#ffffff", "#0d1728"],
    bubble: ["#1c3f94", "#25364f"],
    "bubble-hover": ["#254da9", "#2e425f"],
  }),
  theme("Sakura", {
    tone: ["#3d0a22", "#ffe8f1"],
    ...words(70, 62),
    page: ["#fdeff5", "#150c11"],
    panel: ["#fffafc", "#1c1217"],
    card: ["#ffffff", "#25181f"],
    tray: ["#fcedf3", "#281a21"],
    "tray-hover": ["#f9e0ea", "#32212a"],
    "composer-tray": ["#fcedf3", "#2c1d25"],
    "composer-card": ["#ffffff", "#25181f"],
    raised: ["#ffffff", "#432c38"],
    popover: ["#ffffff", "#2b1c24"],
    "code-bg": ["#fff6fa", "#25181f"],
    accent: ["#c9266a", "#ff9ec4"],
    button: ["#cf2a6e", "#ffb0cf"],
    "on-button": ["#ffffff", "#3d0a22"],
    bubble: ["#b8235f", "#6b2a48"],
    "bubble-hover": ["#a81d55", "#7b3354"],
    "on-bubble-muted": ["rgba(255, 255, 255, 0.86)", "rgba(255, 255, 255, 0.7)"],
  }),
];
