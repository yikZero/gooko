import { useCallback } from "react";
import { addDays, dayOf, parseDay } from "../../days.ts";
import { useT } from "../../i18n.ts";
import { dayHeading } from "../../time.ts";

/** What a day (`2026-12-24`) is called over what happened on it: "Today", "Yesterday", else its date. */
export function useDayName(): (day: string) => string {
  const t = useT();
  return useCallback(
    (day) => {
      const today = dayOf(Date.now());
      if (day === today) return t("routines.today");
      if (day === addDays(today, -1)) return t("routines.yesterday");
      return dayHeading(parseDay(day)?.getTime() ?? Date.now());
    },
    [t],
  );
}
