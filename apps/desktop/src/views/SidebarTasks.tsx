// The sidebar is a map: every project holds its open tasks, each in
// its place by zone (waits on you, new reply, running, quiet); only its mark changes with where it stands.
// What is set aside is on the "For you" page, as what is done is: it comes back here by itself.
import * as stylex from "@stylexjs/stylex";
import { type KeyboardEvent, useRef, useState } from "react";
import { WithDot } from "@/components/ui/Dot";
import { IconButton } from "@/components/ui/IconButton";
import { DropdownMenu, type MenuItem } from "@/components/ui/Menu";
import { Spinner } from "@/components/ui/Spinner";
import { Tooltip } from "@/components/ui/Tooltip";
import { IconDotGrid1x3Horizontal, IconFolder1, IconFolderAddRight, IconFolderOpen, IconPlusLarge } from "@/icons/central";
import { folderHoverMarker, sessionRowMarker } from "@/theme/markers.stylex";
import { colors } from "@/theme/tokens.stylex";
import type { TaskInfo } from "../../../../src/protocol.ts";
import type { AssistantInfo, ConversationInfo, ProjectInfo } from "../client.ts";
import { modalIsOpen } from "../components/focusTrap.ts";
import { PrMark } from "../components/PrMark.tsx";
import { draftStore } from "../drafts.ts";
import { prStateKey } from "../format.ts";
import { useT } from "../i18n.ts";
import { Icon } from "../icon.tsx";
import type { Page } from "../navigation.ts";
import { styles } from "./Sidebar.styles.ts";
import { SidebarMore, useOpened } from "./SidebarMore.tsx";
import { SidebarSection } from "./SidebarSection.tsx";
import { projectMenuItems, type TaskMenuHandlers, taskMenuItems } from "./tasks/sidebarMenus.ts";
import { emptyProjects, folderMark, isOpen, markOf, PROJECTS_SECTION, type TaskFolder, tasksByProject, tasksShown } from "./tasks/sidebarTasks.ts";
import { ALERT_TONE, TaskMark } from "./tasks/TaskRow.tsx";
import { useTaskListName, useTaskText } from "./tasks/taskText.ts";

/** Projects without a task, all behind one line. */
const EMPTY = "empty";

export interface SidebarTasksProps {
  page: Page;
  tasks: readonly TaskInfo[];
  conversations: readonly ConversationInfo[];
  projects: readonly ProjectInfo[];
  assistants: readonly AssistantInfo[];
  homeId: string;
  menu: TaskMenuHandlers;
  onPage: (page: Page) => void;
  folded: readonly string[];
  onFold: (id: string) => void;
  finishing: readonly string[];
  onNewTask: (project: string) => void;
  onAddProject: () => void;
  onEditProject: (id: string) => void;
}

