// The one-off tasks part (Issue #29): the runs outside any range, in the
// model's order. Every recorded answer has `one_off: []`, so the rows are
// built from the shape Issue #29 gives (makiba src/screen.rs one_off()).
// Runs under `node --test` with no herdr-app; main.js and oneoff-view.js
// import herdr-app's modules, so their wiring is checked from their text.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { readAnswer } from "../makiba-screen/answer.js";
import { ONE_OFF_PARTS, TONE_COLORS, readOneOff } from "../makiba-screen/oneoff.js";

const here = dirname(fileURLToPath(import.meta.url));
const NOT_IN = "not in the model: ";

// A failed launch: status "failed", the model's words for it.
const failedRow = () => ({
  task_id: "site-search",
  project: "harbor-site",
  title: "Search the site's pages",
  ref: "harbor-site#31",
  words: "did not start",
  age_s: 600,
  status: "failed",
});

// An anomaly: the anomaly's words; the run keeps its own status.
const anomalyRow = () => ({
  task_id: "docs-sweep",
  project: "harbor-docs",
  title: "Sweep the docs",
  ref: "harbor-docs#7",
  words: "worker silent for 40 min",
  age_s: 2400,
  status: "in_use",
});

// No title, no Issue, a state with no time of its own.
const bareRow = () => ({
  task_id: "one-shot",
  project: "harbor-site",
  title: null,
  ref: null,
  words: "working",
  age_s: null,
  status: "in_use",
});

test("a failed launch: ref · title · task_id, the model's words in the blocked colour, the age", () => {
  const got = readOneOff({ one_off: [failedRow()] });
  assert.equal(got.ok, true);
  const [r] = got.rows;
  assert.equal(r.text, "harbor-site#31 · Search the site's pages · site-search");
  assert.equal(r.words, "did not start");
  assert.equal(r.age, "10 min");
  assert.equal(r.tone, "blocked");
  assert.equal(TONE_COLORS[r.tone], "blocked");
  assert.ok(
    r.marks.some((m) => m.startsWith(NOT_IN) && m.includes("task.kind") && m.includes("Show its history")),
    "the kind and the history control the model does not send are marked, not dropped",
  );
});

test("an anomaly row: its words as the model gives them, with the age; never dropped", () => {
  const got = readOneOff({ one_off: [anomalyRow()] });
  assert.equal(got.ok, true);
  const [r] = got.rows;
  assert.equal(r.text, "harbor-docs#7 · Sweep the docs · docs-sweep");
  assert.equal(r.words, "worker silent for 40 min");
  assert.equal(r.age, "40 min");
  assert.ok(r.marks.every((m) => m.startsWith(NOT_IN)), "every mark says what the model does not send");
});

test("a null title is a visible mark, a null ref is left out, a null age shows no age", () => {
  const got = readOneOff({ one_off: [bareRow()] });
  assert.equal(got.ok, true);
  const [r] = got.rows;
  assert.equal(r.text, `${NOT_IN}title · one-shot`);
  assert.ok(!r.text.split(" · ").some((p) => p.trim() === ""), "no empty piece");
  assert.equal(r.words, "working");
  assert.equal(r.age, null);
});

test("the rows keep the model's order; the heading has the count and marks the missing heading words", () => {
  const got = readOneOff({ one_off: [failedRow(), anomalyRow(), bareRow()] });
  assert.equal(got.ok, true);
  assert.deepEqual(
    got.rows.map((r) => r.text.split(" · ").at(-1)),
    ["site-search", "docs-sweep", "one-shot"],
  );
  assert.equal(got.count, 3);
  assert.equal(got.empty, null);
  assert.ok(got.heading.includes("3"), "the heading carries the count");
  assert.ok(got.heading.startsWith(NOT_IN) && got.heading.includes("tab.one_off"), "the heading words are marked");
});

test("the empty list of a recorded answer is said, not left blank", () => {
  const raw = readFileSync(join(here, "fixtures", "model-interface-2-answers-ranges.json"), "utf8");
  const a = readAnswer({ code: 0, stdout: raw, stderr: "" });
  assert.equal(a.ok, true, "the fixture is a readable answer");
  assert.deepEqual(a.model.one_off, []);
  const got = readOneOff(a.model);
  assert.equal(got.ok, true);
  assert.equal(got.count, 0);
  assert.deepEqual(got.rows, []);
  assert.equal(typeof got.empty, "string");
  assert.ok(got.empty.startsWith(NOT_IN), "the empty list is a visible mark");
  assert.ok(got.heading.includes("0"));
});

test("one_off leaves the placeholder list: main.js reads, registers and draws it after ready", () => {
  assert.deepEqual([...ONE_OFF_PARTS], ["one_off"]);
  const main = readFileSync(join(here, "..", "makiba-screen", "main.js"), "utf8");
  assert.match(main, /import \{[^}]*\bONE_OFF_PARTS\b[^}]*\breadOneOff\b[^}]*\} from "\.\/oneoff\.js";/);
  assert.match(main, /import \{ renderOneOff \} from "\.\/oneoff-view\.js";/);
  assert.match(main, /oneOff: readOneOff\(out\.answer\.model\)/);
  assert.match(main, /\.filter\(\(p\) => [^\n]*!ONE_OFF_PARTS\.includes\(p\.name\)/);
  assert.match(main, /\.child\(this\.renderReady\(s\.ready\)\)\s*\n\s*\.child\(renderOneOff\(s\.oneOff\)\)/);
  const view = readFileSync(join(here, "..", "makiba-screen", "oneoff-view.js"), "utf8");
  assert.match(view, /TONE_COLORS\[r\.tone\]/, "the words' colour is the tone's theme colour");
  assert.match(view, /justify_between\(\)/, "the age sits at the right of the words");
});
