// Tests of waiting for the panel's new pane after pane.split (Issue #1,
// after the person's host check of PR #7 at 48ab817: panes() read right
// after pane.split did not list the new pane yet). Runs under `node --test`
// with no herdr-app.
import { test } from "node:test";
import assert from "node:assert/strict";

import { SPLIT_LOOKS, SPLIT_LOOK_MS, lookForNewPane, splitTick } from "../makiba-screen/conversation.js";

const SCREEN = { pane: "s1", tab: "tab-a", terminal: null, mod: "makiba-screen" };
const BEFORE = [SCREEN, { pane: "p2", tab: "tab-m", terminal: "makiba/t1h9", mod: null }];
const MADE = { pane: "p9", tab: "tab-a", terminal: "t7", mod: null };

test("a small fixed number of looks, a short wait between them", () => {
  assert.ok(Number.isInteger(SPLIT_LOOKS) && SPLIT_LOOKS >= 2 && SPLIT_LOOKS <= 20);
  assert.ok(Number.isInteger(SPLIT_LOOK_MS) && SPLIT_LOOK_MS > 0 && SPLIT_LOOK_MS * SPLIT_LOOKS <= 3000 && SPLIT_LOOK_MS >= 100);
});

test("the new pane not listed yet: keep waiting, then it is seen", () => {
  assert.deepEqual(lookForNewPane(BEFORE, BEFORE, "tab-a", 1), { state: "wait" });
  assert.deepEqual(lookForNewPane(BEFORE, BEFORE, "tab-a", SPLIT_LOOKS - 1), { state: "wait" });
  assert.deepEqual(lookForNewPane(BEFORE, [...BEFORE, MADE], "tab-a", 3), { state: "seen", pane: "p9" });
  assert.deepEqual(lookForNewPane(BEFORE, [...BEFORE, MADE], "tab-a", SPLIT_LOOKS), { state: "seen", pane: "p9" });
});

test("still not listed at the last look: give up with the error", () => {
  const got = lookForNewPane(BEFORE, BEFORE, "tab-a", SPLIT_LOOKS);
  assert.equal(got.state, "give_up");
  assert.match(got.error, /not one pane \(0\)/);
  assert.equal(lookForNewPane(BEFORE, BEFORE, "tab-a", 2, 2).state, "give_up");
});

test("several new panes in the tab: give up at once, never wait for one to go", () => {
  const two = [...BEFORE, MADE, { ...MADE, pane: "p10" }];
  assert.equal(lookForNewPane(BEFORE, two, "tab-a", 1).state, "give_up");
});

test("a new pane in another tab is not the panel's: keep waiting", () => {
  const elsewhere = [...BEFORE, { ...MADE, tab: "tab-m" }];
  assert.deepEqual(lookForNewPane(BEFORE, elsewhere, "tab-a", 1), { state: "wait" });
});

test("an unreadable list waits like an unlisted pane, and gives up at the last look", () => {
  assert.deepEqual(lookForNewPane(BEFORE, undefined, "tab-a", 1), { state: "wait" });
  assert.equal(lookForNewPane(BEFORE, undefined, "tab-a", SPLIT_LOOKS).state, "give_up");
});

// A stand-in for herdr-app's cx.timer.every(ms, callback): the test calls
// tick() for each period that passes (no real time passes in the test).
function standInEvery() {
  const timer = { ms: null, callback: null };
  timer.every = (ms, callback) => {
    timer.ms = ms;
    timer.callback = callback;
  };
  timer.tick = () => timer.callback();
  return timer;
}

// What the view does on each tick, without herdr-app: one splitTick.
function view(lists) {
  const v = { wait: null, revision: 0, reads: 0, ended: null };
  v.onTick = () => {
    if (!v.wait) return;
    const list = lists[Math.min(v.reads, lists.length - 1)];
    v.reads += 1;
    const got = splitTick(v.wait, list, v.revision);
    v.wait = got.wait;
    if (got.state !== "wait") v.ended = got;
  };
  return v;
}

test("each timer tick looks once; the pane is seen on a later tick", () => {
  const timer = standInEvery();
  const v = view([BEFORE, BEFORE, [...BEFORE, MADE]]);
  timer.every(SPLIT_LOOK_MS, v.onTick);
  assert.equal(timer.ms, SPLIT_LOOK_MS);
  timer.tick();
  assert.equal(v.reads, 0, "no wait, no look");
  v.wait = { before: BEFORE, tab: "tab-a", looks: 0, revision: 0 };
  timer.tick();
  timer.tick();
  assert.equal(v.ended, null);
  timer.tick();
  assert.deepEqual(v.ended, { state: "seen", pane: "p9", wait: null });
  assert.equal(v.reads, 3);
  timer.tick();
  assert.equal(v.reads, 3, "the wait ended: later ticks do nothing");
});

test("never listed: the wait gives up at the last look", () => {
  const timer = standInEvery();
  const v = view([BEFORE]);
  timer.every(SPLIT_LOOK_MS, v.onTick);
  v.wait = { before: BEFORE, tab: "tab-a", looks: 0, revision: 0 };
  for (let i = 0; i < SPLIT_LOOKS + 3; i++) timer.tick();
  assert.equal(v.ended.state, "give_up");
  assert.match(v.ended.error, /not one pane \(0\)/);
  assert.equal(v.reads, SPLIT_LOOKS);
});

test("a settings change stops the wait without a look; no wait is idle", () => {
  const wait = { before: BEFORE, tab: "tab-a", looks: 0, revision: 0 };
  assert.deepEqual(splitTick(wait, [...BEFORE, MADE], 1), { wait: null, state: "stopped" });
  assert.deepEqual(splitTick(null, BEFORE, 0), { wait: null, state: "idle" });
  assert.deepEqual(splitTick(wait, BEFORE, 0), { wait: { ...wait, looks: 1 }, state: "wait" });
});
