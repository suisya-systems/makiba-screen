// Tests of Issue #120: the secretary's panel opens at a quarter of the
// height, and its line offers Quarter, Half, Whole and Close. The open
// keeps the terminal below the screen as before (herdr-app's split gives it
// the half); one timer tick after the kept pane is seen, the screen's height
// S at Half is read and the border moves down by S / 2 (pane.resize), so the
// panel is a quarter of the height. Each size is reached from each other
// one by one pane.resize; the Half-after-Whole drag rule keeps working.
// Only terminal.park, terminal.keep, pane.focus and pane.resize are run.
// The driver below plays main.js as tests/conversation-reducer.test.js does,
// with the screen's height passed in each timer tick (main.js followOpen).
// Runs under `node --test` with no herdr-app.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import {
  PANEL_COMMANDS,
  PANEL_START,
  PANEL_WORDS,
  KEEP_PX,
  OPEN_LOOKS,
  OPEN_LOOK_MS,
  panelReduce,
  panelLine,
  panelStep,
  panelPlan,
  sizePlan,
  commandWanted,
  readConversation,
} from "../makiba-screen/conversation.js";
import { controlAction } from "../makiba-screen/cards.js";

const ADDRESS = "makiba/t1h9";
const TERMINALS = [
  { name: "secretary", address: ADDRESS },
  { name: "worker", address: "makiba/t2" },
];
const SCREEN = { pane: "s1", tab: "tab-a", terminal: null, mod: "makiba-screen" };
const OWN_ELSEWHERE = { pane: "p2", tab: "tab-m", terminal: ADDRESS };
const OWN_HERE = { pane: "p2", tab: "tab-a", terminal: ADDRESS };
const BELOW = { pane: "p9", tab: "tab-a", terminal: ADDRESS };

const PARK = { name: "terminal.park", args: { terminal: ADDRESS } };
const KEEP = { name: "terminal.keep", args: { terminal: ADDRESS, place: "down" } };
const FOCUS = { name: "pane.focus", args: { pane: "p9" } };
const DOWN = (px) => ({ name: "pane.resize", args: { direction: "down", pane: "p9", px } });
const UP = (px) => ({ name: "pane.resize", args: { direction: "up", pane: "p9", px } });

const QUARTER = { size: "quarter", made: true };
const HALF = { size: "half", made: true };

// What main.js does, without herdr-app: one dispatch per event; commands are
// held until the test ends them. Each timer tick passes the screen's height
// now (d.height), as main.js's followOpen does.
function screen({ panes = [SCREEN], height = 600 } = {}) {
  const d = { state: PANEL_START, panes, terminals: TERMINALS, height, out: [], ran: [], reads: 0, tickMs: null };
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
  // main.js's followOpen on cx.timer.every(OPEN_LOOK_MS): with no open waiting, nothing is read.
  d.tickMs = OPEN_LOOK_MS;
  d.tick = () => {
    if (!d.state.wait) return;
    d.reads += 1;
    d.feed({ type: "tick", panes: d.panes, screenHeight: d.height });
  };
  d.line = () => panelLine({ conversation: null, terminal: null, state: d.state.panel, available: true });
  return d;
}

// Open with no own pane: keep, the kept pane seen at the half (screen `half`
// px tall), focus, then the sizing tick. Returns the driver with every
// command run and `ran` cleared.
function opened({ height = 600, half = 300 } = {}) {
  const d = screen({ height });
  d.press("open");
  d.runAll();
  d.panes = [SCREEN, BELOW];
  d.height = half;
  d.tick();
  d.runAll();
  d.tick();
  d.runAll();
  d.ran = [];
  return d;
}

test("open: keep, focus at the half, then one tick later the border moves down by half the screen", () => {
  const d = screen({ height: 600 });
  d.press("open");
  d.runAll();
  assert.deepEqual(d.ran, [KEEP]);
  d.panes = [SCREEN, BELOW];
  d.height = 300; // the split gave the screen the half
  d.tick();
  assert.deepEqual(d.state.panel, HALF, "the kept pane is at the half until it is sized");
  d.runAll();
  assert.deepEqual(d.ran, [KEEP, FOCUS]);
  assert.equal(d.state.busy, true, "the open goes on until the panel is sized");
  assert.notEqual(d.state.wait, null);
  d.tick();
  assert.equal(d.out.length, 1);
  assert.deepEqual(d.out[0].steps, [DOWN(150)]);
  assert.deepEqual(d.state.panel, HALF, "the size changes once the resize ran");
  d.runAll();
  assert.deepEqual(d.ran, [KEEP, FOCUS, DOWN(150)]);
  assert.deepEqual(d.state.panel, QUARTER);
  assert.equal(d.state.moved, -150);
  assert.equal(d.state.quarter, 150);
  assert.equal(d.state.busy, false);
  assert.equal(d.state.wait, null);
  assert.equal(d.state.error, null);
  const reads = d.reads;
  d.tick();
  assert.equal(d.reads, reads, "the open ended: later ticks read nothing");

  const line = d.line();
  assert.equal(line.kind, "open");
  assert.deepEqual(line.controls, [
    { id: "quarter", label: "conv.size_quarter", selected: true },
    { id: "half", label: "conv.size_half", selected: false },
    { id: "whole", label: "conv.size_whole", selected: false },
    { id: "close", label: "conv.close", selected: false },
  ]);
});

