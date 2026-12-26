import * as stylex from "@stylexjs/stylex";
import type { ComponentType } from "react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { bubbleColors, colors, controlHeight, fontSize, layout, lineHeight, mainBubble, motion, radii, shadows, typography } from "@/theme/tokens.stylex";

export interface Section {
  readonly title: string;
  readonly note: string;
  readonly Body: ComponentType;
}

type ColorName = keyof typeof colors;

const ROLES: readonly { readonly role: string; readonly says: string; readonly names: readonly ColorName[] }[] = [
  {
    role: "Grounds",
    says: "What things lie on. A theme sets them.",
    names: ["page", "panel", "card", "tray", "trayHover", "raised", "popover", "composerTray", "composerCard", "codeBg"],
  },
  {
    role: "Text",
    says: "The tone at some strength. Hint and faint are for icons, never for words.",
    names: ["strong", "ink", "text", "muted", "hint", "faint"],
  },
  {
    role: "Lines and washes",
    says: "The tone again, so faint that the ground shows.",
    names: ["line", "lineStrong", "hover", "select", "wash", "chip", "chipHover", "skeleton", "switchOff"],
  },
  {
    role: "Action and accent",
    says: "The one thing to press, and what shows progress or a choice. A theme sets them.",
    names: ["button", "onButton", "accent", "accentSoft", "focus"],
  },
  {
    role: "Status",
    says: "Each says one thing, in every theme.",
    names: ["link", "ok", "okSoft", "warn", "warnSoft", "danger", "dangerSoft", "merged", "dotNew", "dotWait"],
  },
  { role: "Fixed", says: "The same in light, in dark and in every theme.", names: ["qrPaper", "qrInk", "brandPaper", "brandInk", "knob"] },
];

