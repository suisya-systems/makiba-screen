// Tests of answering a pending entry from the screen (Issue #95, slice 1):
// the one constant argument vector `makiba answer <id> yes|no`, offered only
// where the model's line is exactly that command, run once on the person's
// press of Answer, then of Send in the confirmation, never retried, with
// one read of the model after; and the real screen (main.js under node, on
// a stand-in of herdr-app that records every program run) drawing the
// buttons and running nothing but that. Runs under `node --test` with no
// herdr-app.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

register("./acts-stand-in/loader.mjs", import.meta.url);
const host = await import("./acts-stand-in/host.mjs");
const acts = await import("../makiba-screen/acts.js");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");
const {
  readAnswerActs,
  answerVector,
  planAnswer,
  createActor,
  actReduce,
  actAction,
  actControls,
  actShownText,
  ACT_START,
  ACT_WORDS,
} = acts;

const text = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const ANSWERS = "./fixtures/model-interface-2-answers-ranges.json";
const ROWS = "./fixtures/model-interface-2-rows-en.json";
const model = (path) => JSON.parse(text(path)).model;
const settings = { program: "/abs/makiba", on: "wsl", prefix: ["wsl.exe", "-e"] };

test("an entry offers an answer only where its model line is exactly `makiba answer <id> <answer>`", () => {
  const a = readAnswerActs(model(ANSWERS));
  assert.deepEqual(answerVector(a, 307, "yes"), ["answer", "307", "yes"]);
  assert.deepEqual(answerVector(a, 307, "no"), ["answer", "307", "no"]);
  const plan = planAnswer(settings, answerVector(a, 307, "yes"));
  assert.deepEqual(plan, { ok: true, run: { program: "wsl.exe", args: ["-e", "/abs/makiba", "answer", "307", "yes"], on: "wsl" } });
  assert.equal(answerVector(a, 999999, "yes"), null, "an entry not in the model");
  assert.equal(answerVector(a, 307, "maybe"), null);
  for (const line of [
    "makiba answer 307 yes --note x",
    "makiba answer 308 yes",
    "makiba answer 307 yes; rm -rf ~",
    "makiba answer 307 yes --typed",
    " makiba answer 307 yes",
    7,
    null,
  ]) {
    const m = model(ANSWERS);
    m.answers.entries[0].lines.yes = line;
    const b = readAnswerActs(m);
    assert.equal(answerVector(b, 307, "yes"), null, JSON.stringify(line));
    assert.deepEqual(answerVector(b, 307, "no"), ["answer", "307", "no"], "the other answer is still offered");
  }
  const m = model(ANSWERS);
  delete m.answers.entries[0].lines;
  assert.equal(answerVector(readAnswerActs(m), 307, "no"), null, "no lines: nothing offered");
  assert.deepEqual(readAnswerActs({}), []);
  assert.equal(planAnswer(settings, ["merge", "approve", "1"]).ok, false, "no other verb is planned");
  assert.equal(planAnswer(settings, ["answer", "307", "yes", "--note", "x"]).ok, false);
});

test("the act memory: a press only opens, Send runs once, never retried, one read after", () => {
  const args = ["answer", "307", "yes"];
  let s = ACT_START;
  let out = actReduce(s, { type: "press", id: 307, answer: "yes", args });
  assert.deepEqual(out.commands, [], "a press runs nothing");
  assert.equal(out.state.phase, "confirming");
  s = out.state;
  for (const type of ["read_start", "read_end", "tick", "focus", "refresh"]) {
    assert.deepEqual(actReduce(s, { type }).commands, [], `${type} runs nothing`);
  }
  assert.equal(actReduce(s, { type: "cancel" }).state.phase, "idle");
  assert.deepEqual(actReduce(s, { type: "press", id: 307, answer: "yes", args: ["answer", "307", "no"] }).state, s, "a vector that is not the press's");
  out = actReduce(s, { type: "yes" });
  assert.deepEqual(out.commands, [{ type: "run", id: 1, args }]);
  s = out.state;
  assert.deepEqual(actReduce(s, { type: "yes" }).commands, [], "a second Send runs nothing");
  assert.deepEqual(actReduce(s, { type: "press", id: 307, answer: "no", args: ["answer", "307", "no"] }).commands, []);
  assert.equal(actReduce(s, { type: "press", id: 307, answer: "no", args: ["answer", "307", "no"] }).state.phase, "running");
  out = actReduce(s, { type: "done", id: 1, ok: false, detail: "denied" });
  assert.deepEqual(out.commands, [{ type: "read" }], "a failure is shown and read once, not run again");
  assert.equal(actShownText(out.state.shown), `${ACT_WORDS.failed}denied`);
  assert.equal(out.state.phase, "idle");
  assert.deepEqual(actReduce(out.state, { type: "done", id: 1, ok: true }).commands, [], "a run ends once");
  // A read out holds the read owed back until it ends.
  s = actReduce(actReduce(actReduce(ACT_START, { type: "press", id: 307, answer: "yes", args }).state, { type: "yes" }).state, { type: "read_start" }).state;
  out = actReduce(s, { type: "done", id: 1, ok: true, detail: "answered" });
  assert.deepEqual(out.commands, []);
  assert.deepEqual(actReduce(out.state, { type: "read_end" }).commands, [{ type: "read" }]);
  // Settings changed while the run is out: its end shows nothing and reads nothing.
  s = actReduce(actReduce(ACT_START, { type: "press", id: 307, answer: "yes", args }).state, { type: "yes" }).state;
  s = actReduce(s, { type: "settings_changed" }).state;
  out = actReduce(s, { type: "done", id: 1, ok: true, detail: "answered" });
  assert.equal(out.state.shown, null);
  assert.deepEqual(out.commands, []);
  // A read that no longer offers the answer closes the confirmation.
  s = actReduce(ACT_START, { type: "press", id: 307, answer: "yes", args }).state;
  assert.equal(actReduce(s, { type: "read", acts: [] }).state.phase, "idle");
  assert.equal(actReduce(s, { type: "read", acts: [{ id: 307, yes: true, no: false }] }).state.phase, "confirming");
});

