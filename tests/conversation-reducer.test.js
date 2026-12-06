// Tests of the conversation panel's view state machine (Issue #8): the
// panel's lifecycle (what the open made, the moved px, the busy flag, the
// open's wait, drops and the ends of commands) is one pure reducer,
// panelReduce in conversation.js, and main.js only feeds herdr-app's
// answers in. The driver below plays main.js: a stand-in cx.timer.every,
// stand-in terminals() and panes() lists, and command ends released in any
// order. Runs under `node --test` with no herdr-app.
import { test } from "node:test";
import assert from "node:assert/strict";

import {
  PANEL_COMMANDS,
  PANEL_CLOSED,
  PANEL_START,
  KEEP_PX,
  OPEN_LOOKS,
  OPEN_LOOK_MS,
  panelReduce,
  commandWanted,
} from "../makiba-screen/conversation.js";

const ADDRESS = "makiba/t1h9";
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

// A stand-in for herdr-app's cx.timer.every(ms, callback): tick() is one period.
function standInEvery() {
  const timer = { ms: null, callback: null };
  timer.every = (ms, callback) => {
    timer.ms = ms;
    timer.callback = callback;
  };
  timer.tick = () => timer.callback();
  return timer;
}

// What main.js does, without herdr-app: one dispatch per event; commands are
// held until the test ends them (run: done, or fail with a message), which
// lets a test end them late, out of order, or after a drop.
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
  // Takes the oldest command out; runs it when main.js would (commandWanted).
  d.take = () => d.out.shift();
  d.end = (c, failure) => {
    if (failure === undefined) {
      if (!commandWanted(d.state, c)) return false;
      d.ran.push(...c.steps);
      d.feed({ type: "command_done", id: c.id });
    } else {
      d.feed({ type: "command_failed", id: c.id, message: failure });
    }
    return true;
  };
  d.runAll = () => {
    while (d.out.length > 0) d.end(d.take());
  };
  // main.js's followOpen: with no open waiting, nothing is read; each tick
  // passes the screen's height (the open's sizing reads it, Issue #120).
  d.timer.every(OPEN_LOOK_MS, () => {
    if (!d.state.wait) return;
    d.reads += 1;
    d.feed({ type: "tick", panes: d.panes, screenHeight: d.height });
  });
  return d;
}

// Open the panel with no own pane, through to the kept pane seen and
// focused, then the open's sizing (Issue #120: it ends at Quarter, or at
// Half when the height is unknown); from Quarter, Half is pressed, so the
// panel is at the half as these tests start.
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

test("the start: closed, nothing owned, not busy, nothing waits", () => {
  assert.deepEqual(PANEL_START.panel, PANEL_CLOSED);
  assert.equal(PANEL_START.owned, null);
  assert.equal(PANEL_START.moved, 0);
  assert.equal(PANEL_START.error, null);
  assert.equal(PANEL_START.busy, false);
  assert.equal(PANEL_START.wait, null);
  assert.deepEqual(panelReduce(undefined, { type: "nothing" }).state, PANEL_START);
});

test("open with the secretary in its own pane: park, then keep below the screen, then focus", () => {
  const d = screen({ panes: [SCREEN, OWN] });
  assert.equal(d.timer.ms, OPEN_LOOK_MS);
  d.press("open");
  assert.equal(d.state.busy, true);
  assert.equal(d.state.panel.size, "closed", "the panel is not open before the kept pane is seen");
  d.runAll();
  assert.deepEqual(d.ran, [PARK]);
  assert.equal(d.state.wait.stage, "parking");
  d.timer.tick();
  assert.deepEqual(d.out, [], "the own pane is still listed: wait");
  d.panes = [SCREEN];
  d.timer.tick();
  d.runAll();
  assert.deepEqual(d.ran, [PARK, KEEP]);
  assert.equal(d.state.busy, true, "still following the open");
  d.panes = [SCREEN, BELOW];
  d.timer.tick();
  d.runAll();
  assert.deepEqual(d.ran, [PARK, KEEP, FOCUS]);
  assert.deepEqual(d.state.panel, { size: "half", made: true });
  assert.deepEqual(d.state.owned, { address: ADDRESS, pane: "p9" });
  // Issue #120: one tick later the open sizes the panel to a quarter.
  assert.equal(d.state.busy, true, "the open goes on to size the panel");
  d.timer.tick();
  d.runAll();
  assert.deepEqual(d.ran, [PARK, KEEP, FOCUS, { name: "pane.resize", args: { direction: "down", pane: "p9", px: 300 } }]);
  assert.deepEqual(d.state.panel, { size: "quarter", made: true });
  assert.equal(d.state.busy, false);
  assert.equal(d.state.wait, null);
  assert.equal(d.state.error, null);
  const reads = d.reads;
  d.timer.tick();
  assert.equal(d.reads, reads, "the open ended: later ticks read nothing");
});

