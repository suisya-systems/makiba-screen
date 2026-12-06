// Tests of the conversation panel's open lifecycle (Issue #9), through the
// reducer of Issue #8 (panelReduce in conversation.js): once the open has
// seen the panel's pane, Half, Whole and Close stay while that pane is on
// screen, whatever the model or terminals() say; a failed Refresh or a
// settings change stops only an open under way; the panel acts only on the
// pane it placed, in the screen's tab; and the panel line answers keys.
// The driver plays main.js as in tests/conversation-reducer.test.js (a
// stand-in cx.timer.every, stand-in terminals() and panes(), command ends
// released by hand). Runs under `node --test` with no herdr-app.
import { test } from "node:test";
import assert from "node:assert/strict";

import {
  PANEL_COMMANDS,
  PANEL_CLOSED,
  PANEL_START,
  KEEP_PX,
  OPEN_LOOKS,
  OPEN_LOOK_MS,
  SCREEN_MOD,
  panelReduce,
  commandWanted,
  panelLine,
  panelKey,
  screenTab,
} from "../makiba-screen/conversation.js";

const ADDRESS = "makiba/t1h9";
const OTHER = "makiba/t5";
const TERMINALS = [
  { name: "secretary", address: ADDRESS },
  { name: "worker", address: "makiba/t2" },
];
const SCREEN = { pane: "s1", tab: "tab-a", terminal: null, mod: "makiba-screen" };
const OWN = { pane: "p2", tab: "tab-m", terminal: ADDRESS };
const BELOW = { pane: "p9", tab: "tab-a", terminal: ADDRESS };

const PARK = { name: "terminal.park", args: { terminal: ADDRESS } };
const KEEP = { name: "terminal.keep", args: { terminal: ADDRESS, place: "down" } };
const FOCUS = { name: "pane.focus", args: { pane: "p9" } };
const UP = { name: "pane.resize", args: { direction: "up", pane: "p9", px: 600 - KEEP_PX } };
const DOWN = (px) => ({ name: "pane.resize", args: { direction: "down", pane: "p9", px } });

const OPEN = { kind: "open", controls: ["quarter", "half", "whole", "close"] };

function standInEvery() {
  const timer = { ms: null, callback: null };
  timer.every = (ms, callback) => {
    timer.ms = ms;
    timer.callback = callback;
  };
  timer.tick = () => timer.callback();
  return timer;
}

function screen({ panes = [SCREEN], terminals = TERMINALS, height = 600 } = {}) {
  const d = { state: PANEL_START, panes, terminals, height, out: [], ran: [], reads: 0, timer: standInEvery() };
  d.feed = (event) => {
    const got = panelReduce(d.state, event);
    for (const c of got.commands) {
      assert.equal(c.type, "run");
      for (const step of c.steps) assert.ok(PANEL_COMMANDS.includes(step.name), step.name);
    }
    d.state = got.state;
    d.out.push(...got.commands);
    return got;
  };
  d.press = (id, extra = {}) =>
    d.feed({
      type: "press",
      id,
      name: "secretary",
      on: "makiba",
      terminals: d.terminals,
      panes: d.panes,
      screenHeight: d.height,
      ...extra,
    });
  // A new read of the model, as main.js sends it.
  d.refresh = (name = "secretary") =>
    d.feed({ type: "refresh_ok", panes: d.panes, conversation: { name, on: "makiba", terminals: d.terminals } });
  d.take = () => d.out.shift();
  // Ends a command as main.js would: run it when commandWanted, else skip it.
  d.end = (c, failure) => {
    if (failure !== undefined) {
      d.feed({ type: "command_failed", id: c.id, message: failure });
      return true;
    }
    if (!commandWanted(d.state, c)) {
      d.feed({ type: "command_skipped", id: c.id });
      return false;
    }
    d.ran.push(...c.steps);
    d.feed({ type: "command_done", id: c.id });
    return true;
  };
  d.runAll = () => {
    while (d.out.length > 0) d.end(d.take());
  };
  // Each tick passes the screen's height (the open's sizing reads it, Issue #120).
  d.timer.every(OPEN_LOOK_MS, () => {
    if (!d.state.wait) return;
    d.reads += 1;
    d.feed({ type: "tick", panes: d.panes, screenHeight: d.height });
  });
  d.line = (conversation = { ok: false, error: "x" }, words) =>
    panelLine({ conversation, terminal: null, state: d.state.panel, available: true, words });
  return d;
}

