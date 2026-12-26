// The line under the accounts: the other ways in on the left, the way out on the right.

import * as stylex from "@stylexjs/stylex";
import type { ReactNode } from "react";
import { Fold } from "@/components/ui/Fold";
import { Spinner } from "@/components/ui/Spinner";
import { TextButton } from "@/components/ui/TextButton";
import { useT } from "../../i18n.ts";
import { styles as onboarding } from "../Onboarding.styles.ts";
import { shellStyles } from "../onboarding/OnboardingShell.styles.ts";
import { signInStyles as styles } from "./SignInChoices.styles.ts";

export function SignInFoot({
  open = false,
  onToggle,
  onLater,
  leaving = false,
  children,
}: {
  open?: boolean;
  /** Without it the other ways are not known yet. */
  onToggle?: () => void;
  onLater: () => void;
  leaving?: boolean;
  /** The other ways. */
  children?: ReactNode;
}) {
  const t = useT();
  return (
    <>
      <div {...stylex.props(styles.foot)}>
        <TextButton size="md" open={open} disabled={!onToggle} aria-controls="setup-more-sign-ins" onClick={onToggle}>
          {t("setup.signInMore")}
        </TextButton>
        <TextButton size="md" disabled={leaving} onClick={onLater}>
          {leaving && <Spinner size={12} />}
          {t("setup.later")}
        </TextButton>
      </div>
      <div {...stylex.props(shellStyles.hang)}>
        <Fold
          id="setup-more-sign-ins"
          open={open}
          // In a short window the opened rows would be out of sight.
          onTransitionEnd={(event) => {
            if (open && event.target === event.currentTarget) event.currentTarget.scrollIntoView({ block: "nearest" });
          }}
          xstyle={[onboarding.fold, styles.fold]}
          clip={styles.more}
        >
          {children}
        </Fold>
      </div>
    </>
  );
}
