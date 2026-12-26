// The sidebar: under its title bar the column of icons (SidebarRail.tsx) and, beside it, the assistants
// (SidebarAssistants.tsx) and the projects with their tasks (SidebarTasks.tsx), or the settings pages.

import * as stylex from "@stylexjs/stylex";
import { memo, type ReactNode, type PointerEvent as ReactPointerEvent, useCallback, useEffect, useMemo, useRef, useState, ViewTransition } from "react";
import { Badge } from "@/components/ui/Badge";
import { IconButton } from "@/components/ui/IconButton";
import { ContextMenu, type ContextMenuItem } from "@/components/ui/Menu";
import { ScrollArea } from "@/components/ui/ScrollArea";
import { Spinner } from "@/components/ui/Spinner";
import { Tooltip } from "@/components/ui/Tooltip";
import { IconFolderAddRight, IconPencil, IconSettingsGear2, IconSidebarSimpleLeftWide, IconStopCircle } from "@/icons/central";
import type { TaskCounts, TaskInfo } from "../../../../src/protocol.ts";
import type { AssistantInfo, ConnectionStatus, ConversationInfo, ProjectInfo } from "../client.ts";
import { useDraftRevision } from "../drafts.ts";
import { connectionStatusKey, connectionTone } from "../format.ts";
import { useT } from "../i18n.ts";
import type { Page, SettingsSection } from "../navigation.ts";
import { projectSectionId } from "../navigation.ts";
import type { ServerCompat } from "../protocolCompat.ts";
import { ServerCompatBanner } from "./ServerCompatBanner.tsx";
import { UpdateBanner } from "./UpdateBanner.tsx";

export { type Page, projectSectionId, type SettingsSection };

import { styles } from "./Sidebar.styles.ts";
import { SidebarAssistants } from "./SidebarAssistants.tsx";
import { SidebarRail } from "./SidebarRail.tsx";
import { SidebarTasks } from "./SidebarTasks.tsx";
import { SettingsSidebarNav } from "./settings/SettingsSidebarNav.tsx";
import { projectMenuItems, type TaskMenuHandlers, taskMenuItems } from "./tasks/sidebarMenus.ts";

const COLLAPSED_KEY = "gooko.collapsedFolders";

function readStringList(key: string): string[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(key) ?? "[]") as unknown;
    return Array.isArray(parsed) ? Array.from(new Set(parsed.filter((item): item is string => typeof item === "string"))) : [];
  } catch {
    return [];
  }
}

function writeStringList(key: string, items: string[]) {
  try {
    localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // Ignore storage quota or private-mode failures.
  }
}

export interface SidebarProps {
  page: Page;
  conversations: readonly ConversationInfo[];
  projects: readonly ProjectInfo[];
  assistants: readonly AssistantInfo[];
  status: ConnectionStatus;
  isLocal: boolean;
  /** Settings shows the members page (the owner, on a server that takes members). */
  showMembers?: boolean;
  /** Whether the server speaks this app's protocol version (src/protocolCompat.ts). */
  compat: ServerCompat;
  width: number;
  minWidth: number;
  maxWidth: number;
  resizing: boolean;
  collapsed?: boolean;
  /** The person's tasks: what the list shows. */
  tasks: readonly TaskInfo[];
  taskCounts: TaskCounts;
  homeId: string;
  onTaskDone: (task: TaskInfo) => Promise<unknown>;
  onTaskPark: (task: TaskInfo, until: number, note?: string) => void;
  onTaskUnpark: (task: TaskInfo) => void;
  /** Opens "New task", with a project named when it is asked for from one. */
  onNewTask: (project?: string) => void;
  onPage: (page: Page) => void;
  onBackFromSettings: () => void;
  onCollapse: () => void;
  /** Back to the conversation that was open last. */
  onChats: () => void;
  onOpenCommand: () => void;
  onEditAssistant: (id: string) => void;
  onAddProject: () => void;
  onEditProject: (id: string) => void;
  onStopConversation: (id: string) => void;
  onRename: (id: string, title: string) => void;
  onRevealInFinder?: (path: string) => void;
  onResizeStart: (e: ReactPointerEvent<HTMLElement>) => void;
  onResizeReset: () => void;
  onResizeStep: (delta: number) => void;
  /** The pointer (or focus) rests on a conversation: load it ahead of the click. */
  onPrefetch?: (id: string) => void;
  /** The getting-started guide, at the foot of the list. */
  guide?: ReactNode;
}

