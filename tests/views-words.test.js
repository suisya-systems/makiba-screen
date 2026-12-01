// Tests of the views band's words (Issue #45): the heading, each view's
// name, the issues entry's not-ready and unchecked lines and the Task history
// entry are drawn from the model's words (makiba#1192), over recorded answers
// of `makiba screen model` at makiba 10705f3 cut to the views part
// (tests/fixtures/model-10705f3-views-en.json and -ja.json). Runs under
// `node --test` with no herdr-app.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { readAnswer } from "../makiba-screen/answer.js";
import { readViews, viewsRows } from "../makiba-screen/views.js";

const here = dirname(fileURLToPath(import.meta.url));
const recorded = (lang) => {
  const name = `model-10705f3-views-${lang}.json`;
  const raw = readFileSync(join(here, "fixtures", name), "utf8");
  const a = readAnswer({ code: 0, stdout: raw, stderr: "" });
  assert.equal(a.ok, true, `${name} is a readable answer`);
  return a.model;
};

// A stand-in for herdr's theme(): each colour is its own name.
const T = { foreground: "foreground", muted: "muted", blocked: "blocked", accent: "accent" };

const ORDER = ["failures", "issues", "one_off", "pull_requests"];

for (const lang of ["en", "ja"]) {
  test(`${lang}: the heading, names, issues lines and Task history are the model's words`, () => {
    const m = recorded(lang);
    const v = readViews(m);
    assert.equal(v.ok, true);
    const rows = viewsRows(v, T);

    assert.equal(rows[0].heading, true);
    assert.equal(rows[0].left.text, m.views_words.heading);

    for (const k of ORDER) {
      const want = m.views[k].words;
      assert.equal(typeof want, "string", `the fixture carries views.${k}.words`);
      const row = rows.find((r) => r.left.text === want);
      assert.ok(row, `the name of ${k} is drawn: ${want}`);
      assert.equal(row.right.text, String(m.views[k].count), `${k}'s count is on its name's row`);
    }

    const issues = m.views.issues;
    const extras = v.entries.find((e) => e.key === "issues").extras.map((x) => x.text);
    assert.deepEqual(extras, [issues.not_ready_words, issues.unchecked_words]);
    for (const x of extras) assert.ok(rows.some((r) => r.left.text === x && r.right === null), `drawn: ${x}`);

    const last = rows[rows.length - 1];
    assert.equal(last.left.text, m.views_words.history);
    assert.equal(last.right, null, "the Task history entry has no count");

    for (const r of rows) {
      assert.doesNotMatch(r.left.text, /not in the model/, `no mark left: ${r.left.text}`);
      if (r.right !== null) assert.doesNotMatch(r.right.text, /not in the model/);
    }
  });

  test(`${lang}: a null not-ready or unchecked line (its count is 0) draws nothing`, () => {
    const m = recorded(lang);
    const kept = m.views.issues.unchecked_words;
    m.views.issues.not_ready = 0;
    m.views.issues.not_ready_words = null;
    let rows = viewsRows(readViews(m), T);
    assert.ok(!rows.some((r) => /not_ready|not in the model/.test(r.left.text)));
    assert.deepEqual(readViews(m).entries.find((e) => e.key === "issues").extras.map((x) => x.text), [kept]);

    m.views.issues.unchecked = 0;
    m.views.issues.unchecked_words = null;
    rows = viewsRows(readViews(m), T);
    assert.deepEqual(readViews(m).entries.find((e) => e.key === "issues").extras, []);
    assert.ok(!rows.some((r) => /unchecked|not in the model/.test(r.left.text)));
  });

  test(`${lang}: a null heading draws no heading row`, () => {
    const m = recorded(lang);
    m.views_words.heading = null;
    const rows = viewsRows(readViews(m), T);
    assert.ok(!rows.some((r) => r.heading));
    assert.ok(!rows.some((r) => /col\.more/.test(r.left.text)));
  });

  test(`${lang}: a count that cannot be read is still marked beside its words`, () => {
    const m = recorded(lang);
    m.views.issues.not_ready = "x";
    const texts = viewsRows(readViews(m), T).map((r) => r.left.text);
    assert.ok(texts.includes("not a count: views.issues.not_ready"));
  });
}

test("with an older makiba (no words at all) every mark stays", () => {
  const m = recorded("en");
  delete m.views_words;
  for (const k of ORDER) delete m.views[k].words;
  delete m.views.issues.not_ready_words;
  delete m.views.issues.unchecked_words;
  const v = readViews(m);
  const rows = viewsRows(v, T);
  assert.deepEqual(rows[0].left, { text: "not in the model: col.more", color: "muted" });
  assert.deepEqual(
    v.entries.map((e) => e.name.text),
    ["tab.failures", "tab.issues", "tab.one_off", "tab.prs"].map((k) => `not in the model: ${k}`),
  );
  const extras = v.entries.find((e) => e.key === "issues").extras.map((x) => x.text);
  assert.match(extras[0], /^12 · not in the model: .*not_ready/);
  assert.equal(extras[1], "1 · not in the model: issues.unchecked");
  assert.match(rows[rows.length - 1].left.text, /^not in the model: .*Task history/);
});

test("a key absent from a present words object keeps its own mark", () => {
  const m = recorded("en");
  delete m.views_words.history;
  delete m.views.pull_requests.words;
  delete m.views.issues.unchecked_words;
  const v = readViews(m);
  const rows = viewsRows(v, T);
  assert.equal(rows[0].left.text, "Views");
  assert.match(rows[rows.length - 1].left.text, /^not in the model: .*Task history/);
  assert.equal(v.entries.find((e) => e.key === "pull_requests").name.text, "not in the model: tab.prs");
  assert.equal(v.entries.find((e) => e.key === "failures").name.text, "Failures");
  const extras = v.entries.find((e) => e.key === "issues").extras.map((x) => x.text);
  assert.deepEqual(extras, ["not ready 12", "1 · not in the model: issues.unchecked"]);
});
