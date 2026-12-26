// Visual theme picker (Settings → General → Appearance): three compact 16:10 miniature Gooko window cards (System,
// Light, Dark), in the colors of the chosen theme, built on Base UI's RadioGroup so keyboard arrows and radio semantics match native macOS preferences.

import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import * as stylex from "@stylexjs/stylex";
import { sx } from "@/components/ui/sx";
import { colors, layout, motion, radii } from "@/theme/tokens.stylex";
import { useT } from "../../i18n.ts";
import { themeOf } from "../../theme/themes.ts";
import { type ThemeMode, useThemeId } from "../../theme.ts";

export interface ThemePickerProps {
  readonly value: ThemeMode;
  readonly onChange: (mode: ThemeMode) => void;
  readonly labelledBy?: string;
}

/** Miniature Gooko window schematic: sidebar + dialogue bubbles + composer bar in either palette. */
function MiniWindow({ tone }: { readonly tone: "light" | "dark" }) {
  const sample = themeOf(useThemeId()).sample[tone];
  const faint = (percent: number) => `color-mix(in srgb, ${sample.tone} ${percent}%, transparent)`;
  const dark = tone === "dark";
  return (
    <span
      aria-hidden="true"
      {...stylex.props(styles.mini, styles.shades(sample.page, sample.panel, sample.bubble, faint(dark ? 10 : 8), faint(dark ? 20 : 14)))}
    >
      <span {...stylex.props(styles.miniSidebar)}>
        <span {...stylex.props(styles.miniDots)}>
          <span {...stylex.props(styles.miniDot, styles.miniBar)} />
          <span {...stylex.props(styles.miniDot, styles.miniBar)} />
          <span {...stylex.props(styles.miniDot, styles.miniBar)} />
        </span>
        <span {...stylex.props(styles.miniNavActive, styles.miniBar)} />
        <span {...stylex.props(styles.miniNavLine, styles.miniBarMuted)} />
        <span {...stylex.props(styles.miniNavLineShort, styles.miniBarMuted)} />
      </span>
      <span {...stylex.props(styles.miniMain)}>
        <span {...stylex.props(styles.miniUserBubble)} />
        <span {...stylex.props(styles.miniReplyGroup)}>
          <span {...stylex.props(styles.miniReplyLong, styles.miniBar)} />
          <span {...stylex.props(styles.miniReplyShort, styles.miniBarMuted)} />
        </span>
        <span {...stylex.props(styles.miniComposer)} />
      </span>
    </span>
  );
}

/** Split-surface preview for System mode: clipped Light on left, Dark on right (no white backing under dark corners). */
function SystemPreview() {
  return (
    <span aria-hidden="true" {...stylex.props(styles.splitWrap)}>
      <span {...stylex.props(styles.splitLayer, styles.splitLeft)}>
        <MiniWindow tone="light" />
      </span>
      <span {...stylex.props(styles.splitLayer, styles.splitRight)}>
        <MiniWindow tone="dark" />
      </span>
    </span>
  );
}

export function ThemePicker({ value, onChange, labelledBy }: ThemePickerProps) {
  const t = useT();
  const options: readonly { readonly value: ThemeMode; readonly label: string }[] = [
    { value: "system", label: t("settings.themeSystem") },
    { value: "light", label: t("settings.themeLight") },
    { value: "dark", label: t("settings.themeDark") },
  ];

  return (
    <RadioGroup
      value={value}
      onValueChange={(next) => onChange(next as ThemeMode)}
      aria-labelledby={labelledBy}
      aria-label={labelledBy ? undefined : t("settings.themeMode")}
      className={sx(styles.grid)}
    >
      {options.map((opt) => (
        <Radio.Root
          key={opt.value}
          value={opt.value}
          className={sx(stylex.defaultMarker(), styles.card)}
          render={(props, state) => (
            <span {...props}>
              <span aria-hidden="true" {...stylex.props(styles.frame, state.checked && styles.frameChecked)}>
                <span {...stylex.props(styles.canvas)}>
                  {opt.value === "system" ? <SystemPreview /> : <MiniWindow tone={opt.value} />}
                  <span {...stylex.props(styles.canvasEdge)} />
                </span>
              </span>
              <span {...stylex.props(styles.caption, state.checked && styles.captionChecked)}>{opt.label}</span>
            </span>
          )}
        />
      ))}
    </RadioGroup>
  );
}

const MOBILE = "@media (max-width: 900px)" as const;
const REDUCED_MOTION = "@media (prefers-reduced-motion: reduce)" as const;

