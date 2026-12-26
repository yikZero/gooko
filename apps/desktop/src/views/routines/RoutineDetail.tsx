// One routine: what it is and when it runs next (also while paused) stay at the top; under it, one at a time, its past
// runs, each opening as a read-only conversation, and what it is told to do. The dialog keeps its height whatever is in it.
import * as stylex from "@stylexjs/stylex";
import { type ReactNode, useMemo, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { IconButton } from "@/components/ui/IconButton";
import { DropdownMenu } from "@/components/ui/Menu";
import { ScrollArea } from "@/components/ui/ScrollArea";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { Loading, Skeleton } from "@/components/ui/Skeleton";
import { Switch } from "@/components/ui/Switch";
import { Tooltip } from "@/components/ui/Tooltip";
import { IconDotGrid1x3Horizontal, IconPencil, IconPlay, IconTrashCan } from "@/icons/central";
import { colors, radii, shadows } from "@/theme/tokens.stylex";
import type { GookoClient, ScheduleInfo, ScheduleRunInfo, ScheduleRunStatus } from "../../client.ts";
import { Markdown } from "../../components/Markdown.tsx";
import { language } from "../../i18n.ts";
import { Icon } from "../../icon.tsx";
import { formatTurnDuration } from "../../turnFolding.ts";
import { RoutineSecretWarning } from "./RoutineSecretWarning.tsx";
import { routineStyles } from "./routines.styles.ts";
import { markOf, markTone, outcomeTone, type RunEntry, type RunOutcome, type ScheduleItem } from "./schedule.ts";
import { useRoutineText } from "./useRoutineText.ts";

export const runOutcome = (status: ScheduleRunStatus): RunOutcome =>
  status === "running"
    ? "running"
    : status === "notified"
      ? "needs"
      : status === "blocked"
        ? "blocked"
        : status === "error"
          ? "failed"
          : status === "skipped"
            ? "skipped"
            : "done";

function duration(run: ScheduleRunInfo): string | undefined {
  if (!run.finishedAt) return undefined;
  return formatTurnDuration(Math.max(0, run.finishedAt - run.startedAt), language());
}

export function RoutineDetail({
  client,
  item,
  schedule,
  runs,
  runsLoading,
  running,
  targetName,
  onRunNow,
  onToggle,
  onEdit,
  onDelete,
  onOpenRun,
  onChanged,
  onClose,
}: {
  client: GookoClient;
  item: ScheduleItem;
  schedule: ScheduleInfo;
  runs?: readonly ScheduleRunInfo[];
  runsLoading: boolean;
  running: boolean;
  targetName: string;
  onRunNow: () => void;
  onToggle: (enabled: boolean) => void;
  onEdit: () => void;
  onDelete: () => void;
  onOpenRun: (conversationId: string) => void;
  onChanged: () => unknown;
  onClose: () => void;
}) {
  const { t, when, rel, outcome } = useRoutineText();
  const now = Date.now();
  const scriptOnly = !schedule.prompt && Boolean(schedule.precheckScript);
  // A run with no conversation (only a script ran): its stored result, read on demand.
  const [result, setResult] = useState<{ at: number; text?: string } | null>(null);
  // One that never ran has nothing to show there yet.
  const [tab, setTab] = useState<"runs" | "prompt">(item.last || running ? "runs" : "prompt");
  const openResult = (run: ScheduleRunInfo) => {
    setResult({ at: run.startedAt });
    client
      .request<{ run: ScheduleRunInfo }>("schedule_run", { run: run.id })
      .then((res) => setResult((prev) => (prev?.at === run.startedAt ? { at: run.startedAt, text: res.run.result ?? res.run.summary ?? "" } : prev)))
      .catch(() => setResult((prev) => (prev?.at === run.startedAt ? { at: run.startedAt, text: run.summary ?? "" } : prev)));
  };

  // Runs newest first; a streak of skipped runs (a precheck saying "nothing new") reads as one line.
  // biome-ignore lint/correctness/useExhaustiveDependencies: openResult only reads the client and sets state
  const history = useMemo<RunEntry[]>(() => {
    const out: RunEntry[] = [];
    let skipped: { first: ScheduleRunInfo; count: number } | undefined;
    const flush = () => {
      if (!skipped) return;
      const { first, count } = skipped;
      const why = first.summary ? ` · ${first.summary}` : "";
      out.push({
        key: `skip-${first.id}`,
        at: first.startedAt,
        outcome: "skipped",
        summary: count > 1 ? `${t("routines.skippedTimes", { count })}${why}` : (first.summary ?? ""),
      });
      skipped = undefined;
    };
    for (const run of runs ?? []) {
      if (run.status === "skipped") {
        skipped = skipped ? { ...skipped, count: skipped.count + 1 } : { first: run, count: 1 };
        continue;
      }
      flush();
      const late = run.scheduledAt !== undefined && run.startedAt - run.scheduledAt > 5 * 60_000;
      const conversationId = run.conversationId;
      out.push({
        key: String(run.id),
        at: run.startedAt,
        outcome: runOutcome(run.status),
        summary: run.summary ?? "",
        duration: duration(run),
        note: run.manual ? t("routines.byHand") : late ? t("routines.catchUp") : undefined,
        onOpen: conversationId ? () => onOpenRun(conversationId) : run.status !== "running" ? () => openResult(run) : undefined,
      });
    }
    flush();
    return out;
  }, [runs, t, onOpenRun]);

  const meta = [
    schedule.delivery === "conversation"
      ? t("routines.metaConversation", { name: targetName })
      : schedule.delivery === "findings"
        ? t("routines.metaFindings")
        : t("routines.metaRecord"),
    schedule.timeSensitive && schedule.delivery !== "record" ? t("routines.timeSensitive") : undefined,
    scriptOnly ? t("routines.metaScript") : undefined,
    t("routines.metaTimeout", { minutes: schedule.timeoutMinutes }),
    schedule.secrets?.length ? t("routines.secretsCount", { count: schedule.secrets.length }) : undefined,
  ]
    .filter(Boolean)
    .join(" · ");

  const nextAt = schedule.kind === "manual" ? undefined : schedule.upcoming?.[0];
  const nextRun = nextAt !== undefined && `${t(schedule.enabled ? "routines.nextLabel" : "routines.pausedNext")} ${when(nextAt, now)} · ${rel(nextAt, now)}`;

  const promptContent = (
    <div {...stylex.props(routineStyles.promptProse)}>
      <Markdown client={client} disableLinkPreview>
        {scriptOnly ? `\`\`\`bash\n${schedule.precheckScript}\n\`\`\`` : schedule.prompt}
      </Markdown>
    </div>
  );

  return (
    <>
      {result && (
        <Dialog open onOpenChange={(open) => !open && setResult(null)} title={schedule.name} size="md" closeLabel={t("common.close")}>
          {result.text === undefined ? <p>{t("chat.loading")}</p> : <Markdown client={client}>{`\`\`\`\n${result.text}\n\`\`\``}</Markdown>}
        </Dialog>
      )}
      <Dialog open onOpenChange={(open) => !open && onClose()} title={schedule.name} width={560} flush closeLabel={t("common.close")}>
        <div {...stylex.props(styles.whole)}>
          <div {...stylex.props(styles.head)}>
            {schedule.missingSecrets?.length ? (
              <RoutineSecretWarning client={client} routine={schedule.id} secrets={schedule.missingSecrets} spaced onAllowed={onChanged} />
            ) : null}
            <span dir="auto" {...stylex.props(styles.sub)}>
              <span aria-hidden="true" {...stylex.props(styles.mark, markTone[markOf(item)])} />
              {[item.cadence, item.owner, nextRun].filter(Boolean).join(" · ")}
            </span>
            {schedule.description && (
              <span dir="auto" title={schedule.description} {...stylex.props(styles.desc)}>
                {schedule.description}
              </span>
            )}
            <div {...stylex.props(routineStyles.detailActions, styles.actions)}>
              <Button
                size="sm"
                variant="primary"
                icon={<Icon icon={IconPlay} />}
                loading={running}
                onClick={() => {
                  setTab("runs");
                  onRunNow();
                }}
              >
                {running ? t("routines.runningNow") : t("routines.runNow")}
              </Button>
              <Button size="sm" variant="secondary" icon={<Icon icon={IconPencil} />} onClick={onEdit}>
                {t("routines.edit")}
              </Button>
              <div {...stylex.props(routineStyles.detailEnd)}>
                {schedule.kind !== "manual" && (
                  <Switch size="sm" placement="end" label={t("routines.enabled")} checked={schedule.enabled} onCheckedChange={(next) => onToggle(next)} />
                )}
                <DropdownMenu
                  align="end"
                  aria-label={t("routines.more")}
                  items={[{ label: t("routines.delete"), icon: IconTrashCan, danger: true, onSelect: onDelete }]}
                  trigger={({ triggerProps }) => (
                    <Tooltip content={t("routines.more")}>
                      <IconButton icon={IconDotGrid1x3Horizontal} label={t("routines.more")} title="" {...triggerProps} />
                    </Tooltip>
                  )}
                />
              </div>
            </div>
          </div>
          <SegmentedControl<"runs" | "prompt">
            variant="underline"
            kind="tabs"
            aria-label={schedule.name}
            value={tab}
            onChange={setTab}
            options={[
              { value: "runs", label: t("routines.lastRuns") },
              { value: "prompt", label: scriptOnly ? t("routines.script") : t("routines.whatItDoes") },
            ]}
            xstyle={styles.tabs}
          />
          <ScrollArea key={tab} fade xstyle={styles.scroll}>
            <div {...stylex.props(styles.inner)}>
              {tab === "prompt" ? (
                <>
                  <p {...stylex.props(styles.meta)}>{meta}</p>
                  <div dir="auto" {...stylex.props(!scriptOnly && styles.prompt)}>
                    {promptContent}
                  </div>
                </>
              ) : history.length > 0 ? (
                <ul {...stylex.props(styles.list)}>
                  {history.map((run) => (
                    <li key={run.key} {...stylex.props(styles.item)}>
                      <RunLine run={run} label={outcome(run.outcome)}>
                        <span dir="auto" {...stylex.props(styles.summary)}>
                          {run.summary || outcome(run.outcome)}
                        </span>
                        <span {...stylex.props(styles.faint)}>{[when(run.at, now), run.duration, run.note].filter(Boolean).join(" · ")}</span>
                      </RunLine>
                    </li>
                  ))}
                </ul>
              ) : runsLoading ? (
                <Loading label={t("chat.loading")} xstyle={styles.loading}>
                  <Skeleton width="80%" line />
                  <Skeleton width="65%" line />
                  <Skeleton width="72%" line />
                </Loading>
              ) : (
                <EmptyState bare title={t("routines.historyEmpty")} xstyle={styles.empty} />
              )}
            </div>
          </ScrollArea>
        </div>
      </Dialog>
    </>
  );
}

function RunLine({ run, label, children }: { run: RunEntry; label: string; children: ReactNode }) {
  const { t } = useRoutineText();
  const inner = (
    <>
      <span {...stylex.props(styles.runText)}>{children}</span>
      <Badge tone={outcomeTone[run.outcome]} dot={run.outcome === "running"} live={run.outcome === "running"}>
        {label}
      </Badge>
    </>
  );
  if (!run.onOpen) return <div {...stylex.props(styles.run)}>{inner}</div>;
  return (
    <button type="button" title={t("routines.openRun")} onClick={run.onOpen} {...stylex.props(styles.run, styles.runButton)}>
      {inner}
    </button>
  );
}

const styles = stylex.create({
  // Always as high, or lower in a low window: neither the runs, which arrive a moment later, nor a long text move it.
  whole: { display: "flex", flexDirection: "column", height: "min(560px, calc(100vh - 150px))", minHeight: 0 },
  head: { display: "flex", flexShrink: 0, flexDirection: "column", gap: 4, paddingInline: 20 },
  sub: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    minWidth: 0,
    color: colors.muted,
    fontSize: 13,
    lineHeight: "20px",
    fontVariantNumeric: "tabular-nums",
  },
  mark: { flex: "none", width: 8, height: 8, borderRadius: 2 },
  desc: {
    display: "-webkit-box",
    overflow: "hidden",
    WebkitBoxOrient: "vertical",
    WebkitLineClamp: 2,
    color: colors.text,
    fontSize: 13,
    lineHeight: "20px",
  },
  actions: { marginTop: 12 },
  tabs: { flexShrink: 0, marginTop: 12, paddingInline: 20 },
  scroll: { flex: 1, minHeight: 0 },
  inner: { paddingTop: 16, paddingBottom: 20, paddingInline: 20 },
  meta: { margin: 0, marginBottom: 12, color: colors.muted, fontSize: 12, lineHeight: "16px" },
  prompt: { paddingBlock: 12, paddingInline: 12, borderRadius: radii.md, backgroundColor: colors.tray, color: colors.ink },
  loading: { display: "flex", flexDirection: "column", gap: 12 },
  empty: { paddingBlock: 48 },
  list: {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr)",
    margin: 0,
    padding: 0,
    listStyle: "none",
    borderRadius: radii.md,
    backgroundColor: colors.card,
    boxShadow: shadows.card,
    overflow: "clip",
  },
  item: {
    position: "relative",
    "::before": {
      content: { default: '""', ":first-child": "none" },
      position: "absolute",
      top: 0,
      insetInline: 12,
      borderTopWidth: 0.5,
      borderTopStyle: "solid",
      borderTopColor: colors.lineStrong,
      pointerEvents: "none",
    },
  },
  run: {
    display: "flex",
    alignItems: "center",
    gap: 12,
    width: "100%",
    paddingBlock: 10,
    paddingInline: 12,
    borderWidth: 0,
    backgroundColor: "transparent",
    color: "inherit",
    font: "inherit",
    textAlign: "start",
    outlineOffset: -2,
  },
  runButton: {
    backgroundColor: { default: "transparent", ":hover": colors.hover },
    transitionProperty: "background-color",
    transitionDuration: "120ms",
  },
  runText: { display: "grid", flex: 1, minWidth: 0 },
  summary: { overflow: "hidden", color: colors.ink, fontSize: 13, lineHeight: "20px", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  faint: { color: colors.muted, fontSize: 12, lineHeight: "16px", fontVariantNumeric: "tabular-nums" },
});
