// Issue #63: in the column layouts the sidebar's entries select what the
// centre shows: one control per range ("Approved work", sharing #57's pick)
// and one per view (Failures, Issues to start, One-off tasks, Pull
// requests). The centre shows the answer cards, then the selection (the
// range band by default, or one view's part); a part is never drawn twice.
// The selection is the screen's own state: it sends nothing and runs no
// verb. sidebar.js decides it under node; main.js imports herdr-app's
// modules and cannot run here, so its wiring is read from its text (the
// tokens this change registers). Runs under `node --test` with no herdr-app.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import { readAnswer } from "../makiba-screen/answer.js";
import { readRanges } from "../makiba-screen/cards.js";
import { readRangeBand } from "../makiba-screen/others.js";
import { PICK_START, pickReduce, pickedModel } from "../makiba-screen/range-pick.js";
import { readViews } from "../makiba-screen/views.js";
import { layoutRegions } from "../makiba-screen/layout.js";
import {
  CENTRE_START,
  centreReduce,
  sidebarAction,
  selectRegions,
  rangeEntries,
  viewEntries,
} from "../makiba-screen/sidebar.js";

const here = dirname(fileURLToPath(import.meta.url));
const main = readFileSync(new URL("../makiba-screen/main.js", import.meta.url), "utf8");
const VIEWS = readFileSync(join(here, "fixtures", "model-10705f3-views-en.json"), "utf8");
const views = () => readViews(readAnswer({ code: 0, stdout: VIEWS, stderr: "" }).model);
const T = { foreground: "fg", muted: "mu", blocked: "bl", accent: "ac" };

// Four ranges of project "loom": 1 selected, lines 2, 3, 4.
function four() {
  const ranges = [1, 2, 3, 4].map((id) => ({
    id,
    heading: `Approved work #${id}`,
    status: "active",
    status_words: "in progress",
    budget_words: `0 of ${id} tasks started`,
    selected: id === 1,
    change: { key: "range.change", words: "Ask to change it", line: null, confirm: null },
    open_runs: 0,
    open_runs_words: null,
    project: "loom",
    items: [],
  }));
  return { ranges, others: [2, 3, 4], others_more: 0, others_words: { more: null } };
}

// The band and the range entries as main.js reads them for a pick.
function sidebarFor(model, pick, centre) {
  const ranges = readRanges(model);
  const band = readRangeBand(pickedModel(model, pick.id, null), ranges);
  return { band, entries: rangeEntries(ranges, band, centre) };
}

const VIEW_SELECTIONS = [
  ["failures", "failures"],
  ["issues", "ready"],
  ["one_off", "one_off"],
  ["pull_requests", "pull_requests"],
];

test("a sidebar control's id says what it selects; any other id is not one", () => {
  assert.deepEqual(sidebarAction("side-range:68"), { kind: "range", id: 68 });
  for (const [key] of VIEW_SELECTIONS) assert.deepEqual(sidebarAction(`side-view:${key}`), { kind: "view", key });
  for (const id of [
    "side-view:history",
    "side-view:constructor",
    "side-view:__proto__",
    "side-range:",
    "side-range:07",
    "side-range:-1",
    "pick:3",
    "ask:0",
    "",
    null,
    3,
  ]) {
    assert.equal(sidebarAction(id), null, String(id));
  }
});

test("the selection: the range by default, a view on its press, the range again on a range press or a settings change", () => {
  assert.deepEqual(CENTRE_START, { kind: "range" });
  let s = CENTRE_START;
  s = centreReduce(s, { type: "view", key: "pull_requests" });
  assert.deepEqual(s, { kind: "view", key: "pull_requests" });
  assert.deepEqual(centreReduce(s, { type: "view", key: "history" }), s, "an unknown view leaves it");
  assert.deepEqual(centreReduce(s, { type: "view", key: "constructor" }), s, "a prototype key is not a view");
  assert.deepEqual(centreReduce(s, { type: "read", model: four() }), s, "a Refresh keeps it");
  assert.deepEqual(centreReduce(s, { type: "range" }), CENTRE_START);
  assert.deepEqual(centreReduce(s, { type: "settings_changed" }), CENTRE_START);
});

test("the regions: the range entries after the projects; the centre shows the answers, then the selection; no part twice", () => {
  assert.equal(selectRegions(layoutRegions("one"), CENTRE_START), null, "the one column is today's");
  for (const mode of ["two", "three"]) {
    const base = layoutRegions(mode);
    const all = [...base.sidebar, ...base.centre, ...base.foot, ...base.watch];
    const range = selectRegions(base, CENTRE_START);
    assert.deepEqual(range.sidebar, ["projects", "ranges_side", "views", "settings"], mode);
    assert.deepEqual(range.foot, [...base.foot], mode);
    assert.deepEqual(range.centre.slice(0, 2), ["answers", "ranges"], mode);
    assert.ok(!range.centre.includes("one_off") && !range.centre.includes("pull_requests"), `${mode}: only the selection`);
    assert.deepEqual(range.centre.slice(-2), ["placeholders", "ran"], mode);
    for (const [key, part] of VIEW_SELECTIONS) {
      const r = selectRegions(base, { kind: "view", key });
      assert.deepEqual(r.centre.slice(0, 2), ["answers", part], `${mode} ${key}`);
      assert.ok(!r.centre.includes("ranges"), `${mode} ${key}: the range band is not drawn`);
      const drawn = [...r.sidebar, ...r.centre, ...r.foot, ...r.watch];
      assert.equal(new Set(drawn).size, drawn.length, `${mode} ${key}: no part twice`);
      assert.ok(drawn.every((p) => p === "ranges_side" || all.includes(p)), `${mode} ${key}: no new part but the range entries`);
    }
  }
  // Three columns: the watch column keeps failures and ready but the selected one.
  const three = layoutRegions("three");
  assert.deepEqual(selectRegions(three, CENTRE_START).watch, ["failures", "ready"]);
  assert.deepEqual(selectRegions(three, { kind: "view", key: "failures" }).watch, ["ready"]);
  assert.deepEqual(selectRegions(three, { kind: "view", key: "issues" }).watch, ["failures"]);
  // Two columns: the folded parts stay in the centre under the selection.
  const two = layoutRegions("two");
  assert.deepEqual(selectRegions(two, CENTRE_START).centre, ["answers", "ranges", "failures", "ready", "placeholders", "ran"]);
  assert.deepEqual(selectRegions(two, { kind: "view", key: "issues" }).centre, ["answers", "ready", "failures", "placeholders", "ran"]);
});

