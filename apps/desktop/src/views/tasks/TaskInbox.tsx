// The "For you" list, beside the icons: across projects, what waits on the person now (waiting on you, new replies), what
// waits to be started (what they asked to note, then suggestions) and what runs; what is set aside; what is done, all of
// it. The row picked opens beside the list.
import * as stylex from "@stylexjs/stylex";
import { useInfiniteQuery } from "@tanstack/react-query";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import type { MenuItem } from "@/components/ui/Menu";
import { ScrollArea } from "@/components/ui/ScrollArea";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { IconArrowCornerUpLeft, IconExclamationTriangle, IconTextEdit } from "@/icons/central";
import type { SuggestionInfo, TaskInfo } from "../../../../../src/protocol.ts";
import type { AssistantInfo, GookoClient } from "../../client.ts";
import { modalIsOpen } from "../../components/focusTrap.ts";
import { useT } from "../../i18n.ts";
import type { Page } from "../../navigation.ts";
import { tasksFromOlderServer } from "../../olderServer.ts";
import { styles as sidebarStyles } from "../Sidebar.styles.ts";
import { SidebarMore, useOpened } from "../SidebarMore.tsx";
import { SidebarSection } from "../SidebarSection.tsx";
import { SuggestionRow } from "./SuggestionRow.tsx";
import { type TaskMenuHandlers, taskMenuItems } from "./sidebarMenus.ts";
import { folderMark, type TaskMarkKind } from "./sidebarTasks.ts";
import { TaskRow } from "./TaskRow.tsx";
import { sessionBusy } from "./taskFinish.ts";
import {
  canPark,
  type DoneSpan,
  doneGroups,
  type HeldRow,
  parkedTasks,
  runningTasks,
  SUGGESTIONS_SHOWN,
  type TaskFilter,
  type WaitingZone,
  waitingSections,
} from "./taskList.ts";
import { dismissItems, useSuggestionActions, useTaskActions, useTaskListName, useTaskScope, useTaskText } from "./taskText.ts";

const DONE_PAGE = 50;
const DONE_HEADING = {
  today: "tasks.done.today",
  yesterday: "tasks.done.yesterday",
  week: "tasks.done.week",
  month: "tasks.done.month",
  earlier: "tasks.done.earlier",
} as const satisfies Record<DoneSpan, string>;
const ZONE_HEADING = { waiting: "tasks.section.waiting", news: "tasks.section.news" } as const satisfies Record<WaitingZone, string>;
// Folded and kept as the sidebar's folders are, so no project's ids.
const ZONE_SECTION = { waiting: ":for-you", news: ":news" } as const satisfies Record<WaitingZone, string>;
const ASKED_SECTION = ":asked";
const NOTICED_SECTION = ":noticed";
const RUNNING_SECTION = ":running";
const DONE_SECTION = ":done";

/** Whether a row would only say again what its heading does: "New reply" under "New replies". */
const saysHeading = ({ row: { word, line, until } }: TaskInfo): boolean => !line && !until && (word === "reply" || word === "running" || word === "done");

interface TaskInboxProps {
  readonly client: GookoClient;
  readonly page: Page;
  readonly tasks: readonly TaskInfo[];
  /** What waits to be started: what the person asked to note, and what scheduled tasks and assistants noticed. */
  readonly suggestions: readonly SuggestionInfo[];
  readonly assistants: readonly AssistantInfo[];
  /** The person's own Gooko: the list a task goes on unless an assistant is picked. */
  readonly homeId: string;
  readonly folded: readonly string[];
  readonly onFold: (id: string) => void;
  readonly onPage: (page: Page) => void;
  /** What a task's menu and buttons do, the same as in the projects' list. */
  readonly menu: TaskMenuHandlers;
}

