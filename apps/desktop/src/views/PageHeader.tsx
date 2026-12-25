// A page's header, over what scrolls below it. Behind it lie the page's own color and a blur, both gone a little below
// it, so that a line fades out on its way up instead of being cut off at an edge.
import * as stylex from "@stylexjs/stylex";
import type { ReactNode } from "react";
import type { XStyle } from "@/components/ui/sx";
import { colors, layout } from "@/theme/tokens.stylex";
import { shellStyles } from "./shell.styles.ts";

export function PageHeader({ collapsed, xstyle, children }: { /** The sidebar is away. */ collapsed: boolean; xstyle?: XStyle; children: ReactNode }) {
  return (
    <header data-drag-region="" {...stylex.props(shellStyles.pageHead, collapsed && shellStyles.pageHeadCollapsed, xstyle)}>
      <span aria-hidden="true" {...stylex.props(styles.veil)}>
        <span {...stylex.props(styles.layer, styles.soft)} />
        <span {...stylex.props(styles.layer, styles.strong)} />
        <span {...stylex.props(styles.layer, styles.tint)} />
      </span>
      {children}
    </header>
  );
}

/** How far below the header what scrolls takes to come clear. */
const FADE = 20;
const LESS_TRANSPARENT = "@media (prefers-reduced-transparency: reduce)" as const;

const tint = (share: number) => `color-mix(in srgb, ${colors.panel} ${share}%, transparent)`;
// Slow at both ends: a straight ramp shows where it starts and where it stops.
const TINT = `linear-gradient(to bottom, ${tint(94)} 0%, ${tint(90)} 34%, ${tint(76)} 52%, ${tint(50)} 68%, ${tint(24)} 82%, ${tint(7)} 93%, transparent 100%)`;
const SOLID = `linear-gradient(to bottom, ${colors.panel} 72%, transparent 100%)`;

const styles = stylex.create({
  veil: {
    position: "absolute",
    zIndex: -1,
    top: 0,
    left: 0,
    right: 0,
    height: `calc(${layout.headHeight} + ${FADE}px)`,
    pointerEvents: "none",
  },
  layer: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0 },
  // Two steps of blur, the stronger one higher up: with one, letters show sharp and blurred at once where it ends.
  soft: {
    backdropFilter: { default: "blur(2px)", [LESS_TRANSPARENT]: "none" },
    maskImage: "linear-gradient(to bottom, black 55%, transparent 95%)",
  },
  strong: {
    backdropFilter: { default: "blur(8px)", [LESS_TRANSPARENT]: "none" },
    // No taller than it shows: a blur costs by its area.
    bottom: "28%",
    maskImage: "linear-gradient(to bottom, black 42%, transparent)",
  },
  tint: { backgroundImage: { default: TINT, [LESS_TRANSPARENT]: SOLID } },
});
