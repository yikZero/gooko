// The column of icons at the window's left edge: the places one goes to, whatever the list beside it shows. What waits on
// the person is a dot on its icon; the words are in the tooltip.

import * as stylex from "@stylexjs/stylex";
import { memo } from "react";
import { type DotTone, WithDot } from "@/components/ui/Dot";
import { IconButton } from "@/components/ui/IconButton";
import { Tooltip } from "@/components/ui/Tooltip";
import { IconBubble3, IconClock, IconInbox, IconMagnifyingGlass, IconSettingsGear2 } from "@/icons/central";
import { colors, layout, radii } from "@/theme/tokens.stylex";
import type { TaskCounts } from "../../../../src/protocol.ts";
import { useT } from "../i18n.ts";
import { Icon, type IconComponent } from "../icon.tsx";
import type { Page } from "../navigation.ts";

interface SidebarRailProps {
  page: Page;
  taskCounts: TaskCounts;
  onPage: (page: Page) => void;
  /** Back to the conversation that was open last. */
  onChats: () => void;
  onOpenCommand: () => void;
}

export const SidebarRail = memo(function SidebarRail({ page, taskCounts, onPage, onChats, onOpenCommand }: SidebarRailProps) {
  const t = useT();
  const onRoutines = page.kind === "settings" && page.section === "routines";
  const inboxNotes = [
    taskCounts.waiting > 0 && t("nav.inboxWaiting", { count: taskCounts.waiting }),
    taskCounts.news > 0 && t("nav.inboxNews", { count: taskCounts.news }),
  ].filter((line) => line !== false);
  return (
    <nav {...stylex.props(styles.rail)} aria-label={t("nav.main")}>
      <RailItem icon={IconBubble3} label={t("nav.chats")} current={page.kind === "conversation"} onClick={onChats} />
      <RailItem
        icon={IconInbox}
        label={t("nav.inbox")}
        notes={inboxNotes}
        tone={taskCounts.waiting > 0 ? "wait" : undefined}
        current={page.kind === "tasks"}
        onClick={() => onPage({ kind: "tasks" })}
      />
      <RailItem icon={IconClock} label={t("settings.routines")} current={onRoutines} onClick={() => onPage({ kind: "settings", section: "routines" })} />
      <RailItem icon={IconMagnifyingGlass} label={t("nav.search")} shortcut="⌘K" onClick={onOpenCommand} />
      <span {...stylex.props(styles.space)} />
      <RailItem
        shot="nav-settings"
        icon={IconSettingsGear2}
        label={t("nav.settings")}
        shortcut="⌘,"
        current={page.kind === "settings" && !onRoutines}
        onClick={() => onPage({ kind: "settings", section: "general" })}
      />
    </nav>
  );
});

interface RailItemProps {
  icon: IconComponent;
  label: string;
  /** More lines for the tooltip: what is there now. */
  notes?: readonly string[];
  shortcut?: string;
  tone?: DotTone;
  current?: boolean;
  /** Its name for the screenshot scripts. */
  shot?: string;
  onClick: () => void;
}

function RailItem({ icon, label, notes = [], shortcut, tone, current, shot, onClick }: RailItemProps) {
  return (
    <Tooltip content={notes.length ? [label, ...notes].map((line) => <div key={line}>{line}</div>) : label} shortcut={shortcut} side="right">
      <IconButton
        icon={
          <WithDot icon tone={tone}>
            <Icon icon={icon} size={18} />
          </WithDot>
        }
        iconSize={18}
        label={label}
        title=""
        data-shot={shot}
        aria-description={notes.join(", ") || undefined}
        aria-current={current ? "page" : undefined}
        xstyle={[styles.item, current && styles.itemCurrent]}
        onClick={onClick}
      />
    </Tooltip>
  );
}

const styles = stylex.create({
  // Its line starts under the title bar: the traffic lights are wider than the column and stand over both.
  rail: {
    flexShrink: 0,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 2,
    width: layout.railWidth,
    minHeight: 0,
    paddingTop: 2,
    paddingBottom: 9,
    borderRightWidth: 1,
    borderRightStyle: "solid",
    borderRightColor: colors.line,
  },
  item: {
    width: 34,
    height: 34,
    borderRadius: radii.md,
    backgroundColor: { default: "transparent", ":hover": colors.hover },
  },
  itemCurrent: { backgroundColor: colors.select, color: colors.strong },
  space: { flex: 1 },
});
