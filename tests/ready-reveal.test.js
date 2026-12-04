// Tests of where the keys' cursor on a ready button is revealed (Issue #66):
// in columns the ready rows are direct children of their column and the
// column is asked for the row, with no timer; in one column more than six
// rows stand in a box of fixed height, which is asked for the row, and six or
// fewer stand with no box. Placeholder data only (project "loom", owner
// "example-org"). Runs under `node --test` with no herdr-app.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { readReady, readyControls, readyRowAt } from "../makiba-screen/ready.js";
import { READY_BOX_ROWS, readyBoxed, readyChildren, columnChildren, readyReveal } from "../makiba-screen/reveal.js";

// A ready part of four rows: rows 0, 1 and 3 offer "Ask to start", row 2
// offers none (no lines), so its row is drawn without a button.
const row = (i, lines = true) => ({
  ref: `loom#${i + 10}`,
  title: `placeholder title ${i}`,
  size_words: "S",
  why: `placeholder reason ${i}`,
  repo: "example-org/loom",
  issue: i + 10,
  lines: lines ? [{ words: "Ask to start" }] : [],
});
const model = (heading) => ({
  ready: {
    ...(heading ? { words: "4 Issues, not yet approved" } : {}),
    rows: [row(0), row(1), row(2, false), row(3)],
    not_listed_words: "2 more entries not listed",
  },
});
const WITH = readReady(model(true));
const WITHOUT = readReady(model(false));
// A long ready part: seven rows, one more than READY_BOX_ROWS.
const LONG = readReady({ ready: { rows: [0, 1, 2, 3, 4, 5, 6].map((i) => row(i)) } });

const THREE = { watch: ["failures", "ready"], centre: ["answers", "ranges", "one_off"] };
const TWO = { watch: [], centre: ["answers", "ranges", "failures", "ready", "one_off", "pull_requests"] };

test("the ready part drawn flat: heading, every row in the model's order, then the words", () => {
  assert.equal(WITH.ok, true);
  assert.deepEqual(readyChildren(WITH), [
    { kind: "heading" },
    { kind: "row", n: 0 },
    { kind: "row", n: 1 },
    { kind: "row", n: 2 },
    { kind: "row", n: 3 },
    { kind: "words", text: "2 more entries not listed" },
  ]);
  assert.deepEqual(readyChildren(WITHOUT)[0], { kind: "row", n: 0 }, "no heading, no heading child");
  assert.deepEqual(readyChildren({ ok: false, error: "x" }), [{ kind: "error" }], "an unreadable part is one line");
});

test("a column's children: its parts, with the ready part's children in its place", () => {
  assert.deepEqual(
    columnChildren(THREE.watch, WITH).map((c) => (c.kind === "part" ? c.name : c.kind === "row" ? `row ${c.n}` : c.kind)),
    ["failures", "heading", "row 0", "row 1", "row 2", "row 3", "words"],
  );
  assert.deepEqual(
    columnChildren(TWO.centre, WITH).map((c) => (c.kind === "part" ? c.name : c.kind === "row" ? `row ${c.n}` : c.kind)),
    ["answers", "ranges", "failures", "heading", "row 0", "row 1", "row 2", "row 3", "words", "one_off", "pull_requests"],
  );
  assert.deepEqual(columnChildren(THREE.centre, WITH), THREE.centre.map((name) => ({ kind: "part", name })));
});

test("in columns the column that holds the ready part is asked for the row's own child", () => {
  for (const [mode, shown, area] of [
    ["three", THREE, "watch"],
    ["two", TWO, "centre"],
  ]) {
    for (const ready of [WITH, WITHOUT]) {
      const children = columnChildren(shown[area], ready);
      for (const r of ready.rows) {
        const at = readyReveal({ mode, shown, ready, row: r.n });
        assert.equal(at.area, area, `${mode}: row ${r.n} is in the ${area} column`);
        assert.deepEqual(children[at.index], { kind: "row", n: r.n }, `${mode}: the index names row ${r.n}'s child`);
      }
    }
    const a = readyReveal({ mode, shown, ready: WITH, row: 1 }).index;
    const b = readyReveal({ mode, shown, ready: WITHOUT, row: 1 }).index;
    assert.equal(a, b + 1, `${mode}: the heading is one child before the rows`);
  }
  assert.deepEqual(readyReveal({ mode: "three", shown: THREE, ready: WITH, row: 0 }), { area: "watch", index: 2 });
  assert.deepEqual(readyReveal({ mode: "two", shown: TWO, ready: WITH, row: 3 }), { area: "centre", index: 7 });
});

