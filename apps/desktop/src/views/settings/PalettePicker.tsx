// The built-in themes (Settings → General → Appearance): a disc of each one's ground and accent, as light or dark as
// the app is now, with its name under it.

import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import * as stylex from "@stylexjs/stylex";
import { sx } from "@/components/ui/sx";
import { THEMES, type ThemeId, type ThemeSample } from "@/theme/themes";
import { colors, focusRing, fontSize, lineHeight, motion, radii } from "@/theme/tokens.stylex";
import { useT } from "../../i18n.ts";
import { useIsDark } from "../../theme.ts";

const NAMES = {
  ink: "settings.themeInk",
  paper: "settings.themePaper",
  slate: "settings.themeSlate",
  sakura: "settings.themeSakura",
} as const satisfies Record<ThemeId, string>;

export interface PalettePickerProps {
  readonly value: ThemeId;
  readonly onChange: (id: ThemeId) => void;
  readonly labelledBy: string;
}

export function PalettePicker({ value, onChange, labelledBy }: PalettePickerProps) {
  const t = useT();
  const mode = useIsDark() ? "dark" : "light";
  return (
    <RadioGroup value={value} onValueChange={(next) => onChange(next as ThemeId)} aria-labelledby={labelledBy} className={sx(styles.group)}>
      {THEMES.map(({ id, sample }) => (
        <Radio.Root
          key={id}
          value={id}
          className={sx(stylex.defaultMarker(), styles.option)}
          render={(props, state) => (
            <span {...props}>
              <span aria-hidden="true" {...stylex.props(styles.ring, state.checked && styles.ringChecked)}>
                <span {...stylex.props(styles.disc, styles.halves(sample[mode].page, sample[mode].accent))} />
              </span>
              <span {...stylex.props(styles.name, state.checked && styles.nameChecked)}>{t(NAMES[id])}</span>
            </span>
          )}
        />
      ))}
    </RadioGroup>
  );
}

const styles = stylex.create({
  group: { display: "flex", flexShrink: 0, gap: 4 },
  option: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 4,
    minWidth: 48,
    borderRadius: radii.sm,
    outlineOffset: focusRing.outside,
    userSelect: "none",
  },
  ring: {
    padding: 2,
    borderWidth: "1.5px",
    borderStyle: "solid",
    borderColor: { default: "transparent", [stylex.when.ancestor(":hover")]: colors.lineStrong },
    borderRadius: "50%",
    transitionProperty: "border-color",
    transitionDuration: motion.fast,
  },
  ringChecked: { borderColor: { default: colors.ink, [stylex.when.ancestor(":hover")]: colors.ink } },
  disc: { display: "block", width: 24, height: 24, borderRadius: "50%", boxShadow: `inset 0 0 0 0.5px ${colors.lineStrong}` },
  halves: (page: string, accent: string) => ({ backgroundImage: `linear-gradient(135deg, ${page} 50%, ${accent} 50%)` }),
  name: {
    fontSize: fontSize.small,
    lineHeight: lineHeight.small,
    fontWeight: 500,
    whiteSpace: "nowrap",
    color: { default: colors.muted, [stylex.when.ancestor(":hover")]: colors.text },
    transitionProperty: "color",
    transitionDuration: motion.fast,
  },
  nameChecked: { color: { default: colors.strong, [stylex.when.ancestor(":hover")]: colors.strong } },
});
