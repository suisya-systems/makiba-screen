// Tests that a range's total_words (makiba#1216) is drawn right after its
// budget words on every line that draws them (Issue #83, a follow-up of #73):
// the other range lines of the range band (others.js readRangeBand) and the
// lines of the list "and N more ranges" opens (range-pick.js rangeList), with
// #73's rules: nothing when null or absent, a mark when not text (the range
// is kept), and the #59 mark for an absent one only where others_words is
// present and the answer's makiba sends the key. Placeholder names; #1216's
// English words. Runs under `node --test`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readRanges } from "../makiba-screen/cards.js";
import { readRangeBand } from "../makiba-screen/others.js";
import { rangeList } from "../makiba-screen/range-pick.js";
import { filterModel } from "../makiba-screen/project-filter.js";

const BUDGET = "budget: 3 of 3 used";
const TOTAL = "5 tasks in all";
const OPEN = "1 task not closed";
const ABSENT = "not in the model: total_words";

const range = (id, project, selected, extra = {}) => ({
  id,
  heading: `Range ${id}`,
  status: "running",
  status_words: "in progress",
  budget_words: BUDGET,
  total_words: TOTAL,
  project,
  items: [],
  selected,
  open_runs_words: null,
  change: null,
  ...extra,
});

const without = (o, k) => {
  const c = { ...o };
  delete c[k];
  return c;
};

const rangeModel = (list, extra = {}) => ({
  ranges: list,
  others: list.filter((g) => !g.selected).map((g) => g.id),
  others_more: 0,
  others_words: { more: null },
  ...extra,
});

const band = (m) => readRangeBand(m, readRanges(m));
const otherLine = (m, id) => band(m).others.find((o) => o.id === id);
const listLine = (m, id) => {
  const ranges = readRanges(m);
  return rangeList(m, ranges, readRangeBand(m, ranges)).find((l) => l.id === id).text;
};

// Range 1 selected, ranges 2 to 4 drawn as other lines, range 5 folded.
const folded = (fifth) => ({
  ranges: [range(1, "loom", true), range(2, "loom", false), range(3, "loom", false), range(4, "loom", false), fifth],
  others: [2, 3, 4],
  others_more: 1,
  others_words: { more: "1 more" },
});

test("an other range line draws total_words right after its budget words", () => {
  const m = rangeModel([range(1, "loom", true), range(2, "loom", false)]);
  const o = otherLine(m, 2);
  assert.equal(o.text, `Range 2 · loom · in progress · ${BUDGET} · ${TOTAL}`);
  assert.equal(o.mark, false);
});

test("the list 'and N more' opens draws total_words after the budget, before the open-tasks words", () => {
  const m = folded(range(5, "loom", false));
  assert.equal(listLine(m, 5), `Range 5 · loom · in progress · ${BUDGET} · ${TOTAL}`);
  const open = folded(range(5, "loom", false, { open_runs_words: OPEN }));
  assert.equal(listLine(open, 5), `Range 5 · loom · in progress · ${BUDGET} · ${TOTAL} · ${OPEN}`);
});

test("a null total_words draws nothing on either line", () => {
  const m = rangeModel([range(1, "loom", true), range(2, "loom", false, { total_words: null })]);
  assert.equal(otherLine(m, 2).text, `Range 2 · loom · in progress · ${BUDGET}`);
  const f = folded(range(5, "loom", false, { total_words: null }));
  assert.equal(listLine(f, 5), `Range 5 · loom · in progress · ${BUDGET}`);
});

test("a total_words that is not text is a mark on the line, and no range is dropped", () => {
  const m = rangeModel([range(1, "loom", true), range(2, "loom", false, { total_words: 5 }), range(3, "loom", false)]);
  const o = otherLine(m, 2);
  assert.ok(o.text.includes("unreadable: total_words = 5"), o.text);
  assert.equal(o.mark, false);
  assert.deepEqual(band(m).others.map((x) => x.id), [2, 3]);
  const f = folded(range(5, "loom", false, { total_words: 5 }));
  assert.ok(listLine(f, 5).includes("unreadable: total_words = 5"), listLine(f, 5));
});

test("an absent total_words is marked on the line when the makiba sends the key", () => {
  const m = rangeModel([range(1, "loom", true), without(range(2, "loom", false), "total_words")]);
  assert.equal(otherLine(m, 2).text, `Range 2 · loom · in progress · ${BUDGET} · ${ABSENT}`);
  const f = folded(without(range(5, "loom", false), "total_words"));
  assert.equal(listLine(f, 5), `Range 5 · loom · in progress · ${BUDGET} · ${ABSENT}`);
});

test("no mark for total_words from a makiba that does not send it, or with no others_words", () => {
  const before = rangeModel([without(range(1, "loom", true), "total_words"), without(range(2, "loom", false), "total_words")]);
  assert.equal(otherLine(before, 2).text, `Range 2 · loom · in progress · ${BUDGET}`);
  const older = without(rangeModel([range(1, "loom", true), without(range(2, "loom", false), "total_words")]), "others_words");
  assert.ok(!otherLine(older, 2).text.includes("total_words"), otherLine(older, 2).text);
  const olderList = without(folded(without(range(5, "loom", false), "total_words")), "others_words");
  assert.ok(!listLine(olderList, 5).includes("total_words"), listLine(olderList, 5));
});

test("with null budget_words the total follows the status words", () => {
  const m = rangeModel([range(1, "loom", true), range(2, "loom", false, { budget_words: null })]);
  assert.equal(otherLine(m, 2).text, `Range 2 · loom · in progress · ${TOTAL}`);
});

test("the band cut to one project still draws the total on its other lines", () => {
  const m = rangeModel([range(1, "loom", true), range(2, "kiln", false), range(3, "loom", false)]);
  const f = filterModel(m, "loom");
  assert.deepEqual(f.unfiltered, []);
  assert.equal(otherLine(f.model, 3).text, `Range 3 · loom · in progress · ${BUDGET} · ${TOTAL}`);
});
