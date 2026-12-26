// The scheduled tasks' page: a timeline of all of them, or the one picked in the list (RoutineList) with its runs, each
// opening read-only; and the editor. Runs live on the server; this page asks again while one is running.
import * as stylex from "@stylexjs/stylex";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { AlertDialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { Switch } from "@/components/ui/Switch";
import { toast } from "@/components/ui/Toaster";
import { IconClock, IconPlusLarge } from "@/icons/central";
import type { AssistantInfo, GookoClient, ProjectInfo, ScheduleInfo, ScheduleRunInfo } from "../client.ts";
import { useGookoIdentity } from "../components/GookoIdentity.tsx";
import { Icon } from "../icon.tsx";
import type { ModelChoices } from "../models.ts";
import { RoutineDetail } from "./routines/RoutineDetail.tsx";
import { RoutineEditor } from "./routines/RoutineEditor.tsx";
import { RoutineSecretWarning } from "./routines/RoutineSecretWarning.tsx";
import { routineStyles as styles } from "./routines/routines.styles.ts";
import { ScheduleTimeline } from "./routines/ScheduleTimeline.tsx";
import { useRoutineText } from "./routines/useRoutineText.ts";
import { useSchedules } from "./routines/useSchedules.ts";
import { RoutinesSkeleton } from "./settings/PageSkeletons.tsx";
import { errorText, settingsKeys } from "./settings/queries.ts";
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
  picked,
  onPick,
}: {
  client: GookoClient;
  controller: SettingsSnapshotController;
  projects: readonly ProjectInfo[];
  assistants: readonly AssistantInfo[];
  models: ModelChoices;
  /** The one open, picked in the list beside the icons. */
  picked?: string;
  /** `run`: the conversation of one of its runs. */
  onPick: (id?: string, run?: string) => void;
}) {
  const { t } = useRoutineText();
  const onOpenRun = useCallback((run: string) => onPick(picked, run), [onPick, picked]);
  const own = useGookoIdentity();
  const queryClient = useQueryClient();
  const { query: schedulesQuery, items, assistantName } = useSchedules(client, assistants, projects);
  const schedules = schedulesQuery.data;
  const loading = schedulesQuery.isFetching;
  const error = schedulesQuery.isError ? errorText(schedulesQuery.error) : "";
  const [now, setNow] = useState(() => Date.now());
  const runsQuery = useQuery({
    queryKey: [...settingsKeys.routineRuns, picked],
    queryFn: async () => (await client.request<{ runs: ScheduleRunInfo[] }>("schedule_runs", { id: picked, limit: 30 })).runs,
    enabled: picked !== undefined,
  });
  const [editor, setEditor] = useState<{ editing?: ScheduleInfo } | null>(null);
  const [deleting, setDeleting] = useState<ScheduleInfo | undefined>();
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
  const toggling = useRef(new Set<string>());

  const { refetch, dataUpdatedAt } = schedulesQuery;
  const fetchSchedules = useCallback(async () => (await refetch({ throwOnError: true })).data ?? [], [refetch]);
  // With each new list: "Next in …" counts from it, and the open run list is asked for after it (at the end of a run too, when nothing polls any more).
  const onSchedules = useEffectEvent(() => {
    setNow(Date.now());
    void queryClient.invalidateQueries({ queryKey: settingsKeys.routineRuns });
  });
  useEffect(() => {
    if (dataUpdatedAt) onSchedules();
  }, [dataUpdatedAt]);
  // A switch moved here wins over a list still on its way.
  const setSchedules = (update: (prev: ScheduleInfo[] | undefined) => ScheduleInfo[] | undefined) => {
    void queryClient.cancelQueries({ queryKey: settingsKeys.routines });
    queryClient.setQueryData(settingsKeys.routines, update);
  };

  useEffect(() => {
    const timer = window.setInterval(() => document.visibilityState !== "hidden" && setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const toggle = async (item: ScheduleInfo, enabled: boolean) => {
    if (toggling.current.has(item.id)) return;
    toggling.current.add(item.id);
    // The switch moves at once; a failure puts the host's state back.
    setSchedules((prev) => prev?.map((s) => (s.id === item.id ? { ...s, enabled } : s)));
    try {
      await client.request("set_schedule_enabled", { id: item.id, enabled });
    } catch (reason) {
      setSchedules((prev) => prev?.map((s) => (s.id === item.id ? { ...s, enabled: !enabled } : s)));
      toast.error(reason instanceof Error ? reason.message : String(reason));
    } finally {
      // Its upcoming runs (and the truth, either way) come from the host.
      await fetchSchedules().catch(() => undefined);
      toggling.current.delete(item.id);
    }
  };

  const runNow = async (item: ScheduleInfo) => {
    // It goes at once; what comes of it is asked for from then on.
    setSchedules((prev) => prev?.map((s) => (s.id === item.id ? { ...s, lastStatus: "running" } : s)));
    try {
      await client.request("run_schedule", { id: item.id });
      await fetchSchedules();
    } catch (reason) {
      toast.error(reason instanceof Error ? reason.message : String(reason));
      await fetchSchedules().catch(() => undefined);
    }
  };

  const confirmDelete = async () => {
    const target = deleting;
    if (!target) return;
    await client.request("delete_schedule", { id: target.id });
    setDeleting(undefined);
    if (picked === target.id) onPick();
    await fetchSchedules();
  };

  // The timeline only when there is something on it: a routine that runs on its own, or a run in its window.
  const showTimeline = !allPaused && items.some(({ raw }) => (raw.enabled && raw.upcoming?.length) || (raw.lastRunAt && now - raw.lastRunAt < 6 * HOUR));
  const selected = items.find((item) => item.raw.id === picked);

  const dialogs = (
    <>
      {editor && (
        <RoutineEditor
          client={client}
          editing={editor.editing}
          projects={projects}
          assistants={assistants}
          models={models}
          onClose={() => setEditor(null)}
          onSaved={fetchSchedules}
        />
      )}

      <AlertDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(undefined)}
        title={t("routines.deleteTitle", { name: deleting?.name ?? "" })}
        description={t("routines.deleteBody")}
        cancelLabel={t("common.cancel")}
        confirmLabel={t("routines.delete")}
        danger
        onConfirm={confirmDelete}
      />
    </>
  );

  if (selected)
    return (
      <>
        <RoutineDetail
          client={client}
          item={selected.ui}
          schedule={selected.raw}
          runs={runsQuery.data}
          runsLoading={runsQuery.isLoading}
          targetName={assistantName(selected.raw.assistant) ?? own.name}
          onRunNow={() => void runNow(selected.raw)}
          onToggle={(enabled) => void toggle(selected.raw, enabled)}
          onEdit={() => setEditor({ editing: selected.raw })}
          onDelete={() => setDeleting(selected.raw)}
          onOpenRun={onOpenRun}
          onChanged={fetchSchedules}
        />
        {dialogs}
      </>
    );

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

      {loading && !schedules ? (
        <RoutinesSkeleton label={t("chat.loading")} />
      ) : error && !schedules ? (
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
          {showTimeline && <ScheduleTimeline schedules={items.map((item) => item.ui)} now={now} onOpen={onPick} />}
          {items.map(({ raw }) =>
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
        </div>
      )}

      {dialogs}
    </>
  );
}
