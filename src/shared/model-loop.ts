// A model can get stuck: it makes the same call again and again, or writes one passage over and over while it thinks,
// until someone looks. Pure: what ends such a turn (extensions/model-loop.ts, src/agent/answers.ts) and the server's
// projection share it.

import type { ModelLoop } from "../protocol.ts";

/** The same call with the same result this many times in a row, and the next one is not made. */
export const SAME_CALL_LIMIT = 20;

/**
 * The `errorMessage` of a reply that was stopped for it: whoever reads the error reads why, an assistant too. No tool's
 * name in it: Pi asks again after an error whose words look like a provider's (`…_timeout`).
 */
export const LOOP_ERRORS: Readonly<Record<ModelLoop, string>> = {
  call: `The model made the same call ${SAME_CALL_LIMIT} times in a row with the same result, so its turn was stopped.`,
  thinking: "The model kept repeating the same passage while thinking, so its turn was stopped.",
};

/** What a reply that ended with this error was stopped for; undefined: something else. */
export const modelLoopOf = (errorMessage: string): ModelLoop | undefined =>
  (Object.keys(LOOP_ERRORS) as ModelLoop[]).find((loop) => LOOP_ERRORS[loop] === errorMessage);

// How much of the end of a thought is read, and what in it is a loop: a passage that stands there word for word at
// least this often and is at least this long in all. Thinking that comes back to a point in other words is not one.
const WINDOW = 32_768;
const MIN_LENGTH = 4_000;
const MIN_COPIES = 4;
/** The last characters, looked for further back to find how long the passage is. */
const PROBE = 200;

/** Whether `text` ends in one passage repeated word for word. */
export function endsInLoop(text: string): boolean {
  if (text.length < MIN_LENGTH) return false;
  const tail = text.slice(-WINDOW);
  const end = tail.length;
  const before = tail.lastIndexOf(tail.slice(end - PROBE), end - PROBE - 1);
  if (before < 0) return false;
  const period = end - PROBE - before;
  let from = end - period;
  while (from > 0 && tail[from - 1] === tail[from - 1 + period]) from -= 1;
  const length = end - from;
  return length >= MIN_LENGTH && length >= MIN_COPIES * period;
}

/** How many characters a thought grows by between two looks at it. */
const LOOK_EVERY = 512;

/** `endsInLoop` for thoughts that are told again with every piece they grow by. */
export function watchForLoop(): (thought: string) => boolean {
  let looked = 0;
  return (thought) => {
    if (thought.length < looked) looked = 0; // the next thought
    if (thought.length - looked < LOOK_EVERY) return false;
    looked = thought.length;
    return endsInLoop(thought);
  };
}
