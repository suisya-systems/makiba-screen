// Tests of the screen's own re-read of the model (Issue #101) and the read
// after an act drawn in place (Issue #104): reread.js's decisions, and the
// real screen (main.js under node, on a stand-in of herdr-app whose
// `screen model` read the test can hold) driven through the timers it
// registers. A tick reads once, only `screen model`, never while a read is
// out, a confirmation is open, an act runs or owes its read, or the settings
// changed; a read of the same answer redraws nothing; a changed answer is
// drawn with no "Loading…" phase, the layout and the keys' cursor kept; a
// model from before an act is never drawn after it. Runs under
// `node --test` with no herdr-app.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

register("./reread-stand-in/loader.mjs", import.meta.url);
const host = await import("./reread-stand-in/host.mjs");
const { REREAD_MS, SETTLE_MS, tickWants, actsBusy, readKey, inPlaceApply, keepCursor, settleAim } = await import(
  "../makiba-screen/reread.js"
);
const { drawCursor } = await import("../makiba-screen/range-pick.js");
const { ACT_START } = await import("../makiba-screen/acts.js");
const { RESTART_START } = await import("../makiba-screen/restart.js");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");

const text = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const ANSWERS = "./fixtures/model-interface-2-answers-ranges.json";
const THEME = { background: "#fafaf9", foreground: "#1c1917", border: "#e7e5e4", muted: "#78716c" };

// The fixture's model with `change` applied, as makiba's stdout.
function stdout(change = () => {}) {
  const doc = JSON.parse(text(ANSWERS));
  change(doc.model);
  return JSON.stringify(doc);
}
const aged = (s) => (m) => {
  m.top.heartbeat_age_s = s;
  m.top.words.running = `Running · updated ${s} s ago`;
};
// An entry 306 drawn before 307 (its answer buttons come first).
const withEntryBefore = (m) => {
  const e = JSON.parse(JSON.stringify(m.answers.entries[0]));
  e.id = 306;
  e.lines = { yes: "makiba answer 306 yes", no: "makiba answer 306 no" };
  m.answers.entries.unshift(e);
};
const without307 = (m) => {
  m.answers.entries = [];
};

// ---------------------------------------------------------------------------
// reread.js

const idle = { checking: false, phase: "ok", reading: false, restart: RESTART_START, act: ACT_START, sendsOut: 0, others: [] };

test("the interval is short: 15 s (Issue #220)", () => {
  assert.equal(REREAD_MS, 15000);
  assert.ok(SETTLE_MS > 0 && SETTLE_MS < REREAD_MS);
});

test("tickWants reads only with a model or an error shown, no read out and no act busy", () => {
  assert.deepEqual(tickWants(idle), { read: true });
  assert.equal(tickWants({ ...idle, phase: "error" }).read, true, "a read error is read again");
  for (const phase of ["idle", "loading", "changed", "checking", undefined]) {
    assert.equal(tickWants({ ...idle, phase }).read, false, String(phase));
  }
  assert.equal(tickWants({ ...idle, checking: true }).read, false, "herdr-app's check");
  assert.equal(tickWants({ ...idle, reading: true }).read, false, "a read out");
  for (const phase of ["confirming", "running"]) {
    assert.equal(tickWants({ ...idle, act: { ...ACT_START, phase } }).read, false, `answer ${phase}`);
    assert.equal(tickWants({ ...idle, restart: { ...RESTART_START, phase } }).read, false, `restart ${phase}`);
    assert.equal(tickWants({ ...idle, others: [{ phase }] }).read, false, `a later act ${phase}`);
  }
  assert.equal(tickWants({ ...idle, act: { ...ACT_START, readQueued: true } }).read, false, "an answer owes its read");
  assert.equal(tickWants({ ...idle, restart: { ...RESTART_START, readQueued: true } }).read, false, "a restart owes its read");
  assert.equal(tickWants({ ...idle, sendsOut: 1 }).read, false, "a send out");
  assert.equal(tickWants({ ...idle, others: [{ phase: "idle" }] }).read, true);
  assert.equal(tickWants(null).read, false);
  assert.equal(actsBusy(idle), false);
});

