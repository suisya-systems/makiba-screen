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
  d.model.ready.held[0].blocked_by = [{ repo: "example-org/loom", issue: 7, open: true, alone: true }];
  const p = shownParts(d.model, { slug: "loom-2", iface: 3 });
  assert.ok(p.unfiltered.includes("ranges"), "the ranges are shown unfiltered");
  const card = p.cards.ranges.rows[0].card;
  assert.deepEqual(card.active.map((a) => a.blockers), [[{ text: "Waits for example-org/loom#7 · open · only this holds it", unreadable: false }]]);
  assert.deepEqual(card.held, [], "no held row is left without its item");
  assert.deepEqual(p.cards.ranges.held, []);
});

test("a held row the cards mark keeps the ranges unfiltered, so the filter hides no mark", () => {
  const d = recorded();
  d.model.ready.held[1].blocked_by = "bad";
  const p = shownParts(d.model, { slug: "loom-2", iface: 3 });
  assert.ok(p.unfiltered.includes("ranges"), "the ranges are shown unfiltered");
  const lines = p.cards.ranges.rows[0].card.groups.flatMap((g) => g.items).flatMap((i) => i.blockers ?? []);
  assert.ok(lines.some((b) => b.unreadable && b.text === 'blocked_by · unreadable: "bad"'), "the mark is drawn");
  // A held row of no range in the model is a mark of its own.
  const e = recorded();
  e.model.ready.held[0].range_id = 999;
  const q = shownParts(e.model, { slug: "loom-2", iface: 3 });
  assert.ok(q.unfiltered.includes("ranges"));
  assert.equal(q.cards.ranges.held.length, 1);
});

test("filtered ranges take the held rows of their project only", () => {
  const d = recorded();
  const other = shownParts(d.model, { slug: "loom-2", iface: 3 });
  assert.deepEqual(other.cards.ranges.rows, []);
  assert.deepEqual(other.cards.ranges.held, [], "no held row of loom is marked under loom-2");
  const own = shownParts(d.model, { slug: "loom", iface: 3 });
  assert.deepEqual(own.cards.ranges.rows[0].card.active[0].blockers, [], "its held row is taken; an empty list draws no line");
});
