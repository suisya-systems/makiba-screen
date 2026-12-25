// Issue #274: a recording of the screen model holds no cost. model.usage is
// numbers and words with numbers in them, so the scrub leaves it out whole.
// Made-up numbers only.
import { test } from "node:test";
import assert from "node:assert/strict";

import { scrub } from "../reference/makiba/scrub.js";

const sum = { cost: 98765.43, cost_words: "98765.43 at API prices", cost_priced: 98765.43, cost_priced_words: null, price_basis_words: "at API prices, not what was paid" };

test("the scrub leaves model.usage out and keeps the rest", () => {
  const raw = {
    interface: 3,
    model: {
      projects_words: { heading: "All repositories" },
      usage: { period: null, days: [{ day: "2031-03-01", calls: 7, ...sum, parts: [] }], tasks: [{ task_id: "made-up", ...sum }], total: sum },
    },
  };
  let out;
  assert.doesNotThrow(() => (out = scrub(raw)));
  assert.deepEqual(out, { interface: 3, model: { projects_words: { heading: "All repositories" } } });
});

test("a key named usage elsewhere still needs a decision", () => {
  assert.throws(() => scrub({ model: { top: { usage: "free text" } } }), /a string under a key scrub\.js does not know/);
});
