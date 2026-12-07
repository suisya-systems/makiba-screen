// Issue #137: the field's memory (talk.js), where a read lands while a message
// is out, and the screen's own re-read while the field is not drawn.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";
import { TALK_START, talkReduce } from "../makiba-screen/talk.js";

const target = { kind: "discuss", n: 402 };
function sending() {
  const open = talkReduce(TALK_START, { type: "open", target, text: "" }).state;
  return talkReduce(open, { type: "send", template: "Question 402:", text: "a text" }).state;
}

test("a question gone while its message is out closes the field when the message was not sent", () => {
  let s = sending();
  s = talkReduce(s, { type: "read", live: () => false }).state;
  assert.equal(s.phase, "sending");
  s = talkReduce(s, { type: "done", n: s.n, ok: false }).state;
  assert.equal(s.phase, "idle");
  assert.equal(s.target, null);
});

test("a question that came back, or never left, keeps the field when the message was not sent", () => {
  for (const reads of [[true], [false, true]]) {
    let s = sending();
    for (const live of reads) s = talkReduce(s, { type: "read", live: () => live }).state;
    s = talkReduce(s, { type: "done", n: s.n, ok: false }).state;
    assert.equal(s.phase, "confirming");
    assert.deepEqual(s.target, target);
  }
});

test("the screen reads on its own while the field is open but not drawn (a failed read, another view); its text stays", async () => {
  register("./write-first-stand-in/loader.mjs", import.meta.url);
  const host = await import("./write-first-stand-in/host.mjs");
  const { REREAD_MS } = await import("../makiba-screen/reread.js");
  const { default: MakibaScreen } = await import("../makiba-screen/main.js");
  const good = readFileSync(new URL("./fixtures/model-interface-2-rows-en.json", import.meta.url), "utf8");
  host.setModels(good);
  host.setTheme({ foreground: "#000000", muted: "#666666", blocked: "#aa0000", border: "#cccccc", background: "#ffffff", hover: "#eeeeee" });
  globalThis.localStorage = { getItem: () => JSON.stringify({ program: "/abs/stand-in-makiba", prefixText: "" }), setItem() {} };
  const spawned = [];
  const timers = [];
  const cx = {
    notify() {},
    focus_handle: () => host.focusHandle(),
    timer: { every: (ms, f) => timers.push([ms, f]) },
    bind_keys() {},
    stop_propagation() {},
    spawn: (f) => spawned.push(f(cx)),
  };
  host.setCx(cx);
  const screen = new MakibaScreen();
  screen.init({}, cx);
  // The first task spawned waits on herdr-app's next command forever.
  const settle = () => Promise.all(spawned.slice(1));
  await settle();
  screen.render(cx);
  screen.pressControl("discuss:402", cx);
  host.keyboard.holder.type("a text");
  const field = host.keyboard.holder;
  const tick = async () => {
    const before = host.calls.length;
    for (const [ms, f] of timers) if (ms === REREAD_MS) f(cx);
    await settle();
    return host.calls.length - before;
  };
  screen.render(cx);
  assert.equal(await tick(), 0, "drawn: no read");
  screen.screenWidth = 1440;
  screen.render(cx);
  assert.equal(await tick(), 0, "drawn in three columns: no read");
  screen.pressControl("talk-cancel", cx);
  screen.pressControl("change:90", cx);
  field.type("a text");
  screen.render(cx);
  assert.equal(await tick(), 0, "the range's field drawn: no read");
  screen.pressControl("side-view:issues", cx);
  screen.render(cx);
  assert.equal(await tick(), 1, "another view is drawn: reads");
  assert.equal(screen.talkState.phase, "confirming");
  assert.equal(field.value(), "a text");
  host.setModels("not JSON");
  screen.refresh(cx);
  await settle();
  screen.render(cx);
  assert.equal(screen.state.phase, "error");
  host.setModels(good);
  assert.equal(await tick(), 1, "after a failed read: reads");
  assert.equal(screen.state.phase, "ok");
  assert.equal(screen.talkState.phase, "confirming");
  assert.equal(field.value(), "a text");
});
