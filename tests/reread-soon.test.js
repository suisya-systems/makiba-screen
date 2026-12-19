// Tests of the screen showing makiba's state soon (Issue #220): a read held
// back by an act, a confirmation or a hidden window is made up as soon as
// that ends, by the timer of SETTLE_MS, without waiting for the next tick;
// the read an act already does is not doubled; an unchanged answer is not
// redrawn; a hidden window is not read for. The real screen (main.js under
// node) on a stand-in of herdr-app. Runs under `node --test`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

register("./reread-soon-stand-in/loader.mjs", import.meta.url);
const host = await import("./reread-soon-stand-in/host.mjs");
const { REREAD_MS, SETTLE_MS } = await import("../makiba-screen/reread.js");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");

const FIXTURE = readFileSync(new URL("./fixtures/model-interface-2-answers-ranges.json", import.meta.url), "utf8");
const THEME = { background: "#fafaf9", foreground: "#1c1917", border: "#e7e5e4", muted: "#78716c" };

function stdout(age) {
  const doc = JSON.parse(FIXTURE);
  doc.model.top.heartbeat_age_s = age;
  doc.model.top.words.running = `Running · updated ${age} s ago`;
  return JSON.stringify(doc);
}

async function openScreen(win = { visible: true }) {
  host.setWindow(win);
  host.setModel(FIXTURE);
  host.setTheme(THEME);
  host.setAnswer(() => ({ code: 0, stdout: "", stderr: "" }));
  host.calls.length = 0;
  globalThis.localStorage = { getItem: () => JSON.stringify({ program: "/abs/makiba", prefixText: "" }), setItem() {} };
  const spawned = [];
  const timers = new Map();
  const seen = { notify: 0 };
  const cx = {
    notify() {
      seen.notify += 1;
    },
    focus_handle: () => ({ is_focused: () => true, focus() {} }),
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
  const screen = new MakibaScreen();
  screen.init({}, cx);
  let done = 1; // the first task waits for herdr-app's next command forever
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
  screen.render(cx);
  host.calls.length = 0;
  seen.notify = 0;
  const tick = () => timers.get(REREAD_MS)(cx);
  const look = () => timers.get(SETTLE_MS)(cx);
  const press = (id) => {
    screen.pressBy(id, "button", cx);
    screen.render(cx);
  };
  return { screen, cx, settle, seen, tick, look, press };
}

const verbs = () => host.calls.map((c) => c.args.join(" "));

test("a cancelled confirmation is read at once, without a tick, and only once", async () => {
  const s = await openScreen();
  s.press("answer-yes:307");
  s.look();
  assert.deepEqual(verbs(), [], "nothing is read while it is open");
  assert.equal(s.screen.actState.phase, "confirming", "and it stays open");
  s.press("act-cancel");
  host.setModel(stdout(96));
  s.look();
  await s.settle();
  assert.deepEqual(verbs(), ["screen model"]);
  assert.equal(s.screen.state.model.top.heartbeat_age_s, 96, "drawn");
  s.look();
  await s.settle();
  assert.deepEqual(verbs(), ["screen model"], "once");
});

test("a tick skipped while a confirmation is open is made up when it closes; an unchanged answer is not redrawn", async () => {
  const s = await openScreen();
  s.press("answer-yes:307");
  s.tick();
  assert.deepEqual(verbs(), [], "the tick skips");
  s.press("act-cancel");
  const state = s.screen.state;
  s.seen.notify = 0;
  s.look();
  await s.settle();
  assert.deepEqual(verbs(), ["screen model"]);
  assert.equal(s.seen.notify, 0, "no redraw");
  assert.equal(s.screen.state, state);
});

test("a read dropped because a confirmation opened while it was out is made up when that closes", async () => {
  const s = await openScreen();
  let release;
  host.setModel(() => new Promise((r) => (release = r)));
  s.tick();
  s.press("answer-yes:307");
  release(stdout(96));
  await s.settle();
  assert.notEqual(s.screen.state.model.top.heartbeat_age_s, 96, "dropped");
  host.setModel(stdout(97));
  s.press("act-cancel");
  s.look();
  await s.settle();
  assert.deepEqual(verbs(), ["screen model", "screen model"]);
  assert.equal(s.screen.state.model.top.heartbeat_age_s, 97);
});

test("the read an act does is the make-up: no second read follows it, and its line stays", async () => {
  const s = await openScreen();
  host.setAnswer(() => ({ code: 0, stdout: "answered 307 yes\n", stderr: "" }));
  s.press("answer-yes:307");
  s.look();
  s.press("act-yes");
  await s.settle();
  // Issue #259: the line names the screen and the control pressed.
  const via = "--via screen --control button:act-yes";
  assert.deepEqual(verbs(), [`answer 307 yes ${via}`, "screen model"]);
  s.look();
  await s.settle();
  assert.deepEqual(verbs(), [`answer 307 yes ${via}`, "screen model"]);
  assert.ok(s.screen.actState.shown, "the outcome line is still shown");
});

test("a hidden window is not read for; once visible, the skipped read is made at once", async () => {
  const s = await openScreen();
  host.setWindow({ visible: false });
  s.tick();
  s.look();
  await s.settle();
  assert.deepEqual(verbs(), [], "hidden");
  host.setWindow({ visible: true });
  s.look();
  await s.settle();
  assert.deepEqual(verbs(), ["screen model"]);
});

test("with no window to ask, a tick reads; nothing held, the look reads nothing", async () => {
  const s = await openScreen(null);
  s.look();
  assert.deepEqual(verbs(), []);
  s.tick();
  await s.settle();
  assert.deepEqual(verbs(), ["screen model"]);
});

test("after the settings changed nothing is made up: only Refresh reads", async () => {
  const s = await openScreen();
  s.press("answer-yes:307");
  s.tick();
  s.screen.settingsChanged(s.cx);
  s.look();
  await s.settle();
  assert.deepEqual(verbs(), []);
});
