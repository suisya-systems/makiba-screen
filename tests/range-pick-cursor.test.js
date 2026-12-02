// Issue #57, diff review rounds 2 and 3: a press of the fold or of a range
// line changes the controls' order, so the keys' cursor is aimed at a range
// control, and the border is drawn on that control in the same draw, so the
// border and Enter never point at different controls (an "Ask to start" or
// "Ask to change it" at the old index).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { screenKey } from "../makiba-screen/conversation.js";
import { readRanges } from "../makiba-screen/cards.js";
import { readRangeBand } from "../makiba-screen/others.js";
import { pickAim, drawCursor, pickedModel, rangeList, shownSelected } from "../makiba-screen/range-pick.js";

function six() {
  const ranges = [1, 2, 3, 4, 5, 6].map((id) => ({
    id,
    heading: `Approved work #${id}`,
    status: "active",
    status_words: "in progress",
    budget_words: null,
    selected: id === 1,
    change: null,
    open_runs: 0,
    open_runs_words: null,
    project: "loom",
    items: [],
  }));
  return { ranges, others: [2, 3, 4], others_more: 2, others_words: { more: "and 2 more" } };
}

// One draw as main.js control() does it: the controls in order, the border
// of each, and the cursor and aim left after the draw.
function draw(controls, cursor, aim) {
  let at = { cursor, aim };
  const borders = [];
  controls.forEach((c, i) => {
    const out = drawCursor(at, i, { id: c.id, inList: c.inList === true });
    borders.push(out.border);
    at = { cursor: out.cursor, aim: out.aim };
  });
  return { borders, cursor: at.cursor, aim: at.aim };
}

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

test("Enter on the fold: the border and the next Enter are both on the list's first line", () => {
  const m = six();
  const band = readRangeBand(m, readRanges(m));
  const first = screenKey({ focused: true, controls: closed, cursor: 7, key: "enter" });
  assert.equal(first.press, "ranges-more");
  assert.equal(open[first.cursor].id, "start:1", "the old index would point at Ask to start");
  const aim = pickAim("more", band, rangeList(m, readRanges(m), band), null);
  assert.deepEqual(aim, { id: "pick:2", inList: true });
  const d = draw(open, first.cursor, aim);
  assert.equal(d.aim, null);
  assert.deepEqual(d.borders.map((b, i) => (b ? i : -1)).filter((i) => i >= 0), [d.cursor]);
  assert.equal(open[d.cursor].id, "pick:2");
  assert.equal(screenKey({ focused: true, controls: open, cursor: d.cursor, key: "enter" }).press, "pick:2");
});

test("after a pick the border is on the line of the range shown before", () => {
  const m = six();
  const before = readRangeBand(m, readRanges(m));
  const prev = shownSelected(before);
  const after = readRangeBand(pickedModel(m, 6, prev), readRanges(m));
  const aim = pickAim("pick", after, [], prev);
  assert.deepEqual(aim, { id: "pick:1", inList: false });
  const controls = [
    { id: "pick:1" }, { id: "pick:2" }, { id: "pick:3" }, { id: "ranges-more" }, { id: "start:0" },
  ];
  const d = draw(controls, 4, aim);
  assert.deepEqual(d.borders, [true, false, false, false, false]);
  assert.equal(d.cursor, 0);
  assert.equal(pickAim("pick", after, [], 99).id, "pick:1", "else the first range line");
});

test("with no aim the border follows the cursor as before", () => {
  const d = draw(closed, 3, null);
  assert.deepEqual(d.borders.map((b, i) => (b ? i : -1)).filter((i) => i >= 0), [3]);
});

test("main.js aims after a pick and draws the border through drawCursor", () => {
  const src = readFileSync(new URL("../makiba-screen/main.js", import.meta.url), "utf8");
  assert.ok(src.includes("pickAim(action.kind"));
  assert.ok(src.includes("drawCursor({ cursor: this.keyCursor, aim: this.cursorAim }"));
});
