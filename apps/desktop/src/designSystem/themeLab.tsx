// Where a theme's few choices are made by eye: every option is drawn as it would look, light and dark, and the colors are
// worked out in theme/palette.ts. Only in development: http://localhost:5199/theme-lab.html. The words are Chinese, as the
// person who chooses reads them; nothing here is in the app.
import * as stylex from "@stylexjs/stylex";
import { useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import "../index.css";
import { StatusText } from "@/components/StatusText";
import { Button } from "@/components/ui/Button";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { useCopyFeedback } from "@/components/ui/useCopyFeedback";
import { contrastOf, type Palette, paletteOf, type ThemeChoice } from "@/theme/palette";
import { colors, focusRing, fontSize, lineHeight, radii, shadows } from "@/theme/tokens.stylex";
import { TRIAL_THEMES } from "@/theme/trialThemes";
import { AppPreview, MiniWindow, ThemeScope } from "./ThemePreview.tsx";

interface Option {
  readonly label: string;
  readonly set: Partial<ThemeChoice>;
}
interface Question {
  readonly title: string;
  readonly says: string;
  readonly options: readonly Option[];
  readonly swatches?: boolean;
}

const NAMES: Readonly<Record<string, string>> = { Ink: "黑白", Paper: "Paper 暖纸", Slate: "Slate 冷蓝", Sakura: "Sakura 粉" };
const KEY = "gooko.themeLab";

const hue = (label: string, value: number): Option => ({ label, set: { hue: value } });
const tint = (label: string, value: number): Option => ({ label, set: { tint: value } });
const accent = (label: string, accentHue: number, accentChroma: number): Option => ({ label, set: { accentHue, accentChroma } });

const GRAY_HUES: Readonly<Record<string, readonly Option[]>> = {
  Ink: [hue("偏紫的冷灰", 286), hue("偏蓝的冷灰", 258), hue("偏青的冷灰", 220), hue("暖灰", 80)],
  Paper: [hue("偏黄", 90), hue("米色", 80), hue("偏橙", 65), hue("偏红", 45)],
  Slate: [hue("偏青", 230), hue("蓝灰", 245), hue("蓝", 258), hue("偏紫", 275)],
  Sakura: [hue("偏紫的粉", 335), hue("粉", 350), hue("玫瑰", 5), hue("蜜桃", 25)],
};

const TINTS: readonly Option[] = [
  tint("纯灰", 0),
  tint("几乎看不出", 0.0035),
  tint("淡", 0.007),
  tint("看得出", 0.012),
  tint("明显", 0.016),
  tint("很明显", 0.022),
];

const ACCENTS: readonly Option[] = [
  accent("黑", 286, 0),
  accent("玫红", 0, 0.2),
  accent("粉紫", 335, 0.19),
  accent("紫", 300, 0.18),
  accent("蓝", 262, 0.17),
  accent("天蓝", 235, 0.13),
  accent("青绿", 185, 0.11),
  accent("绿", 150, 0.13),
  accent("赭石", 62, 0.12),
  accent("橙红", 40, 0.15),
];

const questionsFor = (name: string): readonly Question[] => [
  { title: "1 灰色偏什么色", says: "背景、文字和分隔线都带一点这个颜色。", options: GRAY_HUES[name] ?? [] },
  { title: "2 灰色带多少颜色", says: "越往右越像彩色。黑白这套建议选“几乎看不出”。", options: TINTS },
  { title: "3 强调色", says: "进度条和焦点框，下面两项也可以用它。选黑就没有彩色。", options: ACCENTS, swatches: true },
  {
    title: "4 主按钮和开关",
    says: "强调色是黑时，两种一样。",
    options: [
      { label: "深色", set: { button: "ink" } },
      { label: "强调色", set: { button: "accent" } },
    ],
  },
  {
    title: "5 我发的消息",
    says: "只影响任务里的气泡，助手的聊天仍用各自的颜色。",
    options: [
      { label: "深色", set: { bubble: "ink" } },
      { label: "强调色", set: { bubble: "accent" } },
    ],
  },
  {
    title: "6 聊天区的底色",
    says: "只影响浅色。",
    options: [
      { label: "纯白", set: { panel: "white" } },
      { label: "带一点颜色", set: { panel: "tinted" } },
    ],
  },
  {
    title: "7 层次",
    says: "侧栏、灰底和悬停的深浅差多少。",
    options: [
      { label: "柔和", set: { layers: 0.7 } },
      { label: "标准", set: { layers: 1 } },
      { label: "分明", set: { layers: 1.5 } },
    ],
  },
];

type Choices = Readonly<Record<string, ThemeChoice>>;
const defaults: Choices = Object.fromEntries(TRIAL_THEMES.map(({ name, choice }) => [name, choice]));

function savedChoices(): Choices {
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") };
  } catch {
    return defaults;
  }
}

