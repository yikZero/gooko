import * as stylex from "@stylexjs/stylex";
import type { ReactNode } from "react";
import { panelStyles as styles } from "./assistantPanel.styles.ts";

export function PanelSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} {...stylex.props(styles.section)}>
      <h3 {...stylex.props(styles.sectionTitle)}>{title}</h3>
      {children}
    </section>
  );
}
