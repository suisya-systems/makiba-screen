// Issue #126: the confirmations' spacing is held in one place.
import { test } from "node:test";
import assert from "node:assert/strict";
import { CONFIRM_SPACE, confirmGroups, confirmUnderRule } from "../makiba-screen/confirm-space.js";
import { actionRow } from "../makiba-screen/card-actions.js";

const flex = () => {
  const el = { calls: {}, kids: [] };
  return new Proxy(el, {
    get: (o, k, self) => (k in o ? o[k] : (...a) => (k === "children" ? o.kids.push(...a[0]) : (o.calls[k] = a[0] ?? true), self)),
  });
};

test("the groups stand 12 px apart, the lines of one 6 px, and an empty group takes no space", () => {
  const box = confirmGroups(flex, [["question"], [], ["label", "field"]]);
  assert.equal(box.calls.gap, 12);
  assert.deepEqual(box.kids.map((g) => [g.calls.gap, g.kids]), [[6, ["question"]], [6, ["label", "field"]]]);
});

test("the dividing line has 12 px on both sides, the parent's gap counted", () => {
  for (const [above, mt] of [[2, 10], [4, 8], [10, 2], [16, 0]]) {
    const box = confirmUnderRule(flex, "grey", above, [["question"]]);
    assert.deepEqual([box.calls.mt, box.calls.pt, box.calls.border_t, box.calls.border_color], [mt, 12, 1, "grey"]);
  }
});

test("Cancel and Send stand 8 px apart, a card's other buttons as before", () => {
  assert.equal(actionRow(flex, ["cancel", "send"], CONFIRM_SPACE.buttons)[0].calls.gap, 8);
  assert.equal(actionRow(flex, ["a", "b"])[0].calls.gap, 6);
});
