// Themes to try on the design system's page (design-system.html), not in the app yet. They show how little one has to
// say: the tone, the grounds, the accent, the button and the bubble; every other color follows (styles/tokens.css).

export interface TrialTheme {
  readonly name: string;
  /** Without the `--gooko-` prefix. */
  readonly values: Readonly<Record<string, string>>;
}

const theme = (name: string, values: Readonly<Record<string, readonly [light: string, dark: string]>>): TrialTheme => ({
  name,
  values: Object.fromEntries(Object.entries(values).map(([key, [light, dark]]) => [key, `light-dark(${light}, ${dark})`])),
});

export const TRIAL_THEMES: readonly TrialTheme[] = [
  { name: "Ink", values: {} },
  theme("Paper", {
    tone: ["#2b1d0e", "#fff3e0"],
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
];
