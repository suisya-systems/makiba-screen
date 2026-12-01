// Issue #57, diff review round 2: a press of the fold or of a range line
// changes the controls' order, so the keys' cursor is put onto a range
// control once they are drawn again, never left at an old index that now
// points at another control (an "Ask to start" or "Ask to change it").
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { screenKey } from "../makiba-screen/conversation.js";
import { pickCursor } from "../makiba-screen/range-pick.js";

// The controls as main.js draws them with six ranges, 1 selected.
const closed = [
  { id: "change:1" },
  { id: "pick:2" }, { id: "change:2" },
  { id: "pick:3" }, { id: "change:3" },
  { id: "pick:4" }, { id: "change:4" },
  { id: "ranges-more" },
  { id: "start:0" }, { id: "start:1" },
];
const open = [
  { id: "change:1" },
  ...[2, 3, 4, 5, 6].map((n) => ({ id: `pick:${n}`, inList: true })),
  { id: "start:0" }, { id: "start:1" },
];

test("Enter on the fold, then Enter again, opens the list and presses a line of it, not Ask to start", () => {
  const first = screenKey({ focused: true, controls: closed, cursor: 7, key: "enter" });
  assert.equal(first.press, "ranges-more");
  assert.equal(open[first.cursor].id, "start:1", "the old index would point at Ask to start");
  const cursor = pickCursor(open, { kind: "list" }, first.cursor);
  assert.equal(open[cursor].id, "pick:2");
  const second = screenKey({ focused: true, controls: open, cursor, key: "enter" });
  assert.equal(second.press, "pick:2");
});

test("after a pick the cursor is on the line of the range shown before", () => {
  // 6 picked from the list, 1 shown before: lines 1, 2, 3.
  const after = [
    { id: "change:6" },
    { id: "pick:1" }, { id: "change:1" },
    { id: "pick:2" }, { id: "change:2" },
    { id: "pick:3" }, { id: "change:3" },
    { id: "ranges-more" },
    { id: "start:0" },
  ];
  assert.equal(after[pickCursor(after, { kind: "line", id: 1 }, 5)].id, "pick:1");
  assert.equal(after[pickCursor(after, { kind: "line", id: 99 }, 5)].id, "pick:1", "else the first range line");
  assert.equal(pickCursor([{ id: "start:0" }, { id: "start:1" }], { kind: "list" }, 1), 0, "found nowhere: the first control");
});

test("main.js aims the cursor after a pick and applies it once the controls are drawn", () => {
  const src = readFileSync(new URL("../makiba-screen/main.js", import.meta.url), "utf8");
  assert.ok(src.includes("this.cursorAim = action.kind"));
  assert.ok(src.includes("pickCursor(this.lineControls, this.cursorAim, this.keyCursor)"));
});