test("readKey and inPlaceApply: the same answer is not drawn again; a changed one is, unless an act is busy", () => {
  const a = { ran: "/abs/makiba screen model", answer: { ok: true, model: JSON.parse(stdout()).model } };
  const same = { ran: "/abs/makiba screen model", answer: { ok: true, model: JSON.parse(stdout()).model } };
  const older = { ran: "/abs/makiba screen model", answer: { ok: true, model: JSON.parse(stdout(aged(96))).model } };
  assert.equal(readKey(a), readKey(same));
  assert.notEqual(readKey(a), readKey(older), "an age that counted up is a change");
  assert.notEqual(readKey({ ran: null, answer: { ok: false, message: "x" } }), readKey({ ran: null, answer: { ok: false, message: "y" } }));
  assert.equal(inPlaceApply(readKey(a), same, false).apply, false, "unchanged: no redraw");
  assert.equal(inPlaceApply(readKey(a), older, false).apply, true);
  assert.equal(inPlaceApply(null, a, false).apply, true, "nothing drawn yet");
  assert.equal(inPlaceApply(readKey(a), older, true).apply, false, "an act busy: dropped");
});

test("keepCursor, drawCursor and settleAim keep the cursor on its control, else at its index", () => {
  const before = [{ id: "a" }, { id: "b" }, { id: "c", inList: true }];
  const aim = keepCursor(before, 2);
  assert.deepEqual(aim, { id: "c", inList: true, at: 2 });
  assert.equal(keepCursor([], 0), null);
  // A control added before it: the border and the cursor follow the id.
  const after = [{ id: "x" }, ...before];
  let state = { cursor: 2, aim };
  const borders = after.map((c, i) => {
    const at = drawCursor(state, i, { id: c.id, inList: c.inList === true });
    state = { cursor: at.cursor, aim: at.aim };
    return at.border;
  });
  assert.deepEqual(borders, [false, false, false, true]);
  assert.equal(state.cursor, 3);
  assert.equal(state.aim, null, "drawn: nothing left to settle");
  // Its control gone: the cursor stays at its index, within the controls drawn.
  assert.deepEqual(settleAim(aim, 5), { cursor: 2, settle: true });
  assert.deepEqual(settleAim(aim, 2), { cursor: 1, settle: true });
  assert.deepEqual(settleAim(aim, 0), { cursor: 0, settle: false });
  assert.deepEqual(settleAim({ id: "pick:1", inList: false }, 5), { cursor: 0, settle: false }, "a pick's aim as before");
});

// ---------------------------------------------------------------------------
// The real screen on the stand-in.

// A screen whose first read has arrived. The cx keeps each timer by its
// interval, counts notify calls and records the phase at each, and reports
// the root focused.
async function openScreen(first = stdout()) {
  host.setModel(first);
  host.setTheme(THEME);
  host.setAnswer(() => ({ code: 0, stdout: "", stderr: "" }));
  host.calls.length = 0;
  globalThis.localStorage = { getItem: () => JSON.stringify({ program: "/abs/makiba", prefixText: "" }), setItem() {} };
  const spawned = [];
  const timers = new Map();
  const seen = { notify: 0, phases: [], focusCalls: 0 };
  let screen;
  const cx = {
    notify() {
      seen.notify += 1;
      seen.phases.push(screen.state.phase);
    },
    focus_handle: () => ({ is_focused: () => true, focus: () => (seen.focusCalls += 1) }),
    timer: {
      every(ms, f) {
        timers.set(ms, f);
      },
    },
    bind_keys() {},
    stop_propagation() {},
    spawn(f) {
      spawned.push(f(cx));
    },
  };
  screen = new MakibaScreen();
  screen.init({}, cx);
  let done = 1;
  const settle = async () => {
    for (;;) {
      await new Promise((r) => setImmediate(r));
      if (done >= spawned.length) break;
      const now = spawned.length;
      await Promise.all(spawned.slice(done, now));
      done = now;
    }
  };
  await settle();
  assert.equal(screen.state.phase, "ok", screen.state.message);
  const tick = () => timers.get(REREAD_MS)(cx);
  const reset = () => {
    host.calls.length = 0;
    seen.notify = 0;
    seen.phases.length = 0;
    seen.focusCalls = 0;
  };
  return { screen, cx, settle, timers, seen, tick, reset };
}

const verbs = () => host.calls.map((c) => c.args.join(" "));
// Issue #259: the line an answer runs names the screen and the control pressed.
const VIA = "--via screen --control button:act-yes";

// A model read the test releases: each call waits for the next release(stdout).
function heldReads() {
  const queue = [];
  host.setModel(
    () =>
      new Promise((r) => {
        queue.push(r);
      }),
  );
  return {
    get waiting() {
      return queue.length;
    },
    release(out) {
      const r = queue.shift();
      assert.ok(r, "a read is out");
      r(out);
    },
  };
}

