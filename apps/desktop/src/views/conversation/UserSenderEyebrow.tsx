// Right-aligned eyebrow badge shown above user-side messages sent by another assistant (e.g. Gooko, Starlight).

import * as stylex from "@stylexjs/stylex";
import { Tooltip } from "@/components/ui/Tooltip";
import { colors, fontSize, lineHeight, motion, radii } from "@/theme/tokens.stylex";
import type { QueuedSender } from "../../client.ts";
import { SenderAvatar } from "../../components/SenderAvatar.tsx";
import { useT } from "../../i18n.ts";

const styles = stylex.create({
  eyebrow: {
    display: "inline-flex",
    alignItems: "center",
    gap: 4,
    fontSize: fontSize.small,
    lineHeight: lineHeight.small,
    fontWeight: 500,
    color: colors.muted,
    paddingBlock: 2,
    paddingInline: 4,
    borderRadius: radii.xs,
    userSelect: "none",
  },
  eyebrowBtn: {
    borderWidth: 0,
    backgroundColor: {
      default: "transparent",
      ":hover": colors.hover,
    },
    color: {
      default: colors.muted,
      ":hover": colors.ink,
    },
    transitionProperty: "background-color, color",
    transitionDuration: motion.fast,
    transitionTimingFunction: "ease",
  },
});

export function UserSenderEyebrow({ sender, onSelectConversation }: { sender: QueuedSender; onSelectConversation?: (conversationId: string) => void }) {
  const t = useT();
  const avatar = <SenderAvatar sender={sender} size={16} />;
  const label = <span>{t("chat.fromAssistant", { name: sender.name })}</span>;

  if (onSelectConversation && sender.conversationId) {
    return (
      <Tooltip content={t("chat.openAssistant", { name: sender.name })} side="top">
        <button type="button" {...stylex.props(styles.eyebrow, styles.eyebrowBtn)} onClick={() => onSelectConversation(sender.conversationId)}>
          {avatar}
          {label}
        </button>
      </Tooltip>
    );
  }
  return (
    <div {...stylex.props(styles.eyebrow)}>
      {avatar}
      {label}
    </div>
  );
}