test("the controls' ids and what a card draws", () => {
  assert.deepEqual(actAction("answer-yes:307"), { type: "press", id: 307, answer: "yes" });
  assert.deepEqual(actAction("answer-no:307"), { type: "press", id: 307, answer: "no" });
  assert.deepEqual(actAction("act-cancel"), { type: "cancel" });
  assert.deepEqual(actAction("act-yes"), { type: "yes" });
  for (const id of ["answer-maybe:1", "answer-yes:07", "answer-yes:", "discuss:307", null]) assert.equal(actAction(id), null, String(id));
  const offer = { yes: true, no: true };
  assert.deepEqual(actControls(ACT_START, 307, offer).controls.map((c) => [c.id, c.words]), [
    ["answer-yes:307", "Answer yes"],
    ["answer-no:307", "Answer no"],
  ]);
  const open = actReduce(ACT_START, { type: "press", id: 307, answer: "no", args: ["answer", "307", "no"] }).state;
  const drawn = actControls(open, 307, offer);
  assert.equal(drawn.text, "Answer entry 307: no");
  assert.deepEqual(drawn.controls.map((c) => [c.id, c.words]), [
    ["act-cancel", "Cancel"],
    ["act-yes", "Send no"],
  ]);
  const running = actReduce(open, { type: "yes" }).state;
  assert.deepEqual(actControls(running, 307, offer), { text: "Answering entry 307…", controls: [] });
  assert.deepEqual(actControls(running, 308, offer).controls, [], "one at a time: no other card's buttons while a run is out");
});

test("createActor runs exactly one exec per call with the planned vector, and shows a rejection", async () => {
  const seen = [];
  const ok = createActor({
    exec: async (program, args, opts) => {
      seen.push({ program, args, opts });
      return { code: 0, stdout: "answered 307 yes\n", stderr: "" };
    },
    settings: () => settings,
  });
  assert.deepEqual(await ok.run(["answer", "307", "yes"]), { ok: true, detail: "" });
  assert.equal(seen.length, 1);
  assert.deepEqual(seen[0].args, ["-e", "/abs/makiba", "answer", "307", "yes"]);
  assert.equal(seen[0].opts.on, "wsl");
  const refused = await ok.run(["answer", "307", "yes", "--note", "x"]);
  assert.equal(refused.ok, false);
  assert.equal(seen.length, 1, "a vector that is not an answer is not run");
  let n = 0;
  const cannot = createActor({
    exec: async () => {
      n += 1;
      throw new Error("timed out");
    },
    settings: () => settings,
  });
  assert.deepEqual(await cannot.run(["answer", "307", "no"]), { ok: false, detail: "the run did not complete: timed out" });
  assert.equal(n, 1, "not retried");
});

test("acts.js makes no other verb", () => {
  const src = text("../makiba-screen/acts.js");
  for (const word of ["merge", "withdraw", "refuse", "dispatch", "--note", "--typed"]) assert.ok(!src.includes(word), word);
});

// ---------------------------------------------------------------------------
// The real screen on the stand-in.

const THEMES = {
  light: { background: "#fafaf9", foreground: "#1c1917", border: "#e7e5e4", muted: "#78716c" },
  dark: { background: "#1e2230", foreground: "#e5e7eb", border: "#374151", muted: "#9ca3af" },
};

