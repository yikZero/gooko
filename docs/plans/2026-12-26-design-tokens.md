# One design system for the desktop app

> No issue · Status: in progress (step 1 done)

## Goals and non-goals

Two screens that mean the same look the same, because both read it from one place; and a theme can be added later by
giving a few values. Before this only colors, font sizes and stacking had tokens and a check. Counted in
`apps/desktop/src` on 2026-12-26: 302 spacings off any scale, about 29 line heights (13 px text alone had six), 44
hand-written focus rings, about 80 hand-written hairlines, 143 hand-written durations, and fields 4 px higher than
buttons of the same size.

Not now: themes on the iPhone, the iPhone's spacing (it keeps Dynamic Type and already shares the status colors), Tailwind.

## Decisions

| # | Decision | Why |
|---|---|---|
| D1 | StyleX stays; from Tailwind only the naming (by kind) and a size that brings its line height | 187 files use it, and its tokens are typed |
| D2 | Every CSS variable starts with `--gooko-` | nothing of ours can clash with a library's |
| D3 | Ten spacing steps: 2 4 6 8 10 12 16 20 24 32, written as plain numbers and checked by the guard | 85% of today's numbers are on it; a token `space[8]` would be 1,700 edits for the same 8 px |
| D4 | Text by role: `fontSize.x` with `lineHeight.x` | the pair is what drifted. StyleX cannot spread a shared object, and shared classes would need an edit in every component |
| D5 | Fields as high as buttons: 24 · 28 · 32 | one size name, one line |
| D6 | One focus ring, gray; `focusRing.inside` for full-width rows and in what clips | `base.css` already draws the outside one, so most copies go |
| D7 | Text, lines and washes are `--gooko-tone` at some strength | a theme gives about 16 values instead of 80 |
| D8 | A theme sets the tone, grounds, accent, button and bubble; status colors keep their hue | they say something (`docs/design-system.md` §3) |
| D9 | In a card, hairlines are 0.5 px and start and end with the words (12 px in) | as in the assistant panel; Settings follows |
| D10 | Numbers that only fit together stay off the scale, with a comment | drawn pictures, room for a button, half of a mark, a virtual list's row height |
| D11 | A theme is worked out from a hue, its strength and an accent (`theme/palette.ts`); built in are Ink, Paper, Slate and Sakura | the owner left the choice to us; the rules are in `docs/design-system.md` §3 |

## Steps

| Step | What | How |
|---|---|---|
| 1 ✓ | Names, tokens, the page that shows them, the spacing check. Every color compared before and after, in the source and in a built app: no change | one pull request |
| 2 ✓ | Shared controls: `Card` with `CardRow`, `Field`, `TextButton`; field heights with every row that lines up today; one focus ring | one worker, as every screen builds on it |
| 3 | The screens, five at once: window with sidebar and tasks; Settings; projects and integrations; assistant panel with task details and routines; first-run setup | five workers, a worktree each, no file in two of them |
| 4 ✓ | Themes: a second value beside light and dark (`gooko.palette`), Electron's window color, contrast checked for each theme, the picker. Before the conversation, as nothing in it waits for that | one pull request |
| 5 | The conversation and `markdown.css`: whole pixels in every row (`docs/guardrails/scroll-and-chat-list.md` I11), scroll lab | alone, last |

In step 3 nobody edits `tokens.stylex.ts`, `shared.styles.ts`, `scripts/guard.mjs`, `biome.json` or the design system
document, and no shared style key is renamed or removed; the counts in the guard are lowered once a branch is in.

## Verification

- Each step: `pnpm check`, `pnpm test:scroll`, pictures before and after at one window size in light and dark. There is no
  automatic picture comparison, so a shift outside the conversation is only found by eye.
- Step 2: menus and selects at the window's edge, the snooze menu with its calendar, text areas growing.
- Step 5: every message row has a whole-pixel height; long chats read while a reply streams.
- Themes are tried in a built app too: the build rewrites `light-dark()`, so it only works on `<html>`.
