// A render's work stays small as the model grows (Issue #186, follow-up of
// #65): herdr-app interrupts a re-render that runs too long ("This view
// could not be re-rendered … interrupted"). The ready part draws the first
// ten rows of the model, then one control that draws the rest and folds them
// again, and the screen's theme is worked out once per render.
//
// main.js's render() run under node over the rows fixture (96 ready rows)
// through the stand-in of herdr-app (tests/render-stand-in/). Runs under
// `node --test` with no herdr-app.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

import { readReady } from "../makiba-screen/ready.js";
import { readyChildren, readyReveal } from "../makiba-screen/reveal.js";
import * as reveal from "../makiba-screen/reveal.js";

register("./render-stand-in/loader.mjs", import.meta.url);
const host = await import("./render-stand-in/host.mjs");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");

const FIXTURE = readFileSync(new URL("./fixtures/model-interface-2-rows-en.json", import.meta.url), "utf8");
const LIGHT = { background: "#fafaf9", foreground: "#1c1917", border: "#e7e5e4", muted: "#78716c" };
const DARK = { background: "#1e2230", foreground: "#e5e7eb", border: "#374151", muted: "#9ca3af" };
// One column (no width yet, and 900), two columns and three.
const WIDTHS = [null, 900, 1100, 1440];
const READY = JSON.parse(FIXTURE).model.ready.rows.length;
const HEADING = JSON.parse(FIXTURE).model.headings.ready.words;
const CONTROL = "ready-all";

async function readScreen(doc = JSON.parse(FIXTURE), theme = LIGHT) {
  host.setAnswer(JSON.stringify(doc));
  host.setTheme(theme);
  globalThis.localStorage = { getItem: () => JSON.stringify({ program: "/abs/makiba", prefixText: "" }), setItem() {} };
  const spawned = [];
  const cx = {
    notify() {},
    stop_propagation() {},
    focus_handle: () => ({ is_focused: () => false, focus() {} }),
    timer: { every() {} },
    bind_keys() {},
    spawn(f) {
      spawned.push(f(cx));
    },
  };
  const screen = new MakibaScreen();
  screen.init({}, cx);
  await Promise.all(spawned.slice(1));
  assert.equal(screen.state.phase, "ok", screen.state.message);
  return { screen, cx, spawned };
}

function draw(screen, cx, width) {
  screen.screenWidth = width;
  host.counts.texts.length = 0;
  screen.render(cx);
}

const starts = (screen) => screen.lineControls.filter((c) => c.id.startsWith("start:")).map((c) => c.id);
const all = (screen) => screen.lineControls.filter((c) => c.id === CONTROL);
const first = (n) => Array.from({ length: n }, (_, i) => `start:${i}`);

test("the ready part draws the first ten rows, then one control for the rest, at every width", async () => {
  assert.ok(READY > 50, "the fixture has many ready rows");
  const { screen, cx } = await readScreen();
  for (const width of WIDTHS) {
    draw(screen, cx, width);
    assert.deepEqual(starts(screen), first(10), `width ${width}`);
    assert.deepEqual(all(screen).map((c) => c.label), [`${HEADING} · +${READY - 10}`], `width ${width}`);
    assert.ok(host.counts.texts.includes(String(READY)), `width ${width}: the heading counts every row`);
    const ids = screen.lineControls.map((c) => c.id);
    assert.ok(ids.indexOf(CONTROL) > ids.indexOf("start:9"), `width ${width}: the control stands after the rows`);
  }
});

test("a press draws every row and a second press folds them, and neither runs anything", async () => {
  const { screen, cx, spawned } = await readScreen();
  for (const width of WIDTHS) {
    draw(screen, cx, width);
    const before = spawned.length;
    screen.pressControl(CONTROL, cx);
    draw(screen, cx, width);
    assert.deepEqual(starts(screen), first(READY), `width ${width}: opened`);
    assert.equal(all(screen).length, 1, `width ${width}: the control stays`);
    screen.pressControl(CONTROL, cx);
    draw(screen, cx, width);
    assert.deepEqual(starts(screen), first(10), `width ${width}: folded again`);
    assert.equal(spawned.length, before, `width ${width}: nothing ran`);
    assert.equal(screen.sendState.out.length, 0, `width ${width}: nothing was sent`);
  }
});

test("a row's Ask to start sends its own message, folded or opened", async () => {
  const { screen, cx } = await readScreen();
  const message = readReady(JSON.parse(FIXTURE).model).rows[3].message;
  draw(screen, cx, 1440);
  screen.pressControl("start:3", cx);
  assert.deepEqual(screen.sendState.out.at(-1).message, message);
  screen.pressControl(CONTROL, cx);
  draw(screen, cx, 1440);
  screen.pressControl("start:3", cx);
  assert.deepEqual(screen.sendState.out.at(-1).message, message);
});

test("ten rows or fewer are drawn with no control", async () => {
  const doc = JSON.parse(FIXTURE);
  doc.model.ready.rows = doc.model.ready.rows.slice(0, 10);
  const { screen, cx } = await readScreen(doc);
  for (const width of WIDTHS) {
    draw(screen, cx, width);
    assert.deepEqual(starts(screen), first(10), `width ${width}`);
    assert.equal(all(screen).length, 0, `width ${width}`);
  }
});

test("with no heading words from the model the control says the count alone", async () => {
  const doc = JSON.parse(FIXTURE);
  delete doc.model.headings.ready;
  delete doc.model.ready.words;
  const { screen, cx } = await readScreen(doc);
  draw(screen, cx, 1440);
  assert.deepEqual(all(screen).map((c) => c.label), [`+${READY - 10}`]);
});