function Colors() {
  return (
    <div {...stylex.props(styles.stack)}>
      {ROLES.map(({ role, says, names }) => (
        <div key={role}>
          <h3 {...stylex.props(styles.group)}>{role}</h3>
          <p {...stylex.props(styles.says)}>{says}</p>
          <ul {...stylex.props(styles.swatches)}>
            {names.map((name) => (
              <li key={name} {...stylex.props(styles.swatch)}>
                <span {...stylex.props(styles.color)} style={{ backgroundColor: colors[name] }} />
                <span {...stylex.props(styles.token)}>{name}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
      <div>
        <h3 {...stylex.props(styles.group)}>Bubbles</h3>
        <p {...stylex.props(styles.says)}>What the person wrote: in a task, and in Gooko’s own chat. An assistant’s chat takes its avatar’s hue.</p>
        <div {...stylex.props(styles.row)}>
          <span {...stylex.props(styles.bubble)}>Ship it on Friday 周五上线</span>
          <span {...stylex.props(mainBubble, styles.bubble)}>Ship it on Friday 周五上线</span>
        </div>
      </div>
    </div>
  );
}

const TEXT_ROLES = [
  { role: "caption", use: "Counts, keycaps, tags" },
  { role: "small", use: "What stands second: descriptions, times, paths" },
  { role: "code", use: "Code and logs, in the mono face" },
  { role: "body", use: "The app’s text: names, rows, fields, buttons" },
  { role: "title", use: "The title of a dialog or a section" },
  { role: "input", use: "What the person writes: the composer, a bubble" },
  { role: "message", use: "Gooko’s reply" },
  { role: "heading", use: "A heading in a document" },
  { role: "page", use: "The title of a page" },
] as const;

function Text() {
  return (
    <ul {...stylex.props(styles.lines)}>
      {TEXT_ROLES.map(({ role, use }) => (
        <li key={role} {...stylex.props(styles.line)}>
          <span {...stylex.props(styles.label)}>{role}</span>
          <span {...stylex.props(styles.figure)}>
            {Number.parseInt(fontSize[role], 10)} / {role === "message" ? 24 : Number.parseInt(lineHeight[role], 10)}
          </span>
          <span
            {...stylex.props(styles.sample, role === "code" && styles.mono, role === "page" && styles.heavy)}
            style={{ fontSize: fontSize[role], lineHeight: lineHeight[role] }}
          >
            {use} 正文与标题
          </span>
        </li>
      ))}
    </ul>
  );
}

/** The guard holds the same list (scripts/guard.mjs, SPACING_STEPS). */
const SPACES = [
  [2, "Within a pair: a title and its second line"],
  [4, "An icon and its label in a chip; the rows of a menu"],
  [6, "An icon and its label in a button or a row"],
  [8, "Controls in a row; a heading and its card"],
  [10, "Above and below the words of a row in a card"],
  [12, "The sides of a row, a field or a card of text"],
  [16, "Tabs and what they switch; around a panel"],
  [20, "The sides of a dialog"],
  [24, "Between sections"],
  [32, "The end of a page"],
] as const;

function Spacing() {
  return (
    <ul {...stylex.props(styles.lines)}>
      {SPACES.map(([step, use]) => (
        <li key={step} {...stylex.props(styles.line)}>
          <span {...stylex.props(styles.figure)}>{step}</span>
          <span {...stylex.props(styles.barTrack)}>
            <span {...stylex.props(styles.spaceBar)} style={{ width: step }} />
          </span>
          <span {...stylex.props(styles.use)}>{use}</span>
        </li>
      ))}
    </ul>
  );
}

const RADIUS_USES = {
  xs: "Small marks, icon buttons in a row",
  sm: "Chips, rows, what is inside a card",
  md: "Cards and panels",
  lg: "Popovers, dialogs",
  xl: "The composer",
  pill: "Capsules",
} as const;

function Corners() {
  return (
    <ul {...stylex.props(styles.tiles)}>
      {(["xs", "sm", "md", "lg", "xl", "pill"] as const).map((name) => (
        <li key={name} {...stylex.props(styles.tile)}>
          <span {...stylex.props(styles.corner)} style={{ borderRadius: radii[name] }} />
          <span {...stylex.props(styles.token)}>
            {name} {name === "pill" ? "" : Number.parseInt(radii[name], 10)}
          </span>
          <span {...stylex.props(styles.says)}>{RADIUS_USES[name]}</span>
        </li>
      ))}
    </ul>
  );
}

const EDGES = ["hairline", "hairlineStrong", "hairlineInset", "hairlineInsetStrong", "card", "control", "pop", "modal"] as const;

function Edges() {
  return (
    <ul {...stylex.props(styles.tiles)}>
      {EDGES.map((name) => (
        <li key={name} {...stylex.props(styles.tile)}>
          <span {...stylex.props(styles.edge)} style={{ boxShadow: shadows[name] }} />
          <span {...stylex.props(styles.token)}>{name}</span>
        </li>
      ))}
    </ul>
  );
}

const DURATIONS = ["fast", "base", "panel", "slow"] as const;

function Motion() {
  const [away, setAway] = useState(false);
  return (
    <div {...stylex.props(styles.stack)}>
      <div>
        <Button variant="secondary" onClick={() => setAway((was) => !was)}>
          Play
        </Button>
      </div>
      <ul {...stylex.props(styles.lines)}>
        {DURATIONS.map((name) => (
          <li key={name} {...stylex.props(styles.line)}>
            <span {...stylex.props(styles.label)}>{name}</span>
            <span {...stylex.props(styles.figure)}>{motion[name]}</span>
            <span {...stylex.props(styles.lane)}>
              <span {...stylex.props(styles.runner, away && styles.runnerAway)} style={{ transitionDuration: motion[name] }} />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export const FOUNDATION_SECTIONS: readonly Section[] = [
  { title: "Colors", note: "Named for what they do. A component never writes a color of its own.", Body: Colors },
  { title: "Text", note: "A size and its line go together. Weights are 400, 500 for a name or a title, 600 for the title of a page.", Body: Text },
  { title: "Spacing", note: "Ten steps for padding, margin and gap. The guard refuses other numbers.", Body: Spacing },
  {
    title: "Corners",
    note: "What is inside is never rounder than what is around it. Controls round by their size: 6, menus 12 with 8 on their rows.",
    Body: Corners,
  },
  { title: "Edges and shadows", note: "A card has a hairline and no drop; what floats has one soft drop.", Body: Edges },
  { title: "Motion", note: "Fast for what is done often, base and panel for what opens, slow for what crosses the window.", Body: Motion },
];

const styles = stylex.create({
  stack: { display: "grid", gap: 24 },
  group: { margin: 0, fontSize: fontSize.title, lineHeight: lineHeight.title, fontWeight: 500, color: colors.strong },
  says: { margin: 0, fontSize: fontSize.small, lineHeight: lineHeight.small, color: colors.muted },
  swatches: { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(112px, 1fr))", gap: 12, margin: 0, marginTop: 12, padding: 0, listStyle: "none" },
  swatch: { display: "grid", gap: 4, minWidth: 0 },
  color: { height: 40, borderRadius: radii.sm, boxShadow: shadows.hairlineInsetStrong },
  token: { fontFamily: typography.mono, fontSize: fontSize.caption, lineHeight: lineHeight.caption, color: colors.text, overflowWrap: "anywhere" },
  row: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: 12, marginTop: 12 },
  bubble: {
    paddingBlock: 8,
    paddingInline: 16,
    borderRadius: radii.xl,
    backgroundColor: bubbleColors.bg,
    boxShadow: `inset 0 0 0 0.5px ${bubbleColors.border}`,
    fontSize: fontSize.input,
    lineHeight: lineHeight.input,
    color: bubbleColors.ink,
  },
  lines: { display: "grid", margin: 0, padding: 0, listStyle: "none" },
  line: {
    display: "flex",
    alignItems: "center",
    gap: 16,
    minHeight: 40,
    borderTopWidth: { default: 0.5, ":first-child": 0 },
    borderTopStyle: "solid",
    borderTopColor: colors.line,
  },
  label: { flexShrink: 0, width: 80, fontSize: fontSize.body, lineHeight: lineHeight.body, fontWeight: 500, color: colors.strong },
  figure: { flexShrink: 0, width: 64, fontSize: fontSize.small, lineHeight: lineHeight.small, fontVariantNumeric: "tabular-nums", color: colors.muted },
  sample: { minWidth: 0, color: colors.ink },
  mono: { fontFamily: typography.mono },
  heavy: { fontWeight: 600 },
  barTrack: { flexShrink: 0, width: 48 },
  spaceBar: { display: "block", height: 16, backgroundColor: colors.accent },
  use: { fontSize: fontSize.body, lineHeight: lineHeight.body, color: colors.text },
  tiles: { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(144px, 1fr))", gap: 24, margin: 0, padding: 0, listStyle: "none" },
  tile: { display: "grid", alignContent: "start", gap: 4 },
  corner: { height: 56, marginBottom: 4, backgroundColor: colors.tray, boxShadow: shadows.hairlineInsetStrong },
  edge: { height: 56, marginBottom: 4, borderRadius: radii.md, backgroundColor: colors.card },
  lane: { position: "relative", flex: 1, height: controlHeight.sm },
  runner: {
    position: "absolute",
    insetBlock: 4,
    insetInlineStart: 0,
    width: "100%",
    transitionProperty: "transform",
    transitionTimingFunction: layout.ease,
    "::before": { content: '""', display: "block", width: 16, height: 16, borderRadius: radii.xs, backgroundColor: colors.accent },
  },
  runnerAway: { transform: "translateX(calc(100% - 16px))" },
});
