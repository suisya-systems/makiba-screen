// Issue #243: every answer card that offers yes and no also offers "Explain
// more" (makiba#2173's `makiba answer <id> explain [--note <text>]`, offered
// by lines.explain), with the optional note; after it is sent, the card says
// that an explanation was asked for and is awaited (makiba#2174's
// answers.entries[].explain), the entry stays, and yes and no still work.
// The words are the model's answers.explain_words, in its language. Drawn
// and pressed by main.js on the stand-in of herdr-app whose fields keep
// their text, through the column card (entry 307) and the row card (entry
// 402), at one column and at 1440 px.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

register("./merge-approve-click-stand-in/loader.mjs", import.meta.url);
const host = await import("./merge-approve-click-stand-in/host.mjs");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");
const { ACT_START, actReduce, readAnswerActs } = await import("../makiba-screen/acts.js");
const { readExplainWaiting, EXPLAIN_MARK } = await import("../makiba-screen/explain.js");

const fixture = (name) => JSON.parse(readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8"));
const THEME = { foreground: "#000000", muted: "#666666", blocked: "#aa0000", border: "#cccccc", background: "#ffffff", hover: "#eeeeee" };
const PROGRAM = "/abs/stand-in-makiba";

// makiba's rows of answers.explain_words (makiba main e19553be2e54).
const WORDS = {
  en: {
    control: "Explain more",
    confirm: "Ask for more explanation of entry {id}",
    send: "Ask for more",
    running: "Asking for more explanation of entry {id}…",
    ok: "Asked for more explanation of entry {id}. It stays open until you answer.",
    waiting: "Waiting for more explanation",
    asked: "You asked: {text}",
    explained: "More explanation: {text}",
  },
  ja: {
    control: "もっと詳しく",
    confirm: "判断待ち {id} について、もっと詳しい説明を求める",
    send: "説明を求める",
    running: "判断待ち {id} の説明を求めています…",
    ok: "判断待ち {id} の説明を求めました。回答するまで残ります。",
    waiting: "説明を待っています",
    asked: "あなたの質問: {text}",
    explained: "詳しい説明: {text}",
  },
};

// The column card (entry 307) and the row card (entry 402, whose recorded
// placeholder lines offer nothing, so its yes and no are set exactly).
const CARDS = [
  { name: "column card", file: "model-interface-2-answers-ranges.json", id: 307, lang: "en" },
  { name: "row card", file: "model-interface-2-rows-en.json", id: 402, lang: "en" },
  { name: "row card, ja", file: "model-interface-2-rows-ja.json", id: 402, lang: "ja" },
];

/** The card's model, offering "Explain more", with `explain` as given. */
function modelOf(card, explain = null, offer = true) {
  const doc = fixture(card.file);
  const e = doc.model.answers.entries.find((x) => x.id === card.id);
  e.lines = { yes: `makiba answer ${card.id} yes`, no: `makiba answer ${card.id} no` };
  if (offer) e.lines.explain = `makiba answer ${card.id} explain`;
  e.explain = explain;
  doc.model.answers.explain_words = WORDS[card.lang];
  return doc;
}

const waitingOn = (note) => ({ asked: { at: "2026-12-16T00:00:00Z", note, age_s: 3 }, explained: null, waiting: true });

async function open(width, doc) {
  host.setModels(JSON.stringify(doc));
  host.setTheme(THEME);
  host.setAnswer(() => ({ code: 0, stdout: "", stderr: "" }));
  host.calls.length = 0;
  host.inputs.length = 0;
  host.keyboard.holder = null;
  globalThis.localStorage = { getItem: () => JSON.stringify({ program: PROGRAM, prefixText: "" }), setItem() {} };
  const spawned = [];
  const cx = {
    notify() {},
    focus_handle: () => host.focusHandle(),
    timer: { every() {} },
    bind_keys() {},
    stop_propagation() {},
    spawn(f) {
      spawned.push(f(cx));
    },
  };
  host.setCx(cx);
  const screen = new MakibaScreen();
  screen.init({}, cx);
  // The first task spawned waits on herdr-app's next command forever.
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
  const texts = () => host.placedTexts(screen.render(cx));
  texts();
  const press = async (id) => {
    texts();
    screen.pressBy(id, "button", cx);
    await settle();
  };
  const type = (v) => {
    screen.noteInput.focus();
    screen.noteInput.set_value(v);
    screen.noteInput.fire("change");
  };
  return { screen, cx, settle, texts, press, type };
}

const ran = () => host.calls.filter((c) => c.args[0] === "answer").map((c) => c.args);
// Issue #259: an answer line names the screen and the control pressed.
const VIA = ["--via", "screen", "--control", "button:act-yes"];
const count = (texts, w) => texts.filter((x) => x === w).length;
const fill = (word, id) => word.split("{id}").join(String(id));

for (const width of [null, 1440]) {
  for (const card of CARDS) {
    const W = WORDS[card.lang];
    const id = card.id;

    test(`width ${width}, ${card.name}: "Explain more" stands beside yes and no, only where the model offers it`, async () => {
      const s = await open(width, modelOf(card));
      const drawn = s.texts();
      assert.equal(count(drawn, W.control), 1, "Explain more is drawn once");
      assert.ok(drawn.some((x) => x === "Answer yes"), "Answer yes is drawn");
      assert.ok(drawn.some((x) => x === "Answer no"), "Answer no is drawn");
      const none = await open(width, modelOf(card, null, false));
      assert.equal(count(none.texts(), W.control), 0, "no lines.explain: no Explain more");
    });

    test(`width ${width}, ${card.name}: the press opens the confirmation; Send runs makiba answer explain once, with the note when one is typed`, async () => {
      for (const note of ["what does the second step change?", ""]) {
        const s = await open(width, modelOf(card));
        await s.press(`answer-explain:${id}`);
        const drawn = s.texts();
        assert.deepEqual(ran(), [], "the press runs nothing");
        assert.equal(count(drawn, fill(W.confirm, id)), 1, "the confirmation's line");
        assert.equal(count(drawn, W.send), 1, "the confirmation's Send");
        assert.equal(count(drawn, "Note (optional)"), 1, "the note's field");
        s.type(note);
        await s.press("act-yes");
        const want = note === "" ? ["answer", String(id), "explain", ...VIA] : ["answer", String(id), "explain", "--note", note, ...VIA];
        assert.deepEqual(ran(), [want], JSON.stringify(note));
      }
    });

    test(`width ${width}, ${card.name}: after it is sent, the card says an explanation is awaited, and yes still works`, async () => {
      const note = "which repository does it touch?";
      const s = await open(width, modelOf(card));
      host.setAnswer(({ args }) => {
        if (args.includes("explain")) host.setModels(JSON.stringify(modelOf(card, waitingOn(note))));
        return { code: 0, stdout: "", stderr: "" };
      });
      await s.press(`answer-explain:${id}`);
      s.type(note);
      await s.press("act-yes");
      let drawn = s.texts();
      assert.equal(count(drawn, W.waiting), 1, "the waiting line, once");
      assert.equal(count(drawn, W.asked.replace("{text}", note)), 1, "what the person asked, once");
      assert.equal(count(drawn, W.control), 1, "the entry stays: its card is drawn with Explain more");
      assert.equal(count(drawn, "Answer yes"), 1, "and with Answer yes");
      await s.press(`answer-yes:${id}`);
      await s.press("act-yes");
      assert.deepEqual(ran().at(-1), ["answer", String(id), "yes", ...VIA], "yes still works on it");
      drawn = s.texts();
      assert.equal(count(drawn, W.waiting), 1, "the waiting line holds while the model says so");
    });
  }
}

test("readers: absent or null explain is not waiting and unmarked; an unreadable one is marked; acts agree", () => {
  const card = CARDS[0];
  const cases = [
    ["absent", undefined, { waiting: false, note: null, mark: null }],
    ["null", null, { waiting: false, note: null, mark: null }],
    ["waiting", waitingOn("why?"), { waiting: true, note: "why?", mark: null }],
    ["answered", { asked: { at: "x", note: "why?", age_s: 1 }, explained: { at: "y", text: "t", language: "en", age_s: 0 }, waiting: false }, { waiting: false, note: "why?", mark: null }],
    ["asked a number", { asked: 42, explained: null, waiting: true }, { waiting: false, note: null, mark: EXPLAIN_MARK }],
    ["waiting not a boolean", { asked: null, explained: null, waiting: "yes" }, { waiting: false, note: null, mark: EXPLAIN_MARK }],
  ];
  for (const [name, explain, want] of cases) {
    const doc = modelOf(card, explain);
    if (explain === undefined) delete doc.model.answers.entries[0].explain;
    assert.deepEqual(readExplainWaiting(doc.model, card.id), want, name);
    const act = readAnswerActs(doc.model).find((x) => x.id === card.id);
    assert.equal(act.waiting, want.waiting, `${name}: the acts read the same waiting`);
    assert.equal(act.explain, true, `${name}: Explain more is offered`);
  }
});

test("the outcome of an explain run ends at a later read that shows the entry waiting, or not listed; it stays otherwise", () => {
  const listed = (waiting) => [{ id: 307, yes: true, no: true, explain: true, waiting, recommended: null }];
  const unreadable = readAnswerActs(modelOf(CARDS[0], { asked: 42, explained: null, waiting: true }).model);
  for (const readOut of [false, true]) {
    let s = actReduce(ACT_START, { type: "press", id: 307, answer: "explain", args: ["answer", "307", "explain"] }).state;
    if (readOut) s = actReduce(s, { type: "read_start" }).state;
    s = actReduce(s, { type: "yes" }).state;
    s = actReduce(s, { type: "done", id: s.runId, ok: true, detail: "" }).state;
    // The reads the run owes.
    for (let i = 0; i < (readOut ? 2 : 1); i++) {
      if (!(readOut && i === 0)) s = actReduce(s, { type: "read_start" }).state;
      s = actReduce(s, { type: "read_end" }).state;
      s = actReduce(s, { type: "seen", acts: listed(true) }).state;
      assert.notEqual(s.shown, null, `readOut ${readOut}: the owed read keeps the outcome`);
    }
    const later = actReduce(s, { type: "read_start" }).state;
    for (const [name, acts, ends] of [
      ["listed, waiting", listed(true), true],
      ["listed, not waiting", listed(false), false],
      ["listed, explain unreadable", unreadable, false],
      ["not listed", [], true],
    ]) {
      const out = actReduce(later, { type: "seen", acts }).state;
      assert.equal(out.shown === null, ends, `readOut ${readOut}, ${name}`);
    }
  }
});
