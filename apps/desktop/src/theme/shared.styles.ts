import * as stylex from "@stylexjs/stylex";
import { colors, focusRing, motion, radii, typography } from "./tokens.stylex";

// Cross-cutting reusable StyleX primitives shared by dialogs, settings, and forms.
export const sharedStyles = stylex.create({
  mono: {
    fontFamily: typography.mono,
    fontSize: 12,
  },
  form: {
    display: "flex",
    flexDirection: "column",
    gap: 12,
  },
  note: {
    fontSize: 12,
    color: colors.muted,
  },
  noteError: {
    color: colors.ink,
  },
  folderList: {
    maxHeight: 260,
    overflowY: "auto",
    scrollbarWidth: "thin",
    marginBlock: 10,
    marginInline: 0,
    borderRadius: radii.md,
    boxShadow: `0 0 0 1px ${colors.line}`,
    padding: 4,
    display: "flex",
    flexDirection: "column",
  },
  folderListInPicker: {
    marginBlock: 0,
    backgroundColor: colors.card,
  },
  folder: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
    borderWidth: 0,
    backgroundColor: {
      default: "transparent",
      ":hover": colors.hover,
    },
    borderRadius: radii.sm,
    paddingBlock: 6,
    paddingInline: 10,
    textAlign: "left",
    color: colors.ink,
  },
  folderSelected: {
    backgroundColor: colors.select,
    boxShadow: `inset 0 0 0 1px ${colors.lineStrong}`,
  },
  folderSmall: {
    color: colors.muted,
  },
  folderSkeleton: {
    display: "flex",
    flexDirection: "column",
    gap: 8,
    paddingBlock: 8,
    paddingInline: 10,
  },
  folderNone: {
    margin: 0,
    padding: 10,
  },
  sourceFoldersSection: {
    display: "flex",
    flexDirection: "column",
    gap: 6,
  },
  sourceFoldersHead: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  sourceFoldersLabel: {
    fontSize: 13,
    fontWeight: 500,
    color: colors.ink,
  },
  sourceFolderRow: {
    "--gooko-icon-stroke": 1.75,
    display: "flex",
    alignItems: "center",
    gap: 10,
    paddingBlock: 8,
    paddingInline: 12,
    minWidth: 0,
  },
  sourceFolderRowIcon: {
    flexShrink: 0,
    color: colors.muted,
  },
  sourceFolderRowInfo: {
    flex: 1,
    minWidth: 0,
    display: "flex",
    flexDirection: "column",
    gap: 2,
  },
  sourceFolderRowName: {
    display: "inline-flex",
    alignItems: "center",
    gap: 6,
    minWidth: 0,
    fontSize: 13,
    fontWeight: 500,
    color: colors.strong,
  },
  sourceFolderRowLabel: {
    overflow: "hidden",
    whiteSpace: "nowrap",
    textOverflow: "ellipsis",
  },
  sourceFolderRowPath: {
    color: colors.muted,
    overflow: "hidden",
    whiteSpace: "nowrap",
    textOverflow: "ellipsis",
  },
  sourceFolderRowActions: {
    flexShrink: 0,
    display: "inline-flex",
    alignItems: "center",
    gap: 4,
  },
  sourceFolderAddRow: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    width: "100%",
    paddingBlock: 10,
    paddingInline: 12,
    borderWidth: 0,
    backgroundColor: {
      default: "transparent",
      ":hover": colors.hover,
    },
    color: {
      default: colors.text,
      ":hover": colors.strong,
    },
    fontSize: 13,
    textAlign: "left",
    outlineOffset: focusRing.inside,
    transitionProperty: "background-color, color",
    transitionDuration: motion.fast,
    transitionTimingFunction: "ease",
  },
  sourceFolderPicker: {
    display: "flex",
    flexDirection: "column",
    gap: 8,
    padding: 10,
    borderRadius: radii.md,
    backgroundColor: colors.tray,
    boxShadow: `inset 0 0 0 1px ${colors.line}`,
  },
  sourceFolderManual: {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr) auto",
    gap: 8,
    alignItems: "center",
  },
});

export function mergeStylexClass(
  extra: string | undefined,
  sx: { className?: string; style?: React.CSSProperties },
): { className?: string; style?: React.CSSProperties } {
  const className = [extra, sx.className].filter(Boolean).join(" ") || undefined;
  return sx.style ? { className, style: sx.style } : { className };
}
