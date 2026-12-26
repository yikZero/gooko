import assert from "node:assert/strict";
import { test } from "node:test";
import { dragSidebar, SIDEBAR_MAX, SIDEBAR_MIN } from "../apps/desktop/src/sidebarPane.ts";

test("dragging the sidebar's edge in folds it, and out again opens it in the same drag", () => {
  assert.deepEqual(dragSidebar(268, 40), { folded: false, width: 308 });
  // Not as soon as it is at its narrowest: a drag a little too far does not make it go.
  assert.deepEqual(dragSidebar(268, -80), { folded: false, width: SIDEBAR_MIN });
  assert.equal(dragSidebar(268, -200).folded, true);
  assert.equal(dragSidebar(268, 400).width, SIDEBAR_MAX);
});