test("in one column more than six rows are in a box that is asked for the row; six or fewer have no box", () => {
  assert.equal(READY_BOX_ROWS, 6);
  assert.equal(LONG.rows.length, 7);
  assert.equal(readyBoxed(LONG), true, "seven rows: a box");
  assert.equal(readyBoxed(WITH), false, "four rows: no box");
  assert.equal(readyBoxed(readReady({ ready: { rows: [0, 1, 2, 3, 4, 5].map((i) => row(i)) } })), false, "six rows: no box");
  assert.equal(readyBoxed({ ok: false, error: "x" }), false);
  assert.deepEqual(readyReveal({ mode: "one", ready: LONG, row: 0 }), { area: "box", index: 0 });
  assert.deepEqual(readyReveal({ mode: "one", ready: LONG, row: 6 }), { area: "box", index: 6 });
  assert.equal(readyReveal({ mode: "one", ready: LONG, row: 7 }), null, "a row past the rows");
  assert.equal(readyReveal({ mode: "one", ready: WITH, row: 3 }), null, "no box, no request");
  assert.equal(readyReveal({ mode: "one", ready: LONG, row: null }), null);
  assert.equal(readyReveal({ mode: "three", shown: THREE, ready: WITH, row: null }), null);
  assert.equal(readyReveal({ mode: "three", shown: THREE, ready: WITH, row: 4 }), null, "a row past the rows");
  const hidden = { watch: ["failures"], centre: ["answers"] };
  assert.equal(readyReveal({ mode: "three", shown: hidden, ready: WITH, row: 0 }), null, "ready not shown");
});

test("the cursor's ready row comes from the controls the keys walk", () => {
  const controls = [{ id: "open", label: "Open" }, ...readyControls(WITH)];
  const last = controls.length - 1;
  const n = readyRowAt(controls, last);
  assert.equal(n, 3, "the last button is row 3's (row 2 has none)");
  const at = readyReveal({ mode: "three", shown: THREE, ready: WITH, row: n });
  assert.deepEqual(columnChildren(THREE.watch, WITH)[at.index], { kind: "row", n: 3 });
});

// main.js's text: the method's body, from its signature to the next method.
const main = readFileSync(new URL("../makiba-screen/main.js", import.meta.url), "utf8");
function method(sig) {
  const start = main.indexOf(`\n  ${sig} {`);
  assert.ok(start >= 0, `main.js has ${sig}`);
  const end = main.indexOf("\n  }\n", start);
  return main.slice(start, end);
}

test("main.js draws the columns from columnChildren and reveals the ready row with one request, no timer", () => {
  assert.match(main, /from "\.\/reveal\.js"/);
  assert.match(method("renderColumns(mode)"), /columnChildren\(/, "the columns are built from columnChildren");
  const reveal = method("revealCursor()");
  assert.match(reveal, /readyReveal\(/);
  assert.match(reveal, /at !== null/, "no request when there is nothing to reveal");
  assert.match(main, /box: this\.readyScroll/);
  assert.match(main, /watch: this\.watchScroll/);
  assert.match(main, /centre: this\.bodyScroll/);
  assert.ok(!main.includes("columnReveal"), "the timer-based column reveal is gone");
  assert.ok(!method("followOpen(cx)").includes("scroll_to_item"), "the timer's tick asks no scroll");
  assert.match(method("render(_cx)"), /this\.readyPlace = \{ mode: "one", ready: s\.ready \}/, "one column knows the rows it drew");
});

test("main.js draws the one column's box only above six rows, at a fixed height that scrolls", () => {
  const ready = method("renderReady(ready)");
  assert.match(ready, /readyBoxed\(ready\)/);
  assert.match(ready, /\.h\(320\)\.overflow_y_scrollbar\(\)\.track_scroll\(this\.readyScroll\)/);
  assert.doesNotMatch(ready, /max_h\(/, "a box capped by max_h alone never scrolls on the host");
});
