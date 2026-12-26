// A row of one line in the sidebar that opens a page: its icon, its name and, at the end, what is to be known of it.
import * as stylex from "@stylexjs/stylex";
import type { ReactNode } from "react";
import { Icon, type IconComponent } from "../icon.tsx";
import { styles } from "./Sidebar.styles.ts";

interface SidebarNavItemProps {
  icon: IconComponent;
  label: string;
  current: boolean;
  trail?: ReactNode;
  onClick: () => void;
}

export function SidebarNavItem({ icon, label, current, trail, onClick }: SidebarNavItemProps) {
  return (
    <button type="button" {...stylex.props(styles.navItem, current && styles.navItemCurrent)} aria-current={current ? "page" : undefined} onClick={onClick}>
      <span {...stylex.props(styles.leadSlot)} aria-hidden="true">
        <Icon icon={icon} className={stylex.props(styles.navItemIcon, current && styles.navItemIconCurrent).className} />
      </span>
      <span {...stylex.props(styles.navTitle)}>{label}</span>
      {trail && <span {...stylex.props(styles.navTrail)}>{trail}</span>}
    </button>
  );
}
