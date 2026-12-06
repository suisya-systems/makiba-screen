// Issues #101 and #104 with #96: the range approval is one more act the
// re-read keeps apart from. A tick does not read while a range approval is
// confirming, checking, running or owed its read; the read after the
// approval is drawn in place (no "Loading…"), once. Driven through the
// drawn controls with the range approval's own stand-in (not changed here).
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

register("./range-approve-click-stand-in/loader.mjs", import.meta.url);
const host = await import("./range-approve-click-stand-in/host.mjs");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");
const { REREAD_MS } = await import("../makiba-screen/reread.js");

const FIXTURE = JSON.parse(readFileSync(new URL("./fixtures/model-range-approve-eaa95bb-en.json", import.meta.url), "utf8"));
const THEME = { foreground: "#000", muted: "#666", blocked: "#a00", border: "#ccc", background: "#fff", hover: "#eee" };
const PROGRAM = "/abs/stand-in-makiba";
const ID = 118;

function approved(d) {
  const e = structuredClone(d);
  const g = e.model.ranges.find((x) => x.id === ID);
  g.status = "active";
  g.approve = null;
  g.proposal = null;
  return JSON.stringify(e);
}

// Let every task that can go on go on: the approval may be held, so the
// spawned tasks are not awaited, only the queue is drained.
async function drain() {
  for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r));
}

async function openScreen() {
  const first = FIXTURE;
  host.setModels(JSON.stringify(first), approved(first));
  host.setTheme(THEME);
  host.setApprove(() => ({ code: 0, stdout: `Range ${ID} of loom (proposed)\n{}\n`, stderr: "" }));
  host.calls.length = 0;
  host.inputs.length = 0;
  host.keyboard.holder = null;
  globalThis.localStorage = { getItem: () => JSON.stringify({ program: PROGRAM, prefixText: "" }), setItem() {} };
  const timers = new Map();
  const phases = [];
  let screen = null;
  const cx = {
    notify() {
      if (screen !== null) phases.push(screen.state.phase);
    },
    focus_handle: () => host.focusHandle(),
    timer: {
      every(ms, f) {
        timers.set(ms, f);
      },
    },
    bind_keys() {},
    stop_propagation() {},
    spawn(f) {
      f(cx);
    },
  };
  host.setCx(cx);
  screen = new MakibaScreen();
  screen.init({}, cx);
  await drain();
  host.focusHandle().focus();
  screen.screenWidth = 1440;
  const render = () => {
    host.drawn.byId.clear();
    host.drawn.keyDown.length = 0;
    host.drawn.actions.clear();
    return host.placedTexts(screen.render(cx));
  };
  const click = (id) => {
    const f = host.drawn.byId.get(`control-${id}`);
    assert.equal(typeof f, "function", `${id} is drawn with a click handler`);
    f({}, cx);
  };
  const tick = () => timers.get(REREAD_MS)(cx);
  return { screen, cx, render, click, tick, timers, phases, field: host.inputs[2] };
}

const reads = () => host.calls.filter((c) => c.args[0] === "screen" && c.args[1] === "model").length;
const verbs = () => host.calls.filter((c) => !(c.args[0] === "screen" && c.args[1] === "model"));

test("a tick reads nothing while a range confirmation is open; after Cancel it reads once", async () => {
  const { screen, render, click, tick, timers } = await openScreen();
  assert.ok(timers.has(REREAD_MS));
  assert.equal(screen.state.phase, "ok");
  render();
  click(`range-approve:${ID}`);
  assert.equal(screen.rangeState.phase, "confirming");
  const before = reads();
  tick();
  await drain();
  assert.equal(reads(), before, "no read while confirming");
  assert.equal(screen.rangeState.phase, "confirming", "the confirmation stays open");
  assert.deepEqual(verbs(), [], "nothing runs");
  render();
  click("range-cancel");
  assert.equal(screen.rangeState.phase, "idle");
  tick();
  await drain();
  assert.equal(reads(), before + 1, "one read once the confirmation closed");
  assert.deepEqual(verbs(), [], "a tick only reads");
});

test("a tick reads nothing while a range check is out", async () => {
  const { screen, tick } = await openScreen();
  // The check answers at once in the stand-in, so its phase is set here.
  screen.rangeState = { ...screen.rangeState, phase: "checking" };
  const before = reads();
  tick();
  await drain();
  assert.equal(reads(), before, "no read while checking");
});

test("a tick reads nothing while the approval runs; the read after it is in place and drawn once", async () => {
  const { screen, render, click, tick, phases, field } = await openScreen();
  let release = null;
  host.setApprove(() => new Promise((r) => (release = () => r({ code: 0, stdout: `Range ${ID} of loom (proposed)\n{}\n`, stderr: "" }))));
  render();
  click(`range-approve:${ID}`);
  render();
  field.type(String(ID));
  click("range-send");
  await drain();
  assert.equal(screen.rangeState.phase, "running", "the approval is out");
  const before = reads();
  tick();
  await drain();
  assert.equal(reads(), before, "no read while running");
  phases.length = 0;
  release();
  await drain();
  assert.equal(reads(), before + 1, "one read after the approval");
  assert.ok(!phases.includes("loading"), `no Loading at any notify: ${phases.join(",")}`);
  assert.equal(screen.state.phase, "ok");
  const texts = render();
  assert.ok(!texts.includes("Loading…"));
  assert.equal(texts.filter((x) => x === `Approved range ${ID}.`).length, 2, "the outcome under the row and in the foot");
  assert.equal(texts.filter((x) => x === "Approve exactly this").length, 0, "the approved model is drawn");
  // Once the read is drawn, a tick reads again.
  tick();
  await drain();
  assert.equal(reads(), before + 2);
});

test("a tick reads nothing while the approval is owed its read", async () => {
  const { screen, render, click, tick, field } = await openScreen();
  let release = null;
  host.setApprove(() => new Promise((r) => (release = () => r({ code: 0, stdout: "", stderr: "" }))));
  render();
  click(`range-approve:${ID}`);
  render();
  field.type(String(ID));
  click("range-send");
  await drain();
  assert.equal(screen.rangeState.phase, "running");
  // A read already out when the approval ends (as a tick's would be): the
  // approval's own read waits for it.
  screen.rangeState = { ...screen.rangeState, readOut: true };
  release();
  await drain();
  assert.equal(screen.rangeState.readQueued, true, "the approval's read is owed");
  const before = reads();
  tick();
  await drain();
  assert.equal(reads(), before, "a tick does not read while a read is owed");
  assert.ok(render().includes("Approve exactly this"), "the model before the approval is still drawn");
});