// The open through its sizing (Issue #120: it ends at Quarter, or at Half
// when the height is unknown); from Quarter, Half is pressed, so the panel
// is at the half as these tests start.
function opened(options) {
  const d = screen(options);
  d.press("open");
  d.runAll();
  d.panes = [SCREEN, BELOW];
  d.timer.tick();
  d.runAll();
  while (d.state.wait) d.timer.tick();
  d.runAll();
  if (d.state.panel.size === "quarter") {
    d.press("half");
    d.runAll();
  }
  d.ran = [];
  return d;
}

function shape(line) {
  return { kind: line.kind, controls: line.controls.map((c) => c.id) };
}

for (const drop of [{ type: "refresh_failed" }, { type: "settings_changed" }]) {
  test(`item 1: ${drop.type} while Whole's resize runs: its end records the px, the controls stay, Half moves back`, () => {
    const d = opened({ height: 600 });
    d.press("whole");
    const resize = d.take();
    assert.equal(commandWanted(d.state, resize), true, "the resize has started");
    d.feed(drop);
    d.ran.push(...resize.steps);
    d.feed({ type: "command_done", id: resize.id });
    assert.deepEqual(d.ran, [UP]);
    assert.deepEqual(d.state.panel, { size: "whole", made: true });
    assert.equal(d.state.moved, 600 - KEEP_PX);
    assert.equal(d.state.busy, false);
    assert.deepEqual(shape(d.line()), OPEN, "Half and Close are still drawn");
    d.press("half");
    d.runAll();
    assert.deepEqual(d.ran, [UP, DOWN(600 - KEEP_PX)]);
    assert.equal(d.state.panel.size, "half");
    assert.equal(d.state.moved, 0);
  });
}

test("item 2: a Refresh with no secretary or an unreadable conversation keeps the open panel and its controls", () => {
  const d = opened();
  d.refresh(null);
  assert.deepEqual(d.state.panel, { size: "half", made: true });
  assert.deepEqual(d.state.owned, { address: ADDRESS, pane: "p9" });
  assert.deepEqual(d.out, []);
  assert.deepEqual(shape(d.line()), OPEN);
  assert.deepEqual(
    d.line(null).controls.map((c) => c.label),
    ["conv.size_quarter", "conv.size_half", "conv.size_whole", "conv.close"],
    "no words read: the record names",
  );
  assert.deepEqual(
    d.line(null, { quarter: "Quarter", half: "Half", whole: "Whole", close: "Close" }).controls.map((c) => c.label),
    ["Quarter", "Half", "Whole", "Close"],
    "the last words read",
  );
  d.feed({ type: "refresh_failed" });
  assert.deepEqual(shape(d.line()), OPEN);
  const closed = screen();
  assert.deepEqual(shape(closed.line()), { kind: "none", controls: [] }, "a closed panel still needs a readable conversation");
});

test("item 3: Close is drawn and parks the panel's terminal while terminals() does not list the secretary", () => {
  const d = opened();
  d.terminals = [{ name: "worker", address: "makiba/t2" }];
  assert.deepEqual(shape(d.line({ ok: true, words: { half: "h", whole: "w", close: "c", open: "o" } })), OPEN);
  d.press("close", { name: null });
  d.runAll();
  assert.deepEqual(d.ran, [PARK]);
  assert.deepEqual(d.state.panel, PANEL_CLOSED);
  assert.equal(d.state.owned, null);
});

test("item 4: a secretary now at another address: the controls act on the shown (old) terminal and its pane", () => {
  const d = opened({ height: 600 });
  d.terminals = [{ name: "secretary", address: OTHER }];
  d.refresh();
  assert.deepEqual(d.state.owned, { address: ADDRESS, pane: "p9" });
  d.press("whole");
  d.runAll();
  assert.deepEqual(d.ran, [UP]);
  d.press("close");
  d.runAll();
  assert.deepEqual(d.ran, [UP, PARK], "Close parks the terminal that is shown, not the new one");
  assert.deepEqual(d.state.panel, PANEL_CLOSED);
  d.ran = [];
  d.panes = [SCREEN];
  d.press("open");
  d.runAll();
  assert.deepEqual(d.ran, [{ name: "terminal.keep", args: { terminal: OTHER, place: "down" } }], "Open then shows the new one");
});