test("the screen registers the re-read timer at REREAD_MS; ticks read once each, only `screen model`", async () => {
  const { screen, settle, timers, tick, reset } = await openScreen();
  assert.ok(timers.has(REREAD_MS), "a cx.timer.every at REREAD_MS");
  reset();
  const held = heldReads();
  tick();
  tick();
  tick();
  assert.deepEqual(verbs(), ["screen model"], "a tick while a read is out reads nothing");
  held.release(stdout(aged(96)));
  await settle();
  tick();
  assert.deepEqual(verbs(), ["screen model", "screen model"], "the next tick reads once");
  held.release(stdout(aged(186)));
  await settle();
  for (const c of host.calls) {
    assert.equal(c.program, "/abs/makiba");
    assert.deepEqual(c.args, ["screen", "model"], "the same vector as Refresh");
  }
  assert.equal(screen.state.phase, "ok");
});

test("a tick whose answer is unchanged redraws nothing", async () => {
  const { screen, settle, tick, reset, seen } = await openScreen();
  const state = screen.state;
  reset();
  tick();
  await settle();
  assert.deepEqual(verbs(), ["screen model"]);
  assert.equal(seen.notify, 0, "no notify");
  assert.equal(screen.state, state, "the state drawn is the same object");
});

test("a changed answer from a tick is drawn in place: no Loading, the layout and the cursor kept, no focus call", async () => {
  for (const width of [null, 1440, 1100]) {
    const { screen, cx, settle, tick, reset, seen } = await openScreen();
    screen.screenWidth = width;
    screen.render(cx);
    const layout = screen.layout;
    const ids = screen.lineControls.map((c) => c.id);
    screen.keyCursor = ids.indexOf("answer-no:307");
    assert.ok(screen.keyCursor >= 0, `width ${width}`);
    reset();
    const held = heldReads();
    tick();
    assert.equal(screen.state.phase, "ok", `width ${width}: the drawing stays while the read is out`);
    assert.equal(seen.notify, 0, "no notify before the read ends");
    held.release(stdout((m) => (aged(96)(m), withEntryBefore(m))));
    await settle();
    assert.ok(seen.notify >= 1, "the change is drawn");
    assert.ok(!seen.phases.includes("loading"), `width ${width}: no Loading at any notify`);
    assert.equal(screen.state.model.top.heartbeat_age_s, 96);
    screen.render(cx);
    assert.equal(screen.layout, layout, `width ${width}: the layout stays`);
    assert.equal(screen.lineControls[screen.keyCursor].id, "answer-no:307", `width ${width}: the cursor stays on its control`);
    assert.ok(screen.lineControls.some((c) => c.id === "answer-no:306"), "the new entry is drawn");
    assert.equal(seen.focusCalls, 0, "focus is not moved");
  }
});

test("when the cursor's control goes, the cursor stays at its index and the settle timer paints it once", async () => {
  const { screen, cx, settle, timers, tick, reset, seen } = await openScreen();
  screen.render(cx);
  const k = screen.lineControls.map((c) => c.id).indexOf("answer-yes:307");
  screen.keyCursor = k;
  reset();
  host.setModel(stdout(without307));
  tick();
  await settle();
  screen.render(cx);
  assert.ok(!screen.lineControls.some((c) => c.id === "answer-yes:307"));
  assert.equal(screen.keyCursor, Math.min(k, screen.lineControls.length - 1), "not sent back to the first control");
  const n = seen.notify;
  timers.get(SETTLE_MS)(cx);
  assert.equal(seen.notify, n + 1, "one more render for the border");
  timers.get(SETTLE_MS)(cx);
  assert.equal(seen.notify, n + 1, "and only once");
});

test("no tick reads while a confirmation is open, an answer runs, a Refresh is out or the settings changed", async () => {
  const { screen, cx, settle, tick, reset } = await openScreen();
  screen.render(cx);
  reset();
  screen.pressControl("answer-yes:307", cx);
  tick();
  assert.deepEqual(verbs(), [], "a confirmation is open");
  assert.equal(screen.actState.phase, "confirming", "and it stays open");
  let release;
  host.setAnswer(() => new Promise((r) => (release = r)));
  screen.render(cx);
  screen.pressBy("act-yes", "button", cx);
  await new Promise((r) => setImmediate(r));
  tick();
  assert.deepEqual(verbs(), [`answer 307 yes ${VIA}`], "an answer runs");
  release({ code: 0, stdout: "answered 307 yes\n", stderr: "" });
  await settle();
  assert.deepEqual(verbs(), [`answer 307 yes ${VIA}`, "screen model"], "the answer's one read");
  reset();
  const held = heldReads();
  screen.refresh(cx);
  tick();
  assert.deepEqual(verbs(), ["screen model"], "a Refresh is out");
  held.release(stdout());
  await settle();
  reset();
  screen.settingsChanged(cx);
  tick();
  assert.deepEqual(verbs(), [], "the settings changed: only Refresh reads");
});

