# What the memory tidy-up was tried on

> No issue · Status: done

The replays and comparisons behind the rules in `docs/memory.md` ("Tidying notes"), which describes what holds now.
The numbers are of their day: small samples on one person's homes, good for a direction and no more.

## Replays (`spikes/dream-replay.ts`)

Until 2026-12-26 the script could run on the default model (Sonnet 5.5) whatever `GOOKO_P0_MODEL` said. The replays of
2026-12-13 were noted down as opus, which can no longer be confirmed; those of 2026-12-26 below were run after the fix,
on Opus 5.6, checked in the process list.

**2026-12-13, a file over its budget is named.** Files over the budget were then mostly the record of finished work:
merged PRs, sessions handed out. The conversation writes straight into `memory/` too, including progress logs that
never pass the tidy-up's bar.

- The old prompt, with a file over budget, deleted no line. Once the file was named, a pass deleted merged PRs, sessions
  handed out, to-dos of the time and duplicates across files.
- `high` thinking took 72 lines out of a work log of 379 in one pass where `medium` took 28, and on a file of lasting
  facts it cut lines down to what still counts where `medium` deleted them. So the default is `high`.
- "Deleting only a few lines shows you did not go through it carefully" was taken out of the prompt: at `high`, as many
  lines went without it.
- A budget for all files together ("when the total is over, clean every file in turn") went after lines in small
  personal files.

**2026-12-26, judged by the sentence.** By now the files over budget were mostly domain knowledge. One assistant's three
had grown from 49,000 to 71,000 characters in twelve days, with one of them named nearly every night: asked of each
line whether it is worth keeping, a pass said yes to nearly all, as each held several facts.

| One pass on a file of 35,000 characters | Characters taken out |
|---|---|
| Asked line by line | 787 and 1,474, whole lines with a decision among them |
| Asked sentence by sentence | 2,047, 2,081 and 2,300, mostly constants, field names and finished steps |

Over six nights in a replay without new notes, the first round of the three files took out about 4,100 characters and
the second about 1,800. So this slows the growth; it does not bring such a file under the budget.

## What went wrong

- **2026-12-12, a rewritten note**: a pass turned "in two days" in a reminder it kept into a date. The whole pass was
  voided with nothing in the log, and the next day's rerun lost the reminder. Since then such a note is traced back to
  its original wording, and every failure is logged.
- **2026-12-16, filing outgrew pruning**: files over budget were swollen mostly by notes the tidy-up itself had filed.
  Since then a note filed into such a file must not add detail that can be looked up again.

## Other tools (researched 2026-12-13)

- Claude Code: its dream has cleaning as a step of its own, and its index has a hard limit of 200 lines / 25 KB, with a
  prompt to compact when it is nearly full.
- Hermes: `MEMORY.md` is limited to 2,200 characters and merged on the spot when it is full.
- Grok Build: its dream explicitly drops "Current state" and "Next steps" and rewrites task history into reusable rules.
- OpenClaw: also a 25% limit on losing old entries and a file budget; a failure leaves a visible trace.
- Codex: retires memories by use (one not used for a long time is no longer picked).

What they share: a budget, and cleaning as a step of its own. Retiring by use is not done here: it would first need a
record of which memories came with each turn.
