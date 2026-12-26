// Beside the "For you" list while no task is open there: a suggestion, or what to do next.
import * as stylex from "@stylexjs/stylex";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { DropdownMenu } from "@/components/ui/Menu";
import { IconCheckCircle2, IconInbox } from "@/icons/central";
import { colors } from "@/theme/tokens.stylex";
import type { SuggestionInfo, TaskInfo } from "../../../../../src/protocol.ts";
import type { AssistantInfo, GookoClient } from "../../client.ts";
import { useT } from "../../i18n.ts";
import type { Page } from "../../navigation.ts";
import { SettingsPageHeader } from "../settings/SettingsHeader.tsx";
import { settingsStyles } from "../settings/settings.styles.ts";
import { useOnboarding } from "../setup/useOnboarding.ts";
import { linkLabel } from "./taskGroups.ts";
import { waitingSections } from "./taskList.ts";
import { type DismissReason, dismissItems, useSuggestionActions, useTaskListName, useTaskScope } from "./taskText.ts";

interface InboxPageProps {
  readonly client: GookoClient;
  readonly tasks: readonly TaskInfo[];
  readonly suggestions: readonly SuggestionInfo[];
  /** The suggestion picked in the list. */
  readonly picked?: string;
  readonly assistants: readonly AssistantInfo[];
  readonly homeId: string;
  readonly onPage: (page: Page) => void;
}

export function InboxPage({ client, tasks, suggestions, picked, assistants, homeId, onPage }: InboxPageProps) {
  const t = useT();
  const listName = useTaskListName(assistants, homeId);
  const { start, dismiss, isBusy } = useSuggestionActions(client, (id) => onPage({ kind: "tasks", id }));
  const scopeOf = useTaskScope(client, listName, homeId);
  const suggestion = picked ? suggestions.find((s) => s.id === picked) : undefined;

  if (suggestion) {
    return (
      <SuggestionPage
        suggestion={suggestion}
        where={scopeOf(suggestion)}
        busy={isBusy(suggestion.id)}
        onStart={() => void start(suggestion.id)}
        onDismiss={(reason) => dismiss(suggestion.id, reason)}
      />
    );
  }
  if (waitingSections(tasks).length > 0 || suggestions.length > 0) return <EmptyState bare tall icon={IconInbox} title={t("tasks.inboxPick")} />;
  return <NothingWaits client={client} />;
}

/** Someone new, with nothing yet, reads what will land here rather than "all caught up". */
function NothingWaits({ client }: { readonly client: GookoClient }) {
  const t = useT();
  const onboarding = useOnboarding(client);
  const firstRun = client.tasks.length === 0 && Boolean(onboarding?.eligible && !onboarding.dismissed && !onboarding.done.task);
  return firstRun ? (
    <EmptyState bare tall icon={IconCheckCircle2} title={t("tasks.inboxFirstRun")} text={t("tasks.inboxFirstRunHint")} />
  ) : (
    <EmptyState bare tall icon={IconCheckCircle2} title={t("tasks.inboxEmpty")} text={t("tasks.inboxEmptyHint")} />
  );
}

/** What was noticed and why now, how it would be gone about and where it was seen, with the answers a person has. */
function SuggestionPage({
  suggestion,
  where,
  busy,
  onStart,
  onDismiss,
}: {
  readonly suggestion: SuggestionInfo;
  /** Its project, or whose list it would go on. */
  readonly where?: string;
  readonly busy: boolean;
  readonly onStart: () => void;
  readonly onDismiss: (reason?: DismissReason) => void;
}) {
  const t = useT();
  const part = (label: string, text?: string) =>
    text ? (
      <section {...stylex.props(styles.part)}>
        <h2 {...stylex.props(styles.label)}>{label}</h2>
        <p dir="auto" {...stylex.props(styles.text)}>
          {text}
        </p>
      </section>
    ) : null;
  return (
    <div {...stylex.props(settingsStyles.body)}>
      <div {...stylex.props(settingsStyles.inner)}>
        <SettingsPageHeader title={suggestion.title} description={where} />
        <div {...stylex.props(styles.body)}>
          {/* Why now leads, under the title, with no heading of its own. */}
          {suggestion.why && (
            <p dir="auto" {...stylex.props(styles.text, styles.lead)}>
              {suggestion.why}
            </p>
          )}
          {part(t("tasks.suggestion.noticed"), suggestion.noticed)}
          {part(t("tasks.suggestion.plan"), suggestion.plan)}
          {suggestion.sourceLink && (
            <section {...stylex.props(styles.part)}>
              <h2 {...stylex.props(styles.label)}>{t("tasks.suggestion.source")}</h2>
              <a href={suggestion.sourceLink} title={suggestion.sourceLink} target="_blank" rel="noopener noreferrer" dir="auto" {...stylex.props(styles.link)}>
                {linkLabel(suggestion.sourceLink)}
              </a>
            </section>
          )}
          <div {...stylex.props(styles.actions)}>
            <Button loading={busy} onClick={onStart}>
              {t("tasks.suggestion.start")}
            </Button>
            {suggestion.asked ? (
              <Button variant="ghost" disabled={busy} onClick={() => onDismiss()}>
                {t("tasks.suggestion.remove")}
              </Button>
            ) : (
              <DropdownMenu
                aria-label={t("tasks.suggestion.dismiss")}
                disabled={busy}
                items={dismissItems(t, onDismiss)}
                trigger={({ triggerProps }) => (
                  <Button {...triggerProps} variant="ghost">
                    {t("tasks.suggestion.dismiss")}
                  </Button>
                )}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

const styles = stylex.create({
  body: { display: "grid", gap: 18, marginTop: 16 },
  part: { display: "grid", gap: 4 },
  label: { margin: 0, color: colors.muted, fontSize: 13, fontWeight: 500, lineHeight: "18px" },
  text: { margin: 0, color: colors.text, fontSize: 14, lineHeight: "22px", overflowWrap: "anywhere", whiteSpace: "pre-wrap" },
  lead: { color: colors.ink },
  link: { color: colors.link, fontSize: 14, lineHeight: "22px", overflowWrap: "anywhere", textDecorationLine: { default: "none", ":hover": "underline" } },
  actions: { display: "flex", gap: 8, marginTop: 4 },
});
