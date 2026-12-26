// A row of two lines in the sidebar's list: what leads it, its name and time, and one muted line below. With buttons, they
// take the time's place while the pointer or the focus is on the row.
import * as stylex from "@stylexjs/stylex";
import { type ComponentPropsWithRef, type ReactNode, useState } from "react";
import { IconButton } from "@/components/ui/IconButton";
import { DropdownMenu, type MenuItem } from "@/components/ui/Menu";
import { Tooltip } from "@/components/ui/Tooltip";
import { IconDotGrid1x3Horizontal } from "@/icons/central";
import { sessionRowMarker } from "@/theme/markers.stylex";
import { colors } from "@/theme/tokens.stylex";
import { cut } from "../../../../src/shared/message-format.ts";
import { useT } from "../i18n.ts";
import { styles } from "./Sidebar.styles.ts";

/** More than fits in the widest sidebar: a screen reader reads all of a row, not only what is seen of it. */
const SECOND_CHARS = 120;

interface SidebarItemProps extends Omit<ComponentPropsWithRef<"button">, "className" | "style" | "type" | "title" | "children"> {
  /** A 28 px picture, centered on both lines. */
  avatar?: ReactNode;
  /** Without a picture: a mark in a 16 px slot before the name. Leave it out in a list whose rows rarely have one, or all
   *  the same: an empty slot reads as something missing. */
  mark?: ReactNode;
  name: string;
  time?: ReactNode;
  second?: string;
  /** Before the second line, in ink: "Draft". */
  tag?: string;
  /** Over: the name steps back. */
  muted?: boolean;
  current: boolean;
  /** Its project or whose it is: in the tooltip, under the name. */
  where?: string;
  actions?: ReactNode;
  /** What its "…" offers, after the other buttons. */
  menu?: MenuItem[];
  /** A menu of its other buttons is open: they stay, and the row stays lit. */
  held?: boolean;
}

export function SidebarItem({ avatar, mark, name, time, second, tag, muted, current, where, actions, menu, held: heldBy, ...rest }: SidebarItemProps) {
  const t = useT();
  // Menus are drawn outside the row: while one is open the row keeps its buttons and its highlight.
  const [menuOpen, setMenuOpen] = useState(false);
  const held = menuOpen || heldBy;
  const hasButtons = actions != null || menu !== undefined;
  const tip = !avatar && [name, where].filter(Boolean).map((line) => <div key={line}>{line}</div>);
  return (
    <div {...stylex.props(styles.sessionRow, current && styles.sessionRowCurrent, held && !current && styles.sessionRowMenuOpen, sessionRowMarker)}>
      <Tooltip content={tip} side="right" delay={650} disabled={!tip || held}>
        <button
          {...rest}
          type="button"
          {...stylex.props(styles.navItem, styles.navSession, second ? local.two : local.one)}
          aria-current={current ? "page" : undefined}
        >
          {avatar ?? (mark !== undefined && <span {...stylex.props(local.mark)}>{mark}</span>)}
          <span {...stylex.props(local.lines)}>
            <span {...stylex.props(local.top)}>
              <span dir="auto" {...stylex.props(styles.navTitle, local.name, muted && local.muted)}>
                {name}
              </span>
              {time != null && (
                <span {...stylex.props(styles.navMeta, local.time, hasButtons && styles.sessionMeta, held && styles.sessionMetaHidden)}>{time}</span>
              )}
            </span>
            {second && (
              <span dir="auto" {...stylex.props(local.second)}>
                {tag && <span {...stylex.props(local.tag)}>{tag}</span>}
                {cut(second, SECOND_CHARS)}
              </span>
            )}
          </span>
        </button>
      </Tooltip>
      {hasButtons && (
        <span {...stylex.props(styles.sessionActions, current && styles.sessionActionsCurrent, held && local.actionsOpen)}>
          {actions}
          {menu && (
            <DropdownMenu
              aria-label={t("tasks.menu", { title: name })}
              align="end"
              onOpenChange={setMenuOpen}
              items={menu}
              trigger={({ open, triggerProps }) => (
                <IconButton {...triggerProps} icon={IconDotGrid1x3Horizontal} size="sm" label={t("tasks.menu", { title: name })} title="" pressed={open} />
              )}
            />
          )}
        </span>
      )}
    </div>
  );
}

const local = stylex.create({
  // 4 px above and below the lines, which gives a picture 8 px on every side, to the words too.
  two: { height: 44, paddingBlock: 4 },
  one: { height: 30, paddingBlock: 6 },
  mark: { flexShrink: 0, alignSelf: "flex-start", display: "grid", placeItems: "center", width: 16, height: 18 },
  lines: { flex: 1, minWidth: 0, display: "grid", gap: 2 },
  top: { display: "flex", alignItems: "center", gap: 8, minWidth: 0, height: 18 },
  name: { fontWeight: 500, lineHeight: "18px" },
  muted: { fontWeight: 400, color: colors.muted },
  time: { display: "inline-flex", alignItems: "center", gap: 6, fontSize: 11, lineHeight: "18px" },
  second: {
    overflow: "hidden",
    whiteSpace: "nowrap",
    textOverflow: "ellipsis",
    fontSize: 12,
    lineHeight: "16px",
    color: colors.muted,
  },
  tag: { marginRight: 6, color: colors.ink },
  actionsOpen: { opacity: 1, pointerEvents: "auto" },
});
