// The assistants in the sidebar: Gooko's own first, then the others in the order they were made. With many of them, those
// in play stay and the rest wait behind one line, so the projects below stay in sight.
import * as stylex from "@stylexjs/stylex";
import { useSyncExternalStore } from "react";
import { Spinner } from "@/components/ui/Spinner";
import { colors } from "@/theme/tokens.stylex";
import { cut } from "../../../../src/shared/message-format.ts";
import type { AssistantInfo, ConversationInfo } from "../client.ts";
import { useGookoIdentity } from "../components/GookoIdentity.tsx";
import { AssistantAvatar, SpecialistAvatar } from "../components/StatusMark.tsx";
import { draftStore } from "../drafts.ts";
import { useT } from "../i18n.ts";
import type { Page } from "../navigation.ts";
import { ago } from "../time.ts";
import { getRelativeClockTick, subscribeRelativeClock } from "../visibility.ts";
import { styles } from "./Sidebar.styles.ts";
import { SidebarMore, useOpened } from "./SidebarMore.tsx";
import { SidebarSection } from "./SidebarSection.tsx";
import { ASSISTANTS_SECTION, inPlay } from "./tasks/sidebarTasks.ts";

/** More than fits in the widest sidebar: a screen reader reads all of a row, not only what is seen of it. */
const PREVIEW_CHARS = 120;
/** Assistants shown beside Gooko's own before "N more". */
const ASSISTANTS_SHOWN = 3;

function RelativeTime({ at }: { at: number }) {
  useSyncExternalStore(subscribeRelativeClock, getRelativeClockTick);
  return <>{ago(at)}</>;
}

interface Row {
  readonly conv: ConversationInfo;
  /** None for Gooko's own. */
  readonly assistant?: AssistantInfo;
}

export interface SidebarAssistantsProps {
  conversations: readonly ConversationInfo[];
  assistants: readonly AssistantInfo[];
  /** The conversation on screen. */
  selected: string | undefined;
  folded: readonly string[];
  onFold: (id: string) => void;
  onPage: (page: Page) => void;
}

export function SidebarAssistants({ conversations, assistants, selected, folded, onFold, onPage }: SidebarAssistantsProps) {
  const t = useT();
  const own = useGookoIdentity();
  const { isOpened, toggleOpened } = useOpened();
  const showAll = isOpened(ASSISTANTS_SECTION);

  const main = conversations.find((c) => c.kind === "main");
  const byId = new Map(conversations.filter((c) => c.kind === "assistant").map((c) => [c.id, c]));
  const others = assistants.flatMap((assistant): Row[] => {
    const conv = byId.get(assistant.conversationId);
    return conv ? [{ assistant, conv }] : [];
  });
  if (!main && others.length === 0) return null;

  const draftIn = (conv: ConversationInfo) => selected !== conv.id && draftStore.hasDraft(conv.id);
  const kept = inPlay(others, ASSISTANTS_SHOWN, {
    needed: ({ conv }) => Boolean(conv.unread || conv.running || conv.id === selected || draftIn(conv)),
    usedAt: ({ conv }) => conv.updatedAt,
  });
  const more = others.length - kept.length;
  const rows: Row[] = [...(main ? [{ conv: main }] : []), ...(showAll ? others : kept)];
  const unread = Boolean(main?.unread) || others.some(({ conv }) => conv.unread);

  const row = ({ conv, assistant }: Row) => {
    const name = assistant?.name ?? own.name;
    const isSelected = selected === conv.id;
    const draft = isSelected ? undefined : draftStore.draftPreview(conv.id);
    const says = draft ?? (conv.preview || assistant?.description);
    return (
      <button
        key={conv.id}
        type="button"
        {...stylex.props(styles.navItem, local.row, isSelected && local.current)}
        data-main-assistant={assistant ? undefined : ""}
        data-assistant-id={assistant?.id}
        data-conversation-id={conv.id}
        data-unread={conv.unread || undefined}
        aria-description={conv.running ? t("search.stateRunning") : conv.unread ? t("nav.unread") : undefined}
        aria-current={isSelected ? "page" : undefined}
        onClick={() => onPage({ kind: "conversation", id: conv.id })}
      >
        {assistant ? (
          <SpecialistAvatar id={assistant.id} name={assistant.name} avatar={assistant.avatar} unread={conv.unread} size={28} />
        ) : (
          <AssistantAvatar unread={conv.unread} size={28} />
        )}
        <span {...stylex.props(local.lines)}>
          <span {...stylex.props(local.top)}>
            <span {...stylex.props(styles.navTitle, local.name)}>{name}</span>
            <span {...stylex.props(styles.navMeta, local.time)}>{conv.running ? <Spinner size={12} /> : <RelativeTime at={conv.updatedAt} />}</span>
          </span>
          {says && (
            <span {...stylex.props(local.preview)} title={says}>
              {draft && <span {...stylex.props(local.draft)}>{t("nav.draft")}</span>}
              {cut(says, PREVIEW_CHARS)}
            </span>
          )}
        </span>
      </button>
    );
  };

  return (
    <SidebarSection
      title={t("nav.assistant")}
      open={!folded.includes(ASSISTANTS_SECTION)}
      onToggle={() => onFold(ASSISTANTS_SECTION)}
      count={others.length + (main ? 1 : 0)}
      mark={unread ? "news" : "none"}
      markLabel={unread ? t("nav.unread") : undefined}
    >
      {rows.map(row)}
      {more > 0 && (
        <SidebarMore open={showAll} xstyle={local.more} label={t("nav.showMoreCount", { count: more })} onClick={() => toggleOpened(ASSISTANTS_SECTION)} />
      )}
    </SidebarSection>
  );
}

const local = stylex.create({
  // 8 px all round the avatar: to the row's edges and to the words. The two lines are centered on it.
  row: { height: 44, paddingInline: 8, gap: 8 },
  current: { backgroundColor: colors.select },
  lines: { flex: 1, minWidth: 0, display: "grid", gap: 2 },
  top: { display: "flex", alignItems: "center", gap: 8, minWidth: 0, height: 18 },
  name: { fontWeight: 500, lineHeight: "18px" },
  time: { display: "inline-flex", fontSize: 11, lineHeight: "18px" },
  preview: {
    overflow: "hidden",
    whiteSpace: "nowrap",
    textOverflow: "ellipsis",
    fontSize: 12,
    lineHeight: "16px",
    color: colors.muted,
  },
  draft: { marginRight: 6, color: colors.ink },
  // Its words stand under the names.
  more: { paddingLeft: 44 },
});