test("item 5: the panel's pane in another tab with the same pane id is not the panel's: closed with no command", () => {
  const d = opened();
  d.panes = [SCREEN, { ...BELOW, tab: "tab-b" }];
  d.refresh();
  assert.deepEqual(d.state.panel, PANEL_CLOSED);
  assert.equal(d.state.owned, null);
  assert.deepEqual(d.out, []);

  const p = opened();
  p.panes = [SCREEN, { ...BELOW, tab: "tab-b" }];
  p.press("whole");
  p.press("close");
  assert.deepEqual(p.out, [], "Half, Whole and Close never act on it there");
  assert.deepEqual(p.state.panel, PANEL_CLOSED);

  const m = opened();
  m.panes = [{ ...SCREEN, tab: "tab-c" }, BELOW];
  m.press("whole");
  assert.deepEqual(m.out, [], "the screen moved to another tab: the pane is no longer below it");
  assert.deepEqual(m.state.panel, PANEL_CLOSED);
});

test("item 5: an open whose kept pane appears in another tab than the screen's gives up with no focus", () => {
  const d = screen();
  d.press("open");
  d.runAll();
  d.panes = [SCREEN, { ...BELOW, tab: "tab-b" }];
  d.timer.tick();
  assert.deepEqual(d.out, []);
  d.runAll();
  assert.deepEqual(d.ran, [KEEP]);
  assert.equal(d.state.error, "the secretary's pane is not in the screen's tab");
  assert.deepEqual(d.state.panel, PANEL_CLOSED);
  assert.equal(d.state.busy, false);
  assert.equal(d.state.wait, null);
});

test("item 6: a Refresh during an open checks the secretary again; no secretary or another address stops it", () => {
  // While the first park is still out.
  const a = screen({ panes: [SCREEN, OWN] });
  a.press("open");
  const park = a.take();
  a.refresh(null);
  assert.equal(commandWanted(a.state, park), false, "the park not yet started is not run");
  assert.equal(a.state.busy, false);
  a.feed({ type: "command_done", id: park.id });
  assert.equal(a.state.wait, null, "a late end starts no wait");

  // While the first keep is still out (no own pane).
  const k = screen();
  k.press("open");
  const keep = k.take();
  k.refresh(null);
  assert.equal(commandWanted(k.state, keep), false);
  assert.equal(k.state.busy, false);

  // While the open waits for the kept pane.
  const w = screen({ panes: [SCREEN, OWN] });
  w.press("open");
  w.runAll();
  w.terminals = [{ name: "secretary", address: OTHER }];
  w.refresh();
  assert.equal(w.state.wait, null);
  assert.equal(w.state.busy, false);
  w.panes = [SCREEN];
  const reads = w.reads;
  w.timer.tick();
  assert.equal(w.reads, reads, "no keep of the old terminal follows");
  assert.deepEqual(w.ran, [PARK]);

  // The same secretary: the open goes on.
  const s = screen();
  s.press("open");
  s.runAll();
  s.refresh();
  assert.ok(s.state.wait);
  s.panes = [SCREEN, BELOW];
  s.timer.tick();
  s.runAll();
  assert.deepEqual(s.ran, [KEEP, FOCUS]);
  assert.equal(s.state.panel.size, "half");
});

test("item 7: after a drag while Whole, Half moves the border to where it was before Whole", () => {
  const d = opened({ height: 600 });
  d.press("whole");
  d.runAll();
  d.feed({ type: "screen_size", height: 120 });
  d.feed({ type: "screen_size", height: 200 });
  d.press("half");
  d.runAll();
  assert.deepEqual(d.ran, [UP, DOWN(400)]);
  assert.equal(d.state.panel.size, "half");
  assert.equal(d.state.moved, 0);

  const big = opened({ height: 600 });
  big.press("whole");
  big.runAll();
  big.feed({ type: "screen_size", height: 650 });
  big.press("half");
  assert.deepEqual(big.out, [], "dragged past where it was: nothing to move");
  assert.equal(big.state.panel.size, "half");
});

