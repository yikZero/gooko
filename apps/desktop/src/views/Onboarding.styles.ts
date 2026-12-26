import * as stylex from "@stylexjs/stylex";
import { colors, controlHeight, fontSize, layout, lineHeight, motion, radii, shadows, typography } from "@/theme/tokens.stylex";

const REDUCED_MOTION = "@media (prefers-reduced-motion: reduce)" as const;

const paneForward = stylex.keyframes({
  from: { opacity: 0, transform: "translateX(10px)" },
  to: { opacity: 1, transform: "translateX(0)" },
});

const paneBack = stylex.keyframes({
  from: { opacity: 0, transform: "translateX(-10px)" },
  to: { opacity: 1, transform: "translateX(0)" },
});

const noteIn = stylex.keyframes({ from: { opacity: 0 } });

export const styles = stylex.create({
  alert: {
    display: "flex",
    alignItems: "flex-start",
    gap: 8,
    paddingBlock: 10,
    paddingInline: 12,
    borderRadius: radii.md,
    backgroundColor: colors.chip,
    color: colors.ink,
    fontSize: fontSize.body,
    lineHeight: lineHeight.body,
    overflowWrap: "anywhere",
  },
  alertIcon: {
    flexShrink: 0,
    marginTop: 2,
    color: colors.warn,
  },
  choices: {
    display: "flex",
    flexDirection: "column",
    gap: 16,
  },
  otherWay: { display: "flex", flexWrap: "wrap", columnGap: 4, margin: 0, fontSize: fontSize.body, lineHeight: lineHeight.body, color: colors.muted },
  otherWayLink: {
    // Easier to hit than the word is tall, without moving it.
    position: "relative",
    "::after": { content: '""', position: "absolute", insetBlock: -8, insetInline: -6 },
    padding: 0,
    borderWidth: 0,
    borderRadius: radii.xs,
    backgroundColor: "transparent",
    fontSize: "inherit",
    lineHeight: "inherit",
    fontWeight: 500,
    color: colors.strong,
    textDecorationLine: { default: "none", ":hover": "underline" },
    textUnderlineOffset: "3px",
    opacity: { default: null, ":disabled": 0.5 },
  },
  choiceNote: {
    display: "inline-flex",
    alignItems: "center",
    gap: 2,
    margin: 0,
    fontSize: fontSize.body,
    lineHeight: lineHeight.body,
    color: colors.muted,
  },
  pane: {
    display: "flex",
    flexDirection: "column",
    gap: 20,
  },
  paneForward: {
    animationName: { default: paneForward, [REDUCED_MOTION]: "none" },
    animationDuration: motion.base,
    animationTimingFunction: layout.ease,
    animationFillMode: "both",
  },
  paneBack: {
    animationName: { default: paneBack, [REDUCED_MOTION]: "none" },
    animationDuration: motion.base,
    animationTimingFunction: layout.ease,
    animationFillMode: "both",
  },
  networkTip: {
    margin: 0,
    fontSize: fontSize.small,
    lineHeight: lineHeight.small,
    color: colors.muted,
  },
  statusPanel: {
    display: "flex",
    flexDirection: "column",
    gap: 24,
  },
  checking: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    paddingBlock: 12,
    paddingInline: 0,
    fontSize: fontSize.small,
    lineHeight: lineHeight.small,
    color: colors.muted,
  },
  statusRow: {
    display: "flex",
    alignItems: "center",
    gap: 8,
  },
  desc: {
    margin: 0,
    fontSize: fontSize.body,
    lineHeight: lineHeight.body,
    color: colors.text,
    textWrap: "pretty",
  },
  // What installing means: a word in ink and a sentence each, so it can be read at a glance or in full.
  // Quiet beside the button: the line is read first.
  noteLink: {
    color: { default: "inherit", ":hover": colors.ink },
    whiteSpace: "nowrap",
    textDecorationLine: "underline",
    textDecorationColor: colors.hint,
    textUnderlineOffset: 3,
  },
  // Under its button, closer than the panel's own gap.
  installNote: {
    margin: 0,
    marginTop: -8,
    fontSize: fontSize.small,
    lineHeight: lineHeight.small,
    color: colors.muted,
    textWrap: "balance",
    animationName: { default: noteIn, [REDUCED_MOTION]: "none" },
    animationDuration: motion.panel,
    animationTimingFunction: layout.ease,
  },
  mountNote: {
    display: "flex",
    alignItems: "flex-start",
    gap: 8,
    paddingBlock: 10,
    paddingInline: 12,
    borderRadius: radii.md,
    backgroundColor: colors.tray,
    boxShadow: shadows.hairline,
    fontSize: fontSize.body,
    lineHeight: lineHeight.body,
    color: colors.ink,
    overflowWrap: "anywhere",
  },
  mountNoteIcon: {
    flexShrink: 0,
    marginTop: 2,
    color: colors.warn,
  },
  banner: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    paddingTop: 8,
    paddingRight: 10,
    paddingBottom: 8,
    paddingLeft: 12,
    borderRadius: radii.md,
    backgroundColor: colors.accentSoft,
    boxShadow: shadows.hairlineInset,
    color: colors.accent,
    fontSize: fontSize.small,
    lineHeight: lineHeight.small,
  },
  infoBanner: {
    justifyContent: "flex-start",
  },
  // The host to check, a row each on the same ground as setup's other boxes.
  confirmBox: {
    margin: 0,
    display: "flex",
    flexDirection: "column",
    borderRadius: radii.lg,
    backgroundColor: colors.tray,
  },
  confirmRow: {
    display: "flex",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: 12,
    paddingBlock: 12,
    marginInline: 12,
  },
  confirmRowRule: {
    borderTopWidth: "0.5px",
    borderTopStyle: "solid",
    borderTopColor: colors.line,
  },
  confirmLabel: {
    flexShrink: 0,
    fontSize: fontSize.body,
    lineHeight: lineHeight.body,
    color: colors.text,
    whiteSpace: "nowrap",
  },
  confirmValue: {
    margin: 0,
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-end",
    gap: 4,
    minWidth: 0,
    textAlign: "end",
  },
  confirmCode: {
    fontSize: fontSize.body,
    lineHeight: lineHeight.body,
    color: colors.strong,
    overflowWrap: "anywhere",
  },
  urlTried: {
    display: "inline-flex",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 6,
    minWidth: 0,
  },
  urlWhy: {
    fontSize: fontSize.small,
    lineHeight: lineHeight.small,
    color: colors.ink,
  },
  // The main action first, then the others beside it as text; they wrap in a language that needs the room.
  actions: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 },
  // First-run setup has one thing to press a page: its buttons are the largest, as high as its fields.
  cta: { height: controlHeight.lg, minWidth: 88, paddingInlineStart: 16, paddingInlineEnd: 16 },
  // The way out of a step, not one of its answers.
  leave: { minWidth: 0, color: colors.muted },
  // Where the code is: a quiet disclosure under the form (the chevron trails).
  remoteGuide: {
    display: "flex",
    flexDirection: "column",
    fontSize: fontSize.body,
    lineHeight: lineHeight.body,
    color: colors.muted,
  },
  remoteToggle: { alignSelf: "flex-start" },
  fold: {
    // It hangs from its column, over the ground that drags the window: what it holds is pressed, not dragged.
    WebkitAppRegion: "no-drag",
  },
  remoteGuideRows: {
    display: "grid",
    gridTemplateColumns: "auto minmax(0, 1fr)",
    columnGap: 16,
    rowGap: 8,
    margin: 0,
    paddingTop: 10,
  },
  // Broken between the menus, not within a name.
  remoteGuideWhere: { margin: 0, color: colors.ink, wordBreak: "keep-all" },
  remoteGuideLinks: { display: "flex", flexWrap: "wrap", columnGap: 12, rowGap: 4 },
  remoteGuideCode: {
    paddingBlock: 2,
    paddingInline: 4,
    borderRadius: radii.xs,
    backgroundColor: colors.chip,
    color: colors.ink,
    fontFamily: typography.mono,
    fontSize: fontSize.code,
    lineHeight: lineHeight.code,
  },
});
