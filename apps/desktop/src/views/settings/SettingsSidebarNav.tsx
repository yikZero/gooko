// Settings mode sidebar navigation: the three groups of settingsPages.ts. A project's own settings sit under Projects.

import * as stylex from "@stylexjs/stylex";
import type { ReactNode } from "react";
import { useT } from "../../i18n.ts";
import { type Page, projectSectionId, type SettingsSection } from "../../navigation.ts";
import { styles } from "../Sidebar.styles.ts";
import { SidebarNavItem } from "../SidebarNavItem.tsx";
import { SETTINGS_GROUPS } from "./settingsPages.ts";

export interface SettingsSidebarNavProps {
  readonly section: SettingsSection;
  readonly onPage: (page: Page) => void;
  /** The members page is the owner's. */
  readonly showMembers?: boolean;
  /** The connection, at the end of the devices row while it is not connected. */
  readonly devicesBadge?: ReactNode;
}

export function SettingsSidebarNav({ section, onPage, showMembers, devicesBadge }: SettingsSidebarNavProps) {
  const t = useT();
  const current = projectSectionId(section) ? "projects" : section;
  return (
    <nav {...stylex.props(styles.scroll)} aria-label={t("settings.title")}>
      {SETTINGS_GROUPS.map((group, groupIdx) => (
        <div key={group.labelKey} {...stylex.props(styles.group, groupIdx > 0 && styles.groupFollowing)}>
          <div {...stylex.props(styles.label)}>{t(group.labelKey)}</div>
          {group.items.map((item) => {
            if (item.id === "members" && !showMembers) return null;
            return (
              <SidebarNavItem
                key={item.id}
                icon={item.icon}
                label={t(item.labelKey)}
                current={current === item.id}
                trail={item.id === "devices" && devicesBadge}
                onClick={() => onPage({ kind: "settings", section: item.id })}
              />
            );
          })}
        </div>
      ))}
    </nav>
  );
}
