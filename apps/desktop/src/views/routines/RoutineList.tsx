// The scheduled tasks beside the icons: all of them at a glance, then a row each, which opens beside the list.
import * as stylex from "@stylexjs/stylex";
import { memo } from "react";
import { ScrollArea } from "@/components/ui/ScrollArea";
import { IconChart1 } from "@/icons/central";
import type { AssistantInfo, GookoClient, ProjectInfo } from "../../client.ts";
import type { Page } from "../../navigation.ts";
import { useRelativeClock } from "../RelativeTime.tsx";
import { styles } from "../Sidebar.styles.ts";
import { SidebarItem } from "../SidebarItem.tsx";
import { useOpened } from "../SidebarMore.tsx";
import { SidebarNavItem } from "../SidebarNavItem.tsx";
import { SidebarSection } from "../SidebarSection.tsx";
import type { TaskMarkKind } from "../tasks/sidebarTasks.ts";
import { TaskMark } from "../tasks/TaskRow.tsx";
import { markOf } from "./schedule.ts";
import { useRoutineText } from "./useRoutineText.ts";
import { isEnded, type ScheduleEntry, useSchedules } from "./useSchedules.ts";

const ENDED_SECTION = ":ended-routines";
const ACTIVE_SECTION = ":routines";

/** Only what goes and what went wrong is marked: a run that went well asks for nothing. */
const MARK: Record<ReturnType<typeof markOf>, TaskMarkKind> = {
  none: "none",
  done: "none",
  skipped: "none",
  needs: "waiting",
  blocked: "waiting",
  failed: "waiting",
  running: "running",
};

interface RoutineListProps {
  readonly client: GookoClient;
  readonly page: Page;
  readonly projects: readonly ProjectInfo[];
  readonly assistants: readonly AssistantInfo[];
  readonly folded: readonly string[];
  readonly onFold: (id: string) => void;
  readonly onPage: (page: Page) => void;
}

export const RoutineList = memo(function RoutineList({ client, page, projects, assistants, folded, onFold, onPage }: RoutineListProps) {
  const { t, rel, outcome } = useRoutineText();
  useRelativeClock();
  const { items } = useSchedules(client, assistants, projects);
  const { isOpened, toggleOpened } = useOpened();
  const picked = page.kind === "routines" ? page.id : undefined;
  const active = items.filter((item) => !isEnded(item));
  const ended = items.filter(isEnded);
  const now = Date.now();

  const row = ({ raw, ui }: ScheduleEntry) => {
    const last = markOf(ui);
    const mark = ui.paused ? "none" : MARK[last];
    return (
      <SidebarItem
        key={raw.id}
        name={raw.name}
        muted={ui.paused}
        time={
          <>
            {mark !== "none" && last !== "none" && (
              <span role="img" aria-label={outcome(last)} {...stylex.props(local.mark)}>
                <TaskMark mark={mark} />
              </span>
            )}
            {ui.paused ? t("routines.paused") : raw.nextRunAt && rel(raw.nextRunAt, now)}
          </>
        }
        second={ui.cadence}
        current={picked === raw.id}
        where={ui.owner}
        onClick={() => onPage({ kind: "routines", id: raw.id })}
      />
    );
  };

  return (
    <ScrollArea fade xstyle={styles.listScroll}>
      <div {...stylex.props(styles.list)}>
        <SidebarNavItem icon={IconChart1} label={t("routines.overview")} current={!picked} onClick={() => onPage({ kind: "routines" })} />
        {active.length > 0 && (
          <SidebarSection
            xstyle={local.section}
            title={t("routines.listSection")}
            open={!folded.includes(ACTIVE_SECTION)}
            onToggle={() => onFold(ACTIVE_SECTION)}
            count={active.length}
            mark="none"
          >
            {active.map(row)}
          </SidebarSection>
        )}
        {/* Those that will not run again: closed until opened, so they do not pile up. */}
        {ended.length > 0 && (
          <SidebarSection
            xstyle={local.section}
            title={t("routines.ended")}
            open={isOpened(ENDED_SECTION)}
            onToggle={() => toggleOpened(ENDED_SECTION)}
            count={ended.length}
            mark="none"
          >
            {ended.map(row)}
          </SidebarSection>
        )}
      </div>
    </ScrollArea>
  );
});

const local = stylex.create({
  section: { marginTop: 16 },
  // Beside the time: most rows have none, and room kept for it before the names would stand empty.
  mark: { display: "inline-flex" },
});
