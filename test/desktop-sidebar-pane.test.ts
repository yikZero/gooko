import assert from "node:assert/strict";
import { test } from "node:test";
import { dragSidebar, SIDEBAR_MAX, SIDEBAR_MIN, SIDEBAR_RAIL, stepSidebar } from "../apps/desktop/src/sidebarPane.ts";

test("dragging the sidebar's edge in folds it, and out again opens it in the same drag", () => {
  assert.deepEqual(dragSidebar(268, 40), { folded: false, width: 308 });
  // Not as soon as it is at its narrowest: a drag a little too far does not make it go.
  assert.deepEqual(dragSidebar(268, -80), { folded: false, width: SIDEBAR_MIN });
  assert.equal(dragSidebar(268, -140).folded, true);
  assert.equal(dragSidebar(268, 400).width, SIDEBAR_MAX);
  // A press on the rail's edge without a drag leaves it folded.
  assert.equal(dragSidebar(SIDEBAR_RAIL, 0).folded, true);
  assert.deepEqual(dragSidebar(SIDEBAR_RAIL, 120), { folded: false, width: SIDEBAR_MIN });
});

test("the arrow keys fold the sidebar from its narrowest, and it opens again as wide as it was", () => {
  assert.deepEqual(stepSidebar({ folded: false, width: 225 }, -12), { folded: false, width: SIDEBAR_MIN });
  assert.deepEqual(stepSidebar({ folded: false, width: SIDEBAR_MIN }, -12), { folded: true, width: SIDEBAR_MIN });
  assert.deepEqual(stepSidebar({ folded: true, width: 300 }, 12), { folded: false, width: 300 });
  assert.deepEqual(stepSidebar({ folded: true, width: 300 }, -12), { folded: true, width: 300 });
});