test("open's goal is the quarter; its first step is still park or keep", () => {
  assert.deepEqual(panelStep(PANEL_START.panel, { type: "open" }), QUARTER);
  const open = (pane) =>
    panelPlan({ before: PANEL_START.panel, after: QUARTER, event: { type: "open" }, address: ADDRESS, pane });
  assert.deepEqual(open("p2"), [PARK]);
  assert.deepEqual(open(null), [KEEP]);
});

test("open with the secretary's own pane: park, keep, focus, then the height read after the split", () => {
  const d = screen({ panes: [SCREEN, OWN_ELSEWHERE], height: 600 });
  d.press("open");
  d.runAll();
  d.panes = [SCREEN];
  d.tick();
  d.runAll();
  d.panes = [SCREEN, BELOW];
  d.height = 300;
  d.tick();
  d.runAll();
  d.tick();
  d.runAll();
  assert.deepEqual(d.ran, [PARK, KEEP, FOCUS, DOWN(150)]);
  assert.deepEqual(d.state.panel, QUARTER);

  // The own pane in the screen's tab: parking it makes the screen taller
  // (400 -> 800), the split halves that (400). The quarter is from the
  // height after the split, never from the height at the press.
  const here = screen({ panes: [SCREEN, OWN_HERE], height: 400 });
  here.press("open");
  here.runAll();
  here.panes = [SCREEN];
  here.height = 800;
  here.tick();
  here.runAll();
  here.panes = [SCREEN, BELOW];
  here.height = 400;
  here.tick();
  here.runAll();
  here.tick();
  here.runAll();
  assert.deepEqual(here.ran, [PARK, KEEP, FOCUS, DOWN(200)]);
  assert.deepEqual(here.state.panel, QUARTER);
  assert.equal(here.state.moved, -200);
});

test("the height unknown at the sizing tick: the open ends at Half and says why; Whole then teaches the quarter", () => {
  const d = screen({ height: 600 });
  d.press("open");
  d.runAll();
  d.panes = [SCREEN, BELOW];
  d.height = null;
  d.tick();
  d.runAll();
  for (let i = 0; i < OPEN_LOOKS; i += 1) {
    d.tick();
    assert.deepEqual(d.out, [], "no height: nothing is resized");
  }
  assert.equal(d.state.wait, null);
  assert.equal(d.state.busy, false);
  assert.deepEqual(d.state.panel, HALF);
  assert.match(d.state.error, /height is not known/);
  assert.deepEqual(d.ran, [KEEP, FOCUS]);
  assert.equal(d.line().controls.find((c) => c.selected).id, "half");

  d.ran = [];
  d.height = 300;
  d.press("whole");
  d.runAll();
  assert.deepEqual(d.ran, [UP(300 - KEEP_PX)]);
  assert.equal(d.state.quarter, 150, "leaving Half with a known height records the quarter");
  d.height = KEEP_PX;
  d.press("quarter");
  d.runAll();
  assert.deepEqual(d.ran.at(-1), DOWN(300 - KEEP_PX + 150));
  assert.deepEqual(d.state.panel, QUARTER);
  assert.equal(d.state.moved, -150);

  const q = screen({ height: 600 });
  q.press("open");
  q.runAll();
  q.panes = [SCREEN, BELOW];
  q.height = null;
  q.tick();
  q.runAll();
  for (let i = 0; i < OPEN_LOOKS; i += 1) q.tick();
  q.ran = [];
  q.height = 300;
  q.press("quarter");
  q.runAll();
  assert.deepEqual(q.ran, [DOWN(150)], "Quarter from Half learns the quarter from the screen's height");
  assert.deepEqual(q.state.panel, QUARTER);
});

