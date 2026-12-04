// Issue #57: pressing another range's line selects it (range-pick.js).
// The pick is the screen's own state: it survives a Refresh while its range
// is in the model, falls back to the model's own selection when it is not,
// and "and N more ranges" opens the full list. Over the placeholder
// recording cut for the range band and a model built here with six ranges.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import { readAnswer } from "../makiba-screen/answer.js";
import { readRanges, controlAction } from "../makiba-screen/cards.js";
import { readRangeBand } from "../makiba-screen/others.js";
import { PICK_START, pickReduce, pickedModel, rangeList, rangeListRowAt } from "../makiba-screen/range-pick.js";

const here = dirname(fileURLToPath(import.meta.url));
const RECORDED = readFileSync(join(here, "fixtures", "model-10705f3-others-en.json"), "utf8");
const fresh = () => readAnswer({ code: 0, stdout: RECORDED, stderr: "" }).model;
const band = (m) => readRangeBand(m, readRanges(m));
const bandFor = (m, id) => readRangeBand(pickedModel(m, id), readRanges(m));

// Six ranges of project "loom": 1 selected, lines 2, 3, 4, and 5, 6 folded.
function six() {
  const ranges = [1, 2, 3, 4, 5, 6].map((id) => ({
    id,
    heading: `Approved work #${id}`,
    status: "active",
    status_words: "in progress",
    budget_words: `0 of ${id} tasks started`,
    selected: id === 1,
    change: { key: "range.change", words: "Ask to change it", line: null, confirm: null },
    open_runs: 0,
    open_runs_words: null,
    project: "loom",
    items: [],
  }));
  return { ranges, others: [2, 3, 4], others_more: 2, others_words: { more: "and 2 more" } };
}

test("picking another line selects it and the previous range becomes the first other line", () => {
  const m = fresh();
  const before = band(m);
  assert.deepEqual(before.selected.map((r) => r.id), [83]);
  const b = bandFor(m, 84);
  assert.equal(b.ok, true);
  assert.deepEqual(b.selected.map((r) => r.id), [84]);
  assert.deepEqual(b.others.map((o) => o.id), [83, 80, 82]);
  assert.equal(b.others.length, before.others.length);
  assert.deepEqual(b.partMarks, []);
  assert.deepEqual(b.selectedMarks, []);
});

test("picking a folded range keeps the lines at three and 'and N more' true", () => {
  const m = six();
  const b = bandFor(m, 6);
  assert.deepEqual(b.selected.map((r) => r.id), [6]);
  assert.deepEqual(b.others.map((o) => o.id), [1, 2, 3]);
  assert.deepEqual(b.partMarks, []);
  assert.equal(b.more.text, "and 2 more");
});

test("the model's own selection, or no pick, draws the band as today", () => {
  const m = fresh();
  assert.equal(pickedModel(m, null), m);
  assert.equal(pickedModel(m, 83), m);
  assert.deepEqual(bandFor(m, 83), band(m));
});

test("a model that does not agree with itself keeps today's marks", () => {
  const m = fresh();
  m.others = [80, 82, 999];
  m.others_more = 0;
  assert.equal(pickedModel(m, 84), m);
  const b = bandFor(m, 84);
  assert.deepEqual(b, band(m));
  assert.ok(b.others.some((o) => o.mark));
  assert.ok(b.partMarks.length > 0);
});

test("a Refresh keeps the pick while its range is in the model, else falls back", () => {
  let s = pickReduce(PICK_START, { type: "pick", id: 84 });
  assert.deepEqual(s, { id: 84, list: false });
  s = pickReduce(s, { type: "read", model: fresh() });
  assert.equal(s.id, 84);
  assert.deepEqual(bandFor(fresh(), s.id).selected.map((r) => r.id), [84]);
  const gone = fresh();
  gone.ranges = gone.ranges.filter((g) => g.id !== 84);
  gone.others = [80, 82];
  s = pickReduce(s, { type: "read", model: gone });
  assert.equal(s.id, null);
  assert.deepEqual(bandFor(gone, s.id).selected.map((r) => r.id), [83]);
});

test("'and N more' opens the full list; choosing a line there selects it and closes it", () => {
  const m = six();
  let s = pickReduce(PICK_START, { type: "open_list" });
  assert.equal(s.list, true);
  s = pickReduce(s, { type: "read", model: m });
  assert.equal(s.list, true, "the list stays open while there are more ranges");
  const list = rangeList(m, readRanges(m), bandFor(m, s.id));
  assert.deepEqual(list.map((l) => l.id), [2, 3, 4, 5, 6]);
  assert.equal(list[3].text, "Approved work #5 · loom · in progress · 0 of 5 tasks started");
  s = pickReduce(s, { type: "pick", id: 5 });
  assert.deepEqual(s, { id: 5, list: false });
  const after = pickReduce({ id: null, list: true }, { type: "read", model: fresh() });
  assert.equal(after.list, false, "no more ranges: the list closes");
  assert.deepEqual(pickReduce({ id: 5, list: true }, { type: "settings_changed" }), PICK_START);
});

test("the keys' cursor on a line of the full list gives its row", () => {
  const controls = [{ id: "change:1" }, { id: "pick:2", inList: true }, { id: "pick:3", inList: true }];
  assert.equal(rangeListRowAt(controls, 0), null);
  assert.equal(rangeListRowAt(controls, 2), 1);
});

test("the range lines and the fold are controls that send nothing", () => {
  assert.deepEqual(controlAction("pick:84"), { kind: "pick", n: 84 });
  assert.deepEqual(controlAction("ranges-more"), { kind: "more" });
  const src = readFileSync(new URL("../makiba-screen/main.js", import.meta.url), "utf8");
  assert.ok(src.includes("pick:"));
  assert.ok(src.includes('"ranges-more"'));
  assert.ok(src.includes("pickReduce("));
  assert.ok(src.includes("pickId: this.pick.id"));
  const start = src.indexOf('action.kind === "pick"');
  assert.ok(start >= 0);
  const branch = src.slice(start, src.indexOf("return;", start));
  assert.ok(branch.includes("cx.notify()"));
  assert.ok(!branch.includes("sendPressed"));
  assert.ok(!branch.includes("pressMessage"));
});
