// Issue #182: the confirmation of an answer is drawn in the model's language,
// from `answers.confirm_words`: its first line, the recommended answer, the
// note's label, the line under the field, and its two buttons. A model without
// that object reads as before, in English; a word it does not give readably is
// in English, with a mark. What Send runs does not change. The screen is read
// as a person reads it (tests/merge-line-stand-in/ readLines), at one column
// and at 1440 px.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";
import { scrub } from "../reference/makiba/scrub.js";

register("./merge-line-stand-in/loader.mjs", import.meta.url);
const host = await import("./merge-line-stand-in/host.mjs");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");

const FIXTURE = readFileSync(new URL("./fixtures/model-interface-2-answers-ranges.json", import.meta.url), "utf8");
const THEME = { foreground: "#000", muted: "#666", blocked: "#a00", border: "#ccc", background: "#fff", hover: "#eee" };
const PROGRAM = "/abs/stand-in-makiba";

// The rows of the approved design, as makiba sends them.
const JA = Object.freeze({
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
// Today's words: what an English model sends and what the screen draws without the object.
const EN = Object.freeze({
  line_yes: "Answer entry {id}: yes",
  line_no: "Answer entry {id}: no",
  recommended_yes: "Recommended: yes",
  recommended_no: "Recommended: no",
  note: "Note (optional)",
  note_sent: "Sent with the note: {text}",
  note_refused: "This note cannot be sent. Use one line that does not start with “-”.",
  cancel: "Cancel",
  send_yes: "Send yes",
  send_no: "Send no",
});
// English words unlike the screen's own, so that they can only come from the model.
const ZQ = Object.freeze(Object.fromEntries(Object.entries(EN).map(([k, v]) => [k, `Zq ${v}`])));
// Pieces of today's English that no line of a Japanese confirmation holds.
const ENGLISH = ["Answer entry", "Recommended:", "Note (optional)", "Sent with the note", "This note cannot be sent", "Cancel", "Send yes", "Send no"];
const MARK = /not (in the model|readable): answers\.confirm_words/;

function answer(words, recommended = "yes") {
  const d = JSON.parse(FIXTURE);
  d.model.answers.entries[0].recommended_answer = recommended;
  if (words !== undefined) d.model.answers.confirm_words = words;
  return JSON.stringify(d);
}

const flush = async () => {
  for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r));
};

async function open(width, model) {
  host.setModels(model);
  host.setTheme(THEME);
  host.setAnswer(() => ({ code: 0, stdout: "", stderr: "" }));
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
  const type = (v) => {
    screen.noteInput.focus();
    screen.noteInput.set_value(v);
    screen.noteInput.fire("change");
  };
  const reread = async (next) => {
    host.setModels(next);
    screen.refresh(cx);
    await flush();
    screen.screenWidth = width;
  };
  return { screen, text, press, type, reread };
}

const ran = () => host.calls.filter((c) => c.args[0] === "answer").map((c) => c.args);
// Issue #259: an answer line names the screen and the control pressed.
const VIA = ["--via", "screen", "--control", "button:act-yes"];
const fill = (words, key, value) => words[key].replace(/\{(id|text)\}/, () => value);

function reads(all, expected) {
  for (const words of expected) assert.ok(all.includes(words), `${JSON.stringify(words)} in\n${all}`);
}

function lacks(all, absent) {
  for (const words of absent) assert.ok(!all.includes(words), `no ${JSON.stringify(words)} in\n${all}`);
}

// The whole confirmation of one answer, read in `words`, then sent.
async function confirmation(width, words, drawnIn, pressed, recommended) {
  const s = await open(width, answer(words, recommended));
  lacks(s.text(), [fill(drawnIn, "note", ""), fill(drawnIn, `send_${pressed}`, "")]);
  await s.press(`answer-${pressed}:307`);
  const opened = s.text();
  reads(opened, [fill(drawnIn, `line_${pressed}`, "307"), drawnIn[`recommended_${recommended}`], drawnIn.note, drawnIn.cancel, drawnIn[`send_${pressed}`], "Stand-in question 5."]);
  lacks(opened, [drawnIn.note_refused, fill(drawnIn, "note_sent", "")]);
  s.type("-x");
  reads(s.text(), [drawnIn.note_refused]);
  await s.press("act-yes");
  assert.deepEqual(ran(), [], "a note that cannot be sent runs nothing");
  // Characters a replacement pattern or the template itself would change.
  const note = "pay $& and $1 for {text} {id}";
  s.type(note);
  const noted = s.text();
  reads(noted, [fill(drawnIn, "note_sent", note)]);
  return { s, opened, noted, note };
}