const isChosen = (choice: ThemeChoice, set: Partial<ThemeChoice>) => Object.entries(set).every(([key, value]) => choice[key as keyof ThemeChoice] === value);

function summaryOf(name: string, choice: ThemeChoice): string {
  const picked = questionsFor(name).map(({ title, options }) => `${title.slice(2)}：${options.find(({ set }) => isChosen(choice, set))?.label ?? "自定"}`);
  return `${NAMES[name] ?? name}｜${picked.join("，")}`;
}

/** What the formula cannot promise, or what has to hold whatever is chosen. */
function Checks({ palette, choice }: { readonly palette: Palette; readonly choice: ThemeChoice }) {
  const least = (["light", "dark"] as const).map((mode) => {
    const shades = palette[mode];
    const strength = Number(/ (\d+)%/.exec(shades.muted ?? "")?.[1]) / 100;
    return Math.min(...["page", "panel", "tray"].map((ground) => contrastOf(shades.tone ?? "", shades[ground] ?? "", strength)));
  });
  const away = Math.abs(((choice.accentHue - 36 + 540) % 360) - 180);
  const likeDanger = choice.accentChroma > 0 && away < 24;
  return (
    <div {...stylex.props(styles.checks)}>
      <StatusText tone={Math.min(...least) >= 4.5 ? "ok" : "warn"}>
        次要文字对比度：浅色 {least[0]?.toFixed(1)}，深色 {least[1]?.toFixed(1)}（标准 4.5）
      </StatusText>
      <StatusText tone={likeDanger ? "warn" : "ok"}>{likeDanger ? "强调色和删除按钮的红太接近，容易认错" : "强调色和删除按钮的红分得开"}</StatusText>
    </div>
  );
}

