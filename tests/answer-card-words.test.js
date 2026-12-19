// Issue #184: an answer card's buttons, the line while the answer runs and the
// line saying how it ended are drawn in the model's language, from
// `answers.confirm_words` (card_yes, card_no, running, ok_yes, ok_no,
// failed). A model without that object reads as before, in English; a word it
// does not give readably is in English, with a mark. What a press runs does not
// change. The screen is read as a person reads it (tests/merge-line-stand-in/
// readLines), at one column and at 1440 px.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

register("./merge-line-stand-in/loader.mjs", import.meta.url);
const host = await import("./merge-line-stand-in/host.mjs");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");

const FIXTURE = readFileSync(new URL("./fixtures/model-interface-2-answers-ranges.json", import.meta.url), "utf8");
const THEME = { foreground: "#000", muted: "#666", blocked: "#a00", border: "#ccc", background: "#fff", hover: "#eee" };
const PROGRAM = "/abs/stand-in-makiba";

// The confirmation's words (#182), which a model sends beside the new ones.
const CONFIRM_JA = Object.freeze({
  line_yes: "判断待ち {id} に「はい」と回答",
  line_no: "判断待ち {id} に「いいえ」と回答",
  recommended_yes: "おすすめ: はい",
  recommended_no: "おすすめ: いいえ",
  note: "メモ（任意）",
  note_sent: "一緒に送るメモ: {text}",
  note_refused: "このメモは送れません。1 行で書き、先頭を「-」にしないでください。",
  cancel: "キャンセル",
  send_yes: "「はい」を送る",
  send_no: "「いいえ」を送る",
});
// Stand-ins for makiba's rows (suisya-systems/makiba#1673).
const CARD_JA = Object.freeze({
  card_yes: "「はい」と答える",
  card_no: "「いいえ」と答える",
  running: "判断待ち {id} の回答を送っています…",
  ok_yes: "判断待ち {id} に「はい」と回答しました。",
  ok_no: "判断待ち {id} に「いいえ」と回答しました。",
  failed: "回答できませんでした: {text}",
});
const JA = Object.freeze({ ...CONFIRM_JA, ...CARD_JA });
// Today's words: what the screen draws without the object.
const EN = Object.freeze({
  card_yes: "Answer yes",
  card_no: "Answer no",
  running: "Answering entry {id}…",
  ok_yes: "Answered entry {id}: yes.",
  ok_no: "Answered entry {id}: no.",
  failed: "Answer failed: {text}",
});
// English words unlike the screen's own, so that they can only come from the model.
const ZQ = Object.freeze({
  ...CONFIRM_JA,
  card_yes: "Zq yes button",
  card_no: "Zq no button",
  running: "Zq sending {id}…",
  ok_yes: "Zq {id} took yes",
  ok_no: "Zq {id} took no",
  failed: "Zq did not go: {text}",
});
// Pieces of today's English that no line of a Japanese answer holds.
const ENGLISH = ["Answer yes", "Answer no", "Answering entry", "Answered entry", "Answer failed"];
const MARK = /not (in the model|readable): answers\.confirm_words/;
// A failure's text with what a replacement pattern or the template would change.
const STDERR = "makiba: denied $& {id} {text}";

function model(words) {
  const d = JSON.parse(FIXTURE);
  if (words !== undefined) d.model.answers.confirm_words = words;
  return JSON.stringify(d);
}

const flush = async () => {
  for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r));
};

// Opens the screen; each answer's run is held until end() gives its result.
async function open(width, shown) {
  let release = null;
  host.setModels(shown);
  host.setTheme(THEME);
  host.setAnswer(() => new Promise((r) => (release = r)));
  host.calls.length = 0;
  host.inputs.length = 0;
  host.keyboard.holder = null;
  globalThis.localStorage = { getItem: () => JSON.stringify({ program: PROGRAM, prefixText: "" }), setItem() {} };
  const cx = {
    notify() {},
    focus_handle: () => host.focusHandle(),
    timer: { every() {} },
    bind_keys() {},
    stop_propagation() {},
    spawn(f) {
      f(cx);
    },
  };
  host.setCx(cx);
  const screen = new MakibaScreen();
  screen.init({}, cx);
  await flush();
  screen.screenWidth = width;
  const text = () => {
    host.drawn.byId.clear();
    return host.readLines(screen.render(cx)).map((l) => l.text).join("\n");
  };
  const press = async (id) => {
    text();
    screen.pressBy(id, "button", cx);
    await flush();
  };
  const send = async (answer) => {
    await press(`answer-${answer}:307`);
    await press("act-yes");
  };
  const end = async (result) => {
    release(result);
    await flush();
    screen.screenWidth = width;
  };
  const reread = async (next) => {
    host.setModels(next);
    screen.refresh(cx);
    await flush();
    screen.screenWidth = width;
  };
  return { screen, text, press, send, end, reread };
}

const ran = () => host.calls.filter((c) => c.args[0] === "answer").map((c) => c.args);
// Issue #259: an answer line names the screen and the control pressed.
const VIA = ["--via", "screen", "--control", "button:act-yes"];
const fill = (words, key, value) => words[key].replace(/\{(id|text)\}/, () => value);
const count = (all, words) => all.split(words).length - 1;

function reads(all, expected) {
  for (const words of expected) assert.ok(all.includes(words), `${JSON.stringify(words)} in\n${all}`);
}

function lacks(all, absent) {
  for (const words of absent) assert.ok(!all.includes(words), `no ${JSON.stringify(words)} in\n${all}`);
}

const OK = { code: 0, stdout: "", stderr: "" };
const FAILED = { code: 1, stdout: "", stderr: `${STDERR}\nmore\n` };

