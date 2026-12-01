// Tests of Half and Whole by pane.resize (Issue #1, after the person's host
// check of PR #7 at 08473fb: pane.zoom on the secretary's pane hid the
// screen and its buttons, with no way back). Whole moves the border between
// the screen and the secretary's pane up, leaving the screen KEEP_PX tall;
// Half moves it back down by what Whole moved. Runs under `node --test`
// with no herdr-app.
import { test } from "node:test";
import assert from "node:assert/strict";

import { PANEL_COMMANDS, KEEP_PX, panelStep, panelPlan, sizePlan } from "../makiba-screen/conversation.js";

const ADDRESS = "makiba/t1h9";
const HALF = { size: "half", made: true };
const WHOLE = { size: "whole", made: true };

test("the screen keeps a few lines: a small fixed height", () => {
  assert.ok(Number.isInteger(KEEP_PX) && KEEP_PX >= 80 && KEEP_PX <= 200);
  assert.ok(PANEL_COMMANDS.includes("pane.resize"));
  assert.ok(!PANEL_COMMANDS.includes("pane.zoom"));
});

test("Whole moves the border up by the screen's height less what it keeps", () => {
  assert.deepEqual(sizePlan({ from: "half", to: "whole", pane: "p9", screenHeight: 600, moved: 0 }), {
    ok: true,
    steps: [{ name: "pane.resize", args: { direction: "up", pane: "p9", px: 600 - KEEP_PX } }],
    moved: 600 - KEEP_PX,
  });
  assert.equal(sizePlan({ from: "half", to: "whole", pane: "p9", screenHeight: 600.6, moved: 0 }).moved, 600 - KEEP_PX);
});

test("Half moves the border back down by what Whole moved", () => {
  assert.deepEqual(sizePlan({ from: "whole", to: "half", pane: "p9", screenHeight: KEEP_PX, moved: 480 }), {
    ok: true,
    steps: [{ name: "pane.resize", args: { direction: "down", pane: "p9", px: 480 } }],
    moved: 0,
  });
  assert.deepEqual(sizePlan({ from: "whole", to: "half", pane: "p9", screenHeight: KEEP_PX, moved: 0 }), {
    ok: true,
    steps: [],
    moved: 0,
  });
});

test("Whole does nothing, and says why, when the screen's height is unknown or already small", () => {
  for (const screenHeight of [null, undefined, 0, -5, Number.NaN]) {
    const got = sizePlan({ from: "half", to: "whole", pane: "p9", screenHeight, moved: 0 });
    assert.equal(got.ok, false, String(screenHeight));
    assert.deepEqual(got.steps, []);
    assert.equal(typeof got.error, "string");
  }
  const small = sizePlan({ from: "half", to: "whole", pane: "p9", screenHeight: KEEP_PX, moved: 0 });
  assert.equal(small.ok, false);
  assert.deepEqual(small.steps, []);
});

test("no pane, the same size, or a closed panel: nothing", () => {
  assert.deepEqual(sizePlan({ from: "half", to: "whole", pane: null, screenHeight: 600, moved: 0 }).steps, []);
  assert.deepEqual(sizePlan({ from: "half", to: "half", pane: "p9", screenHeight: 600, moved: 0 }).steps, []);
  assert.deepEqual(sizePlan({ from: "closed", to: "whole", pane: "p9", screenHeight: 600, moved: 0 }).steps, []);
});

test("panelPlan's Half and Whole are sizePlan's steps, and never a zoom", () => {
  const plan = (before, event, extra) =>
    panelPlan({ before, after: panelStep(before, event), event, address: ADDRESS, pane: "p9", ...extra });
  assert.deepEqual(plan(HALF, { type: "size", size: "whole" }, { screenHeight: 600, moved: 0 }), [
    { name: "pane.resize", args: { direction: "up", pane: "p9", px: 600 - KEEP_PX } },
  ]);
  assert.deepEqual(plan(WHOLE, { type: "size", size: "half" }, { screenHeight: KEEP_PX, moved: 480 }), [
    { name: "pane.resize", args: { direction: "down", pane: "p9", px: 480 } },
  ]);
  assert.deepEqual(plan(HALF, { type: "size", size: "whole" }, {}), []);
});
