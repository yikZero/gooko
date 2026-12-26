import * as stylex from "@stylexjs/stylex";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { StatusText } from "@/components/StatusText";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Dot } from "@/components/ui/Dot";
import { Progress } from "@/components/ui/Progress";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { Switch } from "@/components/ui/Switch";
import { TextField } from "@/components/ui/TextField";
import type { Shades } from "@/theme/palette";
import { bubbleColors, colors, fontSize, lineHeight, radii, sendColors, shadows } from "@/theme/tokens.stylex";

export type Mode = "light" | "dark";

/** Every custom property the stylesheets give the root, for light or dark: a scope has to say them all again. */
function rootDeclarations(mode: Mode): string {
  const texts: string[] = [];
  const visit = (rules: CSSRuleList) => {
    for (const rule of rules) {
      if (rule instanceof CSSStyleRule) {
        const isRoot = /^:root(?:$|,|\.dark$)/.test(rule.selectorText);
        if (isRoot && (mode === "dark" || !rule.selectorText.includes(".dark"))) texts.push(rule.style.cssText);
      } else if ("cssRules" in rule && rule.cssRules instanceof CSSRuleList) visit(rule.cssRules);
    }
  };
  for (const sheet of document.styleSheets) visit(sheet.cssRules);
  return texts.join(";");
}

/** What is inside is in this theme and in this mode, whatever the page itself is in. */
export function ThemeScope({ mode, shades, children }: { readonly mode: Mode; readonly shades: Shades; readonly children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const scope = ref.current;
    if (!scope) return;
    scope.style.cssText = `${rootDeclarations(mode)};color-scheme:${mode}`;
    for (const [token, value] of Object.entries(shades)) scope.style.setProperty(`--gooko-${token}`, value);
  }, [mode, shades]);
  return (
    <div ref={ref} {...stylex.props(styles.scope)}>
      {children}
    </div>
  );
}

const TASKS = [
  { title: "整理助手面板", time: "09:41", tone: "new" },
  { title: "修复登录后跳回首页", time: "昨天", tone: "wait" },
  { title: "更新依赖", time: "周三" },
  { title: "周报草稿", time: "周二" },
] as const;

/** A window of the app with the shared controls, made-up content. */
export function AppPreview() {
  const [tab, setTab] = useState("routines");
  const [on, setOn] = useState(true);
  return (
    <div {...stylex.props(styles.app)}>
      <div {...stylex.props(styles.side)}>
        <span {...stylex.props(styles.search)}>搜索</span>
        <span {...stylex.props(styles.sideRow, styles.sideOn)}>
          <Avatar name="Oki" size={20} shape="square" />
          Oki
        </span>
        <span {...stylex.props(styles.sideHead)}>项目</span>
        {TASKS.map((task) => (
          <span key={task.title} {...stylex.props(styles.sideRow)}>
            <span {...stylex.props(styles.lead)}>{"tone" in task && <Dot tone={task.tone} />}</span>
            <span {...stylex.props(styles.grow)}>{task.title}</span>
            <span {...stylex.props(styles.small)}>{task.time}</span>
          </span>
        ))}
      </div>
      <div {...stylex.props(styles.chat)}>
        <span {...stylex.props(styles.bubble)}>帮我看看这周还有什么没做完</span>
        <p {...stylex.props(styles.reply)}>
          还剩两件：<b {...stylex.props(styles.strong)}>登录跳转</b>等你确认方案，依赖更新已经在跑。详情见 <span {...stylex.props(styles.link)}>PR 158</span>。
        </p>
        <span {...stylex.props(styles.small)}>09:41 · 已处理 52 秒</span>
        <div {...stylex.props(styles.row)}>
          <StatusText tone="ok">检查通过</StatusText>
          <StatusText tone="warn">需要重新登录</StatusText>
          <Badge tone="danger">删除</Badge>
        </div>
        <span {...stylex.props(styles.grow)} />
        <div {...stylex.props(styles.composer)}>
          <span {...stylex.props(styles.hint)}>给 Oki 发消息</span>
          <span {...stylex.props(styles.send)}>↑</span>
        </div>
      </div>
      <div {...stylex.props(styles.panel)}>
        <SegmentedControl
          size="sm"
          variant="pill"
          aria-label="面板"
          value={tab}
          onChange={setTab}
          options={[
            { value: "routines", label: "定时任务" },
            { value: "memory", label: "记忆" },
          ]}
        />
        <div {...stylex.props(styles.card)}>
          <div {...stylex.props(styles.cardRow)}>
            <span {...stylex.props(styles.two)}>
              <span {...stylex.props(styles.strong)}>工作日报</span>
              <span {...stylex.props(styles.small)}>每天 09:30</span>
            </span>
            <Switch size="sm" checked={on} onCheckedChange={setOn} aria-label="开启" />
          </div>
          <div {...stylex.props(styles.cardRow, styles.divided)}>
            <span {...stylex.props(styles.two)}>
              <span {...stylex.props(styles.strong)}>依赖检查</span>
              <span {...stylex.props(styles.small)}>已完成 64%</span>
            </span>
            <span {...stylex.props(styles.progress)}>
              <Progress value={64} label="进度" />
            </span>
          </div>
        </div>
        <div {...stylex.props(styles.quiet)}>只读的内容放在灰底上，没有边线。</div>
        <TextField size="sm" defaultValue="每周五 17:00" aria-label="时间" />
        <div {...stylex.props(styles.row)}>
          <Button size="sm">保存</Button>
          <Button size="sm" variant="secondary">
            取消
          </Button>
          <Button size="sm" variant="destructive">
            删除
          </Button>
        </div>
      </div>
    </div>
  );
}

