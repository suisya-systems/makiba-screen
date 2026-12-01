// Tests of the conversation panel's own pane (Issue #1, rework after the
// person's host check of PR #7). The panel always splits its own pane below
// the screen's pane, in the screen's tab, and shows the secretary's terminal
// there; the secretary's own pane, in its own space, is never focused,
// zoomed or closed. Close removes only the panel's pane. Runs under
// `node --test` with no herdr-app.
//
// panes() entries follow herdr-app's herdr.d.ts as the person read it: a
// terminal pane has pane, tab and terminal (its address); the mod's pane has
// terminal null and mod "makiba-screen". run() returns null, so the new pane
// is told by reading panes() before and after the split.
import { test } from "node:test";
import assert from "node:assert/strict";

import {
  PANEL_COMMANDS,
  PANEL_CLOSED,
  MOD_NAME,
  panelStep,
  panelPlan,
  showPlan,
  findPanelPane,
  findNewPane,
  isPaneListed,
} from "../makiba-screen/conversation.js";

const HALF = { size: "half", made: true };
const WHOLE = { size: "whole", made: true };
const SCREEN = { pane: "s1", tab: "tab-a", terminal: null, mod: "makiba-screen" };
const SECRETARY_OWN = { pane: "p2", tab: "tab-m", terminal: "makiba/t1h9", mod: null };
const BEFORE = [SCREEN, SECRETARY_OWN, { pane: "p3", tab: "tab-a", terminal: "t5", mod: null }];
const ADDRESS = "makiba/t1h9";

test("the panel's commands: split, show, focus, zoom and close of its own pane only", () => {
  assert.equal(MOD_NAME, "makiba-screen");
  assert.deepEqual([...PANEL_COMMANDS].sort(), ["pane.close", "pane.focus", "pane.split", "pane.zoom", "terminal.show"]);
  for (const never of ["terminal.keep", "terminal.park", "terminal.kill", "terminal.send", "terminal.keys"]) {
    assert.ok(!PANEL_COMMANDS.includes(never), never);
  }
});

test("the screen's own pane is the one panes() entry of this mod", () => {
  assert.deepEqual(findPanelPane(BEFORE), { ok: true, pane: "s1", tab: "tab-a" });
  assert.equal(findPanelPane([SECRETARY_OWN]).ok, false, "none: do not split");
  assert.equal(findPanelPane([SCREEN, { ...SCREEN, pane: "s2" }]).ok, false, "two: do not split");
  assert.equal(findPanelPane([{ ...SCREEN, tab: undefined }]).ok, false, "no tab");
  assert.equal(findPanelPane(undefined).ok, false);
});

test("open gives half even when the secretary already has its own pane", () => {
  assert.deepEqual(panelStep(PANEL_CLOSED, { type: "open", paneListed: true }), HALF);
  assert.deepEqual(panelStep(PANEL_CLOSED, { type: "open", paneListed: false }), HALF);
});

test("open splits below the screen's pane; nothing without the screen's pane or a terminal", () => {
  const event = { type: "open", paneListed: true };
  const open = (address, panelPane) =>
    panelPlan({ before: PANEL_CLOSED, after: HALF, event, address, pane: null, panelPane });
  assert.deepEqual(open(ADDRESS, "s1"), [{ name: "pane.split", args: { direction: "down", pane: "s1" } }]);
  assert.deepEqual(open(ADDRESS, null), []);
  assert.deepEqual(open(null, "s1"), []);
});

test("the new pane is the one pane added in the screen's tab", () => {
  const made = { pane: "p9", tab: "tab-a", terminal: "t7", mod: null };
  assert.deepEqual(findNewPane(BEFORE, [...BEFORE, made], "tab-a"), { ok: true, pane: "p9" });
  const elsewhere = { ...made, tab: "tab-m" };
  assert.equal(findNewPane(BEFORE, [...BEFORE, elsewhere], "tab-a").ok, false, "a pane in another tab is not the panel's");
  assert.equal(findNewPane(BEFORE, BEFORE, "tab-a").ok, false, "none");
  assert.equal(findNewPane(BEFORE, [...BEFORE, made, { ...made, pane: "p10" }], "tab-a").ok, false, "two");
  assert.equal(findNewPane(BEFORE, undefined, "tab-a").ok, false);
});

test("the secretary is shown in the new pane and the input goes to that pane by its id", () => {
  assert.deepEqual(showPlan(ADDRESS, "p9"), [
    { name: "terminal.show", args: { terminal: ADDRESS, pane: "p9" } },
    { name: "pane.focus", args: { pane: "p9" } },
  ]);
  assert.deepEqual(showPlan(null, "p9"), []);
  assert.deepEqual(showPlan(ADDRESS, null), []);
});

test("Half, Whole and Close act on the panel's pane only; the secretary's own pane is never in a plan", () => {
  const plan = (before, event) =>
    panelPlan({ before, after: panelStep(before, event), event, address: ADDRESS, pane: "p9", panelPane: "s1" });
  assert.deepEqual(plan(HALF, { type: "size", size: "whole" }), [{ name: "pane.zoom", args: { pane: "p9" } }]);
  assert.deepEqual(plan(WHOLE, { type: "close" }), [{ name: "pane.close", args: { pane: "p9" } }]);
  assert.deepEqual(plan(PANEL_CLOSED, { type: "close" }), []);
  assert.deepEqual(plan(HALF, { type: "gone" }), []);
  assert.deepEqual(
    panelPlan({ before: HALF, after: PANEL_CLOSED, event: { type: "close" }, address: ADDRESS, pane: null, panelPane: "s1" }),
    [],
  );
  const all = [
    plan(PANEL_CLOSED, { type: "open", paneListed: true }),
    showPlan(ADDRESS, "p9"),
    plan(HALF, { type: "size", size: "whole" }),
    plan(HALF, { type: "close" }),
  ].flat();
  for (const step of all) {
    assert.ok(PANEL_COMMANDS.includes(step.name), step.name);
    assert.notEqual(step.args.pane, "p2", JSON.stringify(step));
    if (step.name === "pane.focus") assert.equal(step.args.terminal, undefined, "focus by pane id only");
  }
});

test("the panel's pane is listed or not, and an unreadable list is neither", () => {
  assert.equal(isPaneListed([...BEFORE, { pane: "p9", tab: "tab-a" }], "p9"), true);
  assert.equal(isPaneListed(BEFORE, "p9"), false);
  assert.equal(isPaneListed(undefined, "p9"), null);
});
