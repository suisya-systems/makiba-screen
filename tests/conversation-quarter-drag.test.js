// Regression tests of Issue #120's drag rule (diff review, round 1): after a
// drag while Whole, Half and Quarter count the border from the screen's
// height with its sign, so a drag that left the screen taller than before
// Whole still lands Quarter at its own place; a size whose place the drag
// already passed moves nothing (the drag is not fought). Runs under
// `node --test` with no herdr-app.
import { test } from "node:test";
import assert from "node:assert/strict";

import { PANEL_START, panelReduce, commandWanted } from "../makiba-screen/conversation.js";

const ADDRESS = "makiba/t1h9";
const TERMINALS = [{ name: "secretary", address: ADDRESS }];
const SCREEN = { pane: "s1", tab: "tab-a", terminal: null, mod: "makiba-screen" };
const BELOW = { pane: "p9", tab: "tab-a", terminal: ADDRESS };
const DOWN = (px) => ({ name: "pane.resize", args: { direction: "down", pane: "p9", px } });

// Opened at Quarter with the screen 300 px tall at Half (quarter 150), every
// command run at once, as main.js would.
function opened() {
  const d = { state: PANEL_START, ran: [] };
  d.feed = (event) => {
    const got = panelReduce(d.state, event);
    d.state = got.state;
    for (const c of got.commands) {
      if (!commandWanted(d.state, c)) continue;
      d.ran.push(...c.steps);
      d.feed({ type: "command_done", id: c.id });
    }
  };
  d.press = (id, screenHeight, panes = [SCREEN, BELOW]) =>
    d.feed({ type: "press", id, name: "secretary", on: "makiba", terminals: TERMINALS, panes, screenHeight });
  d.press("open", 600, [SCREEN]);
  d.feed({ type: "tick", panes: [SCREEN, BELOW], screenHeight: 300 });
  d.feed({ type: "tick", panes: [SCREEN, BELOW], screenHeight: 300 });
  assert.equal(d.state.panel.size, "quarter");
  assert.equal(d.state.quarter, 150);
  return d;
}

// From the given size, Whole, then the person drags the screen to `to` px.
function wholeThenDrag(from, to) {
  const d = opened();
  const at = { quarter: 450, half: 300 };
  if (from === "half") d.press("half", at.quarter);
  d.press("whole", at[from]);
  d.feed({ type: "screen_size", height: 120 });
  d.feed({ type: "screen_size", height: to });
  d.ran = [];
  return d;
}

test("Whole from Half, dragged past the half (screen 350): Quarter moves down 100 to its place", () => {
  const d = wholeThenDrag("half", 350);
  d.press("quarter", 350);
  assert.deepEqual(d.ran, [DOWN(100)]);
  assert.equal(d.state.panel.size, "quarter");
  assert.equal(d.state.moved, -150);
});

test("Whole from Half, dragged past the half: Half moves nothing, and Quarter after it moves the rest", () => {
  const d = wholeThenDrag("half", 350);
  d.press("half", 350);
  assert.deepEqual(d.ran, [], "the drag is not fought");
  assert.equal(d.state.panel.size, "half");
  assert.equal(d.state.moved, -50, "the border is where the drag left it");
  d.press("quarter", 350);
  assert.deepEqual(d.ran, [DOWN(100)]);
  assert.equal(d.state.moved, -150);
});

test("Whole from Quarter, dragged to between the half and the quarter (screen 400): Half moves nothing, Quarter moves down 50", () => {
  const half = wholeThenDrag("quarter", 400);
  half.press("half", 400);
  assert.deepEqual(half.ran, []);
  assert.equal(half.state.moved, -100);
  const quarter = wholeThenDrag("quarter", 400);
  quarter.press("quarter", 400);
  assert.deepEqual(quarter.ran, [DOWN(50)]);
  assert.equal(quarter.state.moved, -150);
});

// Diff review, round 2: a drag at Quarter or Half is counted too. The
// offset is taken from the last size's anchor (its offset and the screen's
// height when it was pressed) and the screen's height now.
test("a drag at Quarter (screen 450 -> 350): Half moves up 50 to the half, not 150", () => {
  const d = opened();
  d.feed({ type: "screen_size", height: 450 });
  d.feed({ type: "screen_size", height: 350 });
  d.ran = [];
  d.press("half", 350);
  assert.deepEqual(d.ran, [{ name: "pane.resize", args: { direction: "up", pane: "p9", px: 50 } }]);
  assert.equal(d.state.panel.size, "half");
  assert.equal(d.state.moved, 0);
});

test("a drag at Half (screen 300 -> 250): Quarter moves down 200 to its place, not 150", () => {
  const d = opened();
  d.press("half", 450);
  d.feed({ type: "screen_size", height: 300 });
  d.feed({ type: "screen_size", height: 250 });
  d.ran = [];
  d.press("quarter", 250);
  assert.deepEqual(d.ran, [DOWN(200)]);
  assert.equal(d.state.panel.size, "quarter");
  assert.equal(d.state.moved, -150);
});

test("a drag at Quarter, then Whole and Half: Half lands at the half", () => {
  const d = opened();
  d.feed({ type: "screen_size", height: 450 });
  d.feed({ type: "screen_size", height: 400 });
  d.press("whole", 400);
  d.feed({ type: "screen_size", height: 120 });
  d.ran = [];
  d.press("half", 120);
  assert.deepEqual(d.ran, [DOWN(180)], "the screen goes from 120 back to 300");
  assert.equal(d.state.moved, 0);
});
