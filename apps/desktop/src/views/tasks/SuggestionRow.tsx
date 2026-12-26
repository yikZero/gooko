// What waits to be started, in the "For you" list: what the person asked to note, or work a scheduled task or an assistant
// noticed, with why. The row opens it; starting it and turning it down are beside it, shown under the pointer and
// reachable by Tab.
import * as stylex from "@stylexjs/stylex";
import { IconButton } from "@/components/ui/IconButton";
import type { MenuItem } from "@/components/ui/Menu";
import { Tooltip } from "@/components/ui/Tooltip";
import { IconPlay } from "@/icons/central";
import { colors } from "@/theme/tokens.stylex";
import type { SuggestionInfo } from "../../../../../src/protocol.ts";
import { useT } from "../../i18n.ts";
import { SidebarItem } from "../SidebarItem.tsx";

export function SuggestionRow({
  suggestion,
  where,
  current,
  menu,
  onOpen,
  busy,
  onStart,
}: {
  suggestion: SuggestionInfo;
  /** Its project, or the assistant whose list it would go on when that is not the person's own Gooko. */
  where?: string;
  current: boolean;
  menu: MenuItem[];
  onOpen: () => void;
  busy?: boolean;
  onStart: () => void;
}) {
  const t = useT();
  return (
    <SidebarItem
      data-inbox-row=""
      mark={<span {...stylex.props(styles.mark)} />}
      name={suggestion.title}
      // One line: why now, or failing that what was seen. The whole of both is on its page.
      second={suggestion.why || suggestion.noticed}
      current={current}
      where={where}
      menu={menu}
      onClick={onOpen}
      actions={
        <Tooltip content={t("tasks.suggestion.start")} side="top">
          <IconButton icon={IconPlay} size="sm" label={t("tasks.suggestion.start")} title="" disabled={busy} onClick={onStart} />
        </Tooltip>
      }
    />
  );
}

const styles = stylex.create({
  // A dashed ring: not a task yet.
  mark: { boxSizing: "border-box", width: 7, height: 7, borderWidth: 1.5, borderStyle: "dashed", borderColor: colors.hint, borderRadius: "50%" },
});