for (const width of [null, 1440]) {
  for (const [pressed, recommended] of [["yes", "yes"], ["no", "yes"], ["yes", "no"], ["no", "no"]]) {
    test(`width ${width}, ${pressed} with ${recommended} recommended: a Japanese model's confirmation is in Japanese and sends the same arguments`, async () => {
      const { s, opened, noted, note } = await confirmation(width, JA, JA, pressed, recommended);
      lacks(opened, ENGLISH);
      lacks(noted, [...ENGLISH, "confirm_words"]);
      await s.press("act-yes");
      assert.deepEqual(ran(), [["answer", "307", pressed, "--note", note, ...VIA]]);
    });

    test(`width ${width}, ${pressed} with ${recommended} recommended: the words drawn are the model's, not the screen's own`, async () => {
      const { opened } = await confirmation(width, ZQ, ZQ, pressed, recommended);
      lacks(opened, ["confirm_words"]);
    });

    test(`width ${width}, ${pressed} with ${recommended} recommended: without confirm_words the confirmation reads as before, with no mark`, async () => {
      const { s, noted } = await confirmation(width, undefined, EN, pressed, recommended);
      assert.doesNotMatch(noted, MARK);
      s.type("");
      await s.press("act-yes");
      assert.deepEqual(ran(), [["answer", "307", pressed, ...VIA]]);
    });
  }

  test(`width ${width}: a word the model does not give readably is in English with a mark, the rest in the model's language`, async () => {
    const { send_yes, ...without } = JA;
    const cases = [
      [without, "send_yes", "not in the model: answers.confirm_words.send_yes"],
      [{ ...JA, cancel: "" }, "cancel", "not readable: answers.confirm_words.cancel"],
      [{ ...JA, note: 7 }, "note", "not readable: answers.confirm_words.note"],
      [{ ...JA, line_yes: "判断待ちに「はい」と回答" }, "line_yes", "not readable: answers.confirm_words.line_yes"],
    ];
    for (const [words, key, mark] of cases) {
      const s = await open(width, answer(words));
      lacks(s.text(), [mark]);
      await s.press("answer-yes:307");
      const all = s.text();
      reads(all, [mark, fill(EN, key, "307")]);
      for (const other of ["line_yes", "recommended_yes", "note", "cancel", "send_yes"]) if (other !== key) reads(all, [fill(JA, other, "307")]);
      await s.press("act-yes");
      assert.deepEqual(ran(), [["answer", "307", "yes", ...VIA]]);
    }
    // The sent-note line without {text} would hide the note: English instead.
    const s = await open(width, answer({ ...JA, note_sent: "メモを送ります" }));
    await s.press("answer-yes:307");
    s.type("keep");
    reads(s.text(), ["Sent with the note: keep", "not readable: answers.confirm_words.note_sent"]);
  });

  test(`width ${width}: confirm_words that is not an object is marked once, and the confirmation is in English`, async () => {
    for (const bad of [null, "x", [JA]]) {
      const s = await open(width, answer(bad));
      await s.press("answer-no:307");
      const all = s.text();
      assert.equal(all.split("not readable: answers.confirm_words").length - 1, 1, all);
      reads(all, [fill(EN, "line_no", "307"), EN.note, EN.cancel, EN.send_no]);
    }
  });

  test(`width ${width}: a Refresh with other words redraws an open confirmation, which keeps its note and sends the same`, async () => {
    const s = await open(width, answer(JA));
    await s.press("answer-yes:307");
    s.type("first");
    await s.reread(answer(ZQ));
    const all = s.text();
    reads(all, [fill(ZQ, "line_yes", "307"), ZQ.recommended_yes, ZQ.note, "Zq Sent with the note: first", ZQ.cancel, ZQ.send_yes]);
    lacks(all, [fill(JA, "line_yes", "307"), JA.send_yes]);
    assert.deepEqual(ran(), [], "a Refresh runs nothing");
    await s.press("act-yes");
    assert.deepEqual(ran(), [["answer", "307", "yes", "--note", "first", ...VIA]]);
  });
}

test("the scrub keeps confirm_words as sent", () => {
  const kept = scrub(JSON.parse(answer(JA))).model.answers.confirm_words;
  assert.deepEqual(kept, { ...JA });
});
