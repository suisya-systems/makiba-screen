// Tests of Issue #42's count check: a fold word of failures.words that
// disagrees with its count (null while rows are folded, text while none are)
// is drawn as an unreadable mark, so no folded row goes unsaid and no fold
// line is drawn for nothing. A word that is not text is unreadable too.
// Over the failures part of the recorded answer (en), with placeholder rows.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { readAnswer } from "../makiba-screen/answer.js";
import { readFailures } from "../makiba-screen/failures.js";

const here = dirname(fileURLToPath(import.meta.url));

function model(more, moreUnattended, words) {
  const text = readFileSync(join(here, "fixtures", "model-failures-words-en.json"), "utf8");
  const a = readAnswer({ code: 0, stdout: text, stderr: "" });
  assert.equal(a.ok, true);
  const m = a.model;
  const row = (n, unattended) => ({ project: "loom", ref: `loom#${n}`, title: `T${n}`, words: "w", who_words: [], age_s: 1, unattended, controls: [] });
  const rows = [row(1, false)];
  for (let i = 0; i < more; i++) rows.push(row(i + 2, i < moreUnattended));
  m.failures.rows = rows;
  m.failures.shown = rows.slice(0, 1);
  m.failures.more = more;
  m.failures.more_unattended = moreUnattended;
  Object.assign(m.failures.words, words);
  return m;
}

const fold = (m) => {
  const f = readFailures(m, () => null);
  assert.equal(f.ok, true);
  return f.fold;
};

test("null more while rows are folded is an unreadable mark", () => {
  assert.deepEqual(fold(model(2, 0, { more: null })), [{ text: "unreadable: failures.words.more", tone: "blocked" }]);
});

test("more text while nothing is folded is an unreadable mark", () => {
  assert.deepEqual(fold(model(0, 0, { more: "2 more" })), [{ text: "unreadable: failures.words.more", tone: "blocked" }]);
});

test("null more_stuck while folded rows are stuck is an unreadable mark", () => {
  assert.deepEqual(fold(model(2, 1, { more: "2 more", more_stuck: null })), [
    { text: "2 more", tone: "muted" },
    { text: "unreadable: failures.words.more_stuck", tone: "blocked" },
  ]);
});

test("more_stuck text while no folded row is stuck is an unreadable mark", () => {
  assert.deepEqual(fold(model(2, 0, { more: "2 more", more_stuck: "1 stuck (loom)" })), [
    { text: "2 more", tone: "muted" },
    { text: "unreadable: failures.words.more_stuck", tone: "blocked" },
  ]);
});

test("an empty word is not text and is an unreadable mark", () => {
  assert.deepEqual(fold(model(1, 0, { more: "" })), [{ text: "unreadable: failures.words.more", tone: "blocked" }]);
});

test("an absent fold word is marked even when its count is 0", () => {
  const m = model(0, 0, {});
  delete m.failures.words.more;
  delete m.failures.words.more_stuck;
  assert.deepEqual(fold(m), [
    { text: "not in the model: failures.words.more", tone: "blocked" },
    { text: "not in the model: failures.words.more_stuck", tone: "blocked" },
  ]);
});

test("words that agree with the counts draw as sent", () => {
  assert.deepEqual(fold(model(2, 1, { more: "2 more", more_stuck: "1 stuck (loom)" })), [
    { text: "2 more", tone: "muted" },
    { text: "1 stuck (loom)", tone: "blocked" },
  ]);
  assert.deepEqual(fold(model(0, 0, {})), []);
});
