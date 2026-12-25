// The top of the panel beside the chat, level with the page's header: its tabs, then its buttons.
import * as stylex from "@stylexjs/stylex";
import type { ReactNode } from "react";
import { SegmentedControl, type SegmentOption } from "@/components/ui/SegmentedControl";
import { colors, layout } from "@/theme/tokens.stylex";
import { shellStyles } from "./shell.styles.ts";

export function PanelBar<T extends string>({
  label,
  value,
  options,
  onChange,
  children,
}: {
  label: string;
  value: T;
  options: SegmentOption<T>[];
  onChange: (value: T) => void;
  children: ReactNode;
}) {
  return (
    <div data-drag-region="" {...stylex.props(styles.bar)}>
      <SegmentedControl<T>
        variant="underline"
        kind="tabs"
        size="bar"
        aria-label={label}
        value={value}
        onChange={onChange}
        options={options}
        xstyle={styles.tabs}
      />
      <div {...stylex.props(shellStyles.pageActions)}>{children}</div>
    </div>
  );
}

const styles = stylex.create({
  bar: {
    flexShrink: 0,
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    height: layout.headHeight,
    paddingInlineStart: 14,
    paddingInlineEnd: "var(--head-end, 12px)",
    borderBottomWidth: 1,
    borderBottomStyle: "solid",
    borderBottomColor: colors.line,
    WebkitAppRegion: "drag",
  },
  // The line under the tabs is the bar's own.
  tabs: { minWidth: 0, marginBottom: -1, boxShadow: "none", WebkitAppRegion: "no-drag" },
});
