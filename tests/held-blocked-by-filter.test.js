// Issue #265: under a project filter the held rows (ready.held) go with the
// ranges whose cards draw them. When the ranges are shown unfiltered (a
// range the filter cannot read cleanly), the held rows are too, so a drawn
// range of another project keeps its items' blocker lines; when the ranges
// are filtered, the held rows are filtered by the same project. Over the
// fixture cut for tests/held-blocked-by.test.js. Runs under `node --test`
// with no herdr-app.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { shownParts } from "../makiba-screen/project-filter.js";

const recorded = () => JSON.parse(readFileSync(new URL("./fixtures/model-held-blocked-by-fc6c8ff-en.json", import.meta.url), "utf8"));

test("ranges shown unfiltered keep their held rows' lines under another project's filter", () => {
  const d = recorded();
  delete d.model.ranges[0].status_words;
  const p = shownParts(d.model, { slug: "loom-2", iface: 3 });
  assert.ok(p.unfiltered.includes("ranges"), "the ranges are shown unfiltered");
  const card = p.cards.ranges.rows[0].card;
  assert.deepEqual(card.active.map((a) => a.blockers), [[{ text: "Blocking Issues: none", unreadable: false }]]);
  assert.deepEqual(card.held, [], "no held row is left without its item");
  assert.deepEqual(p.cards.ranges.held, []);
});

test("filtered ranges take the held rows of their project only", () => {
  const d = recorded();
  const other = shownParts(d.model, { slug: "loom-2", iface: 3 });
  assert.deepEqual(other.cards.ranges.rows, []);
  assert.deepEqual(other.cards.ranges.held, [], "no held row of loom is marked under loom-2");
  const own = shownParts(d.model, { slug: "loom", iface: 3 });
  assert.equal(own.cards.ranges.rows[0].card.active[0].blockers.length, 1);
});
