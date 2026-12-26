import * as stylex from "@stylexjs/stylex";
import { colors, fontSize, lineHeight, motion, radii, shadows } from "@/theme/tokens.stylex";

export const panelStyles = stylex.create({
  whole: { display: "flex", flexDirection: "column", height: "100%" },
  scroll: { flex: 1, minHeight: 0 },
  // Every heading, row and button starts 24 px in and ends 24 px in; boxes reach 12 px past that (`outset`).
  inner: { paddingTop: 16, paddingBottom: 32, paddingInline: 24 },
  outset: { marginInline: -12 },
  groups: { display: "flex", flexDirection: "column", gap: 24 },
  // Past the scale: the only words of a tab stand well clear of it.
  empty: { paddingBlock: 48 },
  quiet: { margin: 0, color: colors.muted, lineHeight: lineHeight.body },

  head: { position: "relative", flexShrink: 0, paddingTop: 24, paddingInline: 20 },
  headActions: { position: "absolute", top: 10, insetInlineEnd: 14, display: "flex", gap: 2 },
  identity: { display: "flex", flexDirection: "column", alignItems: "center", gap: 12 },
  names: { display: "flex", flexDirection: "column", alignItems: "center", gap: 2, width: "100%", minWidth: 0 },
  // Nearer to what they switch (16) than to who it is (20); the field above and the track have 2 px of their own.
  tabs: { flexShrink: 0, alignSelf: "center", marginTop: 18, marginBottom: -2 },
  // Reads as text; the wash says it can be changed. Its words stay in line with what is around it.
  inlineField: {
    display: "block",
    maxWidth: "100%",
    margin: 0,
    paddingBlock: 2,
    paddingInline: 8,
    borderWidth: 0,
    borderRadius: radii.sm,
    backgroundColor: { default: "transparent", ":hover": colors.hover, ":focus": colors.hover },
    fontFamily: "inherit",
    textAlign: "center",
    outline: "none",
    boxShadow: { default: "none", ":focus": shadows.fieldFocus },
    resize: "none",
    overflow: "hidden",
    fieldSizing: "content",
    transitionProperty: "background-color",
    transitionDuration: motion.fast,
    "::placeholder": { color: colors.muted, opacity: 1 },
  },
  ownLine: { margin: 0, paddingBlock: 2, textAlign: "center", textWrap: "balance" },
  name: { fontSize: fontSize.page, fontWeight: 600, lineHeight: lineHeight.page, color: colors.strong },
  // Closer than other text of its size: two centered lines under a name read as one.
  description: { fontSize: fontSize.body, lineHeight: "18px", color: colors.muted },

  section: { display: "flex", flexDirection: "column", gap: 8, minWidth: 0 },
  sectionTitle: {
    margin: 0,
    fontSize: fontSize.title,
    fontWeight: 500,
    lineHeight: lineHeight.title,
    color: colors.strong,
    fontVariantNumeric: "tabular-nums",
  },
  prose: { paddingBlock: 12, paddingInline: 12 },

  add: { gap: 8, minHeight: 40, color: { default: colors.muted, ":hover": colors.ink } },

  // Over the corner of the text while the pointer is on it or the keys are, and in sight however far down it is read.
  // It takes no room, so the text runs under it.
  edit: {
    position: "sticky",
    // Below the fade at the edge of what scrolls.
    top: 16,
    zIndex: 1,
    display: "flex",
    justifyContent: "flex-end",
    height: 0,
    paddingInlineEnd: 8,
    opacity: { default: 0, ":focus-within": 1, [stylex.when.ancestor(":hover")]: 1 },
    transform: "translateY(8px)",
    transitionProperty: "opacity",
    transitionDuration: motion.fast,
  },
  soulActions: { display: "flex", justifyContent: "flex-end", gap: 8, paddingTop: 4 },
  more: { alignSelf: "flex-start", marginTop: 8 },

  group: { display: "flex", flexDirection: "column", gap: 8 },
  note: { alignItems: "flex-start" },
  noteText: {
    display: "-webkit-box",
    flex: 1,
    minWidth: 0,
    overflow: "hidden",
    WebkitBoxOrient: "vertical",
    WebkitLineClamp: 2,
    overflowWrap: "anywhere",
  },
  noteOpen: { WebkitLineClamp: "unset" },
  noteArrow: { marginTop: 4 },
  source: { marginTop: -2, marginBottom: 12, marginInlineStart: 12, color: colors.ink },
  fileRow: { alignItems: "center", gap: 8, "--gooko-icon-stroke": 1.75 },
  fileIcon: { flexShrink: 0, color: colors.muted },
  fileTitle: { flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  // The arrow is drawn 2 px inside its box: it ends where the hairline does.
  rowArrow: { flexShrink: 0, marginInlineEnd: -2, color: colors.muted },
  endedToggle: { paddingInline: 0 },

  // From the very top of the dialog's body: taking the focus must not scroll its padding away.
  file: { marginTop: -12, paddingTop: 12, outline: "none" },
});