test("sizePlan: each size from each other one", () => {
  const plan = (from, to, moved, screenHeight = 450) =>
    sizePlan({ from, to, pane: "p9", screenHeight, moved, quarter: 150 });
  assert.deepEqual(plan("quarter", "half", -150), { ok: true, steps: [UP(150)], moved: 0 });
  assert.deepEqual(plan("half", "quarter", 0), { ok: true, steps: [DOWN(150)], moved: -150 });
  assert.deepEqual(plan("half", "whole", 0, 600), { ok: true, steps: [UP(600 - KEEP_PX)], moved: 600 - KEEP_PX });
  assert.deepEqual(plan("quarter", "whole", -150, 450), {
    ok: true,
    steps: [UP(450 - KEEP_PX)],
    moved: -150 + 450 - KEEP_PX,
  });
  assert.deepEqual(plan("whole", "half", 180, KEEP_PX), { ok: true, steps: [DOWN(180)], moved: 0 });
  assert.deepEqual(plan("whole", "quarter", 180, KEEP_PX), { ok: true, steps: [DOWN(330)], moved: -150 });
  const unknown = sizePlan({ from: "half", to: "quarter", pane: "p9", screenHeight: 300, moved: 0, quarter: null });
  assert.equal(unknown.ok, false);
  assert.deepEqual(unknown.steps, []);
  assert.match(unknown.error, /height is not known/);
});

test("through the reducer: Quarter, Half and Whole each reach each other, one resize a press", () => {
  const d = opened({ height: 600, half: 300 });
  const go = (id, height) => {
    d.height = height;
    d.press(id);
    assert.equal(d.out.length, 1, id);
    d.runAll();
    assert.equal(d.state.panel.size, id);
    return d.ran.at(-1);
  };
  // At Quarter the screen is 450 tall, at Half 300, at Whole KEEP_PX.
  assert.deepEqual(go("half", 450), UP(150), "Quarter -> Half");
  assert.deepEqual(go("quarter", 300), DOWN(150), "Half -> Quarter");
  assert.deepEqual(go("whole", 450), UP(450 - KEEP_PX), "Quarter -> Whole");
  assert.deepEqual(go("quarter", KEEP_PX), DOWN(450 - KEEP_PX), "Whole -> Quarter");
  assert.deepEqual(go("half", 450), UP(150), "Quarter -> Half");
  assert.deepEqual(go("whole", 300), UP(300 - KEEP_PX), "Half -> Whole");
  assert.deepEqual(go("half", KEEP_PX), DOWN(300 - KEEP_PX), "Whole -> Half");
  assert.equal(d.state.moved, 0);
  for (const step of d.ran) assert.equal(step.name, "pane.resize");
});

test("the drag rule: Half after Whole is as today; Quarter and Half after a Whole from Quarter count from Quarter", () => {
  const h = opened();
  h.height = 450;
  h.press("half");
  h.runAll();
  h.ran = [];
  h.height = 600;
  h.press("whole");
  h.runAll();
  h.feed({ type: "screen_size", height: 120 });
  h.feed({ type: "screen_size", height: 200 });
  h.press("half");
  h.runAll();
  assert.deepEqual(h.ran, [UP(600 - KEEP_PX), DOWN(400)], "Half goes back to the height before Whole");
  assert.equal(h.state.moved, 0);

  // Quarter (screen 450) -> Whole, then the person drags the screen to 170.
  const dragged = () => {
    const d = opened();
    d.height = 450;
    d.press("whole");
    d.runAll();
    d.feed({ type: "screen_size", height: 120 });
    d.feed({ type: "screen_size", height: 170 });
    d.ran = [];
    d.height = 170;
    return d;
  };
  const q = dragged();
  q.press("quarter");
  q.runAll();
  assert.deepEqual(q.ran, [DOWN(450 - 170)], "Quarter goes back to the screen's height at Quarter");
  assert.deepEqual(q.state.panel, QUARTER);
  assert.equal(q.state.moved, -150);
  const half = dragged();
  half.press("half");
  half.runAll();
  assert.deepEqual(half.ran, [DOWN(450 - 170 - 150)], "Half lands at the half");
  assert.equal(half.state.moved, 0);

  // Dragged past where it was before Whole: nothing to move back to Quarter.
  const past = opened();
  past.height = 450;
  past.press("whole");
  past.runAll();
  past.feed({ type: "screen_size", height: 500 });
  past.height = 500;
  past.press("quarter");
  assert.deepEqual(past.out, []);
  assert.deepEqual(past.state.panel, QUARTER);
});

