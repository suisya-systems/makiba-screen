// Issue #118: after an answer or a restart run from the screen, the outcome
// line says what happened in words built from what the screen sent (the
// entry's id and the answer; a constant sentence for a restart), never from
// makiba's stdout, which for `makiba answer` is JSON. A failure keeps
// stderr's first line (else "exit N"), never stdout. The answer's line is
// also checked as main.js draws it, on the acts stand-in (tests/acts-stand-in,
// whose exec answers `screen model` and `answer` only). Runs under
// `node --test` with no herdr-app.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

register("./acts-stand-in/loader.mjs", import.meta.url);
const host = await import("./acts-stand-in/host.mjs");
const { ACT_START, actReduce, actShownText, createActor } = await import("../makiba-screen/acts.js");
const { RESTART_START, restartReduce, restartShownText, createRestarter } = await import("../makiba-screen/restart.js");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");

const text = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const ANSWERS = "./fixtures/model-interface-2-answers-ranges.json";
const settings = { program: "/abs/makiba", on: null, prefix: [] };
const json = (id) => `{"id":${id},"message":10761,"status":"answered"}\n`;
const THEME = { background: "#fafaf9", foreground: "#1c1917", border: "#e7e5e4", muted: "#78716c", blocked: "#b91c1c" };

// The outcome line of one answer run with exec's result.
async function answerLine(id, answer, result) {
  const actor = createActor({ exec: async () => result, settings: () => settings });
  const args = ["answer", String(id), answer];
  let s = actReduce(ACT_START, { type: "press", id, answer, args }).state;
  s = actReduce(s, { type: "yes" }).state;
  const out = await actor.run(args);
  s = actReduce(s, { type: "done", id: 1, ok: out.ok, detail: out.detail }).state;
  return actShownText(s.shown);
}

// The outcome line of one restart run with exec's result.
async function restartLine(result) {
  const r = createRestarter({ exec: async () => result, settings: () => settings });
  let s = restartReduce(RESTART_START, { type: "press" }).state;
  s = restartReduce(s, { type: "yes" }).state;
  const out = await r.run();
  s = restartReduce(s, { type: "done", id: 1, ok: out.ok, detail: out.detail }).state;
  return restartShownText(s.shown);
}

test("an answer's success says the entry and the answer sent, never makiba's JSON", async () => {
  for (const answer of ["yes", "no"]) {
    const line = await answerLine(575, answer, { code: 0, stdout: json(575), stderr: "" });
    assert.equal(line, `Answered entry 575: ${answer}.`);
    assert.ok(!line.includes("{"), "no { from stdout");
  }
});

test("an answer's failure keeps stderr's first line, else the exit code, never stdout", async () => {
  assert.equal(await answerLine(575, "yes", { code: 1, stdout: json(575), stderr: "" }), "Answer failed: exit 1");
  assert.equal(await answerLine(575, "no", { code: 1, stdout: json(575), stderr: "makiba: denied\nmore\n" }), "Answer failed: makiba: denied");
});

test("a restart's success is said in words, never makiba's stdout", async () => {
  const line = await restartLine({ code: 0, stdout: '{"restarted":true}\nmakibad: restarted onto /x\n', stderr: "" });
  assert.equal(line, "Restarted makibad onto the installed binary.");
  assert.ok(!line.includes("{"));
  assert.equal(await restartLine({ code: 1, stdout: '{"restarted":false}\n', stderr: "" }), "Restart failed: exit 1");
  assert.equal(await restartLine({ code: 1, stdout: "{}\n", stderr: "makibad cannot restart\n" }), "Restart failed: makibad cannot restart");
});

// ---------------------------------------------------------------------------
// The answer's line as main.js draws it.

async function readScreen(model) {
  host.setModel(model);
  host.setTheme(THEME);
  host.calls.length = 0;
  globalThis.localStorage = { getItem: () => JSON.stringify({ program: "/abs/makiba", prefixText: "" }), setItem() {} };
  const spawned = [];
  const cx = {
    notify() {},
    focus_handle: () => ({ is_focused: () => false, focus() {} }),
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
  return { screen, cx, settle };
}

const drawnTexts = (screen, cx) => {
  host.counts.texts.length = 0;
  screen.render(cx);
  return [...host.counts.texts];
};

function without(id) {
  const d = JSON.parse(text(ANSWERS));
  d.model.answers.entries = d.model.answers.entries.filter((e) => e.id !== id);
  return JSON.stringify(d);
}

for (const [place, after] of [
  ["the card still drawn", () => text(ANSWERS)],
  ["the entry gone from the read after", () => without(307)],
]) {
  for (const answer of ["yes", "no"]) {
    test(`${place}, ${answer}: the drawn outcome is "Answered entry 307: ${answer}." and no { is drawn`, async () => {
      for (const width of [null, 1440]) {
        const { screen, cx, settle } = await readScreen(text(ANSWERS));
        screen.screenWidth = width;
        const before = drawnTexts(screen, cx);
        assert.ok(!before.some((t) => t.includes("{")), `width ${width}: the fixture draws no { of its own`);
        host.setAnswer(({ args }) => ({ code: 0, stdout: json(args[1]), stderr: "" }));
        screen.pressControl(`answer-${answer}:307`, cx);
        drawnTexts(screen, cx);
        host.setModel(after());
        screen.pressBy("act-yes", "button", cx);
        await settle();
        const texts = drawnTexts(screen, cx);
        assert.ok(texts.includes(`Answered entry 307: ${answer}.`), `width ${width}: the outcome in words`);
        assert.deepEqual(texts.filter((t) => t.includes("{")), [], `width ${width}: no { from stdout is drawn`);
      }
    });
  }
}
