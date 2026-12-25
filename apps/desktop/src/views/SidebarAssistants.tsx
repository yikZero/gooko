// The assistants in the sidebar: Gooko's own first, then the others in the order they were made. With many of them, those
// in play stay and the rest wait behind one line, so the projects below stay in sight.
import * as stylex from "@stylexjs/stylex";
import { Spinner } from "@/components/ui/Spinner";
import { Tooltip } from "@/components/ui/Tooltip";
import { cut } from "../../../../src/shared/message-format.ts";
import type { AssistantInfo, ConversationInfo } from "../client.ts";
import { useGookoIdentity } from "../components/GookoIdentity.tsx";
import { AssistantAvatar, SpecialistAvatar } from "../components/StatusMark.tsx";
import { draftStore } from "../drafts.ts";
import { useT } from "../i18n.ts";
import type { Page } from "../navigation.ts";
import { styles } from "./Sidebar.styles.ts";
import { SidebarMore, useOpened } from "./SidebarMore.tsx";
import { SidebarSection } from "./SidebarSection.tsx";
import { ASSISTANTS_SECTION, inPlay } from "./tasks/sidebarTasks.ts";

/** How much of its last message the tooltip shows. */
const PREVIEW_CHARS = 60;
/** Assistants shown beside Gooko's own before "N more". */
const ASSISTANTS_SHOWN = 5;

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
    return (
      <Tooltip key={conv.id} content={cut(conv.preview || assistant?.description || "", PREVIEW_CHARS)} side="right" delay={650}>
        <button
          type="button"
          {...stylex.props(styles.navItem, local.row, isSelected && styles.navItemCurrent)}
          data-main-assistant={assistant ? undefined : ""}
          data-assistant-id={assistant?.id}
          data-conversation-id={conv.id}
          data-unread={conv.unread || undefined}
          aria-description={conv.running ? t("search.stateRunning") : conv.unread ? t("nav.unread") : undefined}
          aria-current={isSelected ? "page" : undefined}
          onClick={() => onPage({ kind: "conversation", id: conv.id })}
        >
          {assistant ? (
            <SpecialistAvatar id={assistant.id} name={assistant.name} avatar={assistant.avatar} unread={conv.unread} size={20} />
          ) : (
            <AssistantAvatar unread={conv.unread} size={20} />
          )}
          <span {...stylex.props(styles.navTitle)}>{name}</span>
          {conv.running ? (
            <span {...stylex.props(styles.navMeta, local.spin)}>
              <Spinner size={12} />
            </span>
          ) : draftIn(conv) ? (
            <span {...stylex.props(styles.navMeta, styles.navDraftMeta)}>{t("nav.draft")}</span>
          ) : null}
        </button>
      </Tooltip>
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
      {more > 0 && <SidebarMore open={showAll} label={t("nav.showMoreCount", { count: more })} onClick={() => toggleOpened(ASSISTANTS_SECTION)} />}
    </SidebarSection>
  );
}

const local = stylex.create({
  // The avatar is 4 px wider than the icons above and the folders below: centered on them, with the names in line with theirs.
  row: { gap: 6, paddingLeft: 6, fontWeight: 500 },
  spin: { display: "inline-flex" },
});
