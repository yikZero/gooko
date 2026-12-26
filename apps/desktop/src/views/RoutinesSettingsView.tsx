// Settings -> Routines: a timeline and a row per routine, with the switch that puts them all on hold.
import * as stylex from "@stylexjs/stylex";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { FoldChevron } from "@/components/ui/Fold";
import { Switch } from "@/components/ui/Switch";
import { IconClock, IconPlusLarge } from "@/icons/central";
import type { AssistantInfo, GookoClient, ProjectInfo } from "../client.ts";
import { useGookoIdentity } from "../components/GookoIdentity.tsx";
import { useT } from "../i18n.ts";
import { Icon } from "../icon.tsx";
import type { ModelChoices } from "../models.ts";
import { RoutineSecretWarning } from "./routines/RoutineSecretWarning.tsx";
import { routineStyles as styles } from "./routines/routines.styles.ts";
import { ScheduleList } from "./routines/ScheduleRow.tsx";
import { ScheduleTimeline } from "./routines/ScheduleTimeline.tsx";
import { useRoutineList } from "./routines/useRoutineList.tsx";
import { RoutinesSkeleton } from "./settings/PageSkeletons.tsx";
import { SettingsPageHeader } from "./settings/SettingsHeader.tsx";
import { settingsStyles } from "./settings/settings.styles.ts";
import type { SettingsSnapshotController } from "./settings/useSettingsSnapshot.ts";

const HOUR = 3_600_000;

export function RoutinesSettingsView({
  client,
  controller,
  projects,
  assistants,
  models,
  onOpenRun,
}: {
  client: GookoClient;
  controller: SettingsSnapshotController;
  projects: readonly ProjectInfo[];
  assistants: readonly AssistantInfo[];
  models: ModelChoices;
  onOpenRun: (conversationId: string) => void;
}) {
  const t = useT();
  const own = useGookoIdentity();
  const [endedOpen, setEndedOpen] = useState(false);
  // Everything of this person's on hold: nothing runs on its own, so no next times and no timeline of them.
  const [pausing, setPausing] = useState<boolean>();
  const allPaused = pausing ?? controller.snapshot?.routinesPaused === true;
  const pauseAll = async (next: boolean) => {
    setPausing(next);
    try {
      await controller.enqueuePatch(() => controller.patchServer({ routinesPaused: next }));
    } finally {
      setPausing(undefined);
    }
  };
  const { items, active, ended, now, loading, error, refetch, fetchSchedules, setSelectedId, setEditor, row, dialogs } = useRoutineList({
    client,
    projects,
    assistants,
    models,
    allPaused,
    onOpenRun,
  });
  // The timeline only when there is something on it: a routine that runs on its own, or a run in its window.
  const showTimeline = !allPaused && items.some(({ raw }) => (raw.enabled && raw.upcoming?.length) || (raw.lastRunAt && now - raw.lastRunAt < 6 * HOUR));

  return (
    <>
      <SettingsPageHeader
        title={t("routines.title")}
        action={
          items.length > 0 ? (
            <Button size="sm" variant="primary" icon={<Icon icon={IconPlusLarge} />} onClick={() => setEditor({})}>
              {t("routines.add")}
            </Button>
          ) : undefined
        }
      />

      {loading ? (
        <RoutinesSkeleton label={t("chat.loading")} />
      ) : error ? (
        <section {...stylex.props(settingsStyles.card)}>
          <div {...stylex.props(settingsStyles.row)}>
            <span {...stylex.props(settingsStyles.label)}>
              <b {...stylex.props(settingsStyles.labelTitle)}>{t("settings.loadFailed")}</b>
              <small {...stylex.props(settingsStyles.labelDesc, settingsStyles.errorText)}>{error}</small>
            </span>
            <Button size="sm" variant="secondary" onClick={() => void refetch()}>
              {t("settings.retry")}
            </Button>
          </div>
        </section>
      ) : items.length === 0 ? (
        <EmptyState
          icon={IconClock}
          title={t("routines.empty")}
          text={t("routines.emptyHint", { name: own.name })}
          xstyle={settingsStyles.empty}
          action={
            <Button size="sm" variant="secondary" icon={<Icon icon={IconPlusLarge} />} onClick={() => setEditor({})}>
              {t("routines.add")}
            </Button>
          }
        />
      ) : (
        <div {...stylex.props(styles.proStack)}>
          <section {...stylex.props(settingsStyles.card)} aria-label={t("routines.pauseAll")}>
            <div {...stylex.props(settingsStyles.row)}>
              <span {...stylex.props(settingsStyles.label)}>
                <b {...stylex.props(settingsStyles.labelTitle)}>{t("routines.pauseAll")}</b>
                <small {...stylex.props(settingsStyles.labelDesc)}>{t("routines.pauseAllDesc")}</small>
              </span>
              <div {...stylex.props(settingsStyles.control)}>
                <Switch
                  aria-label={t("routines.pauseAll")}
                  disabled={pausing !== undefined || !controller.snapshot}
                  checked={allPaused}
                  onCheckedChange={(next) => void pauseAll(next)}
                />
              </div>
            </div>
          </section>
          {showTimeline && <ScheduleTimeline schedules={items.map((item) => item.ui)} now={now} onOpen={setSelectedId} />}
          {active.map(({ raw }) =>
            raw.missingSecrets?.length ? (
              <RoutineSecretWarning
                key={`sec-${raw.id}`}
                client={client}
                routine={raw.id}
                name={raw.name}
                secrets={raw.missingSecrets}
                onAllowed={fetchSchedules}
              />
            ) : null,
          )}
          <div>
            {active.length > 0 && <ScheduleList label={t("routines.listSection")}>{active.map((item) => row(item, true))}</ScheduleList>}
            {ended.length > 0 && (
              <div {...stylex.props(active.length > 0 && styles.endedWrap)}>
                <button type="button" {...stylex.props(styles.endedToggle)} aria-expanded={endedOpen} onClick={() => setEndedOpen((open) => !open)}>
                  <span>{t("routines.ended")}</span>
                  <span {...stylex.props(styles.endedCount)}>{ended.length}</span>
                  <FoldChevron open={endedOpen} />
                </button>
                {endedOpen && <ScheduleList label={t("routines.ended")}>{ended.map((item) => row(item, false))}</ScheduleList>}
              </div>
            )}
          </div>
        </div>
      )}

      {dialogs}
    </>
  );
}
