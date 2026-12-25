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
      <SegmentedControl<T> kind="tabs" aria-label={label} value={value} onChange={onChange} options={options} xstyle={styles.tabs} />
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
    paddingInlineStart: 12,
    paddingInlineEnd: "var(--head-end, 12px)",
    borderBottomWidth: 1,
    borderBottomStyle: "solid",
    borderBottomColor: colors.line,
    // A touch of the sidebar's gray, for the picked tab to stand out from.
    backgroundColor: `color-mix(in srgb, ${colors.page} 45%, ${colors.panel})`,
    WebkitAppRegion: "drag",
  },
  // On the bar itself: no tray, only the picked tab raised.
  tabs: { minWidth: 0, backgroundColor: "transparent", WebkitAppRegion: "no-drag" },
});
