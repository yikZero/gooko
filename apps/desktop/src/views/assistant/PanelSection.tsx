import * as stylex from "@stylexjs/stylex";
import type { ReactNode } from "react";
import { panelStyles as styles } from "./assistantPanel.styles.ts";

export function PanelSection({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section aria-label={title} {...stylex.props(styles.section)}>
      <div {...stylex.props(styles.sectionHead)}>
        <h3 {...stylex.props(styles.sectionTitle)}>{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}