test("interruptions: once issued, the sizing resize is counted; before it, the panel stays at Half", () => {
  const sizing = () => {
    const d = screen({ height: 600 });
    d.press("open");
    d.runAll();
    d.panes = [SCREEN, BELOW];
    d.height = 300;
    d.tick();
    d.runAll();
    return d;
  };
  for (const drop of [{ type: "refresh_failed" }, { type: "settings_changed" }]) {
    // Issued and already started by main.js, then the drop: its end counts.
    const d = sizing();
    d.tick();
    const c = d.take();
    assert.equal(commandWanted(d.state, c), true);
    d.feed(drop);
    d.feed({ type: "command_done", id: c.id });
    assert.deepEqual(d.state.panel, QUARTER, drop.type);
    assert.equal(d.state.moved, -150, drop.type);
    assert.equal(d.state.busy, false, drop.type);

    // The drop before the sizing tick: nothing is resized, the panel stays at Half.
    const early = sizing();
    early.feed(drop);
    assert.equal(early.state.wait, null, drop.type);
    early.tick();
    assert.deepEqual(early.out, [], drop.type);
    assert.deepEqual(early.state.panel, HALF, drop.type);
    assert.equal(early.state.moved, 0, drop.type);
    assert.equal(early.state.busy, false, drop.type);
  }
  // A refresh failure after it is issued but before it runs: it still runs.
  const late = sizing();
  late.tick();
  late.feed({ type: "refresh_failed" });
  late.runAll();
  assert.deepEqual(late.ran.at(-1), DOWN(150));
  assert.deepEqual(late.state.panel, QUARTER);
  // A settings change before main.js runs it: skipped, nothing moved, Half.
  const skipped = sizing();
  skipped.tick();
  skipped.feed({ type: "settings_changed" });
  skipped.runAll();
  assert.deepEqual(skipped.ran, [KEEP, FOCUS]);
  assert.deepEqual(skipped.state.panel, HALF);
  assert.equal(skipped.state.moved, 0);
  assert.equal(skipped.state.busy, false);
});

test("a refused sizing resize: the panel stays at Half and says so; Quarter still works", () => {
  const d = screen({ height: 600 });
  d.press("open");
  d.runAll();
  d.panes = [SCREEN, BELOW];
  d.height = 300;
  d.tick();
  d.runAll();
  d.tick();
  d.end(d.take(), "no such pane");
  assert.match(d.state.error, /herdr-app refused: no such pane/);
  assert.deepEqual(d.state.panel, HALF);
  assert.equal(d.state.moved, 0);
  assert.equal(d.state.quarter, 150);
  assert.equal(d.state.busy, false);
  d.ran = [];
  d.press("quarter");
  d.runAll();
  assert.deepEqual(d.ran, [DOWN(150)]);
  assert.deepEqual(d.state.panel, QUARTER);
  assert.equal(d.state.error, null);
});

test("Close from Quarter parks the terminal and forgets the quarter; a new open measures again", () => {
  const d = opened();
  d.press("close");
  d.runAll();
  assert.deepEqual(d.ran, [PARK]);
  assert.equal(d.state.panel.size, "closed");
  assert.equal(d.state.quarter, null);
  assert.equal(d.state.moved, 0);
  d.panes = [SCREEN];
  d.height = 400;
  d.ran = [];
  d.press("open");
  d.runAll();
  d.panes = [SCREEN, BELOW];
  d.height = 200;
  d.tick();
  d.runAll();
  d.tick();
  d.runAll();
  assert.deepEqual(d.ran, [KEEP, FOCUS, DOWN(100)]);
  assert.equal(d.state.quarter, 100);
});

test("the Quarter word, its control, and nothing new asked of herdr-app", () => {
  const model = (words) => ({ conv: { state: "ordinary", name: "secretary", words } });
  assert.equal(readConversation(model({ size_quarter: "Quarter of the column" })).words.quarter, "Quarter of the column");
  assert.equal(readConversation(model({})).words.quarter, "conv.size_quarter");
  assert.equal(PANEL_WORDS.quarter, "conv.size_quarter");
  assert.deepEqual(controlAction("quarter"), { kind: "panel", id: "quarter" });
  assert.deepEqual([...PANEL_COMMANDS].sort(), ["pane.focus", "pane.resize", "terminal.keep", "terminal.park"]);
  // main.js cannot be imported under node: its timer tick is read from its text.
  const src = readFileSync(new URL("../makiba-screen/main.js", import.meta.url), "utf8");
  const follow = src.slice(src.indexOf("followOpen(cx) {"));
  assert.match(
    follow.slice(0, follow.indexOf("\n  }")),
    /type: "tick", panes: listPanes\(\), screenHeight: this\.screenHeight/,
    "each tick of an open passes the screen's height",
  );
});
