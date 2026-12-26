// The panel beside an assistant's chat, the person's own Gooko as any other: its routines, what it remembers, and how it
// is set up, each changed where it stands. What is hardly ever needed is in its menu.
import * as stylex from "@stylexjs/stylex";
import { useQuery } from "@tanstack/react-query";
import { addTransitionType, type ComponentProps, type ReactNode, startTransition, useEffect, useRef, useState, ViewTransition } from "react";
import { Button } from "@/components/ui/Button";
import { AlertDialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { IconButton } from "@/components/ui/IconButton";
import { DropdownMenu } from "@/components/ui/Menu";
import { ScrollArea } from "@/components/ui/ScrollArea";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { Select } from "@/components/ui/Select";
import { Loading, Skeleton } from "@/components/ui/Skeleton";
import { Tooltip } from "@/components/ui/Tooltip";
import { IconCrossMedium, IconDotGrid1x3Horizontal, IconPlusMedium, IconRobot2, IconTrashCan } from "@/icons/central";
import type { AssistantProfile } from "../../../../../src/protocol.ts";
import type { AssistantInfo, GookoClient, ProjectInfo } from "../../client.ts";
import { type AvatarDraft, avatarForSave } from "../../components/AvatarPicker.tsx";
import { useGookoIdentity } from "../../components/GookoIdentity.tsx";
import { useT } from "../../i18n.ts";
import { Icon } from "../../icon.tsx";
import { assistantChoices, type ModelChoices } from "../../models.ts";
import { AssistantLookPicker } from "../AssistantLookPicker.tsx";
import { ASSISTANT_TAB_KEY } from "../conversation/detailsPanel.ts";
import { useRoutineList } from "../routines/useRoutineList.tsx";
import { sessionStyles } from "../session/session.styles.ts";
import { snapshotQuery } from "../settings/queries.ts";
import { AssistantMemory, MemoryFileView } from "./AssistantMemory.tsx";
import { AssistantRoutines } from "./AssistantRoutines.tsx";
import { AssistantSoul } from "./AssistantSoul.tsx";
import { panelStyles as styles } from "./assistantPanel.styles.ts";
import { type ProfileChange, useAssistantProfile } from "./useAssistantProfile.ts";

export interface AssistantPanelProps {
  client: GookoClient;
  conversationId: string;
  /** Its id; left out for the person's own Gooko, as in its routines. */
  assistant: string | undefined;
  name: string;
  running: boolean;
  /** Goes up when someone wants to change it, from outside this page. */
  asked: number;
  projects: readonly ProjectInfo[];
  assistants: readonly AssistantInfo[];
  models: ModelChoices;
  /** To the message a note came from. */
  onGoTo: (seq: number) => void;
  onOpenRun: (conversationId: string) => void;
  onDeleted: (conversationId: string) => void;
  /** To the list of all assistants. */
  onOpenAll: () => void;
  onClose?: () => void;
}

const TABS = ["routines", "memory", "setup"] as const;
type AssistantTab = (typeof TABS)[number];
const readTab = (): AssistantTab => TABS.find((tab) => tab === localStorage.getItem(ASSISTANT_TAB_KEY)) ?? "routines";

export function AssistantPanel({
  client,
  conversationId,
  assistant,
  name,
  running,
  asked,
  projects,
  assistants,
  models,
  onGoTo,
  onOpenRun,
  onDeleted,
  onOpenAll,
  onClose,
}: AssistantPanelProps) {
  const t = useT();
  const own = useGookoIdentity();
  const { profile, error, retry, save } = useAssistantProfile(client, conversationId, running);
  const [tab, setTab] = useState(readTab);
  const [file, setFile] = useState<string>();
  const [deleting, setDeleting] = useState(false);
  // "Edit" elsewhere is about how it is set up.
  const [answered, setAnswered] = useState(asked);
  if (answered !== asked) {
    setAnswered(asked);
    setTab("setup");
    setFile(undefined);
  }
  const allPaused = useQuery(snapshotQuery(client)).data?.routinesPaused === true;
  const routines = useRoutineList({ client, projects, assistants, models, allPaused, onOpenRun, of: assistant ?? "" });
  const chooseTab = (next: AssistantTab) =>
    startTransition(() => {
      addTransitionType("tab-switch");
      localStorage.setItem(ASSISTANT_TAB_KEY, next);
      setTab(next);
    });

  let shown: ReactNode;
  if (tab === "routines") shown = <AssistantRoutines client={client} name={name} list={routines} allPaused={allPaused} />;
  else if (tab === "memory") shown = <AssistantMemory client={client} conversationId={conversationId} name={name} onGoTo={onGoTo} onOpenFile={setFile} />;
  else if (profile) {
    shown = (
      <div {...stylex.props(styles.setup)}>
        <Identity client={client} profile={profile} save={save} />
        <ModelRows models={models} profile={profile} save={save} />
        <AssistantSoul client={client} soul={profile.soul} save={(soul) => save({ soul })} />
      </div>
    );
  } else if (error) {
    shown = (
      <EmptyState
        bare
        title={t("settings.loadFailed")}
        text={error}
        xstyle={styles.empty}
        action={
          <Button size="sm" variant="secondary" onClick={() => void retry()}>
            {t("settings.retry")}
          </Button>
        }
      />
    );
  } else shown = <SetupSkeleton label={t("chat.loading")} />;

  return (
    <aside {...stylex.props(sessionStyles.details, styles.panel)} aria-label={t("session.details")}>
      {file !== undefined && <MemoryFileView client={client} conversationId={conversationId} path={file} onBack={() => setFile(undefined)} />}
      {/* Kept under a file being read: its place in the list is where it was. */}
      <div {...stylex.props(styles.whole, file !== undefined && styles.behind)} inert={file !== undefined || undefined}>
        <div {...stylex.props(sessionStyles.top)}>
          <SegmentedControl<AssistantTab>
            variant="underline"
            kind="tabs"
            size="sm"
            aria-label={t("session.details")}
            value={tab}
            onChange={chooseTab}
            options={[
              { value: "routines", label: t("routines.title"), count: routines.active.length || undefined },
              { value: "memory", label: t("settings.memorySection") },
              { value: "setup", label: t("assistants.setup") },
            ]}
            xstyle={sessionStyles.topTabs}
          />
          <div {...stylex.props(sessionStyles.topActions)}>
            {tab === "routines" && (
              <Tooltip content={t("routines.add")} side="bottom">
                <IconButton icon={IconPlusMedium} size="sm" label={t("routines.add")} title="" onClick={() => routines.setEditor({ assistant })} />
              </Tooltip>
            )}
            <DropdownMenu
              aria-label={t("session.more")}
              align="end"
              items={[
                { label: t("assistants.all"), icon: <Icon icon={IconRobot2} />, onSelect: onOpenAll },
                ...(assistant !== undefined
                  ? [{ label: t("assistants.delete"), icon: <Icon icon={IconTrashCan} />, danger: true, divider: true, onSelect: () => setDeleting(true) }]
                  : []),
              ]}
              trigger={({ triggerProps }) => (
                <Tooltip content={t("session.more")} side="bottom">
                  <IconButton icon={IconDotGrid1x3Horizontal} size="sm" label={t("session.more")} title="" {...triggerProps} />
                </Tooltip>
              )}
            />
            {onClose && (
              <Tooltip content={t("common.close")} shortcut="Esc" side="left">
                <IconButton icon={IconCrossMedium} size="sm" label={t("common.close")} title="" onClick={onClose} />
              </Tooltip>
            )}
          </div>
        </div>
        <ViewTransition key={tab} default="none" enter={{ "tab-switch": "vt-fade", default: "none" }} exit={{ "tab-switch": "vt-fade", default: "none" }}>
          <ScrollArea fill fade xstyle={sessionStyles.scrollArea}>
            <div {...stylex.props(styles.inner)}>{shown}</div>
          </ScrollArea>
        </ViewTransition>
      </div>
      {routines.dialogs}
      <AlertDialog
        open={deleting}
        onOpenChange={setDeleting}
        danger
        title={t("assistants.deleteTitle", { name })}
        description={t("assistants.deleteBody", { name: own.name })}
        confirmLabel={t("assistants.deleteConfirm")}
        cancelLabel={t("common.cancel")}
        onConfirm={async () => {
          await client.request("delete_assistant", { id: assistant });
          onDeleted(conversationId);
        }}
      />
    </aside>
  );
}

type Save = (change: ProfileChange) => Promise<boolean>;

function Identity({ client, profile, save }: { client: GookoClient; profile: AssistantProfile; save: Save }) {
  const t = useT();
  const own = profile.assistant === undefined;
  // The picture chosen shows at once; a refused one goes back to what is kept.
  const [picked, setPicked] = useState<{ readonly draft: AvatarDraft }>();
  const look: Partial<ComponentProps<typeof AssistantLookPicker>> = own
    ? {}
    : { color: profile.color, onColorChange: (color) => void save({ color: color ?? null }) };
  const pick = async (draft: AvatarDraft) => {
    setPicked({ draft });
    const done = await avatarForSave(client, profile.conversationId, draft)
      .then((avatar) => save({ avatar }))
      .catch(() => false);
    // An uploaded picture's own file is shown until the panel closes: the kept one may be a moment behind.
    if (!done || draft?.kind !== "upload") setPicked((now) => (now?.draft === draft ? undefined : now));
  };
  return (
    <div {...stylex.props(styles.identity)}>
      <AssistantLookPicker
        client={client}
        owner={own ? "main" : "assistant"}
        name={profile.name}
        seed={profile.assistant ?? "gooko"}
        current={profile.avatar}
        value={picked ? picked.draft : profile.avatar}
        onChange={(draft) => void pick(draft)}
        conversationId={profile.conversationId}
        color={undefined}
        {...look}
      />
      <div {...stylex.props(styles.names)}>
        <InlineField
          label={t("assistants.name")}
          value={profile.name}
          maxLength={own ? 24 : 60}
          required
          save={(name) => save({ name })}
          xstyle={styles.name}
        />
        {profile.description !== undefined && (
          <InlineField
            label={t("assistants.description")}
            value={profile.description}
            placeholder={t("assistants.descriptionPlaceholder")}
            maxLength={240}
            save={(description) => save({ description })}
            xstyle={styles.description}
          />
        )}
      </div>
    </div>
  );
}

/** Text that is edited where it is read: saved on Enter or on leaving it, put back by Esc. */
function InlineField({
  label,
  value,
  placeholder,
  maxLength,
  required = false,
  save,
  xstyle,
}: {
  label: string;
  value: string;
  placeholder?: string;
  maxLength: number;
  required?: boolean;
  save: (next: string) => Promise<boolean>;
  xstyle: stylex.StyleXStyles;
}) {
  const [draft, setDraft] = useState<string>();
  const dropped = useRef(false);
  const sending = useRef<string>(undefined);
  const field = useRef<HTMLTextAreaElement>(null);
  const commit = async () => {
    const next = draft?.replace(/\s+/g, " ").trim();
    if (next === undefined) return;
    if (dropped.current || next === value || (required && !next)) {
      dropped.current = false;
      setDraft(undefined);
      return;
    }
    // Leaving by a tab is a blur and an unmount: one save.
    if (sending.current === next) return;
    sending.current = next;
    await save(next);
    sending.current = undefined;
    setDraft((now) => (now === draft ? undefined : now));
  };
  // The panel closing while it is being typed in saves it too: no blur comes then.
  const leave = useRef(commit);
  leave.current = commit;
  useEffect(() => () => void leave.current(), []);
  return (
    <textarea
      ref={field}
      rows={1}
      aria-label={label}
      title={label}
      value={draft ?? value}
      placeholder={placeholder}
      maxLength={maxLength}
      spellCheck={false}
      onChange={(e) => setDraft(e.target.value.replace(/\n/g, " "))}
      onBlur={() => void commit()}
      onKeyDown={(e) => {
        if (e.nativeEvent.isComposing || e.nativeEvent.keyCode === 229) return;
        if (e.key === "Enter") {
          e.preventDefault();
          field.current?.blur();
        } else if (e.key === "Escape" && draft !== undefined) {
          // Its own Esc: the drawer it may lie in stays open.
          e.preventDefault();
          e.stopPropagation();
          dropped.current = true;
          field.current?.blur();
        }
      }}
      {...stylex.props(styles.inlineField, xstyle)}
    />
  );
}

function ModelRows({ models, profile, save }: { models: ModelChoices; profile: AssistantProfile; save: Save }) {
  const t = useT();
  // What was just chosen, until the server has it.
  const [chosen, setChosen] = useState<{ readonly model: string; readonly thinking: string }>();
  const { model, thinking } = chosen ?? profile;
  const choices = assistantChoices(models, t);
  const levels = choices.thinkingOptions(model, thinking);
  const choose = async (next: { readonly model: string; readonly thinking: string }) => {
    setChosen(next);
    await save(next);
    setChosen((now) => (now === next ? undefined : now));
  };
  return (
    <div {...stylex.props(styles.rows)}>
      <div {...stylex.props(styles.row)}>
        <span {...stylex.props(styles.rowLabel)}>{t("assistants.model")}</span>
        <Select
          size="sm"
          aria-label={t("assistants.model")}
          value={model}
          disabled={models.models.length === 0}
          options={choices.modelOptions(model)}
          onChange={(next) => void choose(choices.switchTo(next, thinking))}
          xstyle={styles.select}
        />
      </div>
      {levels.length > 0 && (
        <div {...stylex.props(styles.row)}>
          <span {...stylex.props(styles.rowLabel)}>{t("settings.defaultThinking")}</span>
          <Select
            size="sm"
            aria-label={t("settings.defaultThinking")}
            value={thinking}
            options={levels}
            onChange={(next) => void choose({ model, thinking: next })}
            xstyle={styles.select}
          />
        </div>
      )}
    </div>
  );
}

function SetupSkeleton({ label }: { label: string }) {
  return (
    <Loading label={label} xstyle={styles.setup}>
      <div {...stylex.props(styles.identity)}>
        <Skeleton width={56} height={56} radius={14} />
        <div {...stylex.props(styles.names)}>
          <Skeleton width={96} height={16} line />
          <Skeleton width="70%" height={12} line />
        </div>
      </div>
      <Skeleton width="100%" height={72} radius={8} />
      <Skeleton width="100%" height={120} radius={8} />
    </Loading>
  );
}
