// A routine in the list: how its last run went, its name and cadence, when it runs next, and its on/off switch.
// The row opens the routine; narrow, the next run moves under the name and the last result goes.
import * as stylex from "@stylexjs/stylex";
import { type ReactNode, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { cardLine } from "@/components/ui/card.styles";
import { ContextMenu, type ContextMenuItem } from "@/components/ui/Menu";
import { Switch } from "@/components/ui/Switch";
import { colors, focusRing, fontSize, lineHeight, motion, radii } from "@/theme/tokens.stylex";
import { markOf, markTone, outcomeTone, type ScheduleItem } from "./schedule.ts";
import { useRoutineText } from "./useRoutineText.ts";

const NARROW = "@container routines (max-width: 580px)";
const NARROWEST = "@container routines (max-width: 440px)";

/** `brief`: its rows are brief ones on a card, apart by a hairline instead of a gap. */
export function ScheduleList({ label, brief = false, children }: { label: string; brief?: boolean; children: ReactNode }) {
  return (
    <ul aria-label={label} {...stylex.props(styles.list, brief && styles.briefList)}>
      {children}
    </ul>
  );
}

export function ScheduleRow({
  schedule,
  next,
  now,
  selected,
  brief = false,
  menu,
  onOpen,
  onPause,
}: {
  schedule: ScheduleItem;
  /** Its next run; none while paused or when nothing is coming. */
  next?: number;
  now: number;
  selected: boolean;
  /** Two lines, in a panel: a last run that went wrong is said in words, the rest is in its details. */
  brief?: boolean;
  /** What a right click offers. */
  menu: ContextMenuItem[];
  onOpen: () => void;
  /** Without it the row has no switch (manual and ended routines). */
  onPause?: (paused: boolean) => void;
}) {
  const { t, when, rel, outcome } = useRoutineText();
  const [menuOpen, setMenuOpen] = useState(false);
  const last = schedule.running ? "running" : schedule.last?.outcome;
  const nextText = next === undefined ? (schedule.paused ? t("routines.paused") : "") : when(next, now);
  const amiss = last === "blocked" ? t("routines.lastBlocked") : last === "failed" ? t("routines.lastFailed") : undefined;
  const cadence = [schedule.cadence, schedule.owner].filter(Boolean).join(" · ");
  return (
    <ContextMenu aria-label={schedule.name} items={menu} onOpenChange={setMenuOpen}>
      <li {...stylex.props(styles.row, brief && styles.briefRow, brief && cardLine.row, menuOpen && styles.menuOpen, selected && styles.selected)}>
        <button
          type="button"
          aria-current={selected || undefined}
          onClick={onOpen}
          {...stylex.props(stylex.defaultMarker(), styles.main, brief && styles.brief)}
        >
          {!brief && <span aria-hidden="true" {...stylex.props(styles.mark, markTone[markOf(schedule)])} />}
          <span {...stylex.props(styles.text, brief && styles.briefText)}>
            <span dir="auto" title={schedule.name} {...stylex.props(styles.name, brief && styles.briefName, schedule.paused && styles.pausedName)}>
              {schedule.name}
            </span>
            <span dir="auto" title={cadence} {...stylex.props(styles.cadence, brief && styles.briefCadence)}>
              {cadence}
              {brief && (last === "running" ? ` · ${outcome(last)}` : amiss && <span {...stylex.props(styles.amiss)}> · {amiss}</span>)}
            </span>
            {nextText && !brief && <span {...stylex.props(styles.nextLine)}>{next === undefined ? nextText : `${nextText} · ${rel(next, now)}`}</span>}
          </span>
          {!brief && schedule.builtin && <Badge xstyle={styles.wide}>{t("routines.builtin")}</Badge>}
          {!brief && (
            <>
              <span {...stylex.props(styles.next, next === undefined && styles.faint)}>
                {nextText}
                {next !== undefined && <span {...stylex.props(styles.rel)}>{rel(next, now)}</span>}
              </span>
              <span {...stylex.props(styles.last)}>
                {last && (
                  <Badge tone={outcomeTone[last]} dot={last === "running"} live={last === "running"}>
                    {outcome(last)}
                  </Badge>
                )}
              </span>
            </>
          )}
        </button>
        {onPause && (
          <Switch
            size={brief ? "sm" : "md"}
            checked={!schedule.paused}
            onCheckedChange={(on) => onPause(!on)}
            aria-label={`${schedule.name}: ${schedule.paused ? t("routines.resume") : t("routines.pause")}`}
            xstyle={styles.switch}
          />
        )}
      </li>
    </ContextMenu>
  );
}

const styles = stylex.create({
  list: {
    display: "grid",
    gap: 2,
    margin: 0,
    padding: 0,
    listStyle: "none",
    containerName: "routines",
    containerType: "inline-size",
  },
  // The row lights up, not its button: under the switch too, which lies over the button's empty end.
  row: {
    position: "relative",
    display: "flex",
    minWidth: 0,
    borderRadius: radii.sm,
    backgroundColor: { default: "transparent", ":hover": colors.hover },
    transitionProperty: "background-color",
    transitionDuration: motion.fast,
  },
  main: {
    display: "flex",
    flex: 1,
    alignItems: "center",
    gap: 12,
    minWidth: 0,
    minHeight: { default: 46, [NARROWEST]: 54 },
    paddingBlock: { default: 4, [NARROWEST]: 8 },
    paddingInlineStart: 12,
    // Room for the switch, which lies over it.
    paddingInlineEnd: 56,
    borderWidth: 0,
    borderRadius: radii.sm,
    backgroundColor: "transparent",
    color: colors.text,
    textAlign: "start",
    font: "inherit",
    outlineOffset: focusRing.inside,
  },
  briefList: { gap: 0 },
  briefRow: { borderRadius: 0 },
  // The same for the small switch.
  brief: { minHeight: 56, paddingBlock: 10, paddingInlineStart: 12, paddingInlineEnd: 50, borderRadius: 0 },
  menuOpen: { backgroundColor: colors.hover },
  amiss: { color: colors.warn },
  selected: { backgroundColor: { default: colors.select, ":hover": colors.select } },
  mark: {
    flex: "none",
    alignSelf: { default: "center", [NARROWEST]: "flex-start" },
    width: 8,
    height: 8,
    marginTop: { default: 0, [NARROWEST]: 6 },
    borderRadius: 2,
  },
  text: {
    display: "flex",
    flex: 1,
    flexDirection: { default: "row", [NARROWEST]: "column" },
    alignItems: { default: "baseline", [NARROWEST]: "stretch" },
    gap: { default: 12, [NARROWEST]: 0 },
    minWidth: 0,
  },
  name: {
    flex: "none",
    maxWidth: { default: "60%", [NARROWEST]: "100%" },
    overflow: "hidden",
    color: colors.ink,
    fontSize: fontSize.body,
    fontWeight: 500,
    lineHeight: lineHeight.body,
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  pausedName: { color: colors.muted },
  cadence: {
    minWidth: 0,
    overflow: "hidden",
    color: colors.muted,
    fontSize: { default: fontSize.body, [NARROWEST]: fontSize.small },
    lineHeight: { default: lineHeight.body, [NARROWEST]: lineHeight.small },
    fontVariantNumeric: "tabular-nums",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  briefText: { flexDirection: "column", alignItems: "stretch", gap: 0 },
  briefName: { maxWidth: "100%" },
  briefCadence: { fontSize: fontSize.small, lineHeight: lineHeight.small },
  nextLine: {
    display: { default: "none", [NARROWEST]: "block" },
    color: colors.muted,
    fontSize: fontSize.small,
    lineHeight: lineHeight.small,
    fontVariantNumeric: "tabular-nums",
  },
  wide: { display: { default: "inline-flex", [NARROW]: "none" } },
  next: {
    display: { default: "flex", [NARROWEST]: "none" },
    flex: "none",
    alignItems: "baseline",
    gap: 6,
    minWidth: { default: null, [NARROW]: 0 },
    color: colors.text,
    fontSize: fontSize.body,
    lineHeight: lineHeight.body,
    fontVariantNumeric: "tabular-nums",
    whiteSpace: "nowrap",
  },
  faint: { color: colors.muted },
  rel: { display: { default: null, [NARROW]: "none" }, color: colors.muted, fontSize: fontSize.small, lineHeight: lineHeight.small },
  last: { display: { default: "flex", [NARROW]: "none" }, flex: "none", justifyContent: "flex-end", minWidth: 52 },
  switch: { position: "absolute", top: "50%", insetInlineEnd: 12, transform: "translateY(-50%)" },
});
