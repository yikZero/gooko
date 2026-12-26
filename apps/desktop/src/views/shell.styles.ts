import * as stylex from "@stylexjs/stylex";
import { colors, layout, motion, radii, shadows } from "@/theme/tokens.stylex";

const REDUCED_MOTION = "@media (prefers-reduced-motion: reduce)" as const;

// Shared StyleX layout primitives for the App Shell frame, main panel, page headers, body/column containers, and error banner.
export const shellStyles = stylex.create({
  shell: {
    display: "grid",
    // --side-w is the list's; the icons beside it are always as wide.
    gridTemplateColumns: `calc(${layout.railWidth} + var(--side-w, 268px)) minmax(0, 1fr)`,
    height: "100%",
    transitionProperty: {
      default: "grid-template-columns",
      [REDUCED_MOTION]: "none",
    },
    transitionDuration: motion.panel,
    transitionTimingFunction: layout.ease,
  },
  shellResizing: {
    transitionProperty: "none",
    userSelect: "none",
  },
  shellCollapsed: {
    gridTemplateColumns: "0 minmax(0, 1fr)",
  },
  noDrag: {
    WebkitAppRegion: "no-drag",
  },
  /** A badge one can press (the connection state, which opens Devices): a bare button around it. */
  badgeButton: {
    display: "inline-flex",
    padding: 0,
    borderWidth: 0,
    borderRadius: radii.xs,
    backgroundColor: "transparent",
    ":focus-visible": { outline: `2px solid ${colors.focus}`, outlineOffset: 2 },
  },
  main: {
    display: "flex",
    flexDirection: "column",
    minWidth: 0,
    minHeight: 0,
    borderLeftWidth: 1,
    borderLeftStyle: "solid",
    borderLeftColor: colors.line,
    backgroundColor: colors.panel,
    overflow: "hidden",
  },
  // Nothing beside it to be set apart from.
  mainCollapsed: {
    borderLeftWidth: 0,
  },
  // Over what scrolls, which starts below it and fades out under it (PageHeader).
  pageHead: {
    position: "absolute",
    zIndex: 2,
    top: 0,
    left: 0,
    right: 0,
    display: "flex",
    alignItems: "center",
    gap: 8,
    height: layout.headHeight,
    paddingTop: 0,
    // Set where a button stands in the window's corner (ConversationPage).
    paddingRight: "var(--head-end, 12px)",
    paddingBottom: 0,
    paddingLeft: 20,
    WebkitAppRegion: "drag",
  },
  pageHeadCollapsed: {
    paddingLeft: 92,
  },
  pageHeadAssistant: {
    display: "grid",
    gridTemplateColumns: "minmax(36px, 1fr) minmax(0, auto) minmax(36px, 1fr)",
    gap: 12,
    paddingTop: 0,
    paddingRight: 12,
    paddingBottom: 0,
    paddingLeft: 12,
  },
  pageHeadAssistantCollapsed: {
    gridTemplateColumns: "minmax(118px, 1fr) minmax(0, auto) minmax(118px, 1fr)",
  },
  pageHeadLeft: {
    display: "flex",
    alignItems: "center",
    justifyContent: "flex-start",
    minWidth: 0,
  },
  pageHeadLeftCollapsed: {
    paddingLeft: 80,
  },
  pageHeadRight: {
    display: "flex",
    alignItems: "center",
    justifyContent: "flex-end",
    minWidth: 0,
  },
  pageTitle: {
    minWidth: 0,
    display: "flex",
    alignItems: "center",
    gap: 8,
    flex: 1,
  },
  pageTitleCentered: {
    flexGrow: 0,
    flexShrink: 0,
    flexBasis: "auto",
    justifyContent: "center",
    gap: 6,
    maxWidth: "100%",
  },
  pageTitleHeading: {
    margin: 0,
    fontSize: 13,
    fontWeight: 500,
    color: colors.strong,
    overflow: "hidden",
    whiteSpace: "nowrap",
    textOverflow: "ellipsis",
  },
  pageTitleHeadingCentered: {
    flexGrow: 0,
    flexShrink: 0,
    flexBasis: "auto",
    fontSize: 13,
    fontWeight: 500,
    color: colors.text,
    letterSpacing: "-0.005em",
  },
  pageActions: {
    display: "flex",
    alignItems: "center",
    gap: 2,
    flexShrink: 0,
    WebkitAppRegion: "no-drag",
  },
  pageCol: {
    position: "relative",
    flex: 1,
    minWidth: 0,
    display: "flex",
    flexDirection: "column",
    minHeight: 0,
  },
  banner: {
    position: "absolute",
    zIndex: 3,
    top: layout.headHeight,
    left: 12,
    right: 12,
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingTop: 6,
    paddingRight: 8,
    paddingBottom: 6,
    paddingLeft: 12,
    borderRadius: radii.md,
    backgroundColor: colors.card,
    boxShadow: shadows.pop,
    color: colors.ink,
    fontSize: 13,
  },
  bannerDismiss: { flexShrink: 0 },
});
