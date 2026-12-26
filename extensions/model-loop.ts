// Ends the turn of a model that is about to make a call it has just made many times in a row with the same result. Its
// reply then ends in an error that says so, as one the provider failed does: the apps, the tasks and the assistant that
// waits for it all know what to do with that. One that repeats itself while it thinks: src/agent/answers.ts.
import { isDeepStrictEqual } from "node:util";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { LOOP_ERRORS, SAME_CALL_LIMIT } from "../src/shared/model-loop.ts";

/** Tools that act on a screen. Done says nothing of what is there now, so scrolling on is no loop; failing is. */
const ACTS: ReadonlySet<string> = new Set(["browser_call", "computer_call"]);

export function stopRepeatedCalls(pi: ExtensionAPI): void {
  /** The calls of the last reply, each as its tool and arguments. */
  const made = new Map<string, string>();
  /** The last call that ended, what came of it, and how often in a row. */
  let last: { readonly call: string; readonly isError: boolean; readonly content: unknown; times: number } | undefined;

  pi.on("agent_end", () => {
    last = undefined;
  });
  pi.on("message_start", ({ message }) => {
    // The person said something meanwhile: what the model does next, it does knowing that.
    if (message.role === "user") last = undefined;
  });
  pi.on("message_end", ({ message }) => {
    if (message.role !== "assistant") return undefined;
    made.clear();
    const calls = message.content.filter((part) => part.type === "toolCall");
    for (const { id, name, arguments: args } of calls) made.set(id, `${name} ${JSON.stringify(args)}`);
    if (calls.length === 0 || !last || last.times < SAME_CALL_LIMIT || [...made.values()].some((call) => call !== last?.call)) return undefined;
    // The call is not made, so it is no step of the turn either.
    const content = message.content.filter((part) => part.type !== "toolCall");
    return { message: { ...message, content, stopReason: "error" as const, errorMessage: LOOP_ERRORS.call } };
  });
  pi.on("tool_execution_end", ({ toolCallId, toolName, parentToolCallId, result, isError }) => {
    // What a script calls is the script's doing: the script itself is the call.
    if (parentToolCallId) return;
    const call = made.get(toolCallId);
    if (call === undefined || (ACTS.has(toolName) && !isError)) {
      last = undefined;
      return;
    }
    const content: unknown = result?.content;
    if (last?.call === call && last.isError === isError && isDeepStrictEqual(last.content, content)) last.times += 1;
    else last = { call, isError, content, times: 1 };
  });
}
