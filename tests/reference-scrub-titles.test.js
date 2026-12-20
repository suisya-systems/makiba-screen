// Issue #176 (diff review): a long title embedded in a kept word is replaced,
// not kept; a short title is still not searched inside the model's own words.
import { test } from "node:test";
import assert from "node:assert/strict";

import { scrub } from "../reference/makiba/scrub.js";

test("a title of several words inside a kept word is replaced", () => {
  const out = scrub({
    model: {
      answers: { entries: [{ title: "Fix the harbor gate" }], explain_words: { asked: "You Ask: {text}" } },
      ranges: [{ heading_words: "Range: Fix the harbor gate, 3 items" }],
    },
  });
  const text = JSON.stringify(out);
  assert.ok(!text.includes("harbor"), "no raw title word survives");
  assert.equal(out.model.answers.explain_words.asked, "You Ask: {text}");
});

test("a short title is not searched inside kept words", () => {
  const out = scrub({
    model: { answers: { entries: [{ title: "Ask" }], explain_words: { asked: "You Ask: {text}" } } },
  });
  assert.equal(out.model.answers.explain_words.asked, "You Ask: {text}");
});
