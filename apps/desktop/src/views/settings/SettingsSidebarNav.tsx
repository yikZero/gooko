// Settings mode sidebar navigation: the three groups of settingsPages.ts. A project's own settings sit under Projects.

import * as stylex from "@stylexjs/stylex";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { Tooltip } from "@/components/ui/Tooltip";
import { IconChevronLeftMedium } from "@/icons/central";
import { useT } from "../../i18n.ts";
import { Icon } from "../../icon.tsx";
import { type Page, projectSectionId, type SettingsSection } from "../../navigation.ts";
import { styles } from "../Sidebar.styles.ts";
import { SETTINGS_GROUPS } from "./settingsPages.ts";

export interface SettingsSidebarNavProps {
  readonly section: SettingsSection;
  readonly anim?: string;
  readonly onBack: () => void;
  readonly onPage: (page: Page) => void;
  /** The members page is the owner's. */
  readonly showMembers?: boolean;
  /** The connection, at the end of the devices row while it is not connected. */
  readonly devicesBadge?: ReactNode;
  /** Folded to the rail of icons. */
  readonly rail?: boolean;
}

export function SettingsSidebarNav({ section, anim, onBack, onPage, showMembers, devicesBadge, rail = false }: SettingsSidebarNavProps) {
  const t = useT();
  const current = projectSectionId(section) ? "projects" : section;
  return (
    <nav
      key="settings"
      {...stylex.props(styles.scroll, rail && styles.railScroll, Boolean(anim) && styles.paneAnim)}
      data-anim={anim}
      aria-label={t("settings.title")}
    >
      <Tooltip content={t("settings.back")} side="right" disabled={!rail}>
        <Button
          size="sm"
          variant="ghost"
          xstyle={[styles.back, stylex.defaultMarker()]}
          aria-description={t("settings.back")}
          icon={<Icon icon={IconChevronLeftMedium} className={stylex.props(styles.backIcon).className} />}
          onClick={onBack}
        >
          <span {...stylex.props(styles.words, rail && styles.wordsGone)}>{t("settings.title")}</span>
        </Button>
      </Tooltip>
      {SETTINGS_GROUPS.map((group, groupIdx) => (
        <div key={group.labelKey} {...stylex.props(styles.group, groupIdx > 0 && styles.groupFollowing)}>
          <div {...stylex.props(styles.label, styles.labelFirst, styles.labelLine, rail && styles.labelLineOn)}>
            <span {...stylex.props(styles.words, rail && styles.wordsGone)}>{t(group.labelKey)}</span>
          </div>
          {group.items.map((item) => {
            if (item.id === "members" && !showMembers) return null;
            const isItemCurrent = current === item.id;
            return (
              <Tooltip key={item.id} content={t(item.labelKey)} side="right" disabled={!rail}>
                <button
                  type="button"
                  {...stylex.props(styles.navItem, isItemCurrent && styles.navItemCurrent)}
                  aria-current={isItemCurrent ? "page" : undefined}
                  onClick={() => onPage({ kind: "settings", section: item.id })}
                >
                  <span {...stylex.props(styles.leadSlot)} aria-hidden="true">
                    <Icon icon={item.icon} className={stylex.props(styles.navItemIcon, isItemCurrent && styles.navItemIconCurrent).className} />
                  </span>
                  <span {...stylex.props(styles.navTitle, styles.words, rail && styles.wordsGone)}>{t(item.labelKey)}</span>
                  {!rail && item.id === "devices" && devicesBadge && <span {...stylex.props(styles.navTrail)}>{devicesBadge}</span>}
                </button>
              </Tooltip>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