export function SidebarTasks({
  page,
  tasks,
  conversations,
  projects,
  assistants,
  homeId,
  menu,
  onPage,
  folded,
  onFold,
  finishing,
  onNewTask,
  onAddProject,
  onEditProject,
}: SidebarTasksProps) {
  const { isLocal, onRevealInFinder } = menu;
  const t = useT();
  const listName = useTaskListName(assistants, homeId);
  const { rowLine, label } = useTaskText(listName);
  const treeRef = useRef<HTMLElement>(null);
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const { isOpened, toggleOpened } = useOpened();
  // Projects without tasks start folded, so they are kept the other way round from `folded`.
  const emptyKey = (id: string) => `${EMPTY}/${id}`;

  const rowMenu = (id: string, name: string, items: MenuItem[]) => (
    <DropdownMenu
      aria-label={t("nav.rowMenu", { name })}
      align="end"
      onOpenChange={(isOpen) => setOpenMenu((prev) => (isOpen ? id : prev === id ? null : prev))}
      items={items}
      trigger={({ triggerProps }) => (
        <Tooltip content={t("session.more")} side="top">
          <IconButton icon={IconDotGrid1x3Horizontal} size="sm" label={t("nav.rowMenu", { name })} title="" {...triggerProps} />
        </Tooltip>
      )}
    />
  );

  const selected = page.kind === "conversation" ? page.id : undefined;
  const sessionOf = new Map(conversations.filter((c) => c.kind === "session").map((c) => [c.id, c]));
  const projectById = new Map(projects.map((p) => [p.id, p]));
  const folders = tasksByProject(
    tasks,
    projects.map((p) => p.id),
  );

  const empty = emptyProjects(folders, selected);
  const listed = folders.filter((group) => !empty.includes(group));
  const withTasks = folders.filter((group) => group.tasks.length > 0).length;
  const showEmpty = isOpened(EMPTY);

  const isCurrent = (task: TaskInfo) => selected === task.id;

  /** Progressive arrow-key navigation across project headers, task rows, and "N more" buttons. */
  const onTreeKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (modalIsOpen() || document.querySelector("[data-menu]:not([data-ending-style])")) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const target = e.target instanceof HTMLElement ? e.target.closest<HTMLElement>("[data-tree-item]") : null;
    if (!target || !treeRef.current) return;
    const items = Array.from(treeRef.current.querySelectorAll<HTMLElement>("[data-tree-item]"));
    const index = items.indexOf(target);
    if (index < 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      items[Math.min(index + 1, items.length - 1)]?.focus();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      items[Math.max(index - 1, 0)]?.focus();
    } else if (e.key === "Home") {
      e.preventDefault();
      items[0]?.focus();
    } else if (e.key === "End") {
      e.preventDefault();
      items[items.length - 1]?.focus();
    } else if (e.key === "ArrowRight") {
      const groupId = target.dataset.treeGroup;
      if (!groupId) return;
      e.preventDefault();
      if (target.getAttribute("aria-expanded") === "false") {
        target.click();
      } else {
        treeRef.current.querySelector<HTMLElement>(`[data-tree-parent="${CSS.escape(groupId)}"]`)?.focus();
      }
    } else if (e.key === "ArrowLeft") {
      const groupId = target.dataset.treeGroup;
      if (groupId && target.getAttribute("aria-expanded") === "true") {
        e.preventDefault();
        target.click();
        return;
      }
      const parentId = target.dataset.treeParent;
      if (parentId) {
        e.preventDefault();
        treeRef.current.querySelector<HTMLElement>(`[data-tree-group="${CSS.escape(parentId)}"]`)?.focus();
      }
    }
  };

  const taskRow = (task: TaskInfo, parentId: string, interactive: boolean) => {
    const session = sessionOf.get(task.id);
    const current = isCurrent(task);
    const mark = markOf(task);
    const says = rowLine(task);
    const settled = session?.setup !== "preparing" && session?.setup !== "failed";
    const pr = settled && session?.pr?.tone === "failed" ? session.pr : undefined;
    const hasDraft = !current && draftStore.hasDraft(task.id);
    const menuOpen = openMenu === task.id;
    const tipText = task.title.length > 22 ? (says ? `${task.title} · ${says}` : task.title) : says;

    const meta = hasDraft ? (
      <span {...stylex.props(styles.navMeta, styles.sessionMeta, styles.navDraftMeta, menuOpen && styles.sessionMetaHidden)}>{t("nav.draft")}</span>
    ) : pr ? (
      <span {...stylex.props(styles.navMeta, styles.sessionMeta, menuOpen && styles.sessionMetaHidden)} title={`PR #${pr.number} · ${t(prStateKey(pr.tone))}`}>
        <PrMark number={pr.number} tone={pr.tone} iconOnly />
      </span>
    ) : null;

    return (
      <div
        key={task.id}
        {...stylex.props(styles.sessionRow, current && styles.sessionRowCurrent, menuOpen && !current && styles.sessionRowMenuOpen, sessionRowMarker)}
        data-task-id={task.id}
        data-unread={session?.unread || undefined}
        data-current={current || undefined}
      >
        <Tooltip content={tipText} side="right" delay={650} disabled={!interactive || menuOpen || !tipText}>
          <button
            type="button"
            data-shot="nav-task"
            data-tree-item={interactive ? "" : undefined}
            data-tree-parent={interactive ? parentId : undefined}
            data-conversation-id={task.id}
            {...stylex.props(styles.navItem, styles.navSession)}
            aria-current={current ? "page" : undefined}
            onClick={() => onPage({ kind: "conversation", id: task.id })}
          >
            <span {...stylex.props(local.mark)} role="img" aria-label={label(task)}>
              <TaskMark mark={mark} />
            </span>
            <span {...stylex.props(styles.navTitle)}>{task.title}</span>
            {meta}
          </button>
        </Tooltip>
        <span {...stylex.props(styles.sessionActions, current && styles.sessionActionsCurrent, menuOpen && local.actionsOpen)}>
          {finishing.includes(task.id) && (
            <span {...stylex.props(local.spin)} role="status" aria-label={t("tasks.markDone")}>
              <Spinner size={12} />
            </span>
          )}
          {rowMenu(task.id, task.title, taskMenuItems(t, task, session, menu))}
        </span>
      </div>
    );
  };

  const folder = ({ id, tasks: rows, parked }: TaskFolder) => {
    // None for the tasks in no project.
    const project = projectById.get(id);
    const title = project?.title ?? t("nav.noProject");
    // One that is open stays until the person moves on.
    const here = parked.filter(isCurrent);
    const has = rows.length + here.length > 0;
    const open = has ? !folded.includes(id) : isOpened(emptyKey(id));
    const menuOpen = openMenu === id;
    const mark = open ? "none" : folderMark(rows);
    const holdsCurrent = !open && [...rows, ...here].some(isCurrent);
    const limit = tasksShown(rows, withTasks);
    const brief = rows.filter((task, i) => i < limit || isCurrent(task));
    const more = rows.length - brief.length;
    const all = isOpened(id);

    return (
      <section key={id} aria-label={title}>
        <div
          {...stylex.props(
            stylex.defaultMarker(),
            styles.folderRow,
            menuOpen && styles.folderRowMenuOpen,
            holdsCurrent && styles.folderRowActiveCollapsed,
            project && folderHoverMarker,
          )}
          data-project-id={project?.id}
          data-empty={!has || undefined}
          data-menu-open={menuOpen || undefined}
        >
          <button
            type="button"
            data-tree-item=""
            data-tree-group={id}
            {...stylex.props(styles.folderToggle)}
            aria-expanded={open}
            aria-description={mark !== "none" && rows[0] ? label(rows[0]) : undefined}
            onClick={() => (has ? onFold(id) : toggleOpened(emptyKey(id)))}
          >
            <span {...stylex.props(styles.folderLead)} aria-hidden="true">
              <WithDot icon tone={ALERT_TONE[mark]}>
                <Icon icon={open ? IconFolderOpen : IconFolder1} className={stylex.props(styles.folderIcon).className} />
              </WithDot>
            </span>
            <span {...stylex.props(styles.folderTitle)} title={title}>
              {title}
            </span>
          </button>
          {/* An open folder shows its tasks; a folded one their count and the most urgent mark among them (a dot on its icon). */}
          {!open && rows.length > 0 && (
            <span {...stylex.props(styles.folderMeta, menuOpen && styles.folderMetaHidden)} aria-hidden="true">
              {mark === "running" && <TaskMark mark={mark} />}
              <span {...stylex.props(styles.folderCount)}>{rows.length}</span>
            </span>
          )}
          {project && (
            <span {...stylex.props(styles.folderActions, holdsCurrent && styles.folderActionsCurrent, menuOpen && styles.folderActionsOpen)}>
              <Tooltip content={t("tasks.new")} side="top">
                <IconButton icon={IconPlusLarge} size="sm" label={t("tasks.new")} title="" onClick={() => onNewTask(project.id)} />
              </Tooltip>
              <DropdownMenu
                aria-label={t("nav.projectMenu", { project: title })}
                align="end"
                onOpenChange={(isOpen) => setOpenMenu((prev) => (isOpen ? id : prev === id ? null : prev))}
                items={projectMenuItems(t, project, { isLocal, onEditProject, onRevealInFinder })}
                trigger={({ triggerProps }) => (
                  <Tooltip content={t("nav.projectMenu", { project: title })} side="top">
                    <IconButton icon={IconDotGrid1x3Horizontal} size="sm" label={t("nav.projectMenu", { project: title })} title="" {...triggerProps} />
                  </Tooltip>
                )}
              />
            </span>
          )}
        </div>
        <div {...stylex.props(styles.folderFold, open && styles.folderFoldOpen)} inert={!open || undefined} aria-hidden={!open || undefined}>
          <div {...stylex.props(styles.folderFoldInner)}>
            <div {...stylex.props(styles.folderSessions)}>
              {!has && <div {...stylex.props(local.emptyRow)}>{t(parked.length > 0 ? "nav.allParked" : "nav.empty")}</div>}
              {(all ? rows : brief).map((task) => taskRow(task, id, open))}
              {here.map((task) => taskRow(task, id, open))}
              {more > 0 && (
                <SidebarMore
                  open={all}
                  label={t("nav.showMoreCount", { count: more })}
                  data-tree-item={open ? "" : undefined}
                  data-tree-parent={open ? id : undefined}
                  onClick={() => toggleOpened(id)}
                />
              )}
            </div>
          </div>
        </div>
      </section>
    );
  };

  // The server sends them the most urgent first.
  const openTasks = tasks.filter(isOpen);
  const urgent = folderMark(openTasks);

  return (
    <SidebarSection
      ref={treeRef}
      xstyle={local.tree}
      onKeyDown={onTreeKeyDown}
      title={t("nav.projects")}
      open={!folded.includes(PROJECTS_SECTION)}
      onToggle={() => onFold(PROJECTS_SECTION)}
      count={projects.length}
      mark={urgent}
      markLabel={openTasks[0] && urgent !== "none" ? label(openTasks[0]) : undefined}
      actions={
        <Tooltip content={t("nav.addProjectMenu")} side="top">
          <IconButton icon={IconFolderAddRight} size="sm" label={t("nav.addProjectMenu")} title="" onClick={onAddProject} />
        </Tooltip>
      }
    >
      {listed.map(folder)}
      {showEmpty && empty.map(folder)}
      {empty.length > 0 && (
        <SidebarMore open={showEmpty} label={t("nav.emptyProjects", { count: empty.length })} data-tree-item="" onClick={() => toggleOpened(EMPTY)} />
      )}
      {/* Nothing here yet: the way to add a first project is in sight, not only on hover. */}
      {folders.length === 0 && (
        <button type="button" data-tree-item="" {...stylex.props(styles.navItem, local.addFirst)} onClick={onAddProject}>
          <span {...stylex.props(styles.folderLead)} aria-hidden="true">
            <Icon icon={IconFolderAddRight} className={stylex.props(styles.folderIcon).className} />
          </span>
          <span {...stylex.props(styles.navTitle)}>{t("nav.addProjectMenu")}</span>
        </button>
      )}
    </SidebarSection>
  );
}

const local = stylex.create({
  tree: { marginTop: 16 },
  actionsOpen: { opacity: 1, pointerEvents: "auto" },
  spin: { display: "grid", placeItems: "center", width: 24, height: 24 },
  mark: { flexShrink: 0, display: "grid", placeItems: "center", width: 16, height: 16 },
  // An open project without tasks: a word, not a row to press, in line with the task titles.
  emptyRow: { display: "flex", alignItems: "center", height: 26, paddingLeft: 32, fontSize: 12, color: colors.muted },
  addFirst: { color: colors.muted },
});
