import * as stylex from "@stylexjs/stylex";
import type { ComponentPropsWithRef, ElementType, ReactNode } from "react";
import { colors, focusRing, fontSize, lineHeight, motion, radii, shadows, typography } from "@/theme/tokens.stylex";
import { cardLine } from "./card.styles.ts";
import { withClass, type XStyle } from "./sx.ts";

/** Secondary text inside a card (description, footer, icon); a caller may set `"--gooko-card-muted"` in its xstyle. */
const MUTED = "var(--gooko-card-muted)";

export type CardProps = ComponentPropsWithRef<"div"> & {
  as?: "div" | "section" | "article" | "ul" | "li";
  selected?: boolean;
  /** Gray and without an edge: what is only read. */
  quiet?: boolean;
  /** No padding, and what is inside is cut at the corners: for `CardRow`s. */
  flush?: boolean;
  xstyle?: XStyle;
};

/** A surface at level 0 (docs/design-system.md §2): a hairline ring, no drop shadow. */
export function Card({ as = "div", selected, quiet, flush, className, xstyle, children, ...rest }: CardProps) {
  const Tag = as as ElementType;
  return (
    <Tag {...rest} {...withClass(className, stylex.props(styles.card, quiet && styles.quiet, flush && styles.flush, selected && styles.selected, xstyle))}>
      {children}
    </Tag>
  );
}

export type CardRowProps = Omit<ComponentPropsWithRef<"button">, "ref" | "type"> & {
  /** What it is while it cannot be pressed. */
  as?: "div" | "li";
  /** The rows of Settings: 60 px at least, 16 px at the sides. */
  roomy?: boolean;
  /** Only the line: what is inside brings its own padding (a list item around a row to press). */
  flush?: boolean;
  xstyle?: XStyle;
};

/** A row in a `flush` card; with `onClick`, a button. */
export function CardRow({ as = "div", roomy, flush, className, xstyle, children, ...rest }: CardRowProps) {
  const pressable = rest.onClick !== undefined;
  const Tag = (pressable ? "button" : as) as ElementType;
  return (
    <Tag
      {...(pressable && { type: "button" })}
      {...rest}
      {...withClass(
        className,
        stylex.props(cardLine.row, roomy && cardLine.roomy, !flush && styles.row, !flush && roomy && styles.rowRoomy, pressable && styles.rowButton, xstyle),
      )}
    >
      {children}
    </Tag>
  );
}

export type CardHeaderProps = Omit<ComponentPropsWithRef<"div">, "title"> & {
  title?: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
  action?: ReactNode;
  titleAs?: "h2" | "h3" | "h4" | "p";
  xstyle?: XStyle;
};

const has = (n: ReactNode) => n != null && n !== false && n !== "";

export function CardHeader({ title, description, icon, action, titleAs = "h3", className, xstyle, children, ...rest }: CardHeaderProps) {
  const Title = titleAs as ElementType;
  return (
    <div {...rest} {...withClass(className, stylex.props(styles.head, xstyle))}>
      {has(icon) && <span {...stylex.props(styles.icon)}>{icon}</span>}
      <div {...stylex.props(styles.titles)}>
        {has(title) && <Title {...stylex.props(styles.title)}>{title}</Title>}
        {has(description) && <p {...stylex.props(styles.desc)}>{description}</p>}
        {children}
      </div>
      {has(action) && <div {...stylex.props(styles.action)}>{action}</div>}
    </div>
  );
}

export type CardSectionProps = ComponentPropsWithRef<"div"> & { xstyle?: XStyle };

export function CardContent({ className, xstyle, ...rest }: CardSectionProps) {
  return <div {...rest} {...withClass(className, stylex.props(styles.body, xstyle))} />;
}

export function CardFooter({ className, xstyle, ...rest }: CardSectionProps) {
  return <div {...rest} {...withClass(className, stylex.props(styles.foot, xstyle))} />;
}

const styles = stylex.create({
  card: {
    "--gooko-card-muted": colors.muted,
    position: "relative",
    display: "flex",
    flexDirection: "column",
    gap: 12,
    minWidth: 0,
    margin: 0,
    padding: 16,
    borderRadius: radii.md,
    backgroundColor: colors.card,
    boxShadow: shadows.card,
    color: colors.ink,
    fontFamily: typography.sans,
    fontSize: fontSize.body,
    lineHeight: lineHeight.body,
    textAlign: "start",
    listStyle: "none",
    transitionProperty: "background-color",
    transitionDuration: motion.base,
  },
  selected: {
    backgroundColor: `color-mix(in srgb, ${colors.ink} 3.5%, ${colors.card})`,
    boxShadow: shadows.hairlineStrong,
  },
  quiet: { backgroundColor: colors.tray, boxShadow: "none" },
  flush: { gap: 0, padding: 0, overflow: "clip" },
  row: { display: "flex", alignItems: "center", gap: 12, minWidth: 0, paddingBlock: 10, paddingInline: 12 },
  rowRoomy: { minHeight: 60, paddingBlock: 12, paddingInline: 16 },
  rowButton: {
    width: "100%",
    margin: 0,
    borderWidth: 0,
    backgroundColor: { default: "transparent", ":hover": colors.hover },
    font: "inherit",
    lineHeight: lineHeight.body,
    textAlign: "start",
    color: "inherit",
    outlineOffset: focusRing.inside,
    transitionProperty: "background-color",
    transitionDuration: motion.fast,
  },
  head: { display: "flex", alignItems: "flex-start", gap: 12, minWidth: 0 },
  icon: {
    display: "flex",
    flex: "none",
    alignItems: "center",
    justifyContent: "center",
    minWidth: 20,
    minHeight: 20,
    color: MUTED,
  },
  titles: { display: "grid", flex: 1, gap: 2, minWidth: 0 },
  title: {
    margin: 0,
    fontSize: fontSize.body,
    lineHeight: lineHeight.body,
    fontWeight: 500,
    color: colors.strong,
    overflowWrap: "anywhere",
  },
  desc: { margin: 0, fontSize: fontSize.body, lineHeight: lineHeight.body, color: MUTED, overflowWrap: "anywhere" },
  action: { display: "flex", flex: "none", alignItems: "center", gap: 4, height: 20 },
  body: { minWidth: 0, overflowWrap: "anywhere" },
  foot: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
    minWidth: 0,
    minHeight: 28,
    fontSize: fontSize.small,
    lineHeight: lineHeight.small,
    color: MUTED,
  },
});
