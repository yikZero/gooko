// Going back and forward through the desktop app's pages (⌘[ and ⌘]), and leaving Settings.
import assert from "node:assert/strict";
import test from "node:test";
import type { Page } from "../apps/desktop/src/navigation.ts";
import { PageHistory } from "../apps/desktop/src/pageHistory.ts";

const HOME = { kind: "conversation", id: "main" } as const;
const TASK = { kind: "conversation", id: "s1" } as const;
const GENERAL: Page = { kind: "settings", section: "general" };
const MODELS: Page = { kind: "settings", section: "models" };

test("after Settings is closed, back and forward go on from the page shown, not from Settings", () => {
  const pages = new PageHistory(HOME);
  pages.visit(TASK);
  pages.visit(GENERAL);
  pages.visit(MODELS);
  assert.deepEqual(pages.leaveSettings(), TASK);
  // One press moves somewhere else, and forward returns to where the person was.
  assert.deepEqual(pages.step(-1), MODELS);
  assert.deepEqual(pages.step(1), TASK);
  assert.equal(pages.step(1), undefined);
});

test("neither Settings nor back and forward go to a conversation that was deleted", () => {
  const pages = new PageHistory(HOME);
  pages.visit(TASK);
  pages.visit(GENERAL);
  pages.forget("s1", "main");
  assert.deepEqual(pages.leaveSettings(), HOME);
  assert.deepEqual([pages.step(-1), pages.step(-1), pages.step(-1)], [GENERAL, HOME, undefined]);
});

test("an icon goes back to the page open last in its place, not to one between or to a conversation that was deleted", () => {
  const pages = new PageHistory({ kind: "conversation", id: "" });
  assert.equal(pages.lastIn("conversation"), undefined, "nothing was open yet: the page before the list arrived has no id");
  pages.visit(HOME);
  pages.visit(TASK);
  pages.visit({ kind: "tasks", id: "s2" });
  pages.visit({ kind: "routines", id: "r1" });
  pages.visit(MODELS);
  assert.deepEqual(pages.lastIn("conversation"), TASK);
  assert.deepEqual(pages.lastIn("tasks"), { kind: "tasks", id: "s2" });
  assert.deepEqual(pages.lastIn("routines"), { kind: "routines", id: "r1" });
  pages.forget("s1", "main");
  assert.deepEqual(pages.lastIn("conversation"), HOME);
});

test("back goes through the tasks opened in the inbox one by one", () => {
  const pages = new PageHistory(HOME);
  pages.visit({ kind: "tasks", id: "s1" });
  pages.visit({ kind: "tasks", id: "s2" });
  assert.deepEqual(pages.step(-1), { kind: "tasks", id: "s1" });
});
