import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { type SaveAssistantInput, saveAssistant } from "../src/assistant.ts";
import { assistantMemory, assistantMemoryFile, assistantProfile, saveAssistantProfile } from "../src/gooko/assistant-profile.ts";
import { saveIdentity } from "../src/gooko/identity.ts";
import { saveSettings } from "../src/settings.ts";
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
    saveMainModel: async (patch: Readonly<Record<string, string>>) => void saveSettings(home, patch),
  };
  return { cwd, home, store, pixel, ctx, recycled };
}

test("a field saved alone leaves an assistant's others as they were, whichever assistant it is", async () => {
  const { home, ctx, pixel, recycled } = setup();
  saveIdentity(home, TEST_USER, { soul: "# Gooko\n\nLikes tea." });

  const named = await saveAssistantProfile(ctx, pixel, { name: "Dot" });
  assert.deepEqual([named.name, named.description, named.soul, named.model], ["Dot", "Design", "# Dot\n\nTerse.\n", "acme/one"]);
  const followed = await saveAssistantProfile(ctx, pixel, { model: "" });
  assert.deepEqual([followed.model, followed.name, followed.soul], ["", "Dot", "# Dot\n\nTerse.\n"]);

  const main = await saveAssistantProfile(ctx, TEST_MAIN, { name: "Pip" });
  assert.deepEqual([main.name, main.soul, main.assistant, main.description], ["Pip", "# Pip\n\nLikes tea.\n", undefined, undefined]);
  assert.deepEqual(recycled, [TEST_MAIN], "a new name is in its prompt");
  const chosen = await saveAssistantProfile(ctx, TEST_MAIN, { model: "acme/two", thinking: "high" });
  assert.deepEqual([chosen.model, chosen.thinking, chosen.name], ["acme/two", "high", "Pip"]);
  assert.deepEqual(assistantProfile(ctx, TEST_MAIN), chosen);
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
    files.map(({ path, title, items }) => ({ path, title, items })),
    [{ path: "people/bob.md", title: "Bob", items: 2 }],
  );
  assert.equal(assistantMemoryFile(ctx, TEST_MAIN, "people/bob.md").text, "- Plays chess\n- Vegetarian\n\n## History\n\n- Lived in Rome");
});

test("only a listed memory file can be read", () => {
  const { cwd, ctx } = setup();
  writeFileSync(join(cwd, "secret.md"), "no");
  for (const path of ["../secret.md", join(cwd, "secret.md"), ".notes-seen"])
    assert.throws(() => assistantMemoryFile(ctx, TEST_MAIN, path), zhError(/已移动或合并/));
});
