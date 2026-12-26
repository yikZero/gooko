// The sidebar is a map: tasks by project, each in a place of its own
// whose mark changes with where it stands. Where a task stands (`attention`) and the order they come in are the
// server's; this only files them. No React: tested from Node (test/desktop-tasks.test.ts).
import type { ConversationInfo, TaskInfo } from "../../../../../src/protocol.ts";
import { waitsOnPerson } from "../../../../../src/shared/task-view.ts";

/**
 * The mark before a task's title: a dot (it has stopped on the person; there is something to look at; done), a spinner,
 * or none. `waiting` is the one in color, so it is kept for the tasks the dot on "For you" stands for (`taskCountsOf`).
 */
export type TaskMarkKind = "waiting" | "running" | "news" | "none" | "done";

const MARK: Record<TaskInfo["attention"], TaskMarkKind> = {
  blocked: "waiting",
  yours: "news",
  news: "news",
  running: "running",
  quiet: "none",
  parked: "none",
  done: "done",
};

export const markOf = (task: Pick<TaskInfo, "attention">): TaskMarkKind => MARK[task.attention];

/** The mark of a session in search: its task's, as in the sidebar, and what only the session knows (its setup, a message not sent). */
export function sessionMark(
  info: Pick<ConversationInfo, "running" | "setup" | "unsentMessage" | "unsentFiles" | "unread"> | undefined,
  task: Pick<TaskInfo, "attention"> | undefined,
): TaskMarkKind {
  if (task && waitsOnPerson(task)) return markOf(task);
  if (info?.running || info?.setup === "preparing") return "running";
  if (info?.setup === "failed") return "waiting";
  // The first message was not delivered after setup; the composer waits for a resend.
  if (info?.setup === "ready" && (info.unsentMessage || info.unsentFiles?.length)) return "waiting";
  return info?.unread ? "news" : "none";
}

export const isOpen = (task: Pick<TaskInfo, "attention">): boolean => task.attention !== "done";

export interface TaskFolder {
  /** A project's id, or `NO_PROJECT_FOLDER` for the tasks that are in none. */
  readonly id: string;
  readonly kind: "project" | "none";
  /** Its open tasks that are not set aside, the most urgent first. */
  readonly tasks: readonly TaskInfo[];
  /** Its tasks set aside: not shown among them. */
  readonly parked: readonly TaskInfo[];
}

/** The folder of tasks in no project; not a valid project id (those are directory names). */
export const NO_PROJECT_FOLDER = ":none";
/** The sidebar's two sections, folded and kept like its folders; no project's ids either. */
export const ASSISTANTS_SECTION = ":assistants";
export const PROJECTS_SECTION = ":projects";

/**
 * Open tasks by project: every project in the given order (an empty one is still where a session is started), then
 * one folder for the tasks in no project (or in one that is gone), whichever assistant's list they are on.
 */
export function tasksByProject(tasks: readonly TaskInfo[], projects: readonly string[]): TaskFolder[] {
  const open = tasks.filter(isOpen);
  const known = new Set(projects);
  const folder = (id: string, kind: TaskFolder["kind"], rows: readonly TaskInfo[]): TaskFolder => ({
    id,
    kind,
    tasks: rows.filter((task) => task.attention !== "parked"),
    parked: rows.filter((task) => task.attention === "parked"),
  });
  const loose = open.filter((task) => !task.project || !known.has(task.project));
  return [
    ...projects.map((id) =>
      folder(
        id,
        "project",
        open.filter((task) => task.project === id),
      ),
    ),
    ...(loose.length > 0 ? [folder(NO_PROJECT_FOLDER, "none", loose)] : []),
  ];
}

/** The mark a folded folder shows: its first task's, the most urgent. */
export const folderMark = (tasks: readonly TaskInfo[]): TaskMarkKind => (tasks[0] ? markOf(tasks[0]) : "none");

/** Tasks a folder shows before "N more", and how many when more than `FOLDERS_ROOMY` folders share the list. */
const TASKS_SHOWN = { roomy: 5, crowded: 3 };
const FOLDERS_ROOMY = 3;
/** A task that nothing has happened in for this long, and that asks for nothing, waits behind "N more". */
const QUIET_FOR = 7 * 86_400_000;
/** Projects the list holds one by one; past this, those without a task (from the third on) share one line. */
const PROJECTS_ROOMY = 6;
const EMPTY_WORTH_FOLDING = 3;

/** A line that says "1 more" takes the room of the one it hides. */
const orAll = (count: number, of: number): number => (of <= count + 1 ? of : count);

/**
 * How many tasks of a folder show (they come the most urgent first, then the latest). Those long quiet do not; and in a
 * crowded list a folder gives up more of its quiet ones: what waits, is new or runs still shows, up to what a roomy list shows.
 */
export function tasksShown(tasks: readonly TaskInfo[], foldersWithTasks: number, now = Date.now()): number {
  const marked = tasks.filter((task) => markOf(task) !== "none").length;
  const fresh = tasks.filter((task) => markOf(task) !== "none" || task.updatedAt > now - QUIET_FOR).length;
  const room = foldersWithTasks <= FOLDERS_ROOMY ? TASKS_SHOWN.roomy : Math.min(Math.max(TASKS_SHOWN.crowded, marked), TASKS_SHOWN.roomy);
  return orAll(Math.min(room, fresh), tasks.length);
}

/** In a long list of projects, the ones that hold no open task (nor the one on screen) go behind one line. */
export function emptyProjects(folders: readonly TaskFolder[], current?: string): readonly TaskFolder[] {
  if (folders.length <= PROJECTS_ROOMY) return [];
  const empty = folders.filter((folder) => folder.tasks.length === 0 && !folder.parked.some((task) => task.id === current));
  return empty.length >= EMPTY_WORTH_FOLDING ? empty : [];
}

/**
 * The rows of a long list that stay in sight: every one that is `needed`, then the most recently used up to `limit`. They
 * keep the list's order, so a row has one place whether the rest shows or not.
 */
export function inPlay<T>(rows: readonly T[], limit: number, { needed, usedAt }: { needed: (row: T) => boolean; usedAt: (row: T) => number }): readonly T[] {
  const must = new Set(rows.filter(needed));
  const byUse = rows.toSorted((a, b) => Number(must.has(b)) - Number(must.has(a)) || usedAt(b) - usedAt(a));
  const shown = new Set(byUse.slice(0, orAll(Math.max(limit, must.size), rows.length)));
  return rows.filter((row) => shown.has(row));
}