test("one control per range, worded by the model; the range the band shows is the one highlighted", () => {
  const model = four();
  const { entries } = sidebarFor(model, PICK_START, CENTRE_START);
  assert.equal(entries.ok, true);
  assert.deepEqual(
    entries.entries.map((e) => e.text),
    [1, 2, 3, 4].map((id) => `Approved work #${id} · in progress · 0 of ${id} tasks started`),
  );
  assert.deepEqual(entries.entries.filter((e) => e.selected).map((e) => e.id), [1]);
});

test("a range entry's press shares #57's pick: the band shows that range and only its entry is highlighted", () => {
  const model = four();
  const action = sidebarAction("side-range:3");
  const pick = pickReduce(PICK_START, { type: "pick", id: action.id });
  const centre = centreReduce({ kind: "view", key: "one_off" }, { type: "range" });
  const { band, entries } = sidebarFor(model, pick, centre);
  assert.deepEqual(band.selected.map((r) => r.id), [3]);
  assert.deepEqual(entries.entries.filter((e) => e.selected).map((e) => e.id), [3]);
});

test("with a view selected no range entry is highlighted, and the view's entry is the one", () => {
  const centre = { kind: "view", key: "pull_requests" };
  const { entries } = sidebarFor(four(), PICK_START, centre);
  assert.equal(entries.entries.filter((e) => e.selected).length, 0);
  const rows = viewEntries(views(), centre, T);
  const controls = rows.filter((r) => r.kind === "control");
  assert.deepEqual(
    controls.map((r) => [r.id, r.left.text, r.right?.text ?? null]),
    [
      ["side-view:failures", "Failures", "0"],
      ["side-view:issues", "Issues to start", "97"],
      ["side-view:one_off", "One-off tasks", "0"],
      ["side-view:pull_requests", "Pull requests", "21"],
      ["side-history", "Task history", null],
    ],
  );
  assert.deepEqual(controls.filter((r) => r.selected).map((r) => r.id), ["side-view:pull_requests"]);
  assert.equal(viewEntries(views(), CENTRE_START, T).filter((r) => r.selected).length, 0, "the range selected: no view");
});

test("the views heading and the issues entry's lines stay text; Task history is a control (#70)", () => {
  const rows = viewEntries(views(), CENTRE_START, T);
  assert.deepEqual(rows[0], { kind: "heading", left: { text: "Views", color: "fg" }, right: null });
  const texts = rows.filter((r) => r.kind !== "control").map((r) => r.left.text);
  assert.deepEqual(texts, ["Views", "not ready 12", "projects not checked: 1"]);
});

test("a range list the screen cannot read is one marked line and no control", () => {
  const model = four();
  delete model.ranges[1].id;
  const { entries } = sidebarFor(model, PICK_START, CENTRE_START);
  assert.equal(entries.ok, false);
  assert.equal(entries.text, "Ranges unreadable: range 2 has no id");
});

test("a model that does not agree with itself highlights no range entry", () => {
  const model = four();
  model.ranges[2].selected = true;
  const { entries } = sidebarFor(model, pickReduce(PICK_START, { type: "pick", id: 4 }), CENTRE_START);
  assert.equal(entries.ok, true);
  assert.equal(entries.entries.filter((e) => e.selected).length, 0);
});

test("main.js draws the sidebar's entries as controls and builds the columns for the selection", () => {
  assert.match(main, /from "\.\/sidebar\.js"/);
  assert.match(main, /selectRegions\(layoutRegions\(mode\), this\.centre\)/);
  assert.match(main, /this\.control\(`side-range:\$\{e\.id\}`/);
  assert.match(main, /case "ranges_side":/);
  assert.match(main, /viewEntries\(/);
  const press = main.slice(main.indexOf("  pressControl(id, cx) {"));
  const side = press.indexOf("sidebarAction(id)");
  assert.ok(side >= 0 && side < press.indexOf("controlAction(id)"), "a sidebar press is read before the cards' controls");
  assert.match(main, /centreReduce\(this\.centre, \{ type: "settings_changed" \}\)/);
});

test("a sidebar press changes the screen's state only: no send, no verb, no panel", () => {
  const at = main.indexOf("  pressSide(side, cx) {");
  assert.ok(at >= 0, "main.js has pressSide");
  const body = main.slice(at, main.indexOf("\n  }\n", at));
  assert.match(body, /pickReduce\(this\.pick, \{ type: "pick", id: side\.id \}\)/, "a range entry feeds #57's pick");
  assert.match(body, /centreReduce\(this\.centre,/);
  assert.doesNotMatch(body, /sendPressed|sender|exec\(|run\(|dispatch\(|pressPanel|refresh\(/);
});
