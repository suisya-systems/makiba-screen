// Issue #26: the top line is drawn from model.top.words (organization,
// needs you, failed with unattended, running), never as raw key: value lines.
// The shapes are the recorded model.top of model-interface-2-org-fault.json
// and model-interface-2-answers-ranges.json; the cases no recording has
// (running false, a missing word) are copies of a recorded top with one
// field changed.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import { readAnswer, summarize } from "../makiba-screen/answer.js";
import { frameView } from "../makiba-screen/frame.js";
import { readTop, toneColor } from "../makiba-screen/top.js";

const here = dirname(fileURLToPath(import.meta.url));
const raw = (name) => readFileSync(join(here, "fixtures", name), "utf8");
const model = (name) => JSON.parse(raw(name)).model;
const texts = (top) => top.segments.map((s) => s.text);
const tones = (top) => top.segments.map((s) => s.tone);

test("the org-fault top is one line of the model's words, failed and unattended in the blocked tone", () => {
  const top = readTop(model("model-interface-2-org-fault.json"));
  assert.equal(top.ok, true);
  assert.deepEqual(texts(top), ["makiba", "Needs you 0", "Failed 1", "unattended 1", "Running · updated 3 s ago"]);
  assert.deepEqual(tones(top), ["plain", "muted", "blocked", "blocked", "muted"]);
  assert.ok(top.segments.every((s) => s.mark === false));
  for (const t of texts(top)) {
    assert.ok(!t.includes("{"), `no raw JSON: ${t}`);
    assert.ok(!t.includes("failed_in") && !t.includes("needs_you_in"), `totals only: ${t}`);
  }
});

test("the answers-ranges top: needs you in the waiting tone, no unattended words", () => {
  const top = readTop(model("model-interface-2-answers-ranges.json"));
  assert.equal(top.ok, true);
  assert.deepEqual(texts(top), ["example", "Needs you 1", "Failed 0", "Running · updated 6 s ago"]);
  assert.deepEqual(tones(top), ["plain", "waiting", "muted", "muted"]);
  assert.ok(!top.segments.some((s) => s.key === "unattended"));
});

test("makiba not running draws the running words in the blocked tone", () => {
  const m = model("model-interface-2-answers-ranges.json");
  m.top.running = false;
  m.top.words.running = "makiba has not responded for 5 min";
  const top = readTop(m);
  const running = top.segments.find((s) => s.key === "running");
  assert.equal(running.text, "makiba has not responded for 5 min");
  assert.equal(running.tone, "blocked");
});

test("a missing or non-text word is a visible mark in its place, the rest is drawn", () => {
  const m = model("model-interface-2-org-fault.json");
  delete m.top.words.failed;
  let top = readTop(m);
  assert.deepEqual(texts(top), [
    "makiba",
    "Needs you 0",
    "not in the model: top.words.failed",
    "unattended 1",
    "Running · updated 3 s ago",
  ]);
  assert.equal(top.segments[2].mark, true);

  const n = model("model-interface-2-org-fault.json");
  n.top.words.failed = 1;
  top = readTop(n);
  assert.equal(top.segments[2].text, "not in the model: top.words.failed");
  assert.equal(top.segments[2].mark, true);

  const o = model("model-interface-2-org-fault.json");
  o.top.organization = null;
  top = readTop(o);
  assert.equal(top.segments[0].text, "not in the model: top.organization");
  assert.equal(top.segments[0].mark, true);
  assert.equal(top.segments.length, 5);
});

test("an answer without top says so", () => {
  const m = model("model-interface-2-org-fault.json");
  delete m.top;
  assert.deepEqual(readTop(m), { ok: false, error: "top is absent from the answer" });
});

test("the frame carries the top line and summarize no longer carries raw top lines", () => {
  const a = readAnswer({ code: 0, stdout: raw("model-interface-2-org-fault.json"), stderr: "" });
  const view = frameView(a);
  assert.equal(view.top.ok, true);
  assert.deepEqual(texts(view.top), texts(readTop(a.model)));
  assert.ok(!Object.prototype.hasOwnProperty.call(summarize(a.model), "top"));
});

test("each tone names a herdr theme colour", () => {
  assert.equal(toneColor("waiting"), "accent");
  assert.equal(toneColor("blocked"), "blocked");
  assert.equal(toneColor("muted"), "muted");
  assert.equal(toneColor("plain"), "foreground");
});

test("main.js draws the top line's segments, not raw key: value lines", () => {
  const main = readFileSync(join(here, "..", "makiba-screen", "main.js"), "utf8");
  assert.ok(main.includes("renderTop("), "main.js draws the top line with renderTop");
  assert.ok(main.includes("toneColor("), "main.js colours each segment by its tone");
  assert.ok(main.includes(".segments"), "main.js draws the segments");
  assert.ok(!main.includes("view.topPresent"), "the old top entries are gone");
  assert.ok(!main.includes("**${plain(k)}**: ${plain(v)}"), "no raw key: value line");
});
