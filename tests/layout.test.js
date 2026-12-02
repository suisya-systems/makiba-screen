// The screen's layout (Issue #58): three columns from 1200 px (sidebar
// 248 px, centre, watch column 360 px), two from 1024 px (the watch
// column's parts fold into the centre), today's one column below 1024 px,
// as the owner approved for #58. layout.js decides it under node; main.js
// imports herdr-app's modules and cannot run here, so its wiring is read
// from its text (the tokens this change registers). Runs under
// `node --test` with no herdr-app.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import {
  SIDEBAR_PX,
  WATCH_PX,
  TWO_COLUMNS_FROM,
  THREE_COLUMNS_FROM,
  BUILD_ORDER,
  CONTROL_PARTS,
  layoutMode,
  layoutRegions,
  partShown,
  controlOrder,
} from "../makiba-screen/layout.js";

const main = readFileSync(new URL("../makiba-screen/main.js", import.meta.url), "utf8");

// Every part the one-column screen draws under the top line, band apart.
const TODAY = [
  "answers",
  "ranges",
  "failures",
  "ready",
  "one_off",
  "pull_requests",
  "views",
  "projects",
  "settings",
  "secretary",
  "send",
  "panel",
  "placeholders",
  "ran",
];

// The text of one method of main.js's class, from its head to its closing brace.
function method(head) {
  const at = main.indexOf(`  ${head} {`);
  assert.ok(at >= 0, `main.js has ${head}`);
  return main.slice(at, main.indexOf("\n  }\n", at));
}

test("the widths: sidebar 248, watch column 360, columns from 1024, the watch column from 1200", () => {
  assert.equal(SIDEBAR_PX, 248);
  assert.equal(WATCH_PX, 360);
  assert.equal(TWO_COLUMNS_FROM, 1024);
  assert.equal(THREE_COLUMNS_FROM, 1200);
});

test("the mode follows the width; a width not measured is today's one column", () => {
  assert.equal(layoutMode(1440), "three");
  assert.equal(layoutMode(1200), "three");
  assert.equal(layoutMode(1199), "two");
  assert.equal(layoutMode(1024), "two");
  assert.equal(layoutMode(1023), "one");
  assert.equal(layoutMode(440), "one");
  for (const w of [null, undefined, NaN, 0, -5, Infinity, "1440"]) assert.equal(layoutMode(w), "one", String(w));
});

test("three columns: failures and ready in the watch column; two: they fold into the centre under the ranges", () => {
  const three = layoutRegions("three");
  assert.deepEqual([...three.watch], ["failures", "ready"]);
  assert.deepEqual([...three.sidebar], ["projects", "views", "settings"]);
  assert.deepEqual([...three.foot], ["secretary", "send", "panel"]);
  const two = layoutRegions("two");
  assert.deepEqual([...two.watch], []);
  const c = two.centre;
  assert.ok(c.indexOf("ranges") >= 0 && c.indexOf("failures") > c.indexOf("ranges") && c.indexOf("ready") > c.indexOf("failures"));
  assert.equal(layoutRegions("one"), null);
});

test("no part drawn today is lost or drawn twice in columns", () => {
  for (const mode of ["two", "three"]) {
    const r = layoutRegions(mode);
    const all = [...r.sidebar, ...r.centre, ...r.foot, ...r.watch];
    assert.deepEqual([...all].sort(), [...TODAY].sort(), mode);
  }
});

test("the keys meet the controls in reading order, the ready buttons last", () => {
  assert.deepEqual([...BUILD_ORDER], ["sidebar", "foot", "centre", "watch"]);
  for (const mode of ["two", "three"]) {
    const order = controlOrder(mode).filter((p) => CONTROL_PARTS.includes(p));
    assert.deepEqual(order, ["panel", "answers", "ranges", "failures", "ready"], mode);
  }
  assert.equal(controlOrder("one"), null);
});

test("the send line, the closed panel's line and the band are drawn only when they are", () => {
  const none = { bandShown: false, sendShown: false, panelClosed: false };
  assert.equal(partShown("send", none), false);
  assert.equal(partShown("send", { ...none, sendShown: true }), true);
  assert.equal(partShown("panel", none), false);
  assert.equal(partShown("panel", { ...none, panelClosed: true }), true);
  assert.equal(partShown("band", none), false);
  assert.equal(partShown("band", { ...none, bandShown: true }), true);
  for (const p of TODAY.filter((n) => n !== "send" && n !== "panel")) assert.equal(partShown(p, none), true, p);
});

test("main.js draws a read model in columns at the measured width", () => {
  assert.match(main, /from "\.\/layout\.js"/);
  const size = main.slice(main.indexOf(".on_size_change("));
  assert.match(size.slice(0, size.indexOf("})")), /this\.screenWidth =/, "the size handler keeps the width");
  const render = method("render(_cx)");
  assert.match(render, /layoutMode\(this\.screenWidth\)/);
  assert.match(render, /this\.renderColumns\(mode\)/);
  const columns = method("renderColumns(mode)");
  assert.match(columns, /layoutRegions\(mode\)/);
  assert.match(columns, /BUILD_ORDER/);
  assert.match(columns, /partShown\(/);
  assert.match(columns, /\.w\(SIDEBAR_PX\)/);
  assert.match(columns, /\.w\(WATCH_PX\)/);
  assert.ok(main.indexOf("  renderColumns(mode) {") < main.indexOf("  render(_cx) {"), "renderColumns comes before render()");
});
