// What a conversation's history panel is looking at, and the days it groups and filters by. Days are the person's own.
import type { ConversationRecord, RecordKind } from "../../../../../src/protocol.ts";
import { parseDay } from "../../days.ts";

export interface HistorySearch {
  readonly kind: RecordKind;
  readonly query: string;
  /** Only this day (`2026-11-20`). */
  readonly day?: string;
}

export const EMPTY_SEARCH: HistorySearch = { kind: "message", query: "" };

export const isNarrowed = ({ query, day }: HistorySearch): boolean => query.trim() !== "" || day !== undefined;

/** The day's first moment and the next day's, by this computer's calendar (a day of 23 or 25 hours too). */
export function daySpan(day: string): { readonly sinceMs: number; readonly untilMs: number } | undefined {
  const since = parseDay(day);
  return since && { sinceMs: since.getTime(), untilMs: new Date(since.getFullYear(), since.getMonth(), since.getDate() + 1).getTime() };
}

/** Records under what `startOf` makes of their time, in the order they came. */
function grouped<T extends ConversationRecord>(records: readonly T[], startOf: (at: Date) => Date): { readonly at: number; readonly records: readonly T[] }[] {
  const groups: { at: number; records: T[] }[] = [];
  for (const record of records) {
    const at = startOf(new Date(record.timestampMs)).getTime();
    const last = groups.at(-1);
    if (last?.at === at) last.records.push(record);
    else groups.push({ at, records: [record] });
  }
  return groups;
}

export const byMonth = <T extends ConversationRecord>(records: readonly T[]) => grouped(records, (at) => new Date(at.getFullYear(), at.getMonth()));
export const byDay = <T extends ConversationRecord>(records: readonly T[]) => grouped(records, (at) => new Date(at.getFullYear(), at.getMonth(), at.getDate()));