// One answer from the card to its outcome line, read in `drawnIn`.
async function answered(width, words, drawnIn, pressed, result) {
  const s = await open(width, model(words));
  const before = s.text();
  reads(before, [drawnIn.card_yes, drawnIn.card_no]);
  await s.send(pressed);
  const running = s.text();
  reads(running, [fill(drawnIn, "running", "307")]);
  lacks(running, [drawnIn.card_yes, drawnIn.card_no]);
  await s.end(result);
  const after = s.text();
  const outcome = result.code === 0 ? fill(drawnIn, `ok_${pressed}`, "307") : fill(drawnIn, "failed", STDERR);
  reads(after, [outcome]);
  lacks(after, [fill(drawnIn, "running", "307")]);
  assert.deepEqual(ran(), [["answer", "307", pressed, ...VIA]]);
  return { s, before, running, after };
}

for (const width of [null, 1440]) {
  for (const pressed of ["yes", "no"]) {
    for (const [named, result] of [["succeeds", OK], ["fails", FAILED]]) {
      const name = `width ${width}, ${pressed}, the run ${named}`;

      test(`${name}: a Japanese model's card, running line and outcome are in Japanese`, async () => {
        const { before, running, after } = await answered(width, JA, JA, pressed, result);
        for (const all of [before, running, after]) {
          lacks(all, ENGLISH);
          assert.doesNotMatch(all, MARK);
        }
      });

      test(`${name}: the words drawn are the model's, not the screen's own`, async () => {
        const { before, running, after } = await answered(width, ZQ, ZQ, pressed, result);
        for (const all of [before, running, after]) assert.doesNotMatch(all, MARK);
      });

      test(`${name}: without confirm_words they read as before, with no mark`, async () => {
        const { before, running, after } = await answered(width, undefined, EN, pressed, result);
        for (const all of [before, running, after]) assert.doesNotMatch(all, MARK);
      });

      test(`${name}: a model with only the confirmation's words has them in English, with a mark`, async () => {
        const { before, running, after } = await answered(width, CONFIRM_JA, EN, pressed, result);
        const mark = (key) => `not in the model: answers.confirm_words.${key}`;
        reads(before, [mark("card_yes"), mark("card_no")]);
        reads(running, [mark("running")]);
        reads(after, [mark(result.code === 0 ? `ok_${pressed}` : "failed")]);
      });
    }
  }

  test(`width ${width}: a word that cannot be read is in English with a mark, the rest in the model's language`, async () => {
    const cases = [
      [{ card_yes: "" }, "card_yes", "yes", OK],
      [{ card_no: 7 }, "card_no", "yes", OK],
      [{ running: "回答を送っています…" }, "running", "yes", OK],
      [{ ok_yes: "回答しました。" }, "ok_yes", "yes", OK],
      [{ ok_no: null }, "ok_no", "no", OK],
      [{ failed: "回答できませんでした。" }, "failed", "yes", FAILED],
    ];
    for (const [change, key, pressed, result] of cases) {
      const drawnIn = { ...JA, [key]: EN[key] };
      const { before, running, after } = await answered(width, { ...JA, ...change }, drawnIn, pressed, result);
      const mark = `not readable: answers.confirm_words.${key}`;
      const at = key.startsWith("card_") ? before : key === "running" ? running : after;
      reads(at, [mark]);
    }
  });

  test(`width ${width}: confirm_words that is not an object is marked once on the card, and the card is in English`, async () => {
    for (const bad of [null, "x", [JA]]) {
      const s = await open(width, model(bad));
      const all = s.text();
      reads(all, [EN.card_yes, EN.card_no]);
      assert.equal(count(all, "not readable: answers.confirm_words"), 1, all);
    }
  });

  // The outcome stands in more than one place: in the answered entry's card
  // (or, once that card is gone, on top of the answers) and beside the
  // secretary's line or the centre's foot; alone while makiba is being read.
  for (const [named, words, drawnIn, marks] of [
    ["a Japanese model", JA, JA, 0],
    ["a model without the failure's word", { ...JA, failed: undefined }, { ...JA, failed: EN.failed }, 1],
  ]) {
    test(`width ${width}, ${named}: every place the outcome stands reads the same, with its mark`, async () => {
      const { s, after } = await answered(width, words, drawnIn, "yes", FAILED);
      const outcome = fill(drawnIn, "failed", STDERR);
      const mark = "not in the model: answers.confirm_words.failed";
      const stands = (all, places) => {
        assert.equal(count(all, outcome), places, all);
        assert.equal(count(all, mark), places * marks, all);
      };
      // With the card drawn.
      stands(after, 2);
      // The entry gone from the model: on top of the answers instead.
      const gone = JSON.parse(model(words));
      gone.model.answers.entries = [];
      await s.reread(JSON.stringify(gone));
      const without = s.text();
      lacks(without, [drawnIn.card_yes, drawnIn.card_no]);
      stands(without, 2);
      // While the next read is out.
      s.screen.refresh({ notify() {}, spawn() {} });
      const loading = s.text();
      reads(loading, ["Loading…"]);
      stands(loading, 1);
    });
  }

  test(`width ${width}: the outcome follows a Refresh's words, and keeps them while makiba cannot be read`, async () => {
    const { s } = await answered(width, JA, JA, "yes", FAILED);
    await s.reread(model(ZQ));
    reads(s.text(), [fill(ZQ, "failed", STDERR)]);
    await s.reread("not json");
    const all = s.text();
    reads(all, ["Could not read makiba screen model", fill(ZQ, "failed", STDERR)]);
    lacks(all, ["Answer failed"]);
    assert.deepEqual(ran(), [["answer", "307", "yes", ...VIA]], "a Refresh runs nothing");
  });
}
