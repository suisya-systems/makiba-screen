// Tests of a range row's project and the Issues inside it (Issue #16), over
// the recorded answer of `makiba screen model` at interface 2 with ranges
// (tests/fixtures/model-interface-2-answers-ranges.json). Runs under
// `node --test` with no herdr-app.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { readAnswer } from "../makiba-screen/answer.js";
import { readRanges, RANGE_ITEMS_SHOWN } from "../makiba-screen/cards.js";

const here = dirname(fileURLToPath(import.meta.url));
const RECORDED = readFileSync(join(here, "fixtures", "model-interface-2-answers-ranges.json"), "utf8");
const fresh = () => {
  const a = readAnswer({ code: 0, stdout: RECORDED, stderr: "" });
  assert.equal(a.ok, true);
  return a.model;
};
const itemText = (it) => `${it.ref} · ${it.title} · ${it.words}`;

// What every row must show of its range, whatever the cap.
function assertRow(row, range) {
  assert.equal(row.project, range.project, `range ${range.id}: its project`);
  const total = range.items.length;
  const want = range.items.slice(0, Math.min(total, RANGE_ITEMS_SHOWN));
  assert.deepEqual(
    row.items.map((it) => it.text),
    want.map(itemText),
    `range ${range.id}: the first Issues in the model's order, as ref · title · words`,
  );
  for (const [k, it] of row.items.entries()) {
    assert.equal(it.ref, want[k].ref);
    assert.equal(it.title, want[k].title);
    assert.equal(it.words, want[k].words);
  }
  assert.equal(row.items.length + row.more, total, `range ${range.id}: shown and more add up`);
  assert.equal(row.moreWords, row.more > 0 ? `${row.more} more` : null, `range ${range.id}: "N more" only when some are left`);
}

test("the cap is a positive whole number", () => {
  assert.ok(Number.isInteger(RANGE_ITEMS_SHOWN) && RANGE_ITEMS_SHOWN >= 1);
});

test("each recorded range row names its project and its Issues", () => {
  const m = fresh();
  const got = readRanges(m);
  assert.equal(got.ok, true);
  assert.deepEqual(got.rows.map((r) => r.project), ["loom-screen", "loom", "loom", "loom-screen"]);
  for (const range of m.ranges) assertRow(got.rows.find((r) => r.id === range.id), range);
  const r67 = got.rows.find((r) => r.id === 67);
  assert.equal(r67.items[0].text, "loom#1160 · Stand-in title 85. · in review");
});

test("many Issues: the first few and N more; just the cap: no more", () => {
  const m = fresh();
  const base = m.ranges.find((r) => r.id === 68);
  const many = Array.from({ length: RANGE_ITEMS_SHOWN + 2 }, (_, i) => ({
    ...base.items[i % base.items.length],
    ref: `loom-screen#${100 + i}`,
    issue: 100 + i,
  }));
  base.items = many;
  let row = readRanges(m).rows.find((r) => r.id === 68);
  assert.equal(row.items.length, RANGE_ITEMS_SHOWN);
  assert.equal(row.more, 2);
  assert.equal(row.moreWords, "2 more");
  assertRow(row, base);

  base.items = many.slice(0, RANGE_ITEMS_SHOWN);
  row = readRanges(m).rows.find((r) => r.id === 68);
  assert.equal(row.items.length, RANGE_ITEMS_SHOWN);
  assert.equal(row.more, 0);
  assert.equal(row.moreWords, null);
});

test("English titles are shown as they are", () => {
  const m = fresh();
  const title = "Fix `screen model` *bold* <b>tag</b> — ümlaut 日本";
  m.ranges[0].items[0].title = title;
  const row = readRanges(m).rows[0];
  assert.equal(row.items[0].title, title);
  assert.equal(row.items[0].text, `${m.ranges[0].items[0].ref} · ${title} · ${m.ranges[0].items[0].words}`);
});

// Issue #106: the card draws its open tasks and the model's groups
// (rangeCardLines over the row's card), and no "N more".
test("main.js draws the project, the open tasks and the groups on the selected range's card", () => {
  const src = readFileSync(new URL("../makiba-screen/main.js", import.meta.url), "utf8");
  const bodyOf = (head) => {
    const start = src.indexOf(head);
    assert.ok(start >= 0, head);
    return src.slice(start, src.indexOf("\n  }\n", start));
  };
  const body = bodyOf("  renderRanges(ranges) {");
  assert.match(body, /r\.project/);
  assert.match(body, /this\.rangeCardLines\(r\.card\b/);
  assert.match(body, /\.text\b/);
  assert.doesNotMatch(body, /r\.moreWords/);
  const card = bodyOf("  rangeCardLines(card, entry) {");
  assert.match(card, /card\.active\b/);
  assert.match(card, /card\.groups\b/);
});
