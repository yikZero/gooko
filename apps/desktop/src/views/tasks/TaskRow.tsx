// A task in the "For you" list: its mark, title and time, one muted line, and under the pointer two buttons (done and
// later, or what fits a task set aside or done) beside its "…" menu.
import * as stylex from "@stylexjs/stylex";
import { useState } from "react";
import { Dot, type DotTone } from "@/components/ui/Dot";
import { IconButton } from "@/components/ui/IconButton";
import type { MenuItem } from "@/components/ui/Menu";
import { Spinner } from "@/components/ui/Spinner";
import { Tooltip } from "@/components/ui/Tooltip";
import { IconArrowCornerUpLeft, IconCheckmark1, IconClock, IconEyeOpen } from "@/icons/central";
import type { TaskInfo } from "../../../../../src/protocol.ts";
import { useT } from "../../i18n.ts";
import { RelativeTime } from "../RelativeTime.tsx";
import { SidebarItem } from "../SidebarItem.tsx";
import { ParkMenu } from "./ParkMenu.tsx";
import { markOf, type TaskMarkKind } from "./sidebarTasks.ts";

/** The marks that ask for the person, each with its dot. The dot is all that sets such a row apart: its title stays as it is. */
export const ALERT_TONE: Partial<Record<TaskMarkKind, DotTone>> = { waiting: "wait", news: "new" };

/** The mark before a task's title: a dot in the color of what it says, or a spinner while it runs. */
export function TaskMark({ mark }: { mark: TaskMarkKind }) {
  if (mark === "running") return <Spinner size={12} />;
  const tone = mark === "done" ? "idle" : ALERT_TONE[mark];
  return tone ? <Dot tone={tone} /> : null;
}

interface TaskRowProps {
  task: TaskInfo;
  /** Concise muted line under the title. */
  second?: string;
  /** The project or the assistant it is filed under, said in its tooltip. */
  where?: string;
  /** When it was last touched, or done. */
  at: number;
  /** Where it stands, in words. */
  label: string;
  current: boolean;
  menu: MenuItem[];
  onOpen: () => void;
  onDone?: () => void;
  doneDisabled?: boolean;
  doneTooltip?: string;
  /** "Later", where it is offered (`canPark`). */
  onPark?: (until: number, note: string | undefined) => void;
  /** Set aside: "Look now" takes the place of "Later". */
  onUnpark?: () => void;
  /** Done: opened again. */
  onReopen?: () => void;
}

export function TaskRow({
  task,
  second,
  where,
  at,
  label,
  current,
  menu,
  onOpen,
  onDone,
  doneDisabled,
  doneTooltip,
  onPark,
  onUnpark,
  onReopen,
}: TaskRowProps) {
  const t = useT();
  const [parkOpen, setParkOpen] = useState(false);
  const done = task.attention === "done";
  return (
    <SidebarItem
      data-inbox-row=""
      data-conversation-id={task.id}
      data-task-id={done ? undefined : task.id}
      // Set aside or done, all of its list is: no mark would tell one from another.
      mark={
        done || task.attention === "parked" ? undefined : (
          <span role="img" aria-label={label}>
            <TaskMark mark={markOf(task)} />
          </span>
        )
      }
      name={task.title}
      muted={done}
      time={at > 0 && <RelativeTime at={at} />}
      second={second}
      current={current}
      held={parkOpen}
      where={where}
      menu={menu}
      onClick={onOpen}
      actions={
        <>
          {done && onReopen && (
            <Tooltip content={t("tasks.reopen")} side="top">
              <IconButton icon={IconArrowCornerUpLeft} size="sm" label={t("tasks.reopen")} title="" onClick={onReopen} />
            </Tooltip>
          )}
          {!done && onDone && (
            <Tooltip content={doneTooltip ?? t("tasks.markDone")} side="top">
              <span {...stylex.props(styles.tipWrap)}>
                <IconButton icon={IconCheckmark1} size="sm" label={t("tasks.markDone")} title="" disabled={doneDisabled} onClick={onDone} />
              </span>
            </Tooltip>
          )}
          {!done && onUnpark && (
            <Tooltip content={t("tasks.unpark")} side="top">
              <IconButton icon={IconEyeOpen} size="sm" label={t("tasks.unpark")} title="" onClick={onUnpark} />
            </Tooltip>
          )}
          {!done && onPark && (
            <ParkMenu
              title={task.title}
              onPark={onPark}
              onOpenChange={setParkOpen}
              trigger={({ open, triggerProps }) => (
                <Tooltip content={t("tasks.park.action")} side="top">
                  <IconButton {...triggerProps} icon={IconClock} size="sm" label={t("tasks.park.action")} title="" pressed={open} />
                </Tooltip>
              )}
            />
          )}
        </>
      }
    />
  );
}

const styles = stylex.create({
  tipWrap: { display: "inline-flex" },
});
