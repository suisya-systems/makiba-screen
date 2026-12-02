// Issue #57, diff review round 1: after several picks, the range shown
// before the last press is still among the other lines (the previous range
// of the press, not the model's own selection), and "and N more" stays true.
import { test } from "node:test";
import assert from "node:assert/strict";

import { readRanges } from "../makiba-screen/cards.js";
import { readRangeBand } from "../makiba-screen/others.js";
import { pickedModel, shownSelected } from "../makiba-screen/range-pick.js";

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

// The band after a press on `id`, from the band shown before it.
function press(m, shown, id) {
  const prev = shownSelected(shown);
  return readRangeBand(pickedModel(m, id, prev), readRanges(m));
}

test("a folded range picked, then another line: the folded one stays among the lines", () => {
  const m = six();
  const first = press(m, readRangeBand(m, readRanges(m)), 6);
  assert.deepEqual(first.selected.map((r) => r.id), [6]);
  assert.deepEqual(first.others.map((o) => o.id), [1, 2, 3]);
  const second = press(m, first, 2);
  assert.deepEqual(second.selected.map((r) => r.id), [2]);
  assert.deepEqual(second.others.map((o) => o.id), [6, 1, 3]);
  assert.deepEqual(second.partMarks, []);
});

test("picking the model's own selection back keeps the range shown before among the lines", () => {
  const m = six();
  const first = press(m, readRangeBand(m, readRanges(m)), 6);
  const back = press(m, first, 1);
  assert.deepEqual(back.selected.map((r) => r.id), [1]);
  assert.deepEqual(back.others.map((o) => o.id), [6, 2, 3]);
  assert.deepEqual(back.partMarks, []);
});

test("a previous range no longer in the model is passed over", () => {
  const m = six();
  assert.deepEqual(pickedModel(m, 3, 99).others, [1, 2, 4]);
});
