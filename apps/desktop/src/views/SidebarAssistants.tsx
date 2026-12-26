// The assistants in the sidebar: Gooko's own first, then the others in the order they were made. With many of them, those
// in play stay and the rest wait behind one line, so the projects below stay in sight.
import * as stylex from "@stylexjs/stylex";
import { Spinner } from "@/components/ui/Spinner";
import type { AssistantInfo, ConversationInfo } from "../client.ts";
import { useGookoIdentity } from "../components/GookoIdentity.tsx";
import { AssistantAvatar, SpecialistAvatar } from "../components/StatusMark.tsx";
import { draftStore } from "../drafts.ts";
import { useT } from "../i18n.ts";
import type { Page } from "../navigation.ts";
import { RelativeTime } from "./RelativeTime.tsx";
import { SidebarItem } from "./SidebarItem.tsx";
import { SidebarMore, useOpened } from "./SidebarMore.tsx";
import { SidebarSection } from "./SidebarSection.tsx";
import { ASSISTANTS_SECTION, inPlay } from "./tasks/sidebarTasks.ts";

/** Assistants shown beside Gooko's own before "N more". */
const ASSISTANTS_SHOWN = 3;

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
      <SidebarItem
        key={conv.id}
        avatar={
          assistant ? (
            <SpecialistAvatar id={assistant.id} name={assistant.name} avatar={assistant.avatar} unread={conv.unread} size={28} />
          ) : (
            <AssistantAvatar unread={conv.unread} size={28} />
          )
        }
        name={name}
        time={conv.running ? <Spinner size={12} /> : <RelativeTime at={conv.updatedAt} />}
        second={says}
        tag={draft && t("nav.draft")}
        current={isSelected}
        data-main-assistant={assistant ? undefined : ""}
        data-assistant-id={assistant?.id}
        data-conversation-id={conv.id}
        data-unread={conv.unread || undefined}
        aria-description={conv.running ? t("search.stateRunning") : conv.unread ? t("nav.unread") : undefined}
        onClick={() => onPage({ kind: "conversation", id: conv.id })}
      />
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
  // Its words stand under the names.
  more: { paddingLeft: 44 },
});
