// Tests of the band row's "Ask the secretary to look" words (Issue #22):
// the button shows the words the model gives for the act.ask_look control
// (band.shown[].controls[].words), and its record name only when the model
// gives none. Over a recorded answer of `makiba screen model` at interface 2
// with a fault of the whole organization
// (tests/fixtures/model-interface-2-org-fault.json). Runs under
// `node --test` with no herdr-app.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { readAnswer } from "../makiba-screen/answer.js";
import { CARD_WORDS, bandLookWords, cardsView } from "../makiba-screen/cards.js";

const here = dirname(fileURLToPath(import.meta.url));
const ORG_FAULT = readFileSync(join(here, "fixtures", "model-interface-2-org-fault.json"), "utf8");

function recorded() {
  const a = readAnswer({ code: 0, stdout: ORG_FAULT, stderr: "" });
  assert.equal(a.ok, true);
  return a.model;
}

// The recorded model with its one shown band row changed by `change`.
function withRow(change) {
  const model = recorded();
  model.band.shown[0] = change(structuredClone(model.band.shown[0]));
  return model;
}

const RECORDED_WORDS = "Ask the secretary to look";

test("the recorded band row's act.ask_look control gives the button its words", () => {
  const model = recorded();
  assert.equal(model.band.shown[0].controls[0].key, "act.ask_look");
  assert.equal(model.band.shown[0].controls[0].words, RECORDED_WORDS);
  assert.deepEqual(bandLookWords(model), [RECORDED_WORDS]);
  assert.deepEqual(cardsView(model).lookWords, [RECORDED_WORDS]);
});

test("a row with a task id draws the button, with the model's words", () => {
  const model = withRow((row) => ({ ...row, task_id: "r78-22" }));
  const view = cardsView(model);
  assert.equal(typeof view.asks[0], "string", "the row gets the button");
  assert.equal(view.lookWords[0], RECORDED_WORDS);
  assert.notEqual(view.lookWords[0], CARD_WORDS.askLook);
});

test("with no words from the model, the button falls back to its record name", () => {
  const cases = [
    (c) => {
      const { words, ...rest } = c;
      return rest;
    },
    (c) => ({ ...c, words: null }),
    (c) => ({ ...c, words: "" }),
    (c) => ({ ...c, words: 7 }),
  ];
  for (const change of cases) {
    const model = withRow((row) => ({ ...row, task_id: "r78-22", controls: [change(row.controls[0])] }));
    const view = cardsView(model);
    assert.equal(typeof view.asks[0], "string", "the button is still drawn");
    assert.deepEqual(view.lookWords, [CARD_WORDS.askLook]);
    assert.equal(CARD_WORDS.askLook, "act.ask_look");
  }
});

test("an unreadable control entry does not hide the words of a readable one", () => {
  const model = withRow((row) => ({
    ...row,
    task_id: "r78-22",
    controls: [null, 3, { key: "answer.discuss", words: "Discuss it first" }, row.controls[0]],
  }));
  const view = cardsView(model);
  assert.equal(typeof view.asks[0], "string");
  assert.deepEqual(view.lookWords, [RECORDED_WORDS]);
});

test("the band button in main.js is drawn with the model's words, not the record name", () => {
  const main = readFileSync(join(here, "..", "makiba-screen", "main.js"), "utf8");
  assert.ok(!main.includes("CARD_WORDS.askLook"), "main.js no longer labels the button with the record name");
  assert.match(main, /this\.control\(`ask:\$\{i\}`, lookWords\[i\], false\)/);
  assert.match(main, /renderBand\(view\.band, s\.cards\.asks, s\.cards\.lookWords\)/);
});
