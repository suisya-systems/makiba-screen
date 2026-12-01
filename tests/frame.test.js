// Tests of the organization band and the secretary's line at screen
// interface 2 (Issue #2). Runs under `node --test` with no herdr-app.
//
// The fixture is real output of makiba's screen model (--lang en): one
// task-less organization fault (binary_replaced) and the secretary's
// terminal blocked, that is state waiting_input.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import { readAnswer } from "../makiba-screen/answer.js";
import { readBand, readSecretaryLine, frameView } from "../makiba-screen/frame.js";

const here = dirname(fileURLToPath(import.meta.url));
const raw = readFileSync(join(here, "fixtures", "model-interface-2-org-fault.json"), "utf8");
const fresh = () => JSON.parse(raw);
const answerOf = (value) => readAnswer({ code: 0, stdout: JSON.stringify(value), stderr: "" });

const FAULT = "runs a copy other than the one installed";
const NOBODY = "No sign that anyone is on it";
const WAITING = "The secretary is waiting for your input";

test("an interface 2 answer with an organization fault draws the band", () => {
  const view = frameView(readAnswer({ code: 0, stdout: raw, stderr: "" }));
  assert.equal(view.error, undefined);
  const band = view.band;
  assert.equal(band.ok, true);
  assert.equal(band.hidden, false);
  assert.equal(band.heading, "Whole organization");
  assert.equal(band.rows.length, 1);
  const row = band.rows[0];
  assert.equal(row.kind, "binary_replaced");
  assert.equal(row.words, FAULT);
  assert.deepEqual(row.whoWords, [NOBODY]);
  assert.equal(row.unattended, true);
  assert.equal(row.ageS, 1800);
  assert.match(row.text, new RegExp(`^${FAULT} · ${NOBODY} · 30 min$`));
  assert.equal(band.more, 0);
  assert.equal(band.moreWords, null);
});

test("an interface 2 answer with a blocked secretary draws the secretary's line", () => {
  const view = frameView(readAnswer({ code: 0, stdout: raw, stderr: "" }));
  const line = view.secretary;
  assert.equal(line.ok, true);
  assert.equal(line.state, "waiting_input");
  assert.equal(line.attention, true);
  assert.equal(line.stateWords, WAITING);
  assert.equal(line.where, "terminal secretary");
  assert.equal(line.withSecretary, null);
  assert.equal(line.text, `Secretary: ${WAITING} · terminal secretary`);
});

test("the band and the secretary's part are drawn, the others stay placeholders", () => {
  const view = frameView(readAnswer({ code: 0, stdout: raw, stderr: "" }));
  const drawn = view.parts.filter((p) => p.drawn).map((p) => p.name).sort();
  assert.deepEqual(drawn, ["band", "conv"]);
  assert.equal(view.top.ok, true);
});

test("the same content at interface 1 is an error: no band, no secretary's line", () => {
  const value = fresh();
  value.interface = 1;
  const view = frameView(answerOf(value));
  assert.match(view.error, /interface 1/);
  assert.equal(view.band, undefined);
  assert.equal(view.secretary, undefined);
});

test("with no fault of the whole organization there is no band", () => {
  const value = fresh();
  value.model.band.rows = [];
  value.model.band.shown = [];
  const band = readBand(value.model);
  assert.deepEqual(band, { ok: true, hidden: true });
});

test("a missing or malformed band is an error, never no fault", () => {
  for (const bad of [undefined, null, [], {}, { rows: [], shown: [] }]) {
    const value = fresh();
    if (bad === undefined) delete value.model.band;
    else value.model.band = bad;
    const band = readBand(value.model);
    assert.equal(band.ok, false, JSON.stringify(bad));
    assert.equal(typeof band.error, "string");
  }
  const value = fresh();
  value.model.band.shown = [];
  assert.equal(readBand(value.model).ok, false, "rows but nothing shown");
  const words = fresh();
  words.model.band.shown[0].words = null;
  assert.equal(readBand(words.model).ok, false, "a row without words");
});

test("only the shown rows are drawn, the rest as and N more, each fault once", () => {
  const value = fresh();
  const one = value.model.band.rows[0];
  const second = { ...one, kind: "scan_failed", words: "a scan failed", unattended: false, who: "looking", who_words: ["The secretary is looking"] };
  const third = { ...one, kind: "launch_failed", words: "a launch failed" };
  value.model.band.rows = [one, second, third];
  value.model.band.shown = [one, second];
  value.model.band.more = 1;
  value.model.band.more_unattended = 1;
  const band = frameView(answerOf(value)).band;
  assert.deepEqual(band.rows.map((r) => r.words), [FAULT, "a scan failed"]);
  assert.equal(band.moreWords, "and 1 more, 1 unattended");
  const texts = [band.heading, ...band.rows.map((r) => r.text), band.moreWords].join("\n");
  assert.equal(texts.split(FAULT).length - 1, 1);
  assert.ok(!texts.includes("a launch failed"));
});

test("an unknown secretary state is an error, never ordinary", () => {
  for (const state of ["blocked", "idle", "", null, undefined]) {
    const value = fresh();
    value.model.conv.state = state;
    const line = readSecretaryLine(value.model);
    assert.equal(line.ok, false, String(state));
    assert.match(line.error, /secretary/);
  }
  const value = fresh();
  delete value.model.conv;
  assert.equal(readSecretaryLine(value.model).ok, false);
});

test("no secretary shows its words and nothing for the missing terminal", () => {
  const value = fresh();
  Object.assign(value.model.conv, {
    state: "no_secretary",
    key: "conv.no_secretary",
    name: null,
    term_state: null,
    since: null,
    age_s: null,
  });
  value.model.conv.words.state = "No terminal of the secretary is recorded";
  value.model.conv.words.where = null;
  const line = readSecretaryLine(value.model);
  assert.equal(line.ok, true);
  assert.equal(line.attention, true);
  assert.equal(line.text, "Secretary: No terminal of the secretary is recorded");
});

test("an ordinary secretary is quiet, and open questions are shown", () => {
  const value = fresh();
  Object.assign(value.model.conv, { state: "ordinary", key: "term.idle", term_state: "idle", with_secretary: 2 });
  value.model.conv.words.state = "idle";
  value.model.conv.words.with_secretary = "2 questions with the secretary";
  const line = readSecretaryLine(value.model);
  assert.equal(line.attention, false);
  assert.equal(line.text, "Secretary: idle · terminal secretary · 2 questions with the secretary");
});

test("the model's words are drawn as given, in Japanese too", () => {
  const ja = {
    fault: "インストール済みとは別のバージョンで動いている",
    nobody: "対応している形跡なし",
    waiting: "入力待ち",
  };
  const value = fresh();
  for (const row of [value.model.band.rows[0], value.model.band.shown[0]]) {
    row.words = ja.fault;
    row.who_words = [ja.nobody];
  }
  value.model.conv.words.state = ja.waiting;
  const view = frameView(answerOf(value));
  assert.equal(view.band.rows[0].words, ja.fault);
  assert.deepEqual(view.band.rows[0].whoWords, [ja.nobody]);
  assert.equal(view.secretary.stateWords, ja.waiting);
  assert.ok(view.secretary.text.includes(ja.waiting));
});

test("the band's controls are not drawn", () => {
  const view = frameView(readAnswer({ code: 0, stdout: raw, stderr: "" }));
  const all = JSON.stringify(view.band);
  assert.ok(!all.includes("makiba send"));
  assert.ok(!all.includes("Ask the secretary to look"));
});