function ThemeLab() {
  const [name, setName] = useState("Ink");
  const [choices, setChoices] = useState(savedChoices);
  const { copied, copy } = useCopyFeedback();
  const choice = choices[name] ?? defaults.Ink!;
  const palette = useMemo(() => paletteOf(choice), [choice]);
  const keep = (next: Choices) => {
    setChoices(next);
    localStorage.setItem(KEY, JSON.stringify(next));
  };
  return (
    <div {...stylex.props(styles.page)}>
      <header {...stylex.props(styles.head)}>
        <h1 {...stylex.props(styles.name)}>选主题</h1>
        <SegmentedControl
          aria-label="主题"
          value={name}
          onChange={setName}
          options={TRIAL_THEMES.map((theme) => ({ value: theme.name, label: NAMES[theme.name] ?? theme.name }))}
        />
        <span {...stylex.props(styles.grow)} />
        <Button variant="ghost" onClick={() => keep({ ...choices, [name]: defaults[name] ?? choice })}>
          恢复这套的默认
        </Button>
        <Button onClick={() => void copy(TRIAL_THEMES.map((theme) => summaryOf(theme.name, choices[theme.name] ?? theme.choice)).join("\n"))}>
          {copied ? "已复制" : "复制四套的选择"}
        </Button>
      </header>
      <div {...stylex.props(styles.columns)}>
        <div {...stylex.props(styles.questions)}>
          {questionsFor(name).map(({ title, says, options, swatches }) => (
            <fieldset key={title} {...stylex.props(styles.question)}>
              <legend {...stylex.props(styles.title)}>{title}</legend>
              <p {...stylex.props(styles.says)}>{says}</p>
              <div {...stylex.props(styles.options, swatches && styles.swatches)}>
                {options.map(({ label, set }) => {
                  const on = isChosen(choice, set);
                  const looks = paletteOf({ ...choice, ...set });
                  return (
                    <button
                      key={label}
                      type="button"
                      aria-pressed={on}
                      onClick={() => keep({ ...choices, [name]: { ...choice, ...set } })}
                      {...stylex.props(styles.option)}
                    >
                      <span {...stylex.props(styles.frame, on && styles.frameOn)}>
                        {swatches ? (
                          <>
                            <span {...stylex.props(styles.swatch)} style={{ backgroundColor: looks.light.accent }} />
                            <span {...stylex.props(styles.swatch)} style={{ backgroundColor: looks.dark.accent }} />
                          </>
                        ) : (
                          <>
                            <MiniWindow shades={looks.light} />
                            <MiniWindow shades={looks.dark} />
                          </>
                        )}
                      </span>
                      <span {...stylex.props(styles.label, on && styles.labelOn)}>{label}</span>
                    </button>
                  );
                })}
              </div>
            </fieldset>
          ))}
        </div>
        <div {...stylex.props(styles.previews)}>
          <Checks palette={palette} choice={choice} />
          <ThemeScope mode="light" shades={palette.light}>
            <AppPreview />
          </ThemeScope>
          <ThemeScope mode="dark" shades={palette.dark}>
            <AppPreview />
          </ThemeScope>
        </div>
      </div>
    </div>
  );
}

const styles = stylex.create({
  page: { display: "flex", flexDirection: "column", height: "100%", backgroundColor: colors.panel },
  head: {
    display: "flex",
    alignItems: "center",
    flexShrink: 0,
    gap: 16,
    paddingBlock: 12,
    paddingInline: 24,
    boxShadow: `inset 0 -0.5px 0 ${colors.line}`,
  },
  name: { margin: 0, fontSize: fontSize.title, lineHeight: lineHeight.title, fontWeight: 500, color: colors.strong },
  grow: { flex: 1 },
  columns: { display: "grid", flex: 1, gridTemplateColumns: "minmax(420px, 1fr) minmax(640px, 760px)", minHeight: 0 },
  questions: { display: "grid", alignContent: "start", gap: 24, overflowY: "auto", padding: 24 },
  question: { minWidth: 0, margin: 0, padding: 0, borderWidth: 0 },
  title: { padding: 0, fontSize: fontSize.title, lineHeight: lineHeight.title, fontWeight: 500, color: colors.strong },
  says: { marginTop: 2, marginBottom: 10, fontSize: fontSize.small, lineHeight: lineHeight.small, color: colors.muted },
  options: { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(88px, 1fr))", gap: 12 },
  swatches: { gridTemplateColumns: "repeat(auto-fill, minmax(72px, 1fr))" },
  option: {
    display: "grid",
    gap: 6,
    minWidth: 0,
    padding: 0,
    borderWidth: 0,
    borderRadius: radii.sm,
    backgroundColor: "transparent",
    outline: { default: null, ":focus-visible": focusRing.line },
    outlineOffset: focusRing.outside,
  },
  frame: { display: "block", overflow: "hidden", borderRadius: radii.sm, boxShadow: shadows.hairlineStrong },
  frameOn: { boxShadow: `0 0 0 2px ${colors.panel}, 0 0 0 4px ${colors.ink}` },
  swatch: { display: "block", height: 24 },
  label: { fontSize: fontSize.small, lineHeight: lineHeight.small, color: colors.muted },
  labelOn: { fontWeight: 500, color: colors.strong },
  previews: { display: "grid", alignContent: "start", gap: 16, overflowY: "auto", padding: 24, backgroundColor: colors.page },
  checks: { display: "flex", flexWrap: "wrap", gap: 16 },
});

createRoot(document.getElementById("root")!).render(<ThemeLab />);
