import * as stylex from "@stylexjs/stylex";
import { colors, fontSize, lineHeight, radii } from "@/theme/tokens.stylex";

export const projectSettingsStyles = stylex.create({
  scriptCard: {
    paddingBlock: 16,
    paddingInline: 16,
    display: "flex",
    flexDirection: "column",
    gap: 10,
  },
  warnBanner: {
    display: "flex",
    alignItems: "flex-start",
    gap: 8,
    paddingBlock: 10,
    paddingInline: 12,
    borderRadius: radii.sm,
    backgroundColor: colors.warnSoft,
    color: colors.warn,
    fontSize: fontSize.body,
    lineHeight: lineHeight.body,
  },
  warnBannerIcon: {
    flexShrink: 0,
    marginTop: 2,
  },
  scriptFoot: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  footStatus: {
    fontSize: fontSize.small,
    lineHeight: lineHeight.small,
    color: colors.muted,
    minWidth: 0,
    overflowWrap: "anywhere",
  },
});
