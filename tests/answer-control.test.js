// Issue #259: the screen runs an answer line only on the press of its own
// control, and the line it runs names the screen and that control:
// `makiba answer <id> yes|no|explain [--note <text>] --via screen --control <C>`,
// C being `button:act-yes` for a click on Send and `key:enter:act-yes` or
// `key:space:act-yes` for that key on the keys' cursor. No default: Enter on
// the opened confirmation (the cursor is on Cancel) runs nothing, and a press
// that came by neither the button nor a key runs nothing. Presses go through
// the drawn click and key handlers, the way herdr-app delivers them.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

register("./acts-click-stand-in/loader.mjs", import.meta.url);
const host = await import("./acts-click-stand-in/host.mjs");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");
const { isViaVector, planNotedAnswer, viaVector } = await import("../makiba-screen/answer-note.js");

const THEME = { foreground: "#000", muted: "#666", blocked: "#a00", border: "#ccc", background: "#fff", hover: "#eee" };
const PROGRAM = "/abs/stand-in-answer";

function model() {
  const d = JSON.parse(readFileSync(new URL("./fixtures/model-interface-2-answers-ranges.json", import.meta.url), "utf8"));
  const e = d.model.answers.entries.find((x) => x.id === 307);
  e.lines.explain = "makiba answer 307 explain";
  return JSON.stringify(d);
}

async function readScreen(width) {
  host.setModel(model());
  host.setTheme(THEME);
  host.calls.length = 0;
  globalThis.localStorage = { getItem: () => JSON.stringify({ program: PROGRAM, prefixText: "" }), setItem() {} };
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
  screen.screenWidth = width;
  const render = () => {
    host.drawn.byId.clear();
    host.drawn.keyDown.length = 0;
    screen.render(cx);
  };
  const click = (id) => {
    const f = host.drawn.byId.get(id);
    assert.equal(typeof f, "function", `${id} is drawn with a click handler`);
    f({}, cx);
  };
  const key = (name) => {
    focused = true;
    for (const f of host.drawn.keyDown) f({ key: name }, cx);
  };
  render();
  return { screen, cx, settle, render, click, key };
}

const answers = () => host.calls.filter((c) => c.args[0] === "answer").map((c) => [c.program, ...c.args]);
const line = (id, answer, control) => [PROGRAM, "answer", String(id), answer, "--via", "screen", "--control", control];

for (const width of [null, 1440]) {
  for (const answer of ["yes", "no", "explain"]) {
    test(`width ${width}: Send ${answer} clicked runs the line with --via screen --control button:act-yes`, async () => {
      const s = await readScreen(width);
      s.click(`control-answer-${answer}:307`);
      s.render();
      assert.deepEqual(answers(), [], "the first press only opens the confirmation");
      s.click("control-act-yes");
      await s.settle();
      assert.deepEqual(answers(), [line(307, answer, "button:act-yes")]);
    });

    for (const name of ["enter", "space", " "]) {
      test(`width ${width}: Send ${answer} by the ${JSON.stringify(name)} key runs the line naming that key`, async () => {
        const s = await readScreen(width);
        s.screen.keyCursor = s.screen.lineControls.findIndex((c) => c.id === `answer-${answer}:307`);
        s.render();
        s.key(name);
        s.render();
        assert.equal(s.screen.lineControls[s.screen.keyCursor].id, "act-cancel", "the confirmation opens with the cursor on Cancel");
        assert.deepEqual(answers(), []);
        s.screen.keyCursor = s.screen.lineControls.findIndex((c) => c.id === "act-yes");
        s.render();
        s.key(name);
        await s.settle();
        assert.deepEqual(answers(), [line(307, answer, `key:${name === " " ? "space" : name}:act-yes`)]);
      });
    }
  }

  test(`width ${width}: Enter or Space on the opened confirmation runs nothing (no default on yes)`, async () => {
    for (const name of ["enter", "space", " "]) {
      const s = await readScreen(width);
      s.click("control-answer-yes:307");
      s.render();
      s.key(name);
      await s.settle();
      s.render();
      assert.deepEqual(answers(), [], `${name} on Cancel runs no answer`);
      assert.ok(!s.screen.lineControls.some((c) => c.id === "act-yes"), "and the confirmation is closed");
    }
  });
}

test("a press that came by neither the button nor a key runs nothing", async () => {
  const s = await readScreen(null);
  s.click("control-answer-yes:307");
  s.render();
  s.screen.pressControl("act-yes", s.cx);
  await s.settle();
  assert.deepEqual(answers(), []);
});

test("the planner refuses an answer line with no control, a default or another via", () => {
  const settings = { program: PROGRAM, prefix: [] };
  const base = ["answer", "307", "yes"];
  const ok = viaVector(base, "button:act-yes");
  assert.deepEqual(ok, [...base, "--via", "screen", "--control", "button:act-yes"]);
  assert.equal(planNotedAnswer(settings, ok).ok, true);
  assert.equal(isViaVector([...base, "--note", "n", "--via", "screen", "--control", "key:enter:act-yes"]), true);
  for (const bad of [base, [...base, "--via", "screen"], [...base, "--via", "shell", "--control", "button:act-yes"], [...base, "--via", "screen", "--control", "default"], [...base, "--via", "screen", "--control", "key:tab:act-yes"]]) {
    assert.equal(planNotedAnswer(settings, bad).ok, false, JSON.stringify(bad));
  }
  assert.equal(viaVector(base, "default"), null);
  assert.equal(viaVector(base, undefined), null);
});