export function TaskInbox({ client, page, tasks, suggestions, assistants, homeId, folded, onFold, onPage, menu }: TaskInboxProps) {
  const t = useT();
  const listName = useTaskListName(assistants, homeId);
  const { rowLine, label } = useTaskText(listName);
  const actions = useTaskActions(client);
  const open = (id: string, title?: string) => onPage({ kind: "tasks", id, title });
  const suggestionActions = useSuggestionActions(client, open);
  const listRootRef = useRef<HTMLDivElement>(null);
  const [filter, setFilter] = useState<TaskFilter>("waiting");
  const [held, setHeld] = useState<HeldRow>();
  const { isOpened, toggleOpened } = useOpened();
  const picked = page.kind === "tasks" ? page : undefined;

  const scopeOf = useTaskScope(client, listName, homeId);
  const sessionOf = useMemo(() => new Map(client.conversations.filter((c) => c.kind === "session").map((c) => [c.id, c])), [client.conversations]);
  const kept = held?.id === picked?.id ? held : undefined;
  const sections = useMemo(() => waitingSections(tasks, kept), [tasks, kept]);
  const running = useMemo(() => runningTasks(tasks).filter((task) => task.id !== kept?.id), [tasks, kept]);
  const parked = useMemo(() => parkedTasks(tasks), [tasks]);
  // The live list has only the last days' finished ones; the others are asked for, a page at a time.
  const history = useInfiniteQuery({
    queryKey: ["task-history"],
    queryFn: ({ pageParam }) =>
      client.request<{ tasks: readonly TaskInfo[]; more: boolean }>("task_history", { limit: DONE_PAGE, ...(pageParam ? { after: pageParam } : {}) }),
    initialPageParam: undefined as { doneAt?: number; id: string } | undefined,
    getNextPageParam: ({ more, tasks: page }) => {
      const last = page.at(-1);
      return more && last ? { doneAt: last.doneAt, id: last.id } : undefined;
    },
    enabled: filter === "done",
  });
  const done = useMemo(() => doneGroups(history.data?.pages.flatMap((page) => tasksFromOlderServer(page.tasks)) ?? [], tasks), [history.data, tasks]);
  const asked = useMemo(() => suggestions.filter((s) => s.asked), [suggestions]);
  const noticed = useMemo(() => suggestions.filter((s) => !s.asked), [suggestions]);
  const start = (s: SuggestionInfo) => suggestionActions.start(s.id);

  const suggestionMenu = (s: SuggestionInfo): MenuItem[] => [
    { label: t("tasks.suggestion.start"), onSelect: () => void start(s) },
    ...(s.asked
      ? [{ label: t("tasks.suggestion.remove"), divider: true, onSelect: () => suggestionActions.dismiss(s.id) }]
      : dismissItems(t, (reason) => suggestionActions.dismiss(s.id, reason)).map((item, i) => ({ ...item, divider: i === 0 }))),
  ];

  const menuOf = (task: TaskInfo): MenuItem[] =>
    task.attention === "done"
      ? [
          { label: t("tasks.reopen"), icon: IconArrowCornerUpLeft, onSelect: () => void actions.reopen(task) },
          { label: t("tasks.rename"), icon: IconTextEdit, onSelect: () => menu.onRename(task.id, task.title) },
        ]
      : taskMenuItems(t, task, sessionOf.get(task.id), menu);

  /** Linear-style J/K (window-wide, but for the text fields) and Up/Down (within the list) across the rows in sight. */
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (modalIsOpen() || document.querySelector("[data-menu]:not([data-ending-style])")) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target;
      if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || (target instanceof HTMLElement && target.isContentEditable)) return;
      const root = listRootRef.current;
      if (!root) return;
      const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      const key = e.key;
      const isJK = key === "j" || key === "k";
      const isArrow = key === "ArrowDown" || key === "ArrowUp";
      if (!isJK && !isArrow) return;
      if (isArrow && (!active || !root.contains(active))) return;
      const rows = Array.from(root.querySelectorAll<HTMLElement>("[data-inbox-row]")).filter((row) => !row.closest("[inert]"));
      if (rows.length === 0) return;
      const focused = active ? rows.indexOf(active) : -1;
      const current = focused >= 0 ? focused : rows.findIndex((row) => row.ariaCurrent === "page");
      e.preventDefault();
      if (key === "ArrowDown" || key === "j") {
        rows[current < 0 ? 0 : Math.min(current + 1, rows.length - 1)]?.focus();
      } else {
        rows[current < 0 ? rows.length - 1 : Math.max(current - 1, 0)]?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const row = (task: TaskInfo, onOpen: () => void, at = task.updatedAt) => {
    const busy = sessionBusy(sessionOf.get(task.id));
    const isDone = task.attention === "done";
    const where = scopeOf(task);
    return (
      <TaskRow
        key={task.id}
        task={task}
        second={(!saysHeading(task) && rowLine(task)) || where || rowLine(task)}
        where={where}
        at={at}
        label={label(task)}
        current={picked?.id === task.id}
        menu={menuOf(task)}
        onOpen={onOpen}
        onDone={!isDone ? () => menu.onDone(task) : undefined}
        doneDisabled={busy}
        doneTooltip={busy ? t("tasks.stopFirst") : t("tasks.markDone")}
        onPark={canPark(task) ? (until, note) => menu.onPark(task, until, note) : undefined}
        onUnpark={task.attention === "parked" ? () => menu.onUnpark(task) : undefined}
        onReopen={isDone ? () => void actions.reopen(task) : undefined}
      />
    );
  };
  const rows = (items: readonly TaskInfo[]) => items.map((task) => row(task, () => open(task.id, task.title), task.doneAt));

  const section = (key: string, title: string, count: number, children: ReactNode, mark: TaskMarkKind = "none") => (
    <SidebarSection key={key} title={title} open={!folded.includes(key)} onToggle={() => onFold(key)} count={count} mark={mark}>
      {children}
    </SidebarSection>
  );
  const suggestionRows = (items: readonly SuggestionInfo[]) =>
    items.map((s) => (
      <SuggestionRow
        key={s.id}
        suggestion={s}
        where={scopeOf(s)}
        current={picked?.suggestion === s.id}
        menu={suggestionMenu(s)}
        busy={suggestionActions.isBusy(s.id)}
        onOpen={() => onPage({ kind: "tasks", suggestion: s.id })}
        onStart={() => void start(s)}
      />
    ));

  const allNoticed = isOpened(NOTICED_SECTION);
  const waiting = (
    <>
      {sections.map(({ zone, tasks: items }) =>
        section(
          ZONE_SECTION[zone],
          t(ZONE_HEADING[zone]),
          items.length,
          items.map((task, index) =>
            row(task, () => {
              setHeld({ id: task.id, zone, index });
              open(task.id, task.title);
            }),
          ),
          folderMark(items),
        ),
      )}
      {asked.length > 0 && section(ASKED_SECTION, t("tasks.section.asked"), asked.length, suggestionRows(asked))}
      {noticed.length > 0 &&
        section(
          NOTICED_SECTION,
          t("tasks.section.suggestions"),
          noticed.length,
          <>
            {suggestionRows(allNoticed ? noticed : noticed.slice(0, SUGGESTIONS_SHOWN))}
            {noticed.length > SUGGESTIONS_SHOWN && (
              <SidebarMore
                open={allNoticed}
                label={t("tasks.moreSuggestions", { count: noticed.length - SUGGESTIONS_SHOWN })}
                onClick={() => toggleOpened(NOTICED_SECTION)}
              />
            )}
          </>,
        )}
      {/* What runs asks for nothing: last, and closed until it is opened. */}
      {running.length > 0 && (
        <SidebarSection
          title={t("tasks.section.running")}
          open={isOpened(RUNNING_SECTION)}
          onToggle={() => toggleOpened(RUNNING_SECTION)}
          count={running.length}
          mark="running"
        >
          {rows(running)}
        </SidebarSection>
      )}
    </>
  );

  const doneList = () => {
    if (done.length > 0)
      return (
        <>
          {done.map((group) => section(`${DONE_SECTION}/${group.span}`, t(DONE_HEADING[group.span]), group.tasks.length, rows(group.tasks)))}
          {history.hasNextPage && (
            <Button size="sm" variant="ghost" loading={history.isFetchingNextPage} xstyle={styles.olderDone} onClick={() => void history.fetchNextPage()}>
              {t("tasks.done.more")}
            </Button>
          )}
        </>
      );
    if (history.isPending) return null;
    if (history.isError)
      return (
        <EmptyState
          bare
          icon={IconExclamationTriangle}
          title={t("tasks.done.failed")}
          text={history.error.message}
          xstyle={styles.empty}
          action={
            <Button size="sm" variant="secondary" loading={history.isFetching} onClick={() => void history.refetch()}>
              {t("settings.retry")}
            </Button>
          }
        />
      );
    return <EmptyState bare icon={null} title={t("tasks.doneEmpty")} xstyle={styles.empty} />;
  };

  return (
    <div ref={listRootRef} {...stylex.props(styles.root)}>
      <SegmentedControl<TaskFilter>
        kind="tabs"
        aria-label={t("tasks.title")}
        value={filter}
        onChange={setFilter}
        xstyle={styles.tabs}
        options={[
          { value: "waiting", label: t("tasks.tab.waiting") },
          { value: "parked", label: t("tasks.tab.parked"), count: parked.length > 0 ? parked.length : undefined },
          { value: "done", label: t("tasks.tab.done") },
        ]}
      />
      <ScrollArea fade xstyle={sidebarStyles.listScroll}>
        <div {...stylex.props(sidebarStyles.list, styles.sections)}>
          {filter === "waiting" && waiting}
          {filter === "parked" &&
            (parked.length > 0 ? (
              <div {...stylex.props(sidebarStyles.group)}>{rows(parked)}</div>
            ) : (
              <EmptyState bare icon={null} title={t("tasks.parkedEmpty")} text={t("tasks.parkedEmptyHint")} xstyle={styles.empty} />
            ))}
          {filter === "done" && doneList()}
        </div>
      </ScrollArea>
    </div>
  );
}

const styles = stylex.create({
  root: { flex: 1, minHeight: 0, display: "flex", flexDirection: "column" },
  // On the gray itself: no tray, only the picked one raised, as on the panel's bar. Level with the first icon, and its first
  // word on the line of the headings below.
  tabs: { alignSelf: "flex-start", marginTop: 5, marginInline: 6, maxWidth: "calc(100% - 12px)", backgroundColor: "transparent" },
  sections: { gap: 16 },
  empty: { marginTop: 32, paddingInline: 12 },
  olderDone: { justifySelf: "start" },
});
