// The other parts of a pending entry on its answer card (option B, the
// person's yes to pending entry 1255): under the question, the
// secretary's recommendation and what yes and what no lead to; the
// background and why behind a "Background and why" fold, whose press only
// opens or closes it; and, in the confirmation, what the answer being sent
// leads to. The labels are makiba's (answers.card_words), else the screen's
// English. Drawn by main.js through the stand-in, in the card of the rows
// layout (an entry with `row`) and in today's card (one without), at one
// column and at 1440 px.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

register("./acts-click-stand-in/loader.mjs", import.meta.url);
const host = await import("./acts-click-stand-in/host.mjs");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");

const THEME = { foreground: "#000", muted: "#666", blocked: "#a00", border: "#ccc", background: "#fff", hover: "#eee" };
const read = (name) => JSON.parse(readFileSync(new URL(`./fixtures/${name}.json`, import.meta.url), "utf8"));

const ID = 1255;
const PARTS = {
  question: "Should the card show more?",
  recommend: "Recommended: yes, the person needs the outcomes.",
  if_yes: "The card shows the outcomes.",
  if_no: "The card stays as it is.",
  background: "The card draws only the question today.",
  why: "Seeing what each answer does helps decide.",
};
const JA = {
  recommend: "推奨: {text}",
  if_yes: "「はい」なら: {text}",
  if_no: "「いいえ」なら: {text}",
  background: "背景: {text}",
  why: "理由: {text}",
  more: "背景と理由",
};
const FOLD = `fold:answer:${ID}`;

// A fixture with its first answer entry made this entry: `parts` over PARTS,
// and `words` as answers.card_words when given.
function model(fixture, parts = {}, words) {
  const d = read(fixture);
  const [e] = d.model.answers.entries;
  Object.assign(e, PARTS, { id: ID, recommended_answer: null, lines: { yes: `makiba answer ${ID} yes`, no: `makiba answer ${ID} no` } }, parts);
  for (const [k, v] of Object.entries(parts)) if (v === undefined) delete e[k];
  if (words !== undefined) d.model.answers.card_words = words;
  return d;
}

async function open(d, width) {
  host.setModel(JSON.stringify(d));
  host.setTheme(THEME);
  host.calls.length = 0;
  globalThis.localStorage = { getItem: () => JSON.stringify({ program: "/abs/stand-in-makiba", prefixText: "" }), setItem() {} };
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
  screen.screenWidth = width;
  const texts = () => {
    host.drawn.byId.clear();
    host.drawn.keyDown.length = 0;
    return host.placedTexts(screen.render(cx));
  };
  const click = (id) => {
    const f = host.drawn.byId.get(id);
    assert.equal(typeof f, "function", `${id} is drawn with a click handler`);
    f({}, cx);
  };
  return { texts, click, settle };
}

const count = (drawn, text) => drawn.filter((x) => x === text).length;
// A mark of this card's words or parts (the older fixture has marks of its own).
const MARK = /^not (in the model|readable): answers\.(card_words|entries\[0\]\.(recommend|if_yes|if_no|background|why))/;
const acts = () => host.calls.filter((c) => c.args[0] !== "screen");

for (const fixture of ["model-interface-2-rows-en", "model-interface-2-answers-ranges"]) {
  for (const width of [null, 1440]) {
    const at = `${fixture}, width ${width}`;

    test(`${at}: the recommendation, if yes and if no are on the card; background and why are not`, async () => {
      const { texts } = await open(model(fixture), width);
      const drawn = texts();
      for (const line of [`Recommendation: ${PARTS.recommend}`, `If yes: ${PARTS.if_yes}`, `If no: ${PARTS.if_no}`]) {
        assert.equal(count(drawn, line), 1, `${line} is drawn once: ${JSON.stringify(drawn)}`);
      }
      assert.ok(!drawn.some((x) => x.includes(PARTS.background) || x.includes(PARTS.why)), "background and why stay folded");
      assert.ok(host.drawn.byId.has(`control-${FOLD}`), "the fold is offered");
      assert.ok(drawn.includes("Background and why ▾"), "the fold reads Background and why");
      assert.ok(!drawn.some((x) => MARK.test(x)), "no mark without answers.card_words");
    });

    test(`${at}: the fold opens background and why, and closes them; nothing runs`, async () => {
      const { texts, click } = await open(model(fixture), width);
      texts();
      click(`control-${FOLD}`);
      let drawn = texts();
      assert.equal(count(drawn, `Background: ${PARTS.background}`), 1, JSON.stringify(drawn));
      assert.equal(count(drawn, `Why: ${PARTS.why}`), 1);
      click(`control-${FOLD}`);
      drawn = texts();
      assert.ok(!drawn.some((x) => x.includes(PARTS.background) || x.includes(PARTS.why)), "folded again");
      assert.deepEqual(acts(), [], "a fold press runs nothing");
    });

    for (const [answer, other] of [["yes", "no"], ["no", "yes"]]) {
      test(`${at}: the confirmation of ${answer} says what ${answer} leads to`, async () => {
        const { texts, click } = await open(model(fixture), width);
        texts();
        click(`control-answer-${answer}:${ID}`);
        const drawn = texts();
        const mine = `If ${answer}: ${PARTS[`if_${answer}`]}`;
        assert.equal(count(drawn, mine), 2, `on the card and in the confirmation: ${JSON.stringify(drawn)}`);
        assert.equal(count(drawn, `If ${other}: ${PARTS[`if_${other}`]}`), 1, "the other outcome only on the card");
        assert.deepEqual(acts(), [], "the confirmation runs nothing");
      });
    }

    test(`${at}: the labels are makiba's answers.card_words`, async () => {
      const { texts, click } = await open(model(fixture, {}, JA), width);
      texts();
      click(`control-${FOLD}`);
      const drawn = texts();
      for (const key of ["recommend", "if_yes", "if_no", "background", "why"]) {
        assert.equal(count(drawn, JA[key].replace("{text}", PARTS[key])), 1, `${key}: ${JSON.stringify(drawn)}`);
      }
      assert.ok(drawn.includes("背景と理由 ▾"));
      assert.ok(!drawn.some((x) => MARK.test(x)), "no mark");
    });

    test(`${at}: a word missing from answers.card_words is English with a mark`, async () => {
      const { if_no: _, ...words } = JA;
      const { texts } = await open(model(fixture, {}, words), width);
      const drawn = texts();
      assert.equal(count(drawn, `If no: ${PARTS.if_no}`), 1, JSON.stringify(drawn));
      assert.equal(count(drawn, "not in the model: answers.card_words.if_no"), 1);
    });

    test(`${at}: a part not sent, null or empty draws nothing; one not text is a mark`, async () => {
      const { texts } = await open(model(fixture, { recommend: undefined, if_yes: null, background: "", why: undefined, if_no: 42 }), width);
      const drawn = texts();
      assert.ok(!drawn.some((x) => /^(Recommendation|If yes|If no|Background|Why):/.test(x)), JSON.stringify(drawn));
      assert.ok(!host.drawn.byId.has(`control-${FOLD}`), "no fold with neither background nor why");
      assert.equal(count(drawn, "not readable: answers.entries[0].if_no"), 1);
    });
  }
}