test("an answer that ends while a tick's read is out: that read is not drawn, the owed read is, in place", async () => {
  const { screen, cx, settle, tick, reset, seen } = await openScreen();
  screen.render(cx);
  reset();
  const held = heldReads();
  tick();
  // The person answers while the tick's read is out.
  screen.pressControl("answer-yes:307", cx);
  screen.render(cx);
  let release;
  host.setAnswer(() => new Promise((r) => (release = r)));
  screen.pressBy("act-yes", "button", cx);
  await new Promise((r) => setImmediate(r));
  release({ code: 0, stdout: "answered 307 yes\n", stderr: "" });
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));
  // The tick's read ends with a model from before the answer.
  const drawnModels = [];
  const notify = cx.notify;
  cx.notify = () => {
    notify();
    drawnModels.push(screen.state.model);
  };
  held.release(stdout(aged(96)));
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));
  assert.ok(!drawnModels.some((m) => m && m.top.heartbeat_age_s === 96), "the pre-answer model is never drawn");
  assert.equal(held.waiting, 1, "the read the answer owes is out");
  held.release(stdout((m) => (aged(97)(m), without307(m))));
  await settle();
  assert.deepEqual(verbs(), ["screen model", `answer 307 yes ${VIA}`, "screen model"]);
  assert.equal(screen.state.model.answers.entries.length, 0, "the owed read is drawn");
  assert.ok(!seen.phases.includes("loading"), "never Loading");
  cx.notify = notify;
});

test("the read after an answer (#104) shows no Loading and keeps the layout", async () => {
  for (const width of [null, 1440]) {
    const { screen, cx, settle, reset, seen } = await openScreen();
    screen.screenWidth = width;
    screen.render(cx);
    const layout = screen.layout;
    reset();
    host.setAnswer(() => ({ code: 0, stdout: "answered 307 no\n", stderr: "" }));
    host.setModel(stdout(without307));
    screen.pressControl("answer-no:307", cx);
    screen.render(cx);
    screen.pressBy("act-yes", "button", cx);
    await settle();
    assert.deepEqual(verbs(), [`answer 307 no ${VIA}`, "screen model"], "one answer, one read");
    assert.ok(!seen.phases.includes("loading"), `width ${width}: no Loading at any notify`);
    assert.equal(screen.state.phase, "ok");
    assert.equal(screen.state.model.answers.entries.length, 0);
    screen.render(cx);
    assert.equal(screen.layout, layout, `width ${width}: the layout stays`);
    assert.ok(screen.keyCursor < screen.lineControls.length);
  }
});

test("the read after a restart (#104) is in place too; Refresh still shows Loading", async () => {
  const { screen, cx, settle, reset, seen } = await openScreen();
  reset();
  host.setModel(stdout(aged(96)));
  screen.restartRun([{ type: "read" }], cx);
  await settle();
  assert.deepEqual(verbs(), ["screen model"]);
  assert.ok(!seen.phases.includes("loading"));
  assert.equal(screen.state.model.top.heartbeat_age_s, 96);
  reset();
  screen.refresh(cx);
  assert.equal(screen.state.phase, "loading", "the Refresh button is as before");
  await settle();
});

test("main.js: both timers only outside herdr-app's check; a tick calls nothing but the in-place read", () => {
  const src = text("../makiba-screen/main.js");
  assert.ok(src.includes("if (!checking()) cx.timer.every(REREAD_MS, (cx) => this.tick(cx));"));
  assert.match(src, /if \(!checking\(\)\)\s*cx\.timer\.every\(SETTLE_MS,/);
  const body = (name) => {
    const at = src.indexOf(`\n  ${name}(`);
    assert.ok(at >= 0, name);
    return src.slice(at, src.indexOf("\n  }\n", at));
  };
  const tick = body("tick");
  for (const word of ["sender", "restarter", "actor", "historyReader", "historyEvent", "refresh(", "dispatch("]) {
    assert.ok(!tick.includes(word), `tick: ${word}`);
  }
  const inPlace = body("readInPlace");
  for (const word of ['"loading"', "historyEvent", "historyReader", "sender", "restarter", "actor."]) {
    assert.ok(!inPlace.includes(word), `readInPlace: ${word}`);
  }
  for (const name of ["actRun", "restartRun"]) {
    const b = body(name);
    assert.ok(b.includes('if (command.type === "read") this.readInPlace(cx);'), name);
    assert.ok(!b.includes("this.refresh(cx)"), name);
  }
});
