import * as stylex from "@stylexjs/stylex";
import { colors, layout, motion, radii, shadows } from "@/theme/tokens.stylex";

const REDUCED_MOTION = "@media (prefers-reduced-motion: reduce)" as const;

const fileIn = stylex.keyframes({
  from: { opacity: 0, transform: "translateX(12px)" },
});

export const panelStyles = stylex.create({
  panel: { position: "relative" },
  whole: { display: "flex", flexDirection: "column", height: "100%" },
  behind: { visibility: "hidden" },
  scroll: { flex: 1, minHeight: 0 },
  inner: { paddingTop: 14, paddingBottom: 32, paddingInline: 16 },
  groups: { display: "flex", flexDirection: "column", gap: 24 },
  empty: { paddingBlock: 48 },
  quiet: { margin: 0, color: colors.muted, lineHeight: "20px" },

  head: { display: "flex", flexShrink: 0, alignItems: "flex-start", gap: 8, paddingTop: 14, paddingInline: 16 },
  headActions: { display: "flex", flexShrink: 0, gap: 2, marginInlineStart: "auto", marginInlineEnd: -6 },
  identity: { display: "flex", flex: 1, alignItems: "flex-start", gap: 12, minWidth: 0 },
  names: { display: "grid", flex: 1, alignContent: "center", gap: 2, minWidth: 0, minHeight: 48 },
  // Reads as text; the wash says it can be changed. Its words stay in line with what is around it.
  inlineField: {
    display: "block",
    width: "calc(100% + 12px)",
    margin: 0,
    marginInline: -6,
    paddingBlock: 2,
    paddingInline: 6,
    borderWidth: 0,
    borderRadius: radii.sm,
    backgroundColor: { default: "transparent", ":hover": colors.hover, ":focus": colors.hover },
    fontFamily: "inherit",
    outline: "none",
    resize: "none",
    overflow: "hidden",
    fieldSizing: "content",
    transitionProperty: "background-color",
    transitionDuration: "120ms",
    "::placeholder": { color: colors.muted, opacity: 1 },
  },
  name: { fontSize: 14, fontWeight: 600, lineHeight: "20px", color: colors.strong },
  description: { fontSize: 13, lineHeight: "18px", color: colors.muted },

  facts: { flexShrink: 0, minHeight: 56, marginBlock: 12, paddingInline: 16 },
  rows: { display: "grid", gridTemplateColumns: "max-content minmax(0, 1fr)", alignItems: "center", columnGap: 20 },
  row: { display: "contents" },
  rowLabel: { color: colors.muted, lineHeight: "28px" },
  // A fact that can be changed: words and an arrow, a field only under the pointer.
  select: {
    justifySelf: "start",
    width: "fit-content",
    maxWidth: "100%",
    marginInlineStart: -8,
    backgroundColor: { default: "transparent", ":hover": colors.hover },
    boxShadow: { default: "none", ":focus-visible": shadows.fieldFocus },
  },

  section: { display: "flex", flexDirection: "column", gap: 4, minWidth: 0 },
  sectionTitle: { margin: 0, fontSize: 12, fontWeight: 500, lineHeight: "20px", color: colors.muted },
  // Rows light up past the text's edge, so their words stay in line with the titles.
  // The switches at their end stand in line with the fields.
  routines: { marginInlineStart: -12, marginInlineEnd: -8 },

  soulActions: { display: "flex", justifyContent: "flex-end", gap: 8, paddingTop: 4 },
  more: {
    alignSelf: "flex-start",
    marginTop: 4,
    padding: 0,
    borderWidth: 0,
    borderRadius: radii.xs,
    backgroundColor: "transparent",
    font: "inherit",
    fontSize: 12,
    color: { default: colors.muted, ":hover": colors.ink },
    outline: { default: "none", ":focus-visible": `2px solid ${colors.focus}` },
    outlineOffset: 2,
  },

  group: { display: "flex", flexDirection: "column", gap: 8 },
  list: { display: "grid", margin: 0, marginInline: -12, padding: 0, listStyle: "none" },
  item: {
    display: "flex",
    gap: 12,
    width: "100%",
    minWidth: 0,
    paddingBlock: 6,
    paddingInline: 12,
    borderWidth: 0,
    borderRadius: radii.sm,
    backgroundColor: { default: "transparent", ":hover": colors.hover },
    font: "inherit",
    lineHeight: "20px",
    textAlign: "start",
    color: colors.ink,
  },
  still: { backgroundColor: "transparent" },
  note: { alignItems: "baseline" },
  noteText: {
    display: "-webkit-box",
    flex: 1,
    minWidth: 0,
    overflow: "hidden",
    WebkitBoxOrient: "vertical",
    WebkitLineClamp: 3,
    overflowWrap: "anywhere",
  },
  fileRow: { alignItems: "center", "--icon-stroke": 1.75 },
  fileTitle: { flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  fileArrow: { color: colors.muted },
  fileMeta: { flexShrink: 0, fontSize: 12, color: colors.muted, fontVariantNumeric: "tabular-nums" },

  file: {
    position: "absolute",
    inset: 0,
    zIndex: 1,
    display: "flex",
    flexDirection: "column",
    backgroundColor: colors.panel,
    animationName: { default: fileIn, [REDUCED_MOTION]: "none" },
    animationDuration: motion.panel,
    animationTimingFunction: layout.ease,
  },
  fileHead: {
    display: "flex",
    flexShrink: 0,
    alignItems: "center",
    gap: 6,
    // As high as the tabs it lies over.
    height: 36,
    paddingInline: 10,
    borderBottomWidth: 1,
    borderBottomStyle: "solid",
    borderBottomColor: colors.line,
  },
  fileName: { margin: 0, minWidth: 0, overflow: "hidden", fontSize: 13, fontWeight: 600, textOverflow: "ellipsis", whiteSpace: "nowrap", color: colors.strong },
  fileBody: { paddingBlock: 12, paddingInline: 16 },
});
