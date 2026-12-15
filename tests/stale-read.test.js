// Tests of Issue #252: one slow read of the model does not replace the whole
// screen with the error page. The model read waits up to 60 s; a read that
// fails in a way that may pass when tried again keeps the last model, drawn
// with a quiet "Could not refresh since …" line; the error page shows after
// 3 failed reads in a row, at once with no model read yet, and the streak
// ends with a read that succeeds or a settings change. stale.js's decisions
// and the real screen (main.js under node, on the stand-in of
// tests/reread.test.js, whose `screen model` read the test sets and may make
// throw, so the run is rejected as a timeout would be). Runs under
// `node --test` with no herdr-app.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

register("./reread-stand-in/loader.mjs", import.meta.url);
const host = await import("./reread-stand-in/host.mjs");
const { REREAD_MS } = await import("../makiba-screen/reread.js");
const { MODEL_READ_TIMEOUT_MS, RUN_TIMEOUT_MS } = await import("../makiba-screen/answer.js");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");

const text = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const ANSWERS = "./fixtures/model-interface-2-answers-ranges.json";
const THEME = { background: "#fafaf9", foreground: "#1c1917", border: "#e7e5e4", muted: "#78716c" };
const ERROR_PAGE = "Could not read makiba screen model";
const STALE = /^Could not refresh since \d\d:\d\d:\d\d · showing the last read · failed reads: (\d) of 3, then the error page · the run did not complete: timed out after 60000 ms$/;

const stdout = (age) => {
  const doc = JSON.parse(text(ANSWERS));
  doc.model.top.heartbeat_age_s = age;
  return JSON.stringify(doc);
};
const rejected = () => {
  throw new Error("timed out after 60000 ms");
};

