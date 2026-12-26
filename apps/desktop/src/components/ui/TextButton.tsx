import * as stylex from "@stylexjs/stylex";
import type { ComponentPropsWithRef } from "react";
import { colors, fontSize, lineHeight, motion, radii } from "@/theme/tokens.stylex";
import { FoldChevron } from "./Fold.tsx";
import { withClass, type XStyle } from "./sx.ts";

export type TextButtonProps = Omit<ComponentPropsWithRef<"button">, "type"> & {
  /** 12 or 13 px. */
  size?: "sm" | "md";
  /** Whether what it opens under itself is open: with a chevron that says so. */
  open?: boolean;
  xstyle?: XStyle;
};

/** Quiet words to press, without a box: "Show all", "More", "Other…". */
export function TextButton({ size = "sm", open, className, xstyle, children, ...rest }: TextButtonProps) {
  return (
    <button type="button" aria-expanded={open} {...rest} {...withClass(className, stylex.props(styles.button, styles[size], xstyle))}>
      {children}
      {open !== undefined && <FoldChevron open={open} xstyle={styles.chevron} />}
    </button>
  );
}

const styles = stylex.create({
  button: {
    display: "inline-flex",
    flexShrink: 0,
    alignItems: "center",
    gap: 4,
    margin: 0,
    padding: 0,
    borderWidth: 0,
    borderRadius: radii.xs,
    backgroundColor: "transparent",
    fontFamily: "inherit",
    fontWeight: 500,
    textAlign: "start",
    color: { default: colors.muted, ":hover:not(:disabled)": colors.ink },
    opacity: { default: null, ":disabled": 0.4 },
    transitionProperty: "color",
    transitionDuration: motion.fast,
  },
  sm: { fontSize: fontSize.small, lineHeight: lineHeight.small },
  md: { fontSize: fontSize.body, lineHeight: lineHeight.body },
  chevron: { color: colors.hint },
});
