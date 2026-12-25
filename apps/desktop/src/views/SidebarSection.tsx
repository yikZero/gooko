// A part of the sidebar's list under a heading that folds it: "Assistant", "Projects".
import * as stylex from "@stylexjs/stylex";
import type { ComponentPropsWithRef, ReactNode } from "react";
import { Fold, FoldChevron } from "@/components/ui/Fold";
import type { XStyle } from "@/components/ui/sx";
import { sidebarSectionMarker } from "@/theme/markers.stylex";
import { colors, motion, radii } from "@/theme/tokens.stylex";
import type { TaskMarkKind } from "./tasks/sidebarTasks.ts";
import { TaskMark } from "./tasks/TaskRow.tsx";

export interface SidebarSectionProps extends Pick<ComponentPropsWithRef<"section">, "ref" | "onKeyDown"> {
  title: string;
  open: boolean;
  onToggle: () => void;
  /** Folded, the heading says how many it holds, and the most urgent mark among them. */
  count: number;
  mark: TaskMarkKind;
  /** The same mark in words. */
  markLabel?: string;
  /** Shown while the pointer or the focus is on the heading. */
  actions?: ReactNode;
  xstyle?: XStyle;
  children: ReactNode;
}

export function SidebarSection({ title, open, onToggle, count, mark, markLabel, actions, xstyle, children, ...rest }: SidebarSectionProps) {
  return (
    <section {...rest} aria-label={title} {...stylex.props(styles.section, xstyle)}>
      <div {...stylex.props(sidebarSectionMarker, styles.head)}>
        <button type="button" {...stylex.props(styles.toggle)} aria-expanded={open} aria-description={open ? undefined : markLabel} onClick={onToggle}>
          <span {...stylex.props(styles.title)}>{title}</span>
          <FoldChevron open={open} xstyle={[styles.chevron, !open && styles.shown]} />
        </button>
        {!open && (
          <span {...stylex.props(styles.meta, actions !== undefined && styles.metaUnderActions)} aria-hidden="true">
            <TaskMark mark={mark} />
            {count > 0 && count}
          </span>
        )}
        {actions && <span {...stylex.props(styles.actions)}>{actions}</span>}
      </div>
      <Fold open={open}>
        <div {...stylex.props(styles.body)}>{children}</div>
      </Fold>
    </section>
  );
}

const styles = stylex.create({
  section: { minWidth: 0 },
  head: { position: "relative", display: "flex", alignItems: "center", height: 24, marginBottom: 2 },
  toggle: {
    flex: 1,
    minWidth: 0,
    display: "flex",
    alignItems: "center",
    gap: 4,
    height: "100%",
    paddingBlock: 0,
    paddingInline: 8,
    borderWidth: 0,
    borderRadius: radii.sm,
    backgroundColor: "transparent",
    fontSize: 12,
    fontWeight: 500,
    textAlign: "left",
    color: { default: colors.muted, ":hover": colors.ink },
    outline: { default: null, ":focus-visible": `2px solid ${colors.focus}` },
    outlineOffset: -2,
    transitionProperty: "color",
    transitionDuration: motion.fast,
  },
  title: { minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  // An open section shows it on hover only; a folded one always, as nothing else says there is more.
  chevron: {
    opacity: { default: 0, [stylex.when.ancestor(":hover", sidebarSectionMarker)]: 1, [stylex.when.ancestor(":has(:focus-visible)", sidebarSectionMarker)]: 1 },
  },
  shown: { opacity: 1 },
  meta: {
    position: "absolute",
    right: 8,
    display: "flex",
    alignItems: "center",
    gap: 6,
    fontSize: 12,
    color: colors.muted,
    fontVariantNumeric: "tabular-nums",
    pointerEvents: "none",
    transitionProperty: "opacity",
    transitionDuration: motion.fast,
  },
  metaUnderActions: {
    opacity: { default: 1, [stylex.when.ancestor(":hover", sidebarSectionMarker)]: 0, [stylex.when.ancestor(":has(:focus-visible)", sidebarSectionMarker)]: 0 },
  },
  actions: {
    position: "absolute",
    right: 3,
    display: "inline-flex",
    alignItems: "center",
    gap: 2,
    opacity: { default: 0, [stylex.when.ancestor(":hover", sidebarSectionMarker)]: 1, [stylex.when.ancestor(":has(:focus-visible)", sidebarSectionMarker)]: 1 },
    pointerEvents: {
      default: "none",
      [stylex.when.ancestor(":hover", sidebarSectionMarker)]: "auto",
      [stylex.when.ancestor(":has(:focus-visible)", sidebarSectionMarker)]: "auto",
    },
    transitionProperty: "opacity",
    transitionDuration: motion.fast,
  },
  body: { display: "flex", flexDirection: "column", gap: 1, minWidth: 0 },
});
