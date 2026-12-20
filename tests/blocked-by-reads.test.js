// Issue #264: the answer's interface reaches the not-ready list. applyRead
// keeps the interface beside the model, from the same read, and hands it to
// readViews(model, iface), which hands it to readIssueList(model, field,
// iface); readKey counts it, so an in-place read at interface 3 of the same
// model as a drawn interface-2 read is drawn, not dropped as unchanged. The
// real screen (main.js under node, on the stand-in of tests/reread.test.js,
// whose `screen model` read the test sets and may make throw, so the run is
// rejected as a timeout would be). Runs under `node --test` with no herdr-app.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

register("./reread-stand-in/loader.mjs", import.meta.url);
const host = await import("./reread-stand-in/host.mjs");
const { REREAD_MS, readKey, inPlaceApply } = await import("../makiba-screen/reread.js");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");

const THEME = { background: "#fafaf9", foreground: "#1c1917", border: "#e7e5e4", muted: "#78716c" };
const fixture = () => JSON.parse(readFileSync(new URL("./fixtures/model-blocked-by-fc6c8ff-en.json", import.meta.url), "utf8"));

// One model whose first not-ready row lacks blocked_by, as the answer at interface `iface`.
const answer = (iface) => {
  const d = fixture();
  d.interface = iface;
  delete d.model.ready.not_ready[0].blocked_by;
  return JSON.stringify(d);
};
const rejected = () => {
  throw new Error("timed out after 60000 ms");
};

async function openScreen(first) {
  host.setModel(first);
  host.setTheme(THEME);
  host.setAnswer(() => ({ code: 0, stdout: "", stderr: "" }));
  host.calls.length = 0;
  globalThis.localStorage = { getItem: () => JSON.stringify({ program: "/abs/makiba", prefixText: "" }), setItem() {} };
  const spawned = [];
  const timers = new Map();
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
  const screen = new MakibaScreen();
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
    const reads = host.calls.filter((c) => c.args.join(" ") === "screen model").length;
    host.setModel(model);
    timers.get(REREAD_MS)(cx);
    await settle();
    assert.equal(host.calls.filter((c) => c.args.join(" ") === "screen model").length, reads + 1, "the tick read the model in place");
  };
  // The strings handed to elements, but colours and ids: the words drawn, in order.
  const drawn = () => {
    host.counts.texts.length = 0;
    screen.render(cx);
    return host.counts.texts.filter((t) => !/^#[0-9a-fA-F]{3,8}$/.test(t) && !/^control-|^side-/.test(t));
  };
  return { screen, cx, tick, drawn };
}

const MARK = "loom-2#81 · unreadable: no blocked_by";
const LINE = "loom-2#81 · Title 164 · Waits for another Issue";
const REASON = "Text 434";

for (const width of [null, 1440]) {
  test(`width ${width}: one model read at interface 2, in place at 3, then a failed read: today's entry, the mark, the mark under the stale line`, async () => {
    const { screen, cx, tick, drawn } = await openScreen(answer(2));
    screen.screenWidth = width;
    screen.pressControl("side-list:not_ready", cx);

    // 1. Interface 2: today's entry, no mark.
    assert.equal(screen.state.phase, "ok");
    assert.equal(screen.state.interface, 2, "the interface is kept beside the model");
    let texts = drawn();
    const at = texts.indexOf(LINE);
    assert.ok(at >= 0, "the entry's line is drawn");
    assert.equal(texts[at + 1], REASON, "its reason under it");
    assert.equal(texts[at + 2], "loom-2#93 · Title 3 · Waits for another Issue", "then the next entry, no blocker line");
    assert.ok(!texts.includes(MARK), "no mark at interface 2");

    // 2. The same model in place at interface 3: drawn again, with the mark.
    await tick(answer(3));
    assert.equal(screen.state.interface, 3);
    texts = drawn();
    const at3 = texts.indexOf(LINE);
    assert.deepEqual(texts.slice(at3, at3 + 3), [LINE, REASON, MARK], "the line, its reason, the mark naming blocked_by");
    assert.ok(texts.includes("Waits for example-org/loom-2#86 · closed"), "the next entry's blockers are drawn");

    // 3. A failed read keeps the last model and its interface: the mark stays under the stale line.
    await tick(rejected);
    assert.equal(screen.state.phase, "ok", "no error page after one failed read");
    assert.equal(screen.state.interface, 3, "the interface of the last read is kept with its model");
    texts = drawn();
    const stale = texts.findIndex((t) => t.startsWith("Could not refresh since"));
    assert.ok(stale >= 0, "the stale line is drawn");
    const at4 = texts.indexOf(LINE);
    assert.deepEqual(texts.slice(at4, at4 + 3), [LINE, REASON, MARK], "the mark stays");
  });
}

test("readKey: two ok answers differing only in their interface give different keys", () => {
  const model = JSON.parse(answer(3)).model;
  const two = { ran: "makiba screen model", answer: { ok: true, interface: 2, model } };
  const three = { ran: "makiba screen model", answer: { ok: true, interface: 3, model } };
  assert.notEqual(readKey(two), readKey(three));
  assert.equal(readKey(three), readKey({ ran: "makiba screen model", answer: { ok: true, interface: 3, model: JSON.parse(JSON.stringify(model)) } }), "the same answer, the same key");
  assert.equal(inPlaceApply(readKey(two), three, false).apply, true, "the in-place read at interface 3 is drawn");
});
