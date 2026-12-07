// Issue #137: the field's memory (talk.js), where a read lands while a message
// is out, and the screen's own re-read while the field is not drawn.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";
import { TALK_START, talkReduce } from "../makiba-screen/talk.js";

register("./write-first-stand-in/loader.mjs", import.meta.url);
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

const text = readFileSync(new URL("./fixtures/model-interface-2-rows-en.json", import.meta.url), "utf8");

async function open(model = text) {
  const host = await import("./write-first-stand-in/host.mjs");
  const { REREAD_MS } = await import("../makiba-screen/reread.js");
  const { default: MakibaScreen } = await import("../makiba-screen/main.js");
  host.setModels(model);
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
  return { screen, cx, timers, settle, host, REREAD_MS };
}

test("the screen reads on its own while the field is open but not drawn (a failed read, another view); its text stays", async () => {
  const { screen, cx, timers, settle, host, REREAD_MS } = await open();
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
  host.setModels(text);
  assert.equal(await tick(), 1, "after a failed read: reads");
  assert.equal(screen.state.phase, "ok");
  assert.equal(screen.talkState.phase, "confirming");
  assert.equal(field.value(), "a text");
});

test("a question's recommended answer is not filled while its field is open, and is again once it closes", async () => {
  const d = JSON.parse(text);
  const e = d.model.answers.entries[0];
  d.model.answers.entries = [402, 403].map((id) => ({ ...e, id, recommended_answer: "yes", lines: { yes: `makiba answer ${id} yes`, no: `makiba answer ${id} no` } }));
  const { screen, cx, settle, host } = await open(JSON.stringify(d));
  const real = screen.button;
  const filled = () => {
    const out = [];
    screen.button = (...args) => {
      if (args[6] === "solid") out.push(args[0]);
      return real.apply(screen, args);
    };
    screen.render(cx);
    return out.filter((id) => /answer-|talk-/.test(id));
  };
  const closed = ["control-answer-yes:402", "control-answer-yes:403"];
  const opened = ["control-talk-send", "control-answer-yes:403"];
  for (const width of [null, 1440]) {
    screen.screenWidth = width;
    assert.deepEqual(filled(), closed);
    screen.pressControl("discuss:402", cx);
    assert.deepEqual(filled(), opened, "the other card's stays filled");
    screen.pressControl("talk-cancel", cx);
    assert.deepEqual(filled(), closed);
    screen.pressControl("discuss:402", cx);
    host.keyboard.holder.type("a text");
    screen.pressControl("talk-send", cx);
    assert.deepEqual(filled(), ["control-answer-yes:403"], "while the message is out");
    await settle();
    assert.deepEqual(filled(), closed, "sent");
    screen.pressControl("change:90", cx);
    assert.deepEqual(filled().filter((id) => id !== "control-talk-send"), closed, "a range's field changes no card");
    screen.pressControl("talk-cancel", cx);
  }
});