test("open with no own pane keeps the terminal at once and waits only for its pane", () => {
  const d = screen();
  d.press("open");
  d.runAll();
  assert.deepEqual(d.ran, [KEEP]);
  assert.equal(d.state.wait.stage, "keeping");
  d.panes = [SCREEN, BELOW];
  d.timer.tick();
  d.runAll();
  assert.deepEqual(d.ran, [KEEP, FOCUS]);
  assert.equal(d.state.panel.size, "half");
});

test("nothing happens: a press while busy, no secretary terminal, ticks while closed", () => {
  const d = screen();
  for (let i = 0; i < 5; i++) d.timer.tick();
  assert.equal(d.reads, 0, "the timer reads nothing while no open waits");
  d.press("open");
  const busy = d.state;
  d.press("open");
  d.press("close");
  assert.equal(d.state, busy, "a press while busy does nothing");
  assert.equal(d.out.length, 1);

  const none = screen({ terminals: [{ name: "worker", address: "makiba/t2" }] });
  none.press("open");
  assert.equal(none.state, PANEL_START);
  const twice = screen({ terminals: [...TERMINALS, { name: "secretary", address: "makiba/t7" }] });
  twice.press("open");
  assert.equal(twice.state, PANEL_START, "several terminals of that name: nothing is shown");
  const unread = screen({ terminals: null });
  unread.press("open");
  assert.equal(unread.state, PANEL_START);
  const nameless = screen();
  nameless.press("open", { name: null });
  assert.equal(nameless.state, PANEL_START);
  assert.deepEqual(none.out, []);
});

test("an open the own pane of which cannot be told apart stops with the error", () => {
  const d = screen({ panes: [SCREEN, OWN, { ...OWN, pane: "p3" }] });
  d.press("open");
  assert.deepEqual(d.out, []);
  assert.equal(d.state.busy, false);
  assert.match(d.state.error, /several panes/);
});

test("Whole moves the border up by the screen less KEEP_PX, Half moves it back by the same", () => {
  const d = opened({ height: 600 });
  d.press("whole");
  assert.equal(d.state.panel.size, "half", "the size changes once the resize ran");
  d.runAll();
  assert.deepEqual(d.ran, [{ name: "pane.resize", args: { direction: "up", pane: "p9", px: 600 - KEEP_PX } }]);
  assert.equal(d.state.panel.size, "whole");
  assert.equal(d.state.moved, 600 - KEEP_PX);
  assert.equal(d.state.busy, false);
  d.press("half");
  d.runAll();
  assert.deepEqual(d.ran.at(-1), { name: "pane.resize", args: { direction: "down", pane: "p9", px: 600 - KEEP_PX } });
  assert.equal(d.state.panel.size, "half");
  assert.equal(d.state.moved, 0);
});

test("Whole before the screen's height is known runs nothing and says why; Half from half runs nothing", () => {
  const d = opened({ height: null });
  d.press("whole");
  assert.deepEqual(d.out, []);
  assert.match(d.state.error, /height is not known/);
  assert.equal(d.state.panel.size, "half");
  d.press("half");
  assert.deepEqual(d.out, []);
  assert.equal(d.state.panel.size, "half");
});

test("Close parks the terminal and forgets the pane; Open after it is a fresh open", () => {
  const d = opened();
  d.press("close");
  d.runAll();
  assert.deepEqual(d.ran, [PARK]);
  assert.deepEqual(d.state.panel, PANEL_CLOSED);
  assert.equal(d.state.owned, null);
  assert.equal(d.state.busy, false);
  d.panes = [SCREEN];
  d.ran = [];
  d.press("open");
  d.runAll();
  assert.deepEqual(d.ran, [KEEP]);
});

