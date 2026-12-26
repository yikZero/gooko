import assert from "node:assert/strict";
import { test } from "node:test";
import { dayOf } from "../apps/desktop/src/days.ts";
import { byDay, byMonth, daySpan } from "../apps/desktop/src/views/history/historySearch.ts";

const hours = (span: ReturnType<typeof daySpan>) => span && (span.untilMs - span.sinceMs) / 3_600_000;

test("a picked day is the person's own, whole even when the clocks change", (t) => {
  const zone = process.env.TZ;
  t.after(() => {
    if (zone === undefined) delete process.env.TZ;
    else process.env.TZ = zone;
  });
  process.env.TZ = "America/New_York";
  assert.equal(daySpan("2026-11-20")?.sinceMs, Date.UTC(2026, 10, 20, 5));
  assert.equal(hours(daySpan("2026-11-01")), 25);
  assert.equal(hours(daySpan("2026-03-08")), 23);
  assert.equal(dayOf(Date.UTC(2026, 10, 21, 3)), "2026-11-20");
  assert.equal(daySpan(""), undefined, "a cleared date field asks for no day");
});

test("media are grouped by month without being reordered", () => {
  const at = (month: number, day: number, year = 2026) => ({
    kind: "link" as const,
    seq: 1,
    entryId: "e",
    url: "https://example.com",
    title: "",
    host: "",
    timestampMs: new Date(year, month, day).getTime(),
  });
  const records = [at(11, 3), at(11, 1), at(10, 30), at(11, 30, 2025)];
  const groups = byMonth(records);
  assert.deepEqual(
    groups.map((group) => group.records.length),
    [2, 1, 1],
    "December of two years is two groups",
  );
  assert.deepEqual(
    groups.flatMap((group) => group.records),
    records,
  );
});

test("messages stand under the person's own day, also just before and after midnight", () => {
  const at = (day: number, hour: number, minute: number) => ({
    kind: "message" as const,
    seq: day * 100 + hour,
    entryId: "e",
    role: "user" as const,
    snippet: "",
    highlights: [],
    timestampMs: new Date(2026, 11, day, hour, minute).getTime(),
  });
  const groups = byDay([at(26, 9, 0), at(26, 0, 1), at(25, 23, 59)]);
  assert.deepEqual(
    groups.map((group) => [dayOf(group.at), group.records.length]),
    [
      ["2026-12-26", 2],
      ["2026-12-25", 1],
    ],
  );
});
