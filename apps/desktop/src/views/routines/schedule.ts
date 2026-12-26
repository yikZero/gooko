// What the routine list, the timeline and a routine's page show of a routine, apart from the server's ScheduleInfo.
import * as stylex from "@stylexjs/stylex";
import type { BadgeTone } from "@/components/ui/Badge";
import { colors } from "@/theme/tokens.stylex";
import type { ScheduleRunStatus } from "../../client.ts";

export type RunOutcome = "done" | "needs" | "blocked" | "failed" | "skipped" | "running";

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

/** One past run, newest first in a list. */
export type RunEntry = {
  key: string;
  at: number;
  outcome: RunOutcome;
  summary: string;
  duration?: string;
  /** After the time: by hand, caught up late. */
  note?: string;
  onOpen?: () => void;
};

export type ScheduleItem = {
  id: string;
  name: string;
  /** "Every day 09:45". */
  cadence: string;
  /** The assistant and project it works for. */
  owner?: string;
  /** Its last run and its next ones, as times. */
  runs: number[];
  paused: boolean;
  /** A run is going now (or was just started here). */
  running: boolean;
  builtin: boolean;
  last?: RunEntry;
};

export const outcomeTone: Record<RunOutcome, BadgeTone> = {
  done: "neutral",
  needs: "warning",
  blocked: "warning",
  failed: "warning",
  skipped: "neutral",
  running: "neutral",
};

/** A mark on the timeline says how the routine's last run went (faint before any run). */
export const markTone = stylex.create({
  done: { backgroundColor: colors.ok },
  needs: { backgroundColor: colors.dotWait },
  blocked: { backgroundColor: colors.dotWait },
  failed: { backgroundColor: colors.dotWait },
  skipped: { backgroundColor: colors.faint },
  running: { backgroundColor: colors.accent },
  none: { backgroundColor: colors.faint },
});

export const markOf = (item: ScheduleItem): keyof typeof markTone => (item.running ? "running" : (item.last?.outcome ?? "none"));
