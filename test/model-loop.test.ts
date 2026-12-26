import assert from "node:assert/strict";
import { test } from "node:test";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { stopRepeatedCalls } from "../extensions/model-loop.ts";
import { projectEntry } from "../src/entry-projection.ts";
import { formatSettledOutcome, lastAssistantFromEntries } from "../src/gooko/helpers.ts";
import { endsInLoop, SAME_CALL_LIMIT } from "../src/shared/model-loop.ts";
import { agentLab, type Reply } from "./fixtures/agent-lab.ts";

/** A tool that answers with what it is told to. */
const tool =
  (name: string, answer: () => string, fails = false) =>
  (pi: ExtensionAPI) =>
    pi.registerTool({
      name,
      label: name,
      description: name,
      parameters: { type: "object", properties: {}, additionalProperties: true } as never,
      async execute() {
        if (fails) throw new Error(answer());
        return { content: [{ type: "text", text: answer() }], details: { at: Math.random() } };
      },
    });

/** A model that makes one more call each time it is asked, `call(n)` the nth, and gives up after `most`. */
const calling = (call: (n: number) => { name: string; arguments: Record<string, string> }, most: number) => {
  let made = 0;
  return (): Reply => {
    made += 1;
    return made > most ? { text: "done" } : { text: `try ${made}`, calls: [{ id: `c${made}`, ...call(made) }] };
  };
};

const lab = (replies: Parameters<typeof agentLab>[0]["replies"], ...extensions: ((pi: ExtensionAPI) => void)[]) =>
  agentLab({
    replies,
    // As it is in use: a turn stopped for this is not tried again.
    settings: { retry: { enabled: true, maxRetries: 2, baseDelayMs: 1 } },
    extension: (pi) => {
      stopRepeatedCalls(pi);
      for (const extension of extensions) extension(pi);
    },
  });

type Lab = Awaited<ReturnType<typeof lab>>;
const results = (one: Lab) => one.said().filter((line) => line.startsWith("toolResult")).length;
/** How the turn ended, as the apps are told and as an assistant that waits for it is. */
function ending(one: Lab) {
  const rows = one.session.transcript.getEntries().map((entry, at) => ({ seq: at + 1, entryId: entry.id, entry }));
  const entry = projectEntry(rows.findLast((row) => row.entry.type === "message")!, { longTerm: false });
  const aborted = one.events.some((event) => event.type === "agent_settled" && "aborted" in event && event.aborted === true);
  const { outcome, state } = formatSettledOutcome({ aborted, last: lastAssistantFromEntries(rows), pendingQuestions: [], normalLabel: "finished" });
  return { stop: entry.kind === "assistant" ? entry.stop : undefined, outcome, state };
}

test("a model that makes the same call with the same result again and again is stopped, and says why", async () => {
  const one = await lab(
    calling(() => ({ name: "look_timeout", arguments: { path: "a.txt" } }), 60),
    tool("look_timeout", () => "nothing"),
  );
  await one.send("go").over;
  assert.equal(results(one), SAME_CALL_LIMIT);
  assert.equal(one.requests.length, SAME_CALL_LIMIT + 1, "no further request is paid for");
  const { stop, outcome, state } = ending(one);
  assert.equal(stop?.kind === "error" && stop.loop, "call");
  assert.match(outcome, /same call/);
  assert.equal(state, "error");
  // Asked to go on, it does, and has its tries again.
  await one.send("try something else").over;
  assert.equal(results(one), 2 * SAME_CALL_LIMIT);
});

test("a call that fails the same way each time counts too, also one of a tool that is not there", async () => {
  const broken = await lab(
    calling(() => ({ name: "computer_call", arguments: {} }), 60),
    tool("computer_call", () => "no such window", true),
  );
  await broken.send("go").over;
  assert.equal(results(broken), SAME_CALL_LIMIT);
  const missing = await lab(calling(() => ({ name: "no_such_tool", arguments: {} }), 60));
  await missing.send("go").over;
  assert.equal(results(missing), SAME_CALL_LIMIT);
});

test("work that moves on is left alone: another result, another call in between, a key pressed on a screen", async () => {
  const most = 2 * SAME_CALL_LIMIT;
  let left = 100;
  const waiting = await lab(
    calling(() => ({ name: "look", arguments: {} }), most),
    tool("look", () => `${--left} to go`),
  );
  const fixing = await lab(
    calling((n) => ({ name: n % SAME_CALL_LIMIT === 0 ? "edit_it" : "look", arguments: {} }), most),
    tool("look", () => "1 failed"),
    tool("edit_it", () => "ok"),
  );
  const scrolling = await lab(
    calling(() => ({ name: "computer_call", arguments: { name: "press_key" } }), most),
    tool("computer_call", () => "ok"),
  );
  for (const one of [waiting, fixing, scrolling]) {
    await one.send("go").over;
    assert.equal(results(one), most);
    assert.equal(ending(one).stop, undefined);
  }
});

test("what the person says while it works starts the count again", async () => {
  let looks = 0;
  const one: Lab = await lab(
    calling(() => ({ name: "look", arguments: {} }), SAME_CALL_LIMIT + 5),
    tool("look", () => {
      looks += 1;
      if (looks === 6) void one.send("keep looking, it takes a while", { queue: { id: "k", mode: "steer" } });
      return "nothing";
    }),
  );
  await one.send("go").over;
  assert.ok(one.said().includes("user: keep looking, it takes a while"));
  assert.equal(results(one), SAME_CALL_LIMIT + 5);
  assert.equal(ending(one).stop, undefined);
});

test("a model that repeats one passage while it thinks is stopped, and says why", async () => {
  const passage = "Wait, the index is off by one, so I should look at the loop again before I change it. ".repeat(2);
  const one = await lab([{ thinks: Array.from({ length: 400 }, () => passage), text: "never" }]);
  await one.send("go").over;
  const { stop, outcome, state } = ending(one);
  assert.equal(stop?.kind === "error" && stop.loop, "thinking");
  assert.match(outcome, /while thinking/);
  assert.equal(state, "error");
  assert.equal(one.requests.length, 1);
  assert.ok(!one.said().includes("assistant: never"));
  await one.send("again").over;
  assert.equal(one.said().at(-1), "assistant: ok");
});

test("only one passage word for word, long and often enough, is a loop", () => {
  const passage = "Let me check the config file once more to be sure that the port is right. ";
  assert.equal(endsInLoop(`First I read it. ${passage.repeat(80)}`), true);
  assert.equal(endsInLoop(passage.repeat(20)), false, "short");
  assert.equal(endsInLoop(Array.from({ length: 200 }, (_, n) => `${n}: ${passage}`).join("")), false, "a list that goes on");
  assert.equal(endsInLoop("A long passage. ".repeat(300) + "But then again no.".padEnd(300, "?!")), false, "it got out of it");
  const long = Array.from({ length: 300 }, (_, n) => `Point ${n} of the plan. `).join("");
  assert.equal(endsInLoop(long + long), false, "said twice");
});