async function openScreen(first = stdout(1)) {
  host.setModel(first);
  host.setTheme(THEME);
  host.setAnswer(() => ({ code: 0, stdout: "", stderr: "" }));
  host.calls.length = 0;
  globalThis.localStorage = { getItem: () => JSON.stringify({ program: "/abs/makiba", prefixText: "" }), setItem() {} };
  const spawned = [];
  const timers = new Map();
  let screen;
  const cx = {
    notify() {},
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
  const tick = async (model) => {
    host.setModel(model);
    timers.get(REREAD_MS)(cx);
    await settle();
  };
  const press = async (model) => {
    host.setModel(model);
    screen.refresh(cx);
    await settle();
  };
  const drawn = () => {
    host.counts.texts.length = 0;
    screen.render(cx);
    return [...host.counts.texts];
  };
  return { screen, cx, settle, tick, press, drawn };
}

const staleLines = (texts) => texts.filter((t) => t.startsWith("Could not refresh since"));
const errorPages = (texts) => texts.filter((t) => t === ERROR_PAGE).length;

test("the model read waits up to 60 s, longer than the other runs' 20 s", async () => {
  assert.equal(MODEL_READ_TIMEOUT_MS, 60000);
  assert.ok(MODEL_READ_TIMEOUT_MS > RUN_TIMEOUT_MS);
  await openScreen();
  const reads = host.calls.filter((c) => c.args.join(" ") === "screen model");
  assert.ok(reads.length >= 1);
  for (const c of reads) assert.equal(c.opts.timeout, 60000);
});

for (const width of [null, 1440, 1100]) {
  test(`width ${width}: a read that fails once keeps the last model with the stale line; the next read ends it`, async () => {
    const { screen, tick, drawn } = await openScreen();
    screen.screenWidth = width;
    drawn();
    await tick(rejected);
    assert.equal(screen.state.phase, "ok", "no error page after one failed read");
    assert.equal(screen.state.model.top.heartbeat_age_s, 1, "the model read before is kept");
    let texts = drawn();
    assert.equal(errorPages(texts), 0);
    const lines = staleLines(texts);
    assert.equal(lines.length, 1, `the stale line once: ${JSON.stringify(lines)}`);
    assert.match(lines[0], STALE);
    assert.equal(lines[0].match(STALE)[1], "1");
    await tick(stdout(1));
    assert.equal(screen.state.phase, "ok");
    texts = drawn();
    assert.deepEqual(staleLines(texts), [], "a read that succeeds, even with the same model, ends the stale line");
    assert.equal(errorPages(texts), 0);
  });
}

test("reads failing 3 times in a row show the error page; 1 and 2 show the stale line", async () => {
  const { screen, tick, drawn } = await openScreen();
  for (const n of [1, 2]) {
    await tick(rejected);
    assert.equal(screen.state.phase, "ok", `after ${n} failed reads`);
    const lines = staleLines(drawn());
    assert.equal(lines.length, 1);
    assert.equal(lines[0].match(STALE)[1], String(n));
  }
  await tick(rejected);
  assert.equal(screen.state.phase, "error", "after 3 failed reads in a row");
  const texts = drawn();
  assert.equal(errorPages(texts), 1);
  assert.deepEqual(staleLines(texts), []);
  await tick(stdout(2));
  assert.equal(screen.state.phase, "ok", "a read that succeeds draws the model again");
  assert.deepEqual(staleLines(drawn()), []);
});

test("a read that succeeds starts the count again, with a new time", async () => {
  const { screen, tick, drawn } = await openScreen();
  await tick(rejected);
  await tick(rejected);
  const before = screen.stale.since;
  await tick(stdout(2));
  await new Promise((r) => setTimeout(r, 5));
  await tick(rejected);
  assert.equal(screen.state.phase, "ok", "not the error page: the streak started again");
  assert.equal(screen.state.model.top.heartbeat_age_s, 2, "the newer model is kept");
  const lines = staleLines(drawn());
  assert.equal(lines.length, 1);
  assert.equal(lines[0].match(STALE)[1], "1");
  assert.ok(screen.stale.since > before, "the time is the new streak's");
});

test("a Refresh press whose read fails shows the kept model as stale", async () => {
  const { screen, press, drawn } = await openScreen();
  await press(rejected);
  assert.equal(screen.state.phase, "ok");
  const texts = drawn();
  assert.equal(errorPages(texts), 0);
  assert.equal(staleLines(texts).length, 1);
});

test("with no model read yet, a failed read shows the error page at once", async () => {
  const { screen, drawn } = await openScreen(rejected);
  assert.equal(screen.state.phase, "error");
  const texts = drawn();
  assert.equal(errorPages(texts), 1);
  assert.deepEqual(staleLines(texts), []);
});

test("an answer that cannot be read shows the error page at once", async () => {
  const { screen, tick, drawn } = await openScreen();
  await tick("not JSON");
  assert.equal(screen.state.phase, "error");
  assert.equal(errorPages(drawn()), 1);
});

test("a settings change drops the kept model and the count", async () => {
  const { screen, cx, press } = await openScreen();
  await press(rejected);
  assert.equal(screen.state.phase, "ok");
  screen.settingsChanged(cx);
  assert.equal(screen.stale.fails, 0, "the streak ends");
  await press(rejected);
  assert.equal(screen.state.phase, "error", "nothing read with the old settings is kept");
});

test("staleRead: a non-zero exit is held, an unreadable answer is not; no model gives the error page", async () => {
  const { STALE_START, STALE_TRIES, staleRead, staleHeld } = await import("../makiba-screen/stale.js");
  assert.equal(STALE_TRIES, 3);
  assert.equal(staleHeld("rejected"), true);
  assert.equal(staleHeld("exit"), true);
  for (const kind of ["not_json", "shape", "interface", "settings", undefined]) assert.equal(staleHeld(kind), false, String(kind));
  const exit = { answer: { ok: false, kind: "exit", message: "exit 1: database is locked" } };
  const a = staleRead(STALE_START, exit, 1000, true);
  assert.equal(a.show, "stale");
  assert.deepEqual(a.stale, { fails: 1, since: 1000, message: "exit 1: database is locked" });
  const b = staleRead(a.memory, exit, 2000, true);
  assert.equal(b.show, "stale");
  assert.equal(b.stale.since, 1000, "the streak keeps its first time");
  assert.equal(staleRead(b.memory, exit, 3000, true).show, "error", "the third in a row");
  assert.equal(staleRead(STALE_START, exit, 1000, false).show, "error", "no model read yet");
  assert.equal(staleRead(STALE_START, { answer: { ok: false, kind: "not_json", message: "x" } }, 1000, true).show, "error");
  assert.deepEqual(staleRead(b.memory, { answer: { ok: true, model: {} } }, 4000, true), { memory: STALE_START, show: "ok" });
});
