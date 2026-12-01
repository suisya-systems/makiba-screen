// Issue #47, diff review round 1: the selected range's open-tasks line.
// A makiba that sends others_words sends open_runs_words on every range, so
// a selected range without it is marked rather than drawn as if no task
// were open; an older makiba (no others_words) draws nothing there, as
// before. Over the en recording cut for the range band.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import { readAnswer } from "../makiba-screen/answer.js";
import { readRanges } from "../makiba-screen/cards.js";
import { readRangeBand } from "../makiba-screen/others.js";

const here = dirname(fileURLToPath(import.meta.url));
const RECORDED = readFileSync(join(here, "fixtures", "model-10705f3-others-en.json"), "utf8");
const fresh = () => readAnswer({ code: 0, stdout: RECORDED, stderr: "" }).model;
const band = (m) => readRangeBand(m, readRanges(m));
const rangeOf = (m, id) => m.ranges.find((g) => g.id === id);

test("a selected range without open_runs_words is marked when the model sends others_words", () => {
  const m = fresh();
  delete rangeOf(m, 83).open_runs_words;
  const sel = band(m).selected.find((r) => r.id === 83);
  assert.equal(sel.open.mark, true);
  assert.match(sel.open.text, /83/);
  assert.match(sel.open.text, /not in the model: open_runs_words/);
});

test("a selected range with unreadable open_runs_words is marked", () => {
  const m = fresh();
  rangeOf(m, 83).open_runs_words = 2;
  const sel = band(m).selected.find((r) => r.id === 83);
  assert.equal(sel.open.mark, true);
  assert.match(sel.open.text, /unreadable/);
});

test("an older makiba (no others_words, no open_runs_words) draws nothing under the selected range", () => {
  const m = fresh();
  delete m.others_words;
  for (const g of m.ranges) delete g.open_runs_words;
  const sel = band(m).selected.find((r) => r.id === 83);
  assert.equal(sel.open, null);
});
