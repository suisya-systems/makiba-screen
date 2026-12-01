// Tests of the range band (Issue #28): the selected range first, the other
// ranges' lines in the model's order, and the count of the rest. Read from
// the recorded `makiba screen model` answer
// tests/fixtures/model-interface-2-answers-ranges.json (others [65, 66, 67],
// others_more 0, range 68 selected). Runs under `node --test` with no
// herdr-app and no dependency.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import { MODEL_PARTS, readAnswer, summarize } from "../makiba-screen/answer.js";
import { readRanges } from "../makiba-screen/cards.js";
import { OTHERS_PARTS, readRangeBand } from "../makiba-screen/others.js";

const here = dirname(fileURLToPath(import.meta.url));
const RECORDED = readFileSync(join(here, "fixtures", "model-interface-2-answers-ranges.json"), "utf8");
const fresh = () => readAnswer({ code: 0, stdout: RECORDED, stderr: "" }).model;
const band = (m) => readRangeBand(m, readRanges(m));
const rangeOf = (m, id) => m.ranges.find((g) => g.id === id);

test("others and others_more are parts the frame reads and this module draws", () => {
  assert.deepEqual([...OTHERS_PARTS], ["others", "others_more"]);
  assert.ok(MODEL_PARTS.includes("others"));
  assert.ok(MODEL_PARTS.includes("others_more"));
  const part = summarize(fresh()).parts.find((p) => p.name === "others_more");
  assert.deepEqual(part, { name: "others_more", present: true });
});

test("the recorded model: the selected range first, then the others in the model's order", () => {
  const m = fresh();
  assert.deepEqual(m.others, [65, 66, 67]);
  assert.equal(m.others_more, 0);
  const b = band(m);
  assert.equal(b.ok, true);
  assert.deepEqual(b.selected.map((r) => r.id), [68]);
  const sel = b.selected[0];
  assert.equal(sel.project, "loom-screen");
  assert.equal(sel.items.length, rangeOf(m, 68).items.length);
  assert.deepEqual(b.selectedMarks, []);
  assert.deepEqual(b.partMarks, []);

  assert.deepEqual(b.others.map((o) => o.id), [65, 66, 67]);
  for (const o of b.others) {
    const g = rangeOf(m, o.id);
    assert.equal(o.mark, false);
    assert.equal(o.text, [g.heading, g.project, g.status_words, g.budget_words].join(" · "));
    assert.equal(o.change, g.status !== "ended");
  }
  assert.equal(b.others[0].text, "Approved work #65 · loom-screen · ended · 3 of 100 tasks started");
  assert.deepEqual(b.others.map((o) => o.change), [false, false, true]);
  assert.equal(typeof b.others[2].changeWords, "string");
  assert.ok(b.others[2].changeWords.length > 0);
  assert.match(b.runsMark, /not in the model: runs not closed/);
  assert.equal(b.more, null);
});

test("the change words of an other line are the model's", () => {
  const m = fresh();
  rangeOf(m, 67).change = { key: "range.change", words: "Stand-in change words" };
  const b = band(m);
  assert.equal(b.others.find((o) => o.id === 67).changeWords, "Stand-in change words");
});

test("others_more > 0 is counted with a visible mark, and an unknown id is a mark, never dropped", () => {
  const m = fresh();
  m.others = [67, 99];
  m.others_more = 2;
  const b = band(m);
  assert.deepEqual(b.others.map((o) => o.id), [67, 99]);
  assert.equal(b.others[0].mark, false);
  assert.equal(b.others[0].change, true);
  assert.equal(b.others[1].mark, true);
  assert.equal(b.others[1].change, false);
  assert.match(b.others[1].text, /99/);
  assert.match(b.others[1].text, /not in the model/);
  assert.equal(b.more.count, 2);
  assert.match(b.more.text, /2/);
  assert.match(b.more.text, /not in the model/);
  // 65 and 66 are neither selected nor in others: not drawn as rows.
  assert.deepEqual(b.selected.map((r) => r.id), [68]);
});

test("a range listed again (selected, or twice in others) is a mark with no second control", () => {
  const m = fresh();
  m.others = [68, 67, 67];
  const b = band(m);
  assert.deepEqual(b.others.map((o) => [o.id, o.mark, o.change]), [
    [68, true, false],
    [67, false, true],
    [67, true, false],
  ]);
  const controls = [...b.selected.filter((r) => r.change).map((r) => r.id), ...b.others.filter((o) => o.change).map((o) => o.id)];
  assert.deepEqual(controls, [68, 67]);
});

test("a range with no selected field is drawn in full with a mark, not dropped", () => {
  const m = fresh();
  delete rangeOf(m, 67).selected;
  const b = band(m);
  assert.deepEqual(b.selected.map((r) => r.id), [67, 68]);
  assert.equal(b.selectedMarks.length, 1);
  assert.match(b.selectedMarks[0], /67/);
  assert.match(b.selectedMarks[0], /not in the model: ranges\[\]\.selected/);
  const o67 = b.others.find((o) => o.id === 67);
  assert.equal(o67.mark, true);
  assert.equal(o67.change, false);
});

test("others or others_more absent from the model is a visible mark", () => {
  const m = fresh();
  delete m.others;
  delete m.others_more;
  const b = band(m);
  assert.equal(b.ok, true);
  assert.deepEqual(b.others, []);
  assert.ok(b.partMarks.includes("not in the model: others"));
  assert.ok(b.partMarks.includes("not in the model: others_more"));
});

test("unreadable ranges stay an error", () => {
  const m = fresh();
  delete m.ranges;
  const b = band(m);
  assert.equal(b.ok, false);
  assert.match(b.error, /ranges/);
});

test("main.js draws the band from others.js and no longer lists others as not drawn", () => {
  const src = readFileSync(new URL("../makiba-screen/main.js", import.meta.url), "utf8");
  assert.match(src, /import \{[^}]*\bOTHERS_PARTS\b[^}]*\breadRangeBand\b[^}]*\} from "\.\/others\.js"/);
  assert.match(src, /readRangeBand\(out\.answer\.model, this\.state\.cards\.ranges\)/);
  assert.match(src, /!OTHERS_PARTS\.includes\(p\.name\)/);
  assert.match(src, /this\.renderRanges\(s\.others\)/);
  const start = src.indexOf("  renderRanges(ranges) {");
  assert.ok(start >= 0);
  const body = src.slice(start, src.indexOf("\n  }\n", start));
  assert.match(body, /ranges\.selected\.map\(/);
  assert.match(body, /ranges\.others\.map\(/);
  assert.match(body, /change:\$\{o\.id\}/);
  assert.match(body, /ranges\.more/);
  assert.match(body, /ranges\.runsMark/);
  assert.doesNotMatch(body, /ranges\.rows\.map\(/);
});
