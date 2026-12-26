// The quiet line at the end of a list in the sidebar that shows the rest of it, and takes it away again.
import * as stylex from "@stylexjs/stylex";
import { type ComponentPropsWithRef, useState } from "react";
import type { XStyle } from "@/components/ui/sx";
import { useT } from "../i18n.ts";
import { styles } from "./Sidebar.styles.ts";

export function SidebarMore({
  open,
  label,
  xstyle,
  ...rest
}: Omit<ComponentPropsWithRef<"button">, "className" | "style" | "type" | "children"> & {
  open: boolean;
  /** What is behind it, while it is closed. */
  label: string;
  xstyle?: XStyle;
}) {
  const t = useT();
  return (
    <button type="button" {...rest} {...stylex.props(styles.moreRow, xstyle)} aria-expanded={open}>
      {open ? t("nav.showLess") : label}
    </button>
  );
}

/** Kept outside React: the lists that use it are not all drawn at one time. */
let kept: readonly string[] = [];

/** What was opened in the sidebar until the app is closed, by a key of the caller's. */
export function useOpened(): { isOpened: (key: string) => boolean; toggleOpened: (key: string) => void } {
  const [opened, setOpened] = useState(kept);
  return {
    isOpened: (key) => opened.includes(key),
    toggleOpened: (key) => {
      kept = kept.includes(key) ? kept.filter((x) => x !== key) : [...kept, key];
      setOpened(kept);
    },
  };
}
