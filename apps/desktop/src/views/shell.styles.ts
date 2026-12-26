import * as stylex from "@stylexjs/stylex";
import { colors, fontSize, layout, lineHeight, motion, radii } from "@/theme/tokens.stylex";

const REDUCED_MOTION = "@media (prefers-reduced-motion: reduce)" as const;

// Shared StyleX layout primitives for the App Shell frame, main panel, page headers, body/column containers, and error banner.
export const shellStyles = stylex.create({
  shell: {
    position: "relative",
    display: "grid",
    gridTemplateColumns: "var(--gooko-side-w, 268px) minmax(0, 1fr)",
    height: "100%",
    transitionProperty: {
      default: "grid-template-columns",
      [REDUCED_MOTION]: "none",
    },
    transitionDuration: motion.panel,
    transitionTimingFunction: layout.ease,
  },
  shellResizing: {
    userSelect: "none",
    cursor: "col-resize",
  },
  /** The columns are where the pointer is; only folding and opening glide. */
  shellFollowing: {
    transitionProperty: "none",
  },
  // One button for both: it rides from the sidebar's far corner to the traffic lights as the page glides over.
  sideToggle: {
    "--gooko-side-w": "inherit",
    position: "absolute",
    zIndex: 4,
    top: 10,
    left: 0,
    transform: "translateX(calc(var(--gooko-side-w, 268px) - 38px))",
    transitionProperty: { default: "transform, background-color, color", [REDUCED_MOTION]: "none" },
    transitionDuration: `${motion.panel}, ${motion.fast}, ${motion.fast}`,
    transitionTimingFunction: `${layout.ease}, ease, ease`,
    WebkitAppRegion: "no-drag",
  },
  sideToggleFolded: { transform: "translateX(92px)" },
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
  },
  main: {
    display: "flex",
    flexDirection: "column",
    minWidth: 0,
    minHeight: 0,
    backgroundColor: colors.panel,
    overflow: "hidden",
    isolation: "isolate",
  },
  pageHead: {
    position: "relative",
    zIndex: 2,
    display: "flex",
    alignItems: "center",
    gap: 8,
    height: layout.headHeight,
    paddingTop: 0,
    paddingRight: 12,
    paddingBottom: 0,
    paddingLeft: 20,
    flexShrink: 0,
    borderBottomWidth: 1,
    borderBottomStyle: "solid",
    borderBottomColor: colors.line,
    transitionProperty: { default: "padding-left", [REDUCED_MOTION]: "none" },
    transitionDuration: motion.panel,
    transitionTimingFunction: layout.ease,
    WebkitAppRegion: "drag",
  },
  // Clear of the traffic lights and the button beside them.
  pageHeadCollapsed: {
    paddingLeft: 128,
  },
  pageHeadBare: {
    borderBottomColor: "transparent",
  },
  pageTitle: {
    minWidth: 0,
    display: "flex",
    alignItems: "center",
    gap: 8,
    flex: 1,
  },
  pageTitleHeading: {
    margin: 0,
    fontSize: fontSize.body,
    lineHeight: lineHeight.body,
    fontWeight: 500,
    color: colors.strong,
    overflow: "hidden",
    whiteSpace: "nowrap",
    textOverflow: "ellipsis",
  },
  pageActions: {
    display: "flex",
    alignItems: "center",
    gap: 2,
    flexShrink: 0,
    WebkitAppRegion: "no-drag",
  },
  pageCol: {
    flex: 1,
    minWidth: 0,
    display: "flex",
    flexDirection: "column",
    minHeight: 0,
  },
  banner: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    marginTop: 8,
    marginRight: 12,
    marginBottom: 0,
    marginLeft: 12,
    paddingTop: 6,
    paddingRight: 8,
    paddingBottom: 6,
    paddingLeft: 12,
    borderRadius: radii.md,
    backgroundColor: colors.chip,
    color: colors.ink,
    fontSize: fontSize.body,
    lineHeight: lineHeight.body,
  },
  bannerDismiss: { flexShrink: 0 },
});