test("item 8: the panel line's keys: Left/Right move the cursor, Enter or Space presses", () => {
  const controls = [{ id: "half" }, { id: "whole" }, { id: "close" }];
  assert.deepEqual(panelKey({ controls, cursor: 0, key: "right" }), { cursor: 1, press: null });
  assert.deepEqual(panelKey({ controls, cursor: 2, key: "right" }), { cursor: 0, press: null });
  assert.deepEqual(panelKey({ controls, cursor: 0, key: "left" }), { cursor: 2, press: null });
  assert.deepEqual(panelKey({ controls, cursor: 1, key: "tab" }), { cursor: 2, press: null });
  assert.deepEqual(panelKey({ controls, cursor: 1, key: "l" }), { cursor: 2, press: null });
  assert.deepEqual(panelKey({ controls, cursor: 1, key: "h" }), { cursor: 0, press: null });
  assert.deepEqual(panelKey({ controls, cursor: 1, key: "enter" }), { cursor: 1, press: "whole" });
  assert.deepEqual(panelKey({ controls, cursor: 2, key: "space" }), { cursor: 2, press: "close" });
  assert.deepEqual(panelKey({ controls, cursor: 7, key: "enter" }), { cursor: 0, press: "half" }, "a cursor past the end is 0");
  assert.deepEqual(panelKey({ controls, cursor: 1, key: "x" }), { cursor: 1, press: null });
  assert.deepEqual(panelKey({ controls: [], cursor: 1, key: "enter" }), { cursor: 0, press: null });
  // Keyboard only: Whole, Half, Close through the reducer (the line's first control is Quarter, Issue #120).
  const d = opened({ height: 600 });
  let cursor = 0;
  for (const key of ["right", "right", "enter", "left", "enter", "right", "right", "enter"]) {
    const got = panelKey({ controls: d.line().controls, cursor, key });
    cursor = got.cursor;
    if (got.press !== null) {
      d.press(got.press);
      d.runAll();
    }
  }
  assert.deepEqual(d.ran, [UP, DOWN(600 - KEEP_PX), PARK]);
  assert.deepEqual(d.state.panel, PANEL_CLOSED);
});

test("comment 1: after refresh_failed, an open's command planned but not started is not run and frees the line", () => {
  const d = screen({ panes: [SCREEN, OWN] });
  d.press("open");
  const park = d.take();
  d.feed({ type: "refresh_failed" });
  assert.equal(commandWanted(d.state, park), false);
  assert.equal(d.end(park), false);
  assert.deepEqual(d.ran, []);
  assert.equal(d.state.busy, false);
  d.press("open");
  assert.equal(d.out.length, 1, "a new open runs");
});

test("comment 2: an open that gave up drops its keep; that keep's late refusal leaves a newer open alone", () => {
  const d = screen({ panes: [SCREEN, OWN] });
  d.press("open");
  d.runAll();
  d.panes = [SCREEN];
  d.timer.tick();
  const oldKeep = d.take();
  assert.deepEqual(oldKeep.steps, [KEEP]);
  for (let i = 0; i < OPEN_LOOKS + 1; i++) d.timer.tick();
  assert.match(d.state.error, /did not appear/);
  assert.equal(d.state.wait, null);
  assert.equal(d.state.busy, false);
  assert.equal(commandWanted(d.state, oldKeep), false, "the given-up open's keep is no longer pending");
  d.press("open");
  d.runAll();
  assert.equal(d.state.wait.stage, "keeping");
  d.feed({ type: "command_failed", id: oldKeep.id, message: "old keep refused" });
  assert.ok(d.state.wait, "the newer open still waits");
  assert.equal(d.state.busy, true);
  assert.equal(d.state.error, null);
  d.panes = [SCREEN, BELOW];
  d.timer.tick();
  d.runAll();
  assert.equal(d.state.panel.size, "half");
  d.timer.tick(); // Issue #120: the open's sizing
  d.runAll();
  assert.equal(d.state.panel.size, "quarter");
  assert.equal(d.state.busy, false);
});

test("the screen's tab: the one listed pane of the screen's mod", () => {
  assert.equal(SCREEN_MOD, "makiba-screen");
  assert.equal(screenTab([SCREEN, BELOW]), "tab-a");
  assert.equal(screenTab([BELOW]), null);
  assert.equal(screenTab([SCREEN, { ...SCREEN, pane: "s2", tab: "tab-z" }]), null, "several copies: not told");
  assert.equal(screenTab(undefined), null);
});
