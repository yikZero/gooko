// The routines an assistant runs, in its panel: the rows and switches of Settings → Routines.
import * as stylex from "@stylexjs/stylex";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { FoldChevron } from "@/components/ui/Fold";
import { IconClock } from "@/icons/central";
import type { GookoClient } from "../../client.ts";
import { useT } from "../../i18n.ts";
import { RoutineSecretWarning } from "../routines/RoutineSecretWarning.tsx";
import { routineStyles } from "../routines/routines.styles.ts";
import { ScheduleList } from "../routines/ScheduleRow.tsx";
import type { useRoutineList } from "../routines/useRoutineList.tsx";
import { panelStyles as styles } from "./assistantPanel.styles.ts";

export function AssistantRoutines({
  client,
  name,
  list,
  allPaused,
}: {
  client: GookoClient;
  name: string;
  list: ReturnType<typeof useRoutineList>;
  allPaused: boolean;
}) {
  const t = useT();
  const [endedOpen, setEndedOpen] = useState(false);
  if (list.error) {
    return (
      <EmptyState
        bare
        title={t("settings.loadFailed")}
        text={list.error}
        xstyle={styles.empty}
        action={
          <Button size="sm" variant="secondary" onClick={() => void list.refetch()}>
            {t("settings.retry")}
          </Button>
        }
      />
    );
  }
  if (list.loading) return null;
  if (list.items.length === 0)
    return <EmptyState bare icon={IconClock} title={t("routines.empty")} text={t("routines.emptyHint", { name })} xstyle={styles.empty} />;
  return (
    <div {...stylex.props(styles.group)}>
      {allPaused && <p {...stylex.props(styles.quiet)}>{t("routines.allPaused")}</p>}
      {list.active.map(({ raw }) =>
        raw.missingSecrets?.length ? (
          <RoutineSecretWarning key={raw.id} client={client} routine={raw.id} name={raw.name} secrets={raw.missingSecrets} onAllowed={list.fetchSchedules} />
        ) : null,
      )}
      <div {...stylex.props(styles.routines)}>
        {list.active.length > 0 && <ScheduleList label={t("routines.title")}>{list.active.map((item) => list.row(item, true))}</ScheduleList>}
        {list.ended.length > 0 && (
          <>
            <button
              type="button"
              {...stylex.props(routineStyles.endedToggle, styles.ended)}
              aria-expanded={endedOpen}
              onClick={() => setEndedOpen((open) => !open)}
            >
              <span>{t("routines.ended")}</span>
              <span {...stylex.props(routineStyles.endedCount)}>{list.ended.length}</span>
              <FoldChevron open={endedOpen} />
            </button>
            {endedOpen && <ScheduleList label={t("routines.ended")}>{list.ended.map((item) => list.row(item, false))}</ScheduleList>}
          </>
        )}
      </div>
    </div>
  );
}