/** The same window drawn small, in the palette's own colors. */
export function MiniWindow({ shades }: { readonly shades: Shades }) {
  const fill = (token: string) => ({ backgroundColor: shades[token] });
  const faint = { backgroundColor: shades.tone, opacity: 0.2 };
  return (
    <span aria-hidden="true" {...stylex.props(styles.mini)} style={fill("page")}>
      <span {...stylex.props(styles.miniSide)}>
        <span {...stylex.props(styles.miniLine)} style={fill("tray-hover")} />
        <span {...stylex.props(styles.miniLine)} style={faint} />
        <span {...stylex.props(styles.miniLine)} style={faint} />
      </span>
      <span {...stylex.props(styles.miniMain)} style={fill("panel")}>
        <span {...stylex.props(styles.miniBubble)} style={fill("bubble")} />
        <span {...stylex.props(styles.miniLine)} style={{ backgroundColor: shades.tone, opacity: 0.7 }} />
        <span {...stylex.props(styles.miniLine, styles.miniShort)} style={{ backgroundColor: shades.tone, opacity: 0.4 }} />
        <span {...stylex.props(styles.miniTray)} style={fill("tray")}>
          <span {...stylex.props(styles.miniButton)} style={fill("button")} />
          <span {...stylex.props(styles.miniDot)} style={fill("accent")} />
        </span>
      </span>
    </span>
  );
}

const styles = stylex.create({
  scope: { minWidth: 0, color: colors.ink },
  app: {
    display: "grid",
    gridTemplateColumns: "168px minmax(0, 1fr) 224px",
    height: 316,
    overflow: "hidden",
    borderRadius: radii.md,
    backgroundColor: colors.panel,
    boxShadow: shadows.pop,
    fontSize: fontSize.body,
    lineHeight: lineHeight.body,
  },
  side: { display: "flex", flexDirection: "column", gap: 2, padding: 8, backgroundColor: colors.page, boxShadow: `inset -0.5px 0 0 ${colors.line}` },
  search: { marginBottom: 8, paddingBlock: 4, paddingInline: 8, borderRadius: radii.sm, backgroundColor: colors.wash, color: colors.muted },
  sideRow: { display: "flex", alignItems: "center", gap: 6, minWidth: 0, paddingBlock: 4, paddingInline: 8, borderRadius: radii.sm, color: colors.ink },
  sideOn: { backgroundColor: colors.select, color: colors.strong, fontWeight: 500 },
  sideHead: { paddingTop: 10, paddingInline: 8, fontSize: fontSize.small, lineHeight: lineHeight.small, color: colors.muted },
  lead: { display: "grid", placeItems: "center", flexShrink: 0, width: 8 },
  grow: { flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  small: { fontSize: fontSize.small, lineHeight: lineHeight.small, color: colors.muted, fontVariantNumeric: "tabular-nums" },
  chat: { display: "flex", flexDirection: "column", gap: 10, minWidth: 0, padding: 16, backgroundColor: colors.panel },
  bubble: {
    alignSelf: "flex-end",
    paddingBlock: 8,
    paddingInline: 16,
    borderRadius: radii.xl,
    backgroundColor: bubbleColors.bg,
    boxShadow: `inset 0 0 0 0.5px ${bubbleColors.border}`,
    fontSize: fontSize.input,
    lineHeight: lineHeight.input,
    color: bubbleColors.ink,
  },
  reply: { margin: 0, fontSize: fontSize.message, lineHeight: lineHeight.message, color: colors.ink },
  strong: { fontWeight: 500, color: colors.strong },
  link: { fontWeight: 500, color: colors.link },
  row: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 },
  composer: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    paddingBlock: 8,
    paddingInlineStart: 16,
    paddingInlineEnd: 8,
    borderRadius: radii.xl,
    backgroundColor: colors.composerCard,
    boxShadow: `${shadows.composer}, 0 0 0 0.5px ${colors.composerBorder}`,
  },
  hint: { flex: 1, fontSize: fontSize.input, lineHeight: lineHeight.input, color: colors.muted },
  send: { display: "grid", placeItems: "center", width: 28, height: 28, borderRadius: "50%", backgroundColor: sendColors.bg, color: sendColors.ink },
  panel: { display: "flex", flexDirection: "column", gap: 12, minWidth: 0, padding: 12, boxShadow: `inset 0.5px 0 0 ${colors.line}` },
  card: { borderRadius: radii.md, backgroundColor: colors.card, boxShadow: shadows.card },
  cardRow: { display: "flex", alignItems: "center", gap: 12, paddingBlock: 8, paddingInline: 12 },
  divided: { boxShadow: `inset 0 0.5px 0 ${colors.lineStrong}` },
  two: { display: "grid", flex: 1, gap: 2, minWidth: 0 },
  progress: { width: 56 },
  quiet: {
    paddingBlock: 8,
    paddingInline: 12,
    borderRadius: radii.md,
    backgroundColor: colors.tray,
    fontSize: fontSize.small,
    lineHeight: lineHeight.small,
    color: colors.text,
  },
  mini: { display: "flex", width: "100%", height: 56, overflow: "hidden" },
  miniSide: { display: "grid", alignContent: "start", gap: 4, width: "30%", padding: 6 },
  miniMain: { display: "grid", alignContent: "start", flex: 1, gap: 4, padding: 6 },
  miniLine: { display: "block", height: 4, borderRadius: 2 },
  miniShort: { width: "60%" },
  miniBubble: { display: "block", justifySelf: "end", width: "50%", height: 10, borderRadius: 5 },
  miniTray: { display: "flex", alignItems: "center", justifyContent: "space-between", paddingBlock: 4, paddingInline: 4, borderRadius: 4 },
  miniButton: { display: "block", width: 20, height: 8, borderRadius: 2 },
  miniDot: { display: "block", width: 6, height: 6, borderRadius: "50%" },
});
