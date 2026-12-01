// One unreadable Issue of a range does not hide the ranges (Issue #16, host
// check of PR 19). The items below copy the shape of a range recorded from
// a real `makiba screen model` answer at interface 2 (three Issues: in work,
// in review and skipped, with the model's Japanese state words, null task
// id, pr and pr title on the skipped one); names and text are stand-ins.
// Runs under `node --test` with no herdr-app.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { readAnswer } from "../makiba-screen/answer.js";
import { readRanges, RANGE_ITEMS_SHOWN } from "../makiba-screen/cards.js";

const here = dirname(fileURLToPath(import.meta.url));
const RECORDED = readFileSync(join(here, "fixtures", "model-interface-2-answers-ranges.json"), "utf8");

const RECORDED_ITEMS = [
  { age_s: 1200, detail: null, did_not_start: false, issue: 1174, place: "in_work", pr: null, pr_title: null, ref: "loom#1174", task_id: "r70-1174", title: "Stand-in title A.", words: "作業中" },
  { age_s: 900, detail: "Stand-in detail B.", did_not_start: false, issue: 1175, place: "review", pr: null, pr_title: null, ref: "loom#1175", task_id: "r70-1175", title: "Stand-in title B.", words: "レビュー中" },
  { age_s: 431, detail: "Stand-in detail C.", did_not_start: false, issue: 1177, place: "skipped", pr: null, pr_title: null, ref: "loom#1177", task_id: null, title: "Stand-in title C.", words: "見送り" },
];

// The recorded answer with range 67's Issues replaced by the shape above.
function withItems(items) {
  const a = readAnswer({ code: 0, stdout: RECORDED, stderr: "" });
  assert.equal(a.ok, true);
  a.model.ranges.find((g) => g.id === 67).items = items;
  return a.model;
}
const rowOf = (model, id) => readRanges(model).rows.find((r) => r.id === id);

test("the recorded shape is read: a skipped Issue with null task id and pr is an ordinary line", () => {
  const got = readRanges(withItems(structuredClone(RECORDED_ITEMS)));
  assert.equal(got.ok, true, got.error);
  const row = got.rows.find((r) => r.id === 67);
  assert.deepEqual(row.items.map((it) => it.text), [
    "loom#1174 · Stand-in title A. · 作業中",
    "loom#1175 · Stand-in title B. · レビュー中",
    "loom#1177 · Stand-in title C. · 見送り",
  ]);
  assert.ok(row.items.every((it) => it.unreadable === false));
});

test("one unreadable Issue is a mark; the other Issues and ranges are drawn", () => {
  const changes = [
    [(it) => (it.words = null), "loom#1177 · unreadable: no words"],
    [(it) => delete it.title, "loom#1177 · unreadable: no title"],
    [(it) => (it.ref = 1177), "item 3 · unreadable: no ref"],
    [(it) => ((it.title = null), (it.words = 3)), "loom#1177 · unreadable: no title, words"],
  ];
  for (const [change, mark] of changes) {
    const items = structuredClone(RECORDED_ITEMS);
    change(items[2]);
    const m = withItems(items);
    const got = readRanges(m);
    assert.equal(got.ok, true, mark);
    assert.deepEqual(got.rows.map((r) => r.id), [65, 66, 67, 68], "every range is still a row");
    const row = got.rows.find((r) => r.id === 67);
    assert.equal(row.items.length, 3);
    assert.equal(row.items[0].text, "loom#1174 · Stand-in title A. · 作業中");
    assert.equal(row.items[1].text, "loom#1175 · Stand-in title B. · レビュー中");
    assert.equal(row.items[2].text, mark);
    assert.equal(row.items[2].unreadable, true);
    assert.equal(row.more, 0);
  }
});

test("an Issue that is not an object is a mark by its place in the list", () => {
  for (const bad of [null, "loom#1177", 1177, []]) {
    const items = structuredClone(RECORDED_ITEMS);
    items[2] = bad;
    const row = rowOf(withItems(items), 67);
    assert.equal(row.items[2].text, "item 3 · unreadable: no ref, title, words", JSON.stringify(bad));
    assert.equal(row.items[2].unreadable, true);
  }
});

test("an unreadable Issue past the shown ones is only counted in N more", () => {
  const items = Array.from({ length: RANGE_ITEMS_SHOWN }, (_, i) => ({ ...RECORDED_ITEMS[0], ref: `loom#${100 + i}` }));
  items.push({ ...RECORDED_ITEMS[2], words: null });
  const row = rowOf(withItems(items), 67);
  assert.equal(row.items.length, RANGE_ITEMS_SHOWN);
  assert.ok(row.items.every((it) => it.unreadable === false));
  assert.equal(row.moreWords, "1 more");
});

test("main.js draws a mark in the blocked colour", () => {
  const src = readFileSync(new URL("../makiba-screen/main.js", import.meta.url), "utf8");
  assert.match(src, /it\.unreadable \? t\.blocked : t\.foreground/);
});