test("Close from Whole leaves no moved px behind", () => {
  const d = opened();
  d.press("whole");
  d.runAll();
  d.press("close");
  d.runAll();
  assert.equal(d.state.moved, 0);
  assert.deepEqual(d.state.panel, PANEL_CLOSED);
});

test("the pane below the screen gone: a Refresh or a press closes the panel with no command", () => {
  const d = opened();
  d.panes = [SCREEN, BELOW];
  d.feed({ type: "refresh_ok", panes: d.panes });
  assert.equal(d.state.panel.size, "half", "still listed: kept open");
  d.feed({ type: "refresh_ok", panes: undefined });
  assert.equal(d.state.panel.size, "half", "panes unreadable: nothing is concluded");
  d.feed({ type: "refresh_ok", panes: [SCREEN] });
  assert.deepEqual(d.state.panel, PANEL_CLOSED);
  assert.equal(d.state.owned, null);
  assert.deepEqual(d.out, []);

  const p = opened();
  p.panes = [SCREEN, { ...BELOW, pane: "p11" }];
  p.press("close");
  assert.deepEqual(p.out, [], "the pane moved elsewhere: no park of a pane the panel did not make");
  assert.deepEqual(p.state.panel, PANEL_CLOSED);
  assert.equal(p.state.error, null);

  const u = opened();
  u.panes = undefined;
  u.press("close");
  assert.deepEqual(u.out, []);
  assert.equal(u.state.panel.size, "half");
  assert.equal(u.state.error, "herdr-app's panes could not be read");
});

test("a Refresh while an open is followed does not close it", () => {
  const d = screen();
  d.press("open");
  d.runAll();
  d.feed({ type: "refresh_ok", panes: [SCREEN] });
  assert.ok(d.state.wait, "busy: the reconcile waits for the open");
});

for (const drop of [{ type: "refresh_failed" }, { type: "settings_changed" }]) {
  test(`${drop.type} while an open is followed ends it; later ticks and ends change nothing`, () => {
    const d = screen({ panes: [SCREEN, OWN] });
    d.press("open");
    d.runAll();
    d.panes = [SCREEN];
    d.timer.tick();
    const keep = d.take();
    d.feed(drop);
    assert.equal(d.state.wait, null);
    assert.equal(d.state.busy, false);
    assert.deepEqual(d.state.panel, PANEL_CLOSED);
    const reads = d.reads;
    d.panes = [SCREEN, BELOW];
    d.timer.tick();
    assert.equal(d.reads, reads, "no open waits: the timer reads nothing");
    const before = d.state;
    d.feed({ type: "command_done", id: keep.id });
    d.feed({ type: "command_failed", id: keep.id, message: "late" });
    assert.equal(d.state, before, "the end of a command from before the drop changes nothing");
    assert.deepEqual(d.state.panel, PANEL_CLOSED);
  });

  test(`${drop.type} before the open's park ends: its late end starts no wait`, () => {
    const d = screen({ panes: [SCREEN, OWN] });
    d.press("open");
    const park = d.take();
    d.feed(drop);
    d.feed({ type: "command_done", id: park.id });
    assert.equal(d.state.wait, null);
    assert.equal(d.state.busy, false);
    d.feed({ type: "command_failed", id: park.id, message: "late refusal" });
    assert.equal(d.state.error, null, "a late refusal of a dropped press is not shown");
  });

  test(`${drop.type} while Whole keeps the panel, its pane and the moved px (Issue #9)`, () => {
    const d = opened({ height: 600 });
    d.press("whole");
    d.runAll();
    d.ran = [];
    d.feed(drop);
    assert.deepEqual(d.state.panel, { size: "whole", made: true });
    assert.equal(d.state.moved, 600 - KEEP_PX);
    assert.deepEqual(d.out, [], "nothing is run: the panel's pane is still the panel's");
  });
}

test("a drop with the panel at half runs nothing and keeps it open (Issue #9)", () => {
  const d = opened();
  d.feed({ type: "refresh_failed" });
  assert.deepEqual(d.out, []);
  assert.deepEqual(d.state.panel, { size: "half", made: true });
});

