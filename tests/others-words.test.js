// Issue #47: the other ranges band draws its fold line (others_words.more)
// and each range's open-tasks line (ranges[].open_runs_words) from the
// model's words, in place of the marks "not in the model: words for "and N
// more ranges"" and "not in the model: runs not closed". Read from a
// recorded `makiba screen model` answer of makiba 10705f3 (at or after
// 3e1262d), cut to the band's fields with placeholder projects:
// tests/fixtures/model-10705f3-others-en.json and -ja.json. Runs under
// `node --test` with no herdr-app and no dependency.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import { readAnswer } from "../makiba-screen/answer.js";
import { readRanges } from "../makiba-screen/cards.js";
import { readRangeBand } from "../makiba-screen/others.js";

const here = dirname(fileURLToPath(import.meta.url));
const RECORDED = {
  en: readFileSync(join(here, "fixtures", "model-10705f3-others-en.json"), "utf8"),
  ja: readFileSync(join(here, "fixtures", "model-10705f3-others-ja.json"), "utf8"),
};
// The fold words of makiba's table (list.more), as Issue #47 gives them.
const MORE = { en: (n) => `${n} more`, ja: (n) => `ほか ${n} 件` };

const fresh = (lang) => readAnswer({ code: 0, stdout: RECORDED[lang], stderr: "" }).model;
const band = (m) => readRangeBand(m, readRanges(m));
const rangeOf = (m, id) => m.ranges.find((g) => g.id === id);
const MARKS = /not in the model|unreadable/;

// Every text the band draws, in one list.
function drawn(b) {
  return [
    ...b.partMarks,
    ...b.selectedMarks,
    ...b.selected.flatMap((r) => [r.text, ...(r.open ? [r.open.text] : [])]),
    ...b.others.flatMap((o) => [o.text, ...(o.open ? [o.open.text] : [])]),
    ...(b.runsMark !== null ? [b.runsMark] : []),
    ...(b.more !== null ? [b.more.text] : []),
  ];
}

for (const lang of ["en", "ja"]) {
  test(`${lang}: the recorded band draws the model's open-tasks words and no mark`, () => {
    const m = fresh(lang);
    assert.deepEqual(m.others, [80, 82, 84]);
    assert.equal(m.others_more, 0);
    assert.equal(m.others_words.more, null);
    const b = band(m);
    assert.equal(b.ok, true);
    assert.deepEqual(b.selected.map((r) => r.id), [83]);
    // The selected range's open-tasks line is the model's words.
    assert.equal(typeof rangeOf(m, 83).open_runs_words, "string");
    assert.deepEqual(b.selected[0].open, { text: rangeOf(m, 83).open_runs_words, mark: false });
    // The others have no task open: null draws nothing.
    assert.deepEqual(b.others.map((o) => [o.id, o.open]), [
      [80, null],
      [82, null],
      [84, null],
    ]);
    assert.equal(b.runsMark, null);
    assert.equal(b.more, null);
    for (const t of drawn(b)) assert.doesNotMatch(t, MARKS);
  });

  test(`${lang}: an other range with tasks open draws the model's words under its line`, () => {
    const m = fresh(lang);
    rangeOf(m, 83).selected = false;
    rangeOf(m, 84).selected = true;
    m.others = [80, 82, 83];
    const b = band(m);
    assert.deepEqual(b.selected.map((r) => r.id), [84]);
    const o83 = b.others.find((o) => o.id === 83);
    assert.equal(o83.mark, false);
    assert.deepEqual(o83.open, { text: rangeOf(m, 83).open_runs_words, mark: false });
    assert.equal(b.runsMark, null);
    for (const t of drawn(b)) assert.doesNotMatch(t, MARKS);
  });

  test(`${lang}: the fold line is the model's others_words.more`, () => {
    const m = fresh(lang);
    m.others = [80, 82];
    m.others_more = 1;
    m.others_words.more = MORE[lang](1);
    const b = band(m);
    assert.deepEqual(b.more, { count: 1, text: MORE[lang](1) });
    assert.deepEqual(b.partMarks, []);
    for (const t of drawn(b)) assert.doesNotMatch(t, MARKS);
  });

  test(`${lang}: a field absent from a present answer keeps a visible mark`, () => {
    const m = fresh(lang);
    m.others = [80, 82];
    m.others_more = 1;
    delete m.others_words.more;
    assert.match(band(m).more.text, /not in the model: others_words\.more/);
    const m2 = fresh(lang);
    delete rangeOf(m2, 82).open_runs_words;
    assert.match(band(m2).runsMark ?? "", /not in the model: runs not closed/);
  });

  test(`${lang}: an older makiba with no others_words keeps today's fold mark`, () => {
    const m = fresh(lang);
    m.others = [80, 82];
    m.others_more = 1;
    delete m.others_words;
    const b = band(m);
    assert.equal(b.more.text, 'others_more: 1 · not in the model: words for "and N more ranges"');
  });
}

test("main.js draws each range's open-tasks line from the band", () => {
  const src = readFileSync(new URL("../makiba-screen/main.js", import.meta.url), "utf8");
  assert.match(src, /\bo\.open\.text\b/);
  assert.match(src, /\br\.open\.text\b/);
});