// A screen whose first read has arrived; settle() waits for every run the
// screen started since (the first spawn is the command loop, which never ends).
async function readScreen(answer, theme) {
  host.setModel(answer);
  host.setTheme(theme);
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

const verbs = () => host.calls.map((c) => c.args.join(" "));
// Issue #259: the line an answer runs names the screen and the control pressed.
const VIA = "--via screen --control button:act-yes";
const drawnTexts = (screen, cx) => {
  host.counts.texts.length = 0;
  screen.render(cx);
  return [...host.counts.texts];
};
const count = (texts, w) => texts.filter((x) => x === w).length;

function withRows() {
  const doc = JSON.parse(text(ROWS));
  for (const e of doc.model.answers.entries) e.lines = { yes: `makiba answer ${e.id} yes`, no: `makiba answer ${e.id} no` };
  return { answer: JSON.stringify(doc), id: doc.model.answers.entries[0].id };
}

const CASES = [
  { name: "today's card (no rows)", answer: () => text(ANSWERS), id: 307 },
  { name: "the model's rows", answer: () => withRows().answer, id: withRows().id },
];

for (const c of CASES) {
  for (const [look, theme] of Object.entries(THEMES)) {
    test(`${c.name}, ${look}: the buttons are drawn at every width and a render runs nothing`, async () => {
      const { screen, cx } = await readScreen(c.answer(), theme);
      assert.equal(screen.state.phase, "ok", screen.state.message);
      for (const width of [null, 1440, 1100, 900]) {
        screen.screenWidth = width;
        const texts = drawnTexts(screen, cx);
        assert.equal(count(texts, "Answer yes"), 1, `width ${width}`);
        assert.equal(count(texts, "Answer no"), 1, `width ${width}`);
        const ids = screen.lineControls.map((x) => x.id);
        assert.ok(ids.includes(`answer-yes:${c.id}`) && ids.includes(`answer-no:${c.id}`), `width ${width}`);
      }
      assert.deepEqual(verbs(), ["screen model"], "only the model was read");
    });
  }

  test(`${c.name}: a press opens the confirmation with the cursor on Cancel; Send runs the answer once, then one read`, async () => {
    for (const width of [null, 1440]) {
      for (const answer of ["no", "yes"]) {
        const { screen, cx, settle } = await readScreen(c.answer(), THEMES.light);
        screen.screenWidth = width;
        drawnTexts(screen, cx);
        screen.pressControl(`answer-${answer}:${c.id}`, cx);
        await settle();
        let texts = drawnTexts(screen, cx);
        assert.deepEqual(verbs(), ["screen model"], "a press runs nothing");
        assert.ok(texts.includes(`Answer entry ${c.id}: ${answer}`), `width ${width}`);
        assert.equal(count(texts, `Send ${answer}`), 1);
        assert.equal(screen.lineControls[screen.keyCursor].id, "act-cancel", `width ${width}, ${answer}: a doubled Enter cancels`);
        // A doubled Enter presses the control under the cursor: Cancel.
        screen.pressControl(screen.lineControls[screen.keyCursor].id, cx);
        await settle();
        texts = drawnTexts(screen, cx);
        assert.ok(!texts.includes(`Answer entry ${c.id}: ${answer}`), "closed");
        assert.deepEqual(verbs(), ["screen model"], "Cancel runs nothing");
        // Answer, then Send.
        host.setAnswer(({ args }) => ({ code: 0, stdout: `answered ${args[1]} ${args[2]}\n`, stderr: "" }));
        screen.pressControl(`answer-${answer}:${c.id}`, cx);
        drawnTexts(screen, cx);
        screen.pressBy("act-yes", "button", cx);
        await settle();
        assert.deepEqual(verbs(), ["screen model", `answer ${c.id} ${answer} ${VIA}`, "screen model"], "one answer, then one read");
        screen.screenWidth = width;
        texts = drawnTexts(screen, cx);
        assert.ok(texts.includes(`Answered entry ${c.id}: ${answer}.`), `width ${width}: the outcome in the foot`);
      }
    }
  });
}

test("a failed answer is shown and never run again; a held answer is not doubled", async () => {
  const { screen, cx, settle } = await readScreen(text(ANSWERS), THEMES.dark);
  host.setAnswer(() => ({ code: 1, stdout: "", stderr: "denied: no valid key\n" }));
  drawnTexts(screen, cx);
  screen.pressControl("answer-yes:307", cx);
  screen.pressBy("act-yes", "button", cx);
  await settle();
  let texts = drawnTexts(screen, cx);
  assert.ok(texts.includes("Answer failed: denied: no valid key"));
  screen.refresh(cx);
  await settle();
  texts = drawnTexts(screen, cx);
  assert.deepEqual(verbs(), ["screen model", `answer 307 yes ${VIA}`, "screen model", "screen model"], "Refresh reads; the answer is not run again");
  assert.ok(texts.includes("Answer failed: denied: no valid key"), "the outcome stays through a Refresh");
  // Held: a second Send and a Refresh while it is out add no answer.
  let release;
  host.setAnswer(() => new Promise((r) => (release = r)));
  host.calls.length = 0;
  screen.pressControl("answer-no:307", cx);
  drawnTexts(screen, cx);
  screen.pressBy("act-yes", "button", cx);
  screen.pressBy("act-yes", "button", cx);
  screen.pressControl("answer-yes:307", cx);
  texts = drawnTexts(screen, cx);
  assert.ok(texts.includes("Answering entry 307…"));
  assert.equal(count(texts, "Answer yes"), 0, "no button while the run is out");
  screen.refresh(cx);
  await new Promise((r) => setImmediate(r));
  release({ code: 0, stdout: "answered 307 no\n", stderr: "" });
  await settle();
  assert.equal(verbs().filter((v) => v.startsWith("answer")).length, 1, "one answer for one Send");
});

test("main.js registers the actor", () => {
  assert.ok(text("../makiba-screen/main.js").includes("createActor("));
});
