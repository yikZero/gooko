import * as stylex from "@stylexjs/stylex";
import type { ReactNode } from "react";
import { panelStyles as styles } from "./assistantPanel.styles.ts";

export function PanelSection({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section aria-label={title} {...stylex.props(styles.section)}>
      <header {...stylex.props(styles.sectionHead)}>
        <h2 {...stylex.props(styles.sectionTitle)}>{title}</h2>
        {action && <span {...stylex.props(styles.sectionAction)}>{action}</span>}
      </header>
      {children}
    </section>
  );
}
