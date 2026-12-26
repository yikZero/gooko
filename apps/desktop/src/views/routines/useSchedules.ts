// The scheduled tasks and how each reads, for their list in the sidebar and their page beside it: one query, asked again
// while a run is going.
import { useQuery } from "@tanstack/react-query";
import { useCallback, useMemo } from "react";
import type { AssistantInfo, GookoClient, ProjectInfo, ScheduleInfo } from "../../client.ts";
import { settingsKeys } from "../settings/queries.ts";
import { type RunEntry, runOutcome, type ScheduleItem } from "./schedule.ts";
import { useRoutineText } from "./useRoutineText.ts";

export interface ScheduleEntry {
  readonly raw: ScheduleInfo;
  readonly ui: ScheduleItem;
}

export function useSchedules(client: GookoClient, assistants: readonly AssistantInfo[], projects: readonly ProjectInfo[]) {
  const { cadence } = useRoutineText();
  const query = useQuery({
    queryKey: settingsKeys.routines,
    queryFn: async () => (await client.request<{ schedules: ScheduleInfo[] }>("list_schedules")).schedules,
    // While a run is going, so its status, the timeline and the open run list follow it.
    refetchInterval: ({ state }) => (state.data?.some((s) => s.lastStatus === "running") ? 2500 : false),
  });
  const schedules = query.data;
  const assistantName = useCallback((id?: string) => (id ? (assistants.find((a) => a.id === id)?.name ?? id) : undefined), [assistants]);
  const items = useMemo(
    () =>
      (schedules ?? []).map((raw): ScheduleEntry => {
        const running = raw.lastStatus === "running";
        const last: RunEntry | undefined =
          raw.lastRunAt && raw.lastStatus
            ? { key: "last", at: raw.lastRunAt, outcome: running ? "running" : runOutcome(raw.lastStatus), summary: raw.lastSummary ?? "" }
            : undefined;
        const project = raw.project && (projects.find((p) => p.id === raw.project)?.title ?? raw.project);
        const ui: ScheduleItem = {
          id: raw.id,
          name: raw.name,
          owner: [assistantName(raw.assistant), project].filter(Boolean).join(" · ") || undefined,
          cadence: cadence(raw),
          runs: [...(last ? [last.at] : []), ...(raw.enabled ? (raw.upcoming ?? []) : [])],
          paused: !raw.enabled,
          running,
          builtin: Boolean(raw.builtin),
          last,
        };
        return { raw, ui };
      }),
    [schedules, cadence, assistantName, projects],
  );
  return { query, items, assistantName };
}

/** Whether it will not run again. */
export const isEnded = ({ raw, ui }: ScheduleEntry): boolean => raw.ended === true && !ui.running;
