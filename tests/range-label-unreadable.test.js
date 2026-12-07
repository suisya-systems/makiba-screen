// Issue #150: the label of an ended range with open tasks never hides words
// of the model that cannot be read: they are still marked by their reader.
import { test } from "node:test";
import assert from "node:assert/strict";
import { labelledModel } from "../makiba-screen/range-label.js";
import { readLine, readRow } from "../makiba-screen/structure.js";
import { readRanges } from "../makiba-screen/cards.js";

const range = () => ({
  id: 1,
  heading: "Range 1",
  project: "loom",
  status: "ended",
  status_words: "ended",
  open_runs: 1,
  items: [],
  row: { title: "Range 1", state: "ended", state_words: "ended" },
  line: { name: "Range 1", state: "ended", state_words: "ended" },
});
const label = (g) => labelledModel({ ranges: [g] }).ranges[0];

for (const bad of [undefined, null, "", 7]) {
  test(`state_words ${JSON.stringify(bad)} of a row or a line is still marked`, () => {
    for (const [k, read] of [["row", readRow], ["line", readLine]]) {
      const g = range();
      g[k].state_words = bad;
      assert.deepEqual(read(label(g), "r"), { ok: false, mark: `not readable: r.${k}.state_words` });
    }
  });

  test(`status_words ${JSON.stringify(bad)} is left as sent`, () => {
    const g = range();
    g.status_words = bad;
    const rows = (x) => readRanges({ ranges: [x] }).rows.map((r) => r.statusWords);
    assert.deepEqual(rows(label(g)), rows(g));
  });
}