export const Sidebar = memo(function Sidebar({
  page,
  conversations,
  projects,
  assistants,
  status,
  isLocal,
  showMembers,
  compat,
  width,
  minWidth,
  maxWidth,
  resizing,
  collapsed: sidebarCollapsed = false,
  tasks,
  taskCounts,
  homeId,
  onTaskDone,
  onTaskPark,
  onTaskUnpark,
  onNewTask,
  onPage,
  onBackFromSettings,
  onCollapse,
  onChats,
  onOpenCommand,
  onEditAssistant,
  onAddProject,
  onEditProject,
  onStopConversation,
  onRename,
  onRevealInFinder,
  onResizeStart,
  onResizeReset,
  onResizeStep,
  guide,
  onPrefetch,
}: SidebarProps) {
  // Resting on a conversation for a moment loads it (passing over the list doesn't), so it opens with its messages.
  const prefetchRef = useRef<{ id?: string; timer?: ReturnType<typeof setTimeout> }>({});
  const prefetchFrom = useCallback(
    (target: EventTarget | null) => {
      const id = target instanceof Element ? target.closest<HTMLElement>("[data-conversation-id]")?.dataset.conversationId : undefined;
      const pending = prefetchRef.current;
      if (id === pending.id) return;
      clearTimeout(pending.timer);
      prefetchRef.current = { id, timer: id && onPrefetch ? setTimeout(() => onPrefetch(id), 80) : undefined };
    },
    [onPrefetch],
  );
  const t = useT();
  const selected = page.kind === "conversation" ? page.id : undefined;
  useDraftRevision(selected);
  const [collapsed, setCollapsed] = useState<string[]>(() => readStringList(COLLAPSED_KEY));

  const toggle = useCallback((id: string) => {
    setCollapsed((prev) => {
      const next = prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id];
      writeStringList(COLLAPSED_KEY, next);
      return next;
    });
  }, []);

  const main = conversations.find((c) => c.kind === "main");

  const [finishing, setFinishing] = useState<readonly string[]>([]);
  const finishingRef = useRef<readonly string[]>([]);
  const finishTask = useCallback(
    (task: TaskInfo) => {
      if (finishingRef.current.includes(task.id)) return;
      finishingRef.current = [...finishingRef.current, task.id];
      setFinishing(finishingRef.current);
      void onTaskDone(task).finally(() => {
        finishingRef.current = finishingRef.current.filter((id) => id !== task.id);
        setFinishing(finishingRef.current);
      });
    },
    [onTaskDone],
  );
  const taskMenu = useMemo<TaskMenuHandlers>(
    () => ({
      isLocal,
      onDone: finishTask,
      onPark: onTaskPark,
      onUnpark: onTaskUnpark,
      onRename,
      onStop: onStopConversation,
      onRevealInFinder,
    }),
    [isLocal, finishTask, onTaskPark, onTaskUnpark, onRename, onStopConversation, onRevealInFinder],
  );
  const isSettings = page.kind === "settings";
  useEffect(() => {
    if (isSettings) prefetchFrom(null);
  }, [isSettings, prefetchFrom]);
  useEffect(() => () => prefetchFrom(null), [prefetchFrom]);

  const buildContextItems = useCallback(
    (target: HTMLElement): ContextMenuItem[] => {
      if (target.closest<HTMLElement>("[data-main-assistant]") && main) {
        return [
          ...(main.running ? [{ label: t("nav.stop"), icon: IconStopCircle, onSelect: () => onStopConversation(main.id) }] : []),
          { label: t("assistants.settings"), icon: IconSettingsGear2, onSelect: () => onPage({ kind: "settings", section: "assistants" }) },
        ];
      }
      const assistantId = target.closest<HTMLElement>("[data-assistant-id]")?.dataset.assistantId;
      if (assistantId) {
        const a = assistants.find((item) => item.id === assistantId);
        const conv = a ? conversations.find((c) => c.id === a.conversationId) : undefined;
        if (!a || !conv) return [];
        return [
          ...(conv.running ? [{ label: t("nav.stop"), icon: IconStopCircle, onSelect: () => onStopConversation(conv.id) }] : []),
          { label: t("assistants.edit"), icon: IconSettingsGear2, onSelect: () => onEditAssistant(a.id) },
        ];
      }
      const taskId = target.closest<HTMLElement>("[data-task-id]")?.dataset.taskId;
      const task = taskId ? tasks.find((item) => item.id === taskId) : undefined;
      if (task) {
        const session = conversations.find((c) => c.id === task.id);
        return taskMenuItems(t, task, session, taskMenu);
      }
      const projectId = target.closest<HTMLElement>("[data-project-id]")?.dataset.projectId;
      if (projectId) {
        const p = projects.find((item) => item.id === projectId);
        if (!p) return [];
        return projectMenuItems(t, p, { isLocal, onEditProject, onRevealInFinder, onNewTask });
      }
      return [
        { label: t("tasks.new"), icon: IconPencil, shortcut: "⌘N", onSelect: () => onNewTask() },
        { label: t("nav.addProject"), icon: IconFolderAddRight, onSelect: onAddProject },
      ];
    },
    [
      main,
      assistants,
      conversations,
      projects,
      tasks,
      taskMenu,
      isLocal,
      onRevealInFinder,
      onPage,
      onStopConversation,
      onEditProject,
      onAddProject,
      onEditAssistant,
      onNewTask,
      t,
    ],
  );

  const connectionLabel = t(connectionStatusKey(status));
  const connBadge =
    status === "connected" ? null : (
      <Badge
        size="sm"
        tone={connectionTone(status)}
        icon={status === "connecting" ? <Spinner size={11} /> : undefined}
        dot={status !== "connecting"}
        live={status === "offline"}
      >
        {connectionLabel}
      </Badge>
    );

  return (
    <aside
      {...stylex.props(styles.side, sidebarCollapsed && styles.sideCollapsed)}
      inert={sidebarCollapsed || undefined}
      aria-hidden={sidebarCollapsed || undefined}
    >
      <div data-drag-region="" {...stylex.props(styles.head)}>
        <Tooltip content={t("nav.collapse")} shortcut="⌘B" side="bottom">
          <IconButton icon={IconSidebarSimpleLeftWide} label={t("nav.collapse")} title="" xstyle={styles.noDrag} onClick={onCollapse} />
        </Tooltip>
      </div>
      <div {...stylex.props(styles.body)}>
        <SidebarRail page={page} taskCounts={taskCounts} onPage={onPage} onChats={onChats} onOpenCommand={onOpenCommand} />
        <div {...stylex.props(styles.column)}>
          {isSettings ? (
            <ViewTransition
              key="settings"
              default="none"
              enter={{ "settings-enter": "vt-fade", default: "none" }}
              exit={{ "settings-exit": "vt-fade", default: "none" }}
            >
              <SettingsSidebarNav section={page.section} onBack={onBackFromSettings} onPage={onPage} showMembers={showMembers} devicesBadge={connBadge} />
            </ViewTransition>
          ) : (
            <ViewTransition
              key="main"
              default="none"
              enter={{ "settings-exit": "vt-fade", default: "none" }}
              exit={{ "settings-enter": "vt-fade", default: "none" }}
            >
              <ContextMenu aria-label="Gooko" items={buildContextItems}>
                <nav
                  key="main"
                  {...stylex.props(styles.mainPane)}
                  aria-label="Gooko"
                  onPointerOver={(e) => prefetchFrom(e.target)}
                  onPointerLeave={() => prefetchFrom(null)}
                  onFocus={(e) => prefetchFrom(e.target)}
                  onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && prefetchFrom(null)}
                >
                  <ScrollArea fade xstyle={styles.listScroll}>
                    <div {...stylex.props(styles.list)}>
                      <SidebarAssistants
                        conversations={conversations}
                        assistants={assistants}
                        selected={selected}
                        folded={collapsed}
                        onFold={toggle}
                        onPage={onPage}
                      />
                      <SidebarTasks
                        page={page}
                        tasks={tasks}
                        conversations={conversations}
                        projects={projects}
                        assistants={assistants}
                        homeId={homeId}
                        menu={taskMenu}
                        onPage={onPage}
                        folded={collapsed}
                        onFold={toggle}
                        finishing={finishing}
                        onNewTask={onNewTask}
                        onAddProject={onAddProject}
                        onEditProject={onEditProject}
                      />
                    </div>
                  </ScrollArea>
                </nav>
              </ContextMenu>
            </ViewTransition>
          )}
          {!isSettings && (
            <div {...stylex.props(styles.foot)}>
              <ServerCompatBanner compat={compat} owner={showMembers === true} />
              <UpdateBanner onOpenNotes={() => onPage({ kind: "settings", section: "about" })} />
              {guide}
              {connBadge && (
                <Tooltip content={connectionLabel} side="top">
                  <button type="button" {...stylex.props(styles.footStatus)} onClick={() => onPage({ kind: "settings", section: "devices" })}>
                    {connBadge}
                  </button>
                </Tooltip>
              )}
            </div>
          )}
        </div>
      </div>
      <hr
        {...stylex.props(styles.resize, resizing && styles.resizeActive)}
        aria-orientation="vertical"
        aria-label={t("nav.resize")}
        aria-valuemin={minWidth}
        aria-valuemax={maxWidth}
        aria-valuenow={Math.round(width)}
        tabIndex={0}
        data-active={resizing || undefined}
        onPointerDown={onResizeStart}
        onDoubleClick={onResizeReset}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") {
            e.preventDefault();
            onResizeStep(e.shiftKey ? -24 : -12);
          } else if (e.key === "ArrowRight") {
            e.preventDefault();
            onResizeStep(e.shiftKey ? 24 : 12);
          } else if (e.key === "Home") {
            e.preventDefault();
            onResizeStep(minWidth - width);
          } else if (e.key === "End") {
            e.preventDefault();
            onResizeStep(maxWidth - width);
          }
        }}
      />
    </aside>
  );
});