const styles = stylex.create({
  grid: {
    display: "grid",
    gridTemplateColumns: { default: "repeat(3, 100px)", [MOBILE]: "repeat(3, minmax(0, 1fr))" },
    gap: 8,
    flexShrink: 0,
    width: { default: "auto", [MOBILE]: "100%" },
  },
  card: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 5,
    minWidth: 0,
    padding: 0,
    margin: 0,
    borderWidth: 0,
    backgroundColor: "transparent",
    textAlign: "center",
    color: colors.text,
    outline: { default: "none", ":focus-visible": `2px solid ${colors.focus}` },
    outlineOffset: 3,
    borderRadius: radii.md,
    userSelect: "none",
  },
  // Concentric outer selection ring separated by a 2px gap so dark/split corners never show a border anti-alias fringe.
  frame: {
    display: "block",
    width: "100%",
    height: 64,
    padding: 2,
    borderRadius: radii.md,
    borderWidth: "1.5px",
    borderStyle: "solid",
    borderColor: {
      default: "transparent",
      [stylex.when.ancestor(":hover")]: colors.lineStrong,
    },
    transform: {
      default: null,
      [stylex.when.ancestor(":active")]: "scale(0.96)",
      [REDUCED_MOTION]: "none",
    },
    transitionProperty: "border-color, transform",
    transitionDuration: "140ms, 160ms",
    transitionTimingFunction: `ease, ${layout.ease}`,
  },
  frameChecked: {
    borderColor: {
      default: colors.ink,
      [stylex.when.ancestor(":hover")]: colors.ink,
    },
  },
  canvas: {
    position: "relative",
    display: "block",
    width: "100%",
    height: "100%",
    // Concentric inner radius: 10px outer - 1.5px border - 2px padding = 6.5px.
    borderRadius: 6.5,
    overflow: "hidden",
  },
  canvasEdge: {
    position: "absolute",
    inset: 0,
    borderRadius: "inherit",
    boxShadow: `inset 0 0 0 0.5px ${colors.lineStrong}`,
    pointerEvents: "none",
  },
  shades: (page: string, panel: string, bubble: string, line: string, bar: string) => ({
    "--gooko-mini-page": page,
    "--gooko-mini-panel": panel,
    "--gooko-mini-bubble": bubble,
    "--gooko-mini-line": line,
    "--gooko-mini-bar": bar,
  }),
  mini: {
    backgroundColor: "var(--gooko-mini-panel)",
    display: "flex",
    width: "100%",
    height: "100%",
  },
  miniSidebar: {
    backgroundColor: "var(--gooko-mini-page)",
    borderRightColor: "var(--gooko-mini-line)",
    width: "30%",
    height: "100%",
    overflow: "hidden",
    paddingTop: 6,
    paddingInline: 5,
    display: "flex",
    flexDirection: "column",
    gap: 4,
    borderRightWidth: "0.5px",
    borderRightStyle: "solid",
  },
  miniDots: {
    display: "flex",
    alignItems: "center",
    gap: 2,
    marginBottom: 1,
    flexShrink: 0,
  },
  miniDot: {
    width: 2.5,
    height: 2.5,
    borderRadius: "50%",
    flexShrink: 0,
  },
  miniNavActive: {
    height: 3.5,
    width: "84%",
    borderRadius: 1.5,
    flexShrink: 0,
  },
  miniNavLine: {
    height: 3,
    width: "68%",
    borderRadius: 1.5,
    flexShrink: 0,
  },
  miniNavLineShort: {
    height: 3,
    width: "50%",
    borderRadius: 1.5,
    flexShrink: 0,
  },
  miniMain: {
    flex: 1,
    minWidth: 0,
    overflow: "hidden",
    paddingTop: 7,
    paddingBottom: 5,
    paddingInline: 6,
    display: "flex",
    flexDirection: "column",
    justifyContent: "space-between",
    gap: 4,
  },
  miniUserBubble: {
    backgroundColor: "var(--gooko-mini-bubble)",
    alignSelf: "flex-end",
    width: "46%",
    height: 7,
    borderRadius: 3,
    flexShrink: 0,
  },
  miniReplyGroup: {
    display: "flex",
    flexDirection: "column",
    gap: 3,
    flexShrink: 0,
  },
  miniReplyLong: {
    width: "78%",
    height: 3,
    borderRadius: 1.5,
  },
  miniReplyShort: {
    width: "54%",
    height: 3,
    borderRadius: 1.5,
  },
  miniComposer: {
    backgroundColor: "var(--gooko-mini-page)",
    borderColor: "var(--gooko-mini-line)",
    height: 9,
    width: "100%",
    borderRadius: 3,
    borderWidth: "0.5px",
    borderStyle: "solid",
    flexShrink: 0,
  },
  miniBar: { backgroundColor: "var(--gooko-mini-bar)" },
  miniBarMuted: { backgroundColor: "var(--gooko-mini-line)" },
  splitWrap: {
    position: "relative",
    display: "block",
    width: "100%",
    height: "100%",
  },
  splitLayer: {
    position: "absolute",
    inset: 0,
  },
  // Clip the light layer just past center so white never paints behind the dark right corners.
  splitLeft: {
    clipPath: "inset(0 49% 0 0)",
  },
  splitRight: {
    clipPath: "inset(0 0 0 50%)",
  },
  caption: {
    maxWidth: "100%",
    overflow: "hidden",
    whiteSpace: "nowrap",
    textOverflow: "ellipsis",
    fontSize: 12,
    lineHeight: "16px",
    fontWeight: 500,
    color: {
      default: colors.muted,
      [stylex.when.ancestor(":hover")]: colors.text,
    },
    transitionProperty: "color",
    transitionDuration: motion.fast,
    transitionTimingFunction: layout.ease,
  },
  captionChecked: {
    color: {
      default: colors.strong,
      [stylex.when.ancestor(":hover")]: colors.strong,
    },
  },
});
