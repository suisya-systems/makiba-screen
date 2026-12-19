// Issue #95, host check of PR #98: Send yes and Send no pressed through the
// drawn controls' own click and key handlers, the way herdr-app delivers a
// press, not through screen.pressControl.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

register("./acts-click-stand-in/loader.mjs", import.meta.url);
const host = await import("./acts-click-stand-in/host.mjs");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");

const ANSWERS = readFileSync(new URL("./fixtures/model-interface-2-answers-ranges.json", import.meta.url), "utf8");
const THEME = { foreground: "#000", muted: "#666", blocked: "#a00", border: "#ccc", background: "#fff", hover: "#eee" };

async function readScreen() {
  host.setModel(ANSWERS);
  host.setTheme(THEME);
  host.calls.length = 0;
  globalThis.localStorage = { getItem: () => JSON.stringify({ program: "/abs/stand-in-answer", prefixText: "" }), setItem() {} };
  const spawned = [];
  let focused = false;
  const cx = {
    notify() {},
    focus_handle: () => ({ is_focused: () => focused, focus() { focused = true; } }),
    timer: { every() {} },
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
    while (done < spawned.length) {
      const now = spawned.length;
      await Promise.all(spawned.slice(done, now));
      done = now;
    }
  };
  await settle();
  const render = () => {
    host.drawn.byId.clear();
    host.drawn.keyDown.length = 0;
    screen.render(cx);
  };
  // A click as herdr-app delivers it: the handler of the element with that
  // id in the frame last drawn.
  const click = (id) => {
    const f = host.drawn.byId.get(id);
    assert.equal(typeof f, "function", `${id} is drawn with a click handler`);
    f({}, cx);
  };
  // A key on the root while the screen holds the keyboard.
  const key = (name) => {
    focused = true;
    for (const f of host.drawn.keyDown) f({ key: name }, cx);
  };
  return { screen, cx, settle, render, click, key };
}

const answers = () => host.calls.filter((c) => c.args[0] === "answer").map((c) => [c.program, ...c.args]);

for (const width of [null, 1440]) {
  for (const answer of ["yes", "no"]) {
    test(`width ${width}: a click on Answer ${answer}, then on Send ${answer}, runs makiba answer once`, async () => {
      host.setAnswer(() => ({ code: 0, stdout: `answered 307 ${answer}\n`, stderr: "" }));
      const { screen, settle, render, click } = await readScreen();
      screen.screenWidth = width;
      render();
      click(`control-answer-${answer}:307`);
      render();
      assert.deepEqual(answers(), [], "Answer opens the confirmation only");
      click("control-act-yes");
      await settle();
      render();
      assert.deepEqual(answers(), [["/abs/stand-in-answer", "answer", "307", answer, "--via", "screen", "--control", "button:act-yes"]]);
      assert.equal(screen.actState.shown?.detail, "");
    });
  }
}

test("Enter on Answer yes, then Tab to Send yes and Enter, runs makiba answer once", async () => {
  host.setAnswer(() => ({ code: 0, stdout: "answered 307 yes\n", stderr: "" }));
  const { screen, settle, render, key } = await readScreen();
  render();
  screen.keyCursor = screen.lineControls.findIndex((c) => c.id === "answer-yes:307");
  render();
  key("enter");
  render();
  assert.equal(screen.lineControls[screen.keyCursor].id, "act-cancel");
  screen.keyCursor += 1;
  render();
  assert.equal(screen.lineControls[screen.keyCursor].id, "act-yes");
  key("enter");
  await settle();
  render();
  assert.deepEqual(answers(), [["/abs/stand-in-answer", "answer", "307", "yes", "--via", "screen", "--control", "key:enter:act-yes"]]);
});
