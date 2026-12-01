// A merge order entry whose words are null draws nothing (Issue #44: a
// field that is null draws nothing), over the recorded answer
// tests/fixtures/model-pull-requests-words-en.json; runs under node.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { readPullRequests } from "../makiba-screen/prs.js";

const here = dirname(fileURLToPath(import.meta.url));
const raw = readFileSync(join(here, "fixtures", "model-pull-requests-words-en.json"), "utf8");

test("a merge order entry with null words and landed words draws no line and no mark", () => {
  const m = JSON.parse(raw).model;
  const row = m.pull_requests[3];
  m.pull_requests[3] = { ...row, merge_order: [{ ...row.merge_order[0], words: null, landed_words: null }] };
  const r = readPullRequests(m).rows[3];
  assert.deepEqual(r.said, []);
  assert.deepEqual(r.marks, []);
});