test("the rows stay opened across a re-read and fold again on a settings change", async () => {
  const { screen, cx, spawned } = await readScreen();
  draw(screen, cx, 1440);
  screen.pressControl(CONTROL, cx);
  const before = spawned.length;
  screen.refresh(cx);
  await Promise.all(spawned.slice(before));
  draw(screen, cx, 1440);
  assert.equal(starts(screen).length, READY, "a re-read keeps them opened");
  screen.programInput = { value: () => "/abs/other-makiba" };
  screen.keepFields(cx);
  const again = spawned.length;
  screen.refresh(cx);
  await Promise.all(spawned.slice(again));
  draw(screen, cx, 1440);
  assert.equal(starts(screen).length, 10, "a settings change folds them");
});

test("the sidebar's Issues to start and a project filter fold the rows too", async () => {
  const { screen, cx } = await readScreen();
  for (const width of [1100, 1440]) {
    screen.centre = { kind: "view", key: "issues" };
    draw(screen, cx, width);
    assert.equal(starts(screen).length, 10, `width ${width}: the selected view`);
    assert.equal(all(screen).length, 1, `width ${width}: the selected view`);
  }
  const mine = JSON.parse(FIXTURE).model.ready.rows.filter((r) => r.projects.includes("loom-3")).length;
  screen.filter = { slug: "loom-3" };
  screen.repick();
  draw(screen, cx, 1440);
  assert.equal(starts(screen).length, 10, "the filtered rows");
  assert.deepEqual(all(screen).map((c) => c.label), [`${HEADING} · +${mine - 10}`]);
});

test("reveal.js: the control is a child of its column, after the rows drawn", () => {
  const ready = readReady(JSON.parse(FIXTURE).model);
  assert.equal(reveal.READY_SHOWN, 10);
  const folded = reveal.readyShown(ready, false);
  const kinds = readyChildren(folded).map((c) => c.kind);
  assert.deepEqual(kinds.slice(0, 12), ["heading", ...Array(10).fill("row"), "all"]);
  const opened = readyChildren(reveal.readyShown(ready, true)).map((c) => c.kind);
  assert.equal(opened.indexOf("all"), 1 + READY);
  const shown = { watch: ["failures", "ready"], centre: ["answers", "ranges"] };
  assert.deepEqual(readyReveal({ mode: "three", shown, ready: folded, row: "all" }), { area: "watch", index: 12 });
  assert.equal(readyReveal({ mode: "one", ready: folded, row: "all" }), null, "in one column it is not in the rows' box");
});

// The keys: in columns the control moves when the rows open or fold, and its
// column is asked for it again; a click asks no scroll.
test("in columns the keys' cursor on the control is kept in view", async () => {
  const { screen, cx } = await readScreen();
  screen.focus = { is_focused: () => true, focus() {} };
  const asked = [];
  const handle = (area) => ({ scroll_to_item: (index) => asked.push([area, index]) });
  screen.revealHandle = { box: handle("box"), watch: handle("watch"), centre: handle("centre") };
  for (const [width, area] of [[1100, "centre"], [1440, "watch"]]) {
    const at = () => {
      const ready = reveal.readyShown(screen.state.ready, screen.readyAll);
      return readyReveal({ ...screen.readyPlace, ready, row: "all" });
    };
    draw(screen, cx, width);
    screen.keyCursor = screen.lineControls.findIndex((c) => c.id === CONTROL);
    const folded = at();
    assert.equal(folded.area, area, `width ${width}`);
    asked.length = 0;
    screen.revealCursor();
    assert.deepEqual(asked, [[area, folded.index]], `width ${width}: reached by the keys`);
    for (const step of ["opened", "folded"]) {
      asked.length = 0;
      screen.rootKey({ key: "enter" }, cx);
      const now = at();
      assert.equal(now.index, step === "opened" ? folded.index + READY - 10 : folded.index, `width ${width}: ${step}`);
      assert.deepEqual(asked.at(-1), [area, now.index], `width ${width}: ${step}, its new place is asked for`);
      draw(screen, cx, width);
      assert.equal(screen.lineControls[screen.keyCursor].id, CONTROL, `width ${width}: ${step}, the cursor stays on it`);
    }
    asked.length = 0;
    screen.pressControl(CONTROL, cx);
    screen.pressControl(CONTROL, cx);
    assert.deepEqual(asked, [], `width ${width}: a click asks no scroll`);
  }
});

// A theme whose background counts how often it is read.
function counted(colours) {
  const theme = { ...colours };
  const reads = { n: 0 };
  Object.defineProperty(theme, "background", {
    enumerable: true,
    get() {
      reads.n++;
      return colours.background;
    },
  });
  return { theme, reads };
}

test("a render works the theme out a few times, not once per row, and the next render sees a new one", async () => {
  const { theme, reads } = counted(LIGHT);
  const { screen, cx } = await readScreen(JSON.parse(FIXTURE), theme);
  screen.pressControl(CONTROL, cx);
  for (const width of WIDTHS) {
    reads.n = 0;
    draw(screen, cx, width);
    assert.ok(reads.n <= 40, `width ${width}: the theme was read ${reads.n} times for ${READY} rows`);
  }
  assert.ok(!host.counts.texts.includes("#0d0d0d"));
  host.setTheme(DARK);
  draw(screen, cx, 1440);
  assert.ok(host.counts.texts.includes("#0d0d0d"), "the dark ground is drawn");
});

test("a render that throws leaves no theme behind", async () => {
  const { screen, cx } = await readScreen();
  screen.renderTop = () => {
    throw new Error("drawing failed");
  };
  assert.throws(() => draw(screen, cx, 1440), /drawing failed/);
  host.setTheme(DARK);
  host.counts.texts.length = 0;
  screen.button("probe", "probe", () => {}, false);
  assert.ok(host.counts.texts.includes("#2a2a2a"), "a control built outside a render has the theme of now");
});
