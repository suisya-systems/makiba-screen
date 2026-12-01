// Tests of the conversation panel shown by parking and keeping the
// secretary's terminal (Issue #1, after the person's host check of PR #7:
// terminal.show cannot show a terminal that has its own pane elsewhere; it
// only switches to that tab). Open parks the secretary's own pane, if any,
// then keeps the terminal right below the screen; Close parks it again.
// herdr-app finishes park and keep in the background, so the view follows
// an open on a cx.timer.every tick, a stand-in timer here. Runs under
// `node --test` with no herdr-app.
import { test } from "node:test";
import assert from "node:assert/strict";

import {
  PANEL_COMMANDS,
  PANEL_CLOSED,
  OPEN_LOOKS,
  OPEN_LOOK_MS,
  panelStep,
  panelPlan,
  keepPlan,
  focusPlan,
  openTick,
} from "../makiba-screen/conversation.js";

const ADDRESS = "makiba/t1h9";
const HALF = { size: "half", made: true };
const WHOLE = { size: "whole", made: true };
const SCREEN = { pane: "s1", tab: "tab-a", terminal: null, mod: "makiba-screen" };
const OWN = { pane: "p2", tab: "tab-m", terminal: ADDRESS };
const BELOW = { pane: "p9", tab: "tab-a", terminal: ADDRESS };

test("the panel's commands: park, keep, focus and zoom, never a split, show, close or kill", () => {
  assert.deepEqual([...PANEL_COMMANDS].sort(), ["pane.focus", "pane.zoom", "terminal.keep", "terminal.park"]);
  for (const never of ["pane.split", "terminal.show", "pane.close", "terminal.kill", "terminal.send", "terminal.keys"]) {
    assert.ok(!PANEL_COMMANDS.includes(never), never);
  }
  assert.ok(Number.isInteger(OPEN_LOOKS) && OPEN_LOOKS >= 2 && OPEN_LOOKS <= 20);
  assert.ok(OPEN_LOOK_MS >= 100 && OPEN_LOOK_MS * OPEN_LOOKS <= 3000);
});

test("open parks the secretary's own pane first; with none it keeps the terminal below the screen", () => {
  const event = { type: "open", paneListed: true };
  const open = (pane) => panelPlan({ before: PANEL_CLOSED, after: HALF, event, address: ADDRESS, pane });
  assert.deepEqual(panelStep(PANEL_CLOSED, event), HALF);
  assert.deepEqual(open("p2"), [{ name: "terminal.park", args: { terminal: ADDRESS } }]);
  assert.deepEqual(open(null), [{ name: "terminal.keep", args: { terminal: ADDRESS, place: "down" } }]);
  assert.deepEqual(keepPlan(ADDRESS), [{ name: "terminal.keep", args: { terminal: ADDRESS, place: "down" } }]);
  assert.deepEqual(keepPlan(null), []);
  assert.deepEqual(focusPlan("p9"), [{ name: "pane.focus", args: { pane: "p9" } }]);
  assert.deepEqual(focusPlan(null), []);
});

test("Close parks the terminal (it keeps running); Half and Whole zoom its pane", () => {
  const plan = (before, event) =>
    panelPlan({ before, after: panelStep(before, event), event, address: ADDRESS, pane: "p9" });
  assert.deepEqual(plan(HALF, { type: "close" }), [{ name: "terminal.park", args: { terminal: ADDRESS } }]);
  assert.deepEqual(plan(WHOLE, { type: "close" }), [{ name: "terminal.park", args: { terminal: ADDRESS } }]);
  assert.deepEqual(plan(PANEL_CLOSED, { type: "close" }), []);
  assert.deepEqual(plan(HALF, { type: "size", size: "whole" }), [{ name: "pane.zoom", args: { pane: "p9" } }]);
  assert.deepEqual(plan(WHOLE, { type: "size", size: "half" }), [{ name: "pane.zoom", args: { pane: "p9" } }]);
});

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

// What the view does on each tick, without herdr-app: one openTick, and the
// commands it would run (keep once the own pane is gone, focus once seen).
function view(lists) {
  const v = { wait: null, revision: 0, reads: 0, ran: [], ended: null };
  v.onTick = () => {
    if (!v.wait) return;
    const list = lists[Math.min(v.reads, lists.length - 1)];
    v.reads += 1;
    const got = openTick(v.wait, list, v.revision);
    v.wait = got.wait;
    if (got.state === "keep") v.ran.push(...keepPlan(ADDRESS));
    if (got.state === "seen") v.ran.push(...focusPlan(got.pane));
    if (!["wait", "keep"].includes(got.state)) v.ended = got;
  };
  return v;
}

test("ticks: the own pane goes, the terminal is kept, then its pane below the screen is seen and focused", () => {
  const timer = standInEvery();
  const v = view([[SCREEN, OWN], [SCREEN], [SCREEN], [SCREEN, BELOW]]);
  timer.every(OPEN_LOOK_MS, v.onTick);
  assert.equal(timer.ms, OPEN_LOOK_MS);
  timer.tick();
  assert.equal(v.reads, 0, "no open waits: the tick does nothing");
  v.wait = { address: ADDRESS, stage: "parking", looks: 0, revision: 0 };
  for (let i = 0; i < 4; i++) timer.tick();
  assert.deepEqual(v.ran, [
    { name: "terminal.keep", args: { terminal: ADDRESS, place: "down" } },
    { name: "pane.focus", args: { pane: "p9" } },
  ]);
  assert.deepEqual(v.ended, { wait: null, state: "seen", pane: "p9" });
  timer.tick();
  assert.equal(v.reads, 4, "the open ended: later ticks do nothing");
});

test("an open with no own pane waits only for the kept pane", () => {
  const timer = standInEvery();
  const v = view([[SCREEN], [SCREEN, BELOW]]);
  timer.every(OPEN_LOOK_MS, v.onTick);
  v.wait = { address: ADDRESS, stage: "keeping", looks: 0, revision: 0 };
  timer.tick();
  timer.tick();
  assert.deepEqual(v.ran, [{ name: "pane.focus", args: { pane: "p9" } }]);
  assert.equal(v.ended.state, "seen");
});

test("each stage gives up after its looks; the own pane never parked means nothing is kept", () => {
  const stuck = view([[SCREEN, OWN]]);
  stuck.wait = { address: ADDRESS, stage: "parking", looks: 0, revision: 0 };
  for (let i = 0; i < OPEN_LOOKS + 3; i++) stuck.onTick();
  assert.equal(stuck.ended.state, "give_up");
  assert.match(stuck.ended.error, /own pane did not go/);
  assert.deepEqual(stuck.ran, []);
  assert.equal(stuck.reads, OPEN_LOOKS);
  const never = view([[SCREEN]]);
  never.wait = { address: ADDRESS, stage: "keeping", looks: 0, revision: 0 };
  for (let i = 0; i < OPEN_LOOKS + 3; i++) never.onTick();
  assert.match(never.ended.error, /did not appear/);
});

test("a settings change stops the open; several panes of the terminal give up; an unreadable list waits", () => {
  const wait = { address: ADDRESS, stage: "keeping", looks: 0, revision: 0 };
  assert.deepEqual(openTick(wait, [SCREEN, BELOW], 1), { wait: null, state: "stopped" });
  assert.deepEqual(openTick(null, [SCREEN], 0), { wait: null, state: "idle" });
  assert.equal(openTick(wait, [SCREEN, BELOW, { ...BELOW, pane: "p10" }], 0).state, "give_up");
  assert.deepEqual(openTick(wait, undefined, 0), { wait: { ...wait, looks: 1 }, state: "wait" });
});
