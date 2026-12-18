// Issue #257: the red checks-failed mark of the pull requests view names the
// pull requests it counts (views.pull_requests.mark_names, makiba#2369), in
// the one-column views band (views.js viewsRows) and in the sidebar
// (sidebar.js viewEntries); a model without the field draws the mark alone.
// Over the recorded answer tests/fixtures/model-interface-2-answers-ranges.json,
// its pull_requests view given a failed mark. Runs under `node --test`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { readViews, viewsRows } from "../makiba-screen/views.js";
import { viewEntries } from "../makiba-screen/sidebar.js";

const here = dirname(fileURLToPath(import.meta.url));
const raw = readFileSync(join(here, "fixtures", "model-interface-2-answers-ranges.json"), "utf8");
const T = { foreground: "fg", muted: "mu", blocked: "bl", accent: "ac" };
const NAMES = ["acme/loom#12", "acme/web#7"];

function model(extra) {
  const m = JSON.parse(raw).model;
  m.views.pull_requests = { count: 5, mark: "failed", mark_words: "checks failed: 2", words: "Pull requests", ...extra };
  return m;
}

// The texts of every row both layouts build, each with its colour.
function layouts(m) {
  const v = readViews(m);
  assert.equal(v.ok, true);
  return {
    column: viewsRows(v, T).map((r) => r.left),
    sidebar: viewEntries(v, { kind: "range" }, T).map((r) => r.left),
  };
}

test("a failed mark with two mark_names draws both names next to the mark, in both layouts", () => {
  for (const [where, rows] of Object.entries(layouts(model({ mark_names: NAMES })))) {
    const marked = rows.filter((r) => r.text.startsWith("checks failed: 2"));
    assert.deepEqual(
      marked.map((r) => ({ text: r.text, color: r.color })),
      [{ text: "checks failed: 2 · acme/loom#12 · acme/web#7", color: "bl" }],
      where,
    );
    for (const name of NAMES) {
      assert.equal(rows.filter((r) => r.text.includes(name)).length, 1, `${where}: ${name} drawn once`);
    }
  }
});

test("without mark_names (an older makiba) the mark is drawn alone", () => {
  for (const [where, rows] of Object.entries(layouts(model({})))) {
    const marked = rows.filter((r) => r.text.startsWith("checks failed"));
    assert.deepEqual(
      marked.map((r) => ({ text: r.text, color: r.color })),
      [{ text: "checks failed: 2", color: "bl" }],
      where,
    );
    assert.ok(!rows.some((r) => r.text.includes("mark_names")), where);
  }
});

test("a mark_names that cannot be read keeps the mark and is marked with its value", () => {
  for (const [where, rows] of Object.entries(layouts(model({ mark_names: "acme/loom#12" })))) {
    assert.ok(rows.some((r) => r.text === "checks failed: 2"), where);
    assert.ok(
      rows.some((r) => r.text === 'not readable: views.pull_requests.mark_names = "acme/loom#12"' && r.color === "bl"),
      where,
    );
  }
});