test("an older open's late refusal leaves a newer open alone", () => {
  const d = screen({ panes: [SCREEN, OWN] });
  d.press("open");
  d.runAll();
  d.panes = [SCREEN];
  d.timer.tick();
  const oldKeep = d.take();
  d.feed({ type: "refresh_failed" });
  d.press("open");
  d.runAll();
  assert.equal(d.state.wait.stage, "keeping");
  d.feed({ type: "command_failed", id: oldKeep.id, message: "old" });
  assert.ok(d.state.wait, "the newer open still waits");
  assert.equal(d.state.error, null);
  assert.equal(d.state.busy, true);
  d.panes = [SCREEN, BELOW];
  d.timer.tick();
  d.runAll();
  assert.equal(d.state.panel.size, "half");
  d.timer.tick(); // Issue #120: the open's sizing
  d.runAll();
  assert.equal(d.state.panel.size, "quarter");
  assert.equal(d.state.busy, false);
});

test("a refused press shows why and frees the line; a refused step of an open ends the open", () => {
  const d = screen();
  d.press("open");
  d.end(d.take(), "no such terminal");
  assert.equal(d.state.error, "herdr-app refused: no such terminal");
  assert.equal(d.state.busy, false);
  assert.equal(d.state.wait, null);

  const f = screen();
  f.press("open");
  f.runAll();
  f.panes = [SCREEN, BELOW];
  f.timer.tick();
  f.end(f.take(), "focus refused");
  assert.equal(f.state.error, "herdr-app refused: focus refused");
  assert.equal(f.state.busy, false);
  assert.equal(f.state.wait, null);

  const k = screen({ panes: [SCREEN, OWN] });
  k.press("open");
  k.runAll();
  k.panes = [SCREEN];
  k.timer.tick();
  k.end(k.take(), "keep refused");
  assert.equal(k.state.wait, null);
  assert.equal(k.state.busy, false);
  assert.deepEqual(k.state.panel, PANEL_CLOSED);
  const reads = k.reads;
  k.timer.tick();
  assert.equal(k.reads, reads);
  // The line is free again: a new press runs.
  k.press("open");
  assert.equal(k.out.length, 1);
});

test("an open gives up after its looks with the error, and frees the line", () => {
  const d = screen({ panes: [SCREEN, OWN] });
  d.press("open");
  d.runAll();
  for (let i = 0; i < OPEN_LOOKS + 3; i++) d.timer.tick();
  assert.equal(d.reads, OPEN_LOOKS);
  assert.match(d.state.error, /own pane did not go after/);
  assert.equal(d.state.busy, false);
  assert.equal(d.state.wait, null);
  assert.deepEqual(d.ran, [PARK]);
});

test("a command planned before a settings change is not run; only a pending command is (Issue #9)", () => {
  const d = opened();
  d.press("whole");
  const resize = d.take();
  d.feed({ type: "settings_changed" });
  assert.equal(commandWanted(d.state, resize), false);
  assert.equal(d.end(resize), false);
  assert.deepEqual(d.ran, []);
  assert.equal(commandWanted(d.state, { type: "run", id: 99, steps: [], revision: null }), false);
  assert.equal(commandWanted(d.state, { type: "run", id: 99, steps: [], revision: d.state.revision }), false, "not pending");
  d.feed({ type: "command_skipped", id: resize.id });
  assert.equal(d.state.busy, false, "the skipped press frees the line");
  d.press("close");
  const close = d.take();
  assert.equal(commandWanted(d.state, close), true, "pending, at the current revision");
  assert.equal(commandWanted(d.state, null), false);
});

test("the reducer never changes the state it is given", () => {
  const d = opened();
  const frozen = JSON.parse(JSON.stringify(d.state));
  const at = d.state;
  panelReduce(at, { type: "press", id: "whole", name: "secretary", on: "makiba", terminals: TERMINALS, panes: [SCREEN, BELOW], screenHeight: 600 });
  panelReduce(at, { type: "settings_changed" });
  panelReduce(at, { type: "refresh_ok", panes: [SCREEN] });
  assert.deepEqual(JSON.parse(JSON.stringify(at)), frozen);
});
