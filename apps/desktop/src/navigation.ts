// Pure desktop navigation types shared between Sidebar, App, and Node-tested helpers (no React/JSX imports).
import { isMainId } from "../../../src/shared/conversation-ids.ts";
export type SettingsSection =
  | "general"
  | "notifications"
  | "models"
  | "assistants"
  | "projects"
  | "routines"
  | "skills"
  | "mcp"
  | "secrets"
  | "automation"
  | "usage"
  | "devices"
  | "members"
  | "about"
  | `project:${string}`;

export type Page =
  /** `title`: what to call it until the server said what it is (one that is not in the list of conversations). */
  | { kind: "conversation"; id: string; jumpSeq?: number; jumpNonce?: number; title?: string }
  /** "For you": what waits on the person and what waits to be started, with the task or the suggestion picked in it. */
  | { kind: "tasks"; id?: string; title?: string; suggestion?: string }
  /** The scheduled tasks, with the one picked and, of that, the run being read (`run-…`). */
  | { kind: "routines"; id?: string; run?: string }
  | { kind: "settings"; section: SettingsSection };

/** Each has its icon at the window's left edge, and its own list beside the icons. */
export type Place = Page["kind"];

/** The conversation a page shows, wherever it was opened from. */
export function conversationOf(page: Page): Omit<Extract<Page, { kind: "conversation" }>, "kind"> | undefined {
  if (page.kind === "conversation") return page.id ? page : undefined;
  if (page.kind === "tasks") return page.id ? { id: page.id, title: page.title } : undefined;
  if (page.kind === "routines") return page.run ? { id: page.run } : undefined;
  return undefined;
}

/** The settings page a page is drawn by: the scheduled tasks are one of them, though they have a place of their own. */
export const sectionOf = (page: Page): SettingsSection | undefined =>
  page.kind === "settings" ? page.section : page.kind === "routines" && !page.run ? "routines" : undefined;

/** "Settings → Schedules", as texts and links name it, is the place the scheduled tasks have. */
export const settled = (page: Page): Page => (page.kind === "settings" && page.section === "routines" ? { kind: "routines" } : page);

/** A routine run's conversation (`run-…` on the server): opened read-only, followed live while it runs. */
export const isRunConversation = (id: string) => id.startsWith("run-");

export const projectSectionId = (section: SettingsSection): string | undefined =>
  section.startsWith("project:") ? section.slice("project:".length) : undefined;

/** Someone's own Gooko conversation, from its id alone (`main_<user>`, src/shared/conversation-ids.ts). */
export const isGookoId = (id: string | undefined): boolean => Boolean(id && isMainId(id));

/** This person's own Gooko among their conversations; empty until the list arrives. */
export const homeIdOf = (conversations: readonly { readonly id: string; readonly kind: string }[]): string =>
  conversations.find((c) => c.kind === "main")?.id ?? "";
