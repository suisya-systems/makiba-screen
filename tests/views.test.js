// Tests of the views band (Issue #31): each view's count and its failed or
// needs-you mark, over recorded answers of `makiba screen model` at
// interface 2 (tests/fixtures/model-interface-2-org-fault.json and
// model-interface-2-answers-ranges.json). Runs under `node --test` with no
// herdr-app.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { readAnswer } from "../makiba-screen/answer.js";
import { VIEWS_PARTS, readViews, viewsRows } from "../makiba-screen/views.js";

const here = dirname(fileURLToPath(import.meta.url));
const recorded = (name) => {
  const raw = readFileSync(join(here, "fixtures", name), "utf8");
  const a = readAnswer({ code: 0, stdout: raw, stderr: "" });
  assert.equal(a.ok, true, `${name} is a readable answer`);
  return a.model;
};
const orgFault = () => recorded("model-interface-2-org-fault.json");
const answersRanges = () => recorded("model-interface-2-answers-ranges.json");

// A stand-in for herdr's theme(): each colour is its own name.
const T = { foreground: "foreground", muted: "muted", blocked: "blocked", accent: "accent" };

const entry = (v, key) => v.entries.find((e) => e.key === key);

test("one entry per view, in screen.md's order, each with its count", () => {
  const v = readViews(answersRanges());
  assert.equal(v.ok, true);
  assert.deepEqual(
    v.entries.map((e) => e.key),
    ["failures", "issues", "one_off", "pull_requests"],
  );
  assert.deepEqual(
    v.entries.map((e) => e.count.text),
    ["0", "95", "0", "53"],
  );
});

test("a failed view carries its mark words on a second line in the blocked colour", () => {
  const v = readViews(orgFault());
  assert.equal(v.ok, true);
  const f = entry(v, "failures");
  assert.equal(f.count.text, "1");
  assert.deepEqual(f.mark, { text: "1 failed", tone: "failed" });
  for (const k of ["issues", "one_off", "pull_requests"]) assert.equal(entry(v, k).mark, null, k);

  const rows = viewsRows(v, T);
  const i = rows.findIndex((r) => r.right !== null && r.right.text === "1");
  assert.ok(i >= 0, "the failures entry's count is drawn on the right");
  assert.equal(rows[i].left.text, "not in the model: tab.failures");
  assert.deepEqual(rows[i + 1], { left: { text: "1 failed", color: "blocked" }, right: null, heading: false });
});

test("a needs-you view carries its mark words in the waiting colour", () => {
  const m = answersRanges();
  m.views.one_off = { count: 2, mark: "needs_you", mark_words: "1 needs you" };
  const v = readViews(m);
  assert.deepEqual(entry(v, "one_off").mark, { text: "1 needs you", tone: "needs_you" });
  const rows = viewsRows(v, T);
  assert.ok(
    rows.some((r) => r.left.text === "1 needs you" && r.left.color === "accent" && r.right === null),
    "the needs-you words are drawn in the waiting colour",
  );
});

test("the issues entry shows not_ready and unchecked, naming the words the model does not send", () => {
  const v = readViews(answersRanges());
  const issues = entry(v, "issues");
  assert.equal(issues.count.text, "95");
  assert.equal(issues.extras.length, 2);
  assert.match(issues.extras[0].text, /^13 · not in the model: .*not_ready/);
  assert.match(issues.extras[1].text, /^1 · not in the model: issues\.unchecked$/);
  const rows = viewsRows(v, T);
  for (const x of issues.extras) {
    assert.ok(rows.some((r) => r.left.text === x.text), `drawn: ${x.text}`);
  }
});

test("the names, the heading and Task history the model does not send are visible marks", () => {
  const v = readViews(answersRanges());
  assert.deepEqual(
    v.entries.map((e) => e.name.text),
    [
      "not in the model: tab.failures",
      "not in the model: tab.issues",
      "not in the model: tab.one_off",
      "not in the model: tab.prs",
    ],
  );
  assert.equal(v.heading.text, "not in the model: col.more");
  assert.ok(v.tail.some((x) => /^not in the model: .*Task history/.test(x.text)));
  const rows = viewsRows(v, T);
  assert.equal(rows[0].left.text, "not in the model: col.more");
  assert.ok(rows.some((r) => r.left.text === "not in the model: tab.prs" && r.right.text === "53"));
});

test("a count that is not a count is a visible mark; the other entries are still drawn", () => {
  const m = answersRanges();
  m.views.pull_requests.count = "x";
  const v = readViews(m);
  assert.equal(v.ok, true);
  const pr = entry(v, "pull_requests");
  assert.match(pr.count.text, /pull_requests\.count/);
  const drawn = viewsRows(v, T).find((r) => r.right !== null && r.right.text === pr.count.text);
  assert.equal(drawn.right.color, "blocked");
  assert.equal(entry(v, "issues").count.text, "95");
  assert.equal(entry(v, "failures").count.text, "0");
});

test("views that are not an object keyed by view are shown as unreadable", () => {
  const m = answersRanges();
  m.views = [];
  const v = readViews(m);
  assert.equal(v.ok, false);
  const rows = viewsRows(v, T);
  assert.equal(rows.length, 1);
  assert.match(rows[0].left.text, /^Views unreadable: /);
  assert.equal(rows[0].left.color, "blocked");
});

test("views leaves the not-drawn-yet list and main.js draws it", () => {
  assert.deepEqual([...VIEWS_PARTS], ["views"]);
  const main = readFileSync(join(here, "..", "makiba-screen", "main.js"), "utf8");
  assert.match(main, /\.filter\(\(p\) => [^\n]*!VIEWS_PARTS\.includes\(p\.name\)/);
  assert.match(main, /views: readViews\(out\.answer\.model, out\.answer\.interface\)/);
  assert.match(main, /\.child\(viewsElement\(s\.views, t\)\)/);
});
