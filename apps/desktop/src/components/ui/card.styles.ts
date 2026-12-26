import * as stylex from "@stylexjs/stylex";
import { colors } from "@/theme/tokens.stylex";

/** The line over every row of a card but the first, one device pixel from where the words start to where they end. */
export const cardLine = stylex.create({
  row: {
    position: "relative",
    "::before": {
      content: { default: '""', ":first-child": "none" },
      position: "absolute",
      top: 0,
      insetInline: 12,
      borderTopWidth: 0.5,
      borderTopStyle: "solid",
      borderTopColor: colors.lineStrong,
      pointerEvents: "none",
    },
  },
  roomy: { "::before": { insetInline: 16 } },
});
