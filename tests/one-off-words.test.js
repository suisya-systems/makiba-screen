// The one-off tasks band's words, state, kind and history from the model
// (Issue #43, makiba#1192). The fixtures keep the one-off parts of a
// recorded `makiba screen model` answer of makiba 10705f3 (after 3e1262d),
// in en and ja. That recording has no one-off row, so the rows are built
// from the row's shape in makiba src/screen.rs one_off() at 10705f3, with
// the owner's words from Issue #43 and placeholder names.
// Runs under `node --test` with no herdr-app; oneoff-view.js imports
// herdr-app's modules, so it is checked from its text.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { readAnswer } from "../makiba-screen/answer.js";
import { TONE_COLORS, readOneOff } from "../makiba-screen/oneoff.js";

const here = dirname(fileURLToPath(import.meta.url));
const NOT_IN = "not in the model: ";

const WORDS = {
  en: { heading: "One-off tasks", none: "No one-off task", code: "code task", document: "document task", history: "Show its history" },
  ja: { heading: "単発の作業", none: "単発の作業はありません", code: "コードタスク", document: "文書タスク", history: "経過を見る" },
};

function recorded(lang) {
  const raw = readFileSync(join(here, "fixtures", `model-10705f3-one-off-${lang}.json`), "utf8");
  const a = readAnswer({ code: 0, stdout: raw, stderr: "" });
  assert.equal(a.ok, true, `the ${lang} fixture is a readable answer`);
  return a.model;
}

// Every string a read part holds, to look for marks in it.
function strings(v) {
  if (typeof v === "string") return [v];
  if (Array.isArray(v)) return v.flatMap(strings);
  if (v !== null && typeof v === "object") return Object.values(v).flatMap(strings);
  return [];
}

function row(lang, over) {
  const w = WORDS[lang];
  return {
    task_id: "loom-fix",
    project: "loom",
    title: "Placeholder title",
    ref: "example-org/loom#1",
    words: "placeholder words",
    age_s: 600,
    status: "in_use",
    state: "other",
    kind: "code",
    kind_words: w.code,
    history: { key: "act.history", words: w.history, line: null, confirm: null },
    ...over,
  };
}

const REPLACED = ["tab.one_off", "the words for no one-off task", "task.kind", "Show its history", "act.history", "the row's state"];

function assertNoReplacedMark(strs) {
  for (const s of strs) {
    if (!s.startsWith(NOT_IN)) continue;
    for (const r of REPLACED) assert.ok(!s.includes(r), `the mark "${s}" is replaced by the model's words`);
  }
}

for (const lang of ["en", "ja"]) {
  const w = WORDS[lang];

  test(`${lang}: the recorded answer's heading and empty-list words are the model's, with no mark`, () => {
    const got = readOneOff(recorded(lang));
    assert.equal(got.ok, true);
    assert.equal(got.count, 0);
    assert.equal(got.heading, `${w.heading} · 0`);
    assert.equal(got.empty, w.none);
    assert.ok(!strings(got).some((s) => s.startsWith(NOT_IN)), "no not-in-the-model mark is left");
  });

  test(`${lang}: each row shows the model's kind words and history label; its marks are gone`, () => {
    const model = recorded(lang);
    model.one_off = [
      row(lang, { state: "launch_failed", status: "failed" }),
      row(lang, { task_id: "loom-docs", state: "anomaly", kind: "document", kind_words: w.document }),
    ];
    const got = readOneOff(model);
    assert.equal(got.ok, true);
    assert.equal(got.heading, `${w.heading} · 2`);
    assert.equal(got.empty, null);
    assert.deepEqual(got.rows.map((r) => r.kind), [w.code, w.document]);
    assert.deepEqual(got.rows.map((r) => r.history), [w.history, w.history]);
    assert.deepEqual(got.rows.map((r) => r.marks), [[], []]);
    assertNoReplacedMark(strings(got));
  });
}

test("each row's tone follows its state: failed launch and anomaly blocked, needs you accent, other muted", () => {
  const states = ["launch_failed", "anomaly", "needs_you", "other"];
  const got = readOneOff({ one_off: states.map((state) => row("en", { state })) });
  assert.equal(got.ok, true);
  assert.deepEqual(got.rows.map((r) => TONE_COLORS[r.tone]), ["blocked", "blocked", "accent", "muted"]);
  for (const r of got.rows) assert.ok(!r.marks.some((m) => m.includes("the row's state")));
});

test("a state named like an Object.prototype member is not a known state", () => {
  const got = readOneOff({ one_off: [row("en", { state: "constructor" })] });
  assert.equal(got.ok, true);
  const [r] = got.rows;
  assert.equal(typeof TONE_COLORS[r.tone], "string", "the tone is one of the band's tones");
  assert.ok(r.marks.length > 0, "the unknown state is marked, not drawn as a known state");
});

test("a null kind_words or history draws nothing for it", () => {
  const got = readOneOff({ one_off: [row("en", { kind: "other", kind_words: null, history: null })] });
  assert.equal(got.ok, true);
  const [r] = got.rows;
  assert.equal(r.kind, null);
  assert.equal(r.history, null);
  assert.deepEqual(r.marks, []);
});

test("an older model keeps today's marks for what it does not send", () => {
  const old = row("en", {});
  delete old.state;
  delete old.kind;
  delete old.kind_words;
  delete old.history;
  const got = readOneOff({ one_off: [old] });
  assert.equal(got.ok, true);
  assert.ok(got.heading.startsWith(NOT_IN) && got.heading.includes("tab.one_off"));
  const [r] = got.rows;
  assert.equal(r.kind, null);
  assert.equal(r.history, null);
  assert.ok(r.marks.includes(`${NOT_IN}task.kind · Show its history`));
  assert.ok(r.marks.some((m) => m.startsWith(NOT_IN) && m.includes("the row's state")));
  const empty = readOneOff({ one_off: [] });
  assert.ok(empty.empty.startsWith(NOT_IN), "the empty list keeps its mark");
});

test("the view draws the kind words and the history label as text only, with no press", () => {
  const view = readFileSync(join(here, "..", "makiba-screen", "oneoff-view.js"), "utf8");
  assert.match(view, /\br\.kind\b/);
  assert.match(view, /\br\.history\b/);
  assert.doesNotMatch(view, /on_click|on_mouse_down|tab_index|track_focus/, "no control is added");
});
