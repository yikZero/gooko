# One set of design tokens

Status: proposed, waiting for the four decisions below. No issue yet.

## Why

Colors, font sizes and stacking have tokens and a check in `scripts/guard.mjs`. The rest is written by hand on each
screen, so two screens that mean the same differ by a pixel or two. Counted in `apps/desktop/src` on 2026-12-26
(without the scroll lab):

| | Token | In use |
|---|---|---|
| Spacing (padding, margin, gap) | none | 1,924 numbers, 44 different ones |
| Line height | none | about 29 different ones; 13 px text alone has 20, 18, 19 px, 1.45, 1.5, 1.6 |
| Focus ring | its color only | written out 44 times in 29 files |
| Hairline edges | none | written out about 40 times |
| Durations | 3 | 132 literals beside them, 39 different ones |
| Corners | 6 | 75 literals beside them |
| Control heights | none | a button is 24 · 28 · 32, a field 28 · 32 · 36: the same size name does not line up |

A card with rows and hairlines was written three times in one pull request (#157). That is the other half of the
problem: there are shared controls, but no shared card, row or text style.

## What we take from others

- **affectUI**: few steps, each with a use written beside it; one prefix; buttons and fields share heights; one focus
  ring. We take the structure and rules, not its code.
- **Tailwind**: a token's name starts with its kind (`color`, `space`, `radius`, `text`), and a text size brings its line
  height. We do not move to Tailwind: StyleX already gives us typed tokens, and 187 files use it.
- **StyleX**: `defineConsts` for what never changes with the theme (spacing, durations), CSS variables for what does.
  `createTheme` stays for the parts a conversation recolors.

## Tokens

`apps/desktop/src/styles/tokens.css` stays the one source (iOS colors are generated from it). Its variables get a
prefix: `--ink` becomes `--gooko-ink`, `--font` `--gooko-font`, `--focus` `--gooko-focus`. Components read
`colors.ink` as before, so this touches the CSS files, `tokens.stylex.ts` and `scripts/colors.mjs`.

**Spacing**, `space[n]`, a 2 px grid:

| Step | For |
|---|---|
| 2 | within a pair: a title over its second line |
| 4 | icon to label in a chip, between rows of a menu |
| 6 | icon to label in a button or row |
| 8 | between controls in a row, a heading and its card |
| 10 | above and below the text of a row in a card |
| 12 | the sides of a row, a field or a card of text |
| 16 | between tabs and what they switch, around a panel |
| 20 | the sides of a dialog |
| 24 | between sections |
| 32 | the end of a page |

10, 20 and 32 are ours; affectUI has the other seven. With them 84% of today's numbers are on the grid already, without
them 74%. What is left, about 300, is mostly 14, 5, 1, 3 and 7. An optical correction of 1 px stays possible, with a
comment saying why.

**Text**, size and line height together: `caption` 11/16, `small` 12/16, `body` 13/20, `title` 14/20, `message` 14/24,
`heading` 16/24, `page` 20/28.

**Others**: `focusRing.outside` and `focusRing.inside`; `shadows.hairline`, `hairlineStrong`, `hairlineInset`; durations 120,
180, 220 and 320 ms; `size.control` 24 · 28 · 32 for buttons and fields alike.

**Shared parts** in `components/ui`: `Card` (`edge` for what can be pressed, `quiet` for what is read) and `CardRow` with its
hairline, wash and focus ring.

## Steps, one pull request each

1. **Foundation, nothing moves on screen.** The prefix, the new tokens, and a page in the dev app that shows them all in
   light and dark. The guard counts numbers off the grid per file; a count may only go down.
2. **Shared parts.** `Card`, `CardRow`, text styles and focus ring, used first in the assistant panel, scheduled tasks
   and Settings. Differences of 1 or 2 px.
3. **Screen by screen**, with comparison images: sidebar and header, dialogs, history and task details, onboarding.
4. **Control heights.** Fields become as high as buttons. Visible in every form, so on its own.
5. **The conversation last**: its line heights and margins must stay whole pixels
   (`docs/guardrails/scroll-and-chat-list.md`), and the scroll lab must pass.

iOS keeps its own text sizes (Dynamic Type) and already shares the colors. Its spacing can follow once the desktop's
steps have held.

## Decisions

1. Prefix `--gooko-` for all variables. Recommended: yes.
2. Ten spacing steps as above, or affectUI's seven. Recommended: ten; seven would move about 200 more places.
3. Fields 24 · 28 · 32 like buttons. Recommended: yes, as its own step.
4. A focus ring in our gray or in blue as affectUI's. Recommended: gray, it fits the black and white.
