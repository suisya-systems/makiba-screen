// Issue #143: the first line of a hand-merge card says to merge by hand, in
// the model's language; the line that says what follows keeps its words.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { readHandMerges } from "../makiba-screen/hand-merges.js";

const WORDS = {
  en: { ask: "Please merge by hand on GitHub", next: "Once merged, work goes on by itself." },
  ja: { ask: "GitHub で手動マージしてください", next: "マージすれば自動で次に進みます" },
};

for (const [lang, { ask, next }] of Object.entries(WORDS)) {
  test(`${lang}: the first line says to merge by hand`, () => {
    const { model } = JSON.parse(readFileSync(new URL(`./fixtures/model-interface-2-rows-${lang}.json`, import.meta.url), "utf8"));
    const entry = { repo: "example-org/loom", pr: 1205, title: "Title 3" };
    const read = readHandMerges({ ...model, hand_merges: [entry, { ...entry, title: null }, 3] });
    assert.equal(read.ok, true);
    assert.deepEqual(read.cards.map((c) => [c.title, c.next]), [
      [`${ask}: example-org/loom#1205 Title 3`, next],
      [`${ask}: example-org/loom#1205`, next],
      [ask, next],
    ]);
  });
}
