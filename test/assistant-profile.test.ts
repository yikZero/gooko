import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { readAssistant, type SaveAssistantInput, saveAssistant } from "../src/assistant.ts";
import { assistantMemory, assistantMemoryFile, assistantProfile, keepAssistantModel, saveAssistantProfile } from "../src/gooko/assistant-profile.ts";
import { saveIdentity } from "../src/gooko/identity.ts";
import { assistantUses, mainUses, saveSettings, settingsFor } from "../src/settings.ts";
import { scratch, TEST_MAIN, TEST_USER, testHome, testStore, zhError } from "./helpers.ts";

function setup() {
  const root = scratch("assistant-profile");
  const home = testHome(root);
  const store = testStore(join(root, "app.sqlite"));
  const cwd = join(root, "main-home");
  mkdirSync(join(cwd, "memory", "people"), { recursive: true });
  store.upsertConversation({ id: TEST_MAIN, kind: "main", cwd, title: "Gooko", userId: TEST_USER, ownerConversation: "", origin: "owner", status: "ready" });
  const made = saveAssistant(home, { userId: TEST_USER, name: "Pixel", description: "Design", soul: "# Pixel\n\nTerse.", model: "acme/one" });
  const pixel = made.assistant.conversationId;
  store.upsertConversation({
    id: pixel,
    kind: "assistant",
    cwd: made.dir,
    title: "Pixel",
    userId: TEST_USER,
    ownerConversation: "",
    origin: "owner",
    status: "ready",
  });
  const recycled: string[] = [];
  const ctx = {
    home,
    store,
    host: { listChanged: () => undefined, recycle: async (id: string) => recycled.push(id) > 0 },
    saveAssistant: async (input: SaveAssistantInput) => saveAssistant(home, input).assistant,
  };
  return { cwd, home, store, pixel, made: made.assistant, ctx, recycled };
}

test("a field saved alone leaves an assistant's others as they were, whichever assistant it is", async () => {
  const { home, ctx, pixel, made, recycled } = setup();
  saveIdentity(home, TEST_USER, { soul: "# Gooko\n\nLikes tea." });

  const named = await saveAssistantProfile(ctx, pixel, { name: "Dot" });
  assert.deepEqual([named.name, named.description, named.soul], ["Dot", "Design", "# Dot\n\nTerse.\n"]);
  assert.equal(readAssistant(home, TEST_USER, made.id)?.model, "acme/one");

  const main = await saveAssistantProfile(ctx, TEST_MAIN, { name: "Pip" });
  assert.deepEqual([main.name, main.soul, main.assistant, main.description], ["Pip", "# Pip\n\nLikes tea.\n", undefined, undefined]);
  assert.deepEqual(recycled, [TEST_MAIN], "a new name is in its prompt");
  assert.deepEqual(assistantProfile(ctx, TEST_MAIN), main);
});

test("a model chosen in an assistant's conversation stays its own, until the default is chosen again", () => {
  const { home, ctx, pixel, made } = setup();
  saveSettings(home, { model: "acme/usual", thinkingLevel: "medium" });
  const specialist = () => assistantUses(settingsFor(home, TEST_USER), readAssistant(home, TEST_USER, made.id));
  const main = () => mainUses(settingsFor(home, TEST_USER));
  for (const [id, uses] of [
    [pixel, specialist],
    [TEST_MAIN, main],
  ] as const) {
    keepAssistantModel(ctx, id, "acme/two", "high");
    keepAssistantModel(ctx, id, "acme/three");
    assert.deepEqual(uses(), { model: "acme/three", thinking: "high" }, "the level stays when only the model changes");
    saveSettings(home, { model: "acme/other" });
    assert.equal(uses().model, "acme/three");
    keepAssistantModel(ctx, id, "acme/other", "medium");
    saveSettings(home, { model: "acme/usual" });
    assert.deepEqual(uses(), { model: "acme/usual", thinking: "medium" }, "it follows the default again");
  }
  keepAssistantModel(ctx, TEST_MAIN, "acme/two");
  assert.equal(mainUses(settingsFor(home, "someone-else")).model, "acme/usual", "one person's choice is not the others'");
});

test("what an assistant remembers: notes by day with the message they came from, then its files", () => {
  const { cwd, ctx } = setup();
  const memory = join(cwd, "memory");
  writeFileSync(
    join(memory, "conversation-notes.md"),
    "# Noted\n\n## 2026-12-01\n\n- Likes short answers [#12]\n  even shorter on the phone [#15]\n\n## 2026-12-02\n\n- 2026-12-03 Moved to Berlin\n",
  );
  writeFileSync(join(memory, "people", "bob.md"), "# Bob\n\n- Plays chess [#7]\n- Vegetarian\n\n## History\n\n- Lived in Rome\n");
  const { notes, files } = assistantMemory(ctx, TEST_MAIN);
  assert.deepEqual(notes, [
    { text: "Moved to Berlin", day: "2026-12-03" },
    { text: "Likes short answers\n  even shorter on the phone", day: "2026-12-01", seq: 15 },
  ]);
  assert.deepEqual(
    files.map(({ path, title }) => ({ path, title })),
    [{ path: "people/bob.md", title: "Bob" }],
  );
  assert.equal(assistantMemoryFile(ctx, TEST_MAIN, "people/bob.md").text, "- Plays chess\n- Vegetarian\n\n## History\n\n- Lived in Rome");
});

test("only a listed memory file can be read", () => {
  const { cwd, ctx } = setup();
  writeFileSync(join(cwd, "secret.md"), "no");
  for (const path of ["../secret.md", join(cwd, "secret.md"), ".notes-seen"])
    assert.throws(() => assistantMemoryFile(ctx, TEST_MAIN, path), zhError(/已移动或合并/));
});
