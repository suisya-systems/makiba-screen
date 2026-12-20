// An answer card reads the plain parts (Issue #238, makiba Issue 2148): where
// an entry's `plain` is an object, the card and its confirmation draw the
// question, the recommendation, if yes, if no, why and the background from
// `plain`, in the person's conversation language, and not the top-level
// fields (the question as asked, its background in English). Where
// `plain.background` is null or absent, no background part is drawn, not
// the English one. Where `plain` is null, the card draws the top-level
// fields as before. Drawn by main.js through the stand-in, in the card of
// the rows layout, at one column and at 1440 px, from a model cut from
// reference/makiba/model-ja.json with `plain` and `answers.card_words` in
// the shape makiba sends since its pull request 2155 (merge a0270bb).
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

register("./acts-click-stand-in/loader.mjs", import.meta.url);
const host = await import("./acts-click-stand-in/host.mjs");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");

const THEME = { foreground: "#000", muted: "#666", blocked: "#a00", border: "#ccc", background: "#fff", hover: "#eee" };
const FIXTURE = "model-answer-plain-a0270bb-ja";
const read = () => JSON.parse(readFileSync(new URL(`./fixtures/${FIXTURE}.json`, import.meta.url), "utf8"));

// The three entries of the fixture: plain with a background, plain whose
// background is null, and no plain.
const WITH_BG = 755;
const NO_BG = 756;
const NO_PLAIN = 757;
const W = {
  recommend: "推奨: {text}",
  if_yes: "「はい」なら: {text}",
  if_no: "「いいえ」なら: {text}",
  background: "背景: {text}",
  why: "理由: {text}",
};
const line = (key, text) => W[key].replace("{text}", text);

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
  return { texts, click };
}

const count = (drawn, text) => drawn.filter((x) => x === text).length;
const entry = (d, id) => d.model.answers.entries.find((e) => e.id === id);
const acts = () => host.calls.filter((c) => c.args[0] !== "screen");

test("the fixture carries plain on its answer entries, as makiba sends it", () => {
  const d = read();
  assert.equal(d.interface, 3);
  const keys = ["background", "if_no", "if_yes", "question", "recommend", "why"];
  assert.deepEqual(Object.keys(entry(d, WITH_BG).plain).sort(), keys);
  assert.deepEqual(Object.keys(entry(d, NO_BG).plain).sort(), keys);
  assert.equal(entry(d, NO_BG).plain.background, null);
  assert.equal(entry(d, NO_PLAIN).plain, null);
  assert.deepEqual(Object.keys(d.model.answers.card_words).sort(), ["background", "if_no", "if_yes", "more", "recommend", "why"]);
});

for (const width of [null, 1440]) {
  const at = `width ${width}`;

  test(`${at}: an entry with plain draws its question, recommendation, if yes and if no from plain`, async () => {
    const d = read();
    const { texts } = await open(d, width);
    const drawn = texts();
    for (const id of [WITH_BG, NO_BG]) {
      const e = entry(d, id);
      assert.equal(count(drawn, e.plain.question), 1, `${id}: the plain question once: ${JSON.stringify(drawn)}`);
      for (const key of ["recommend", "if_yes", "if_no"]) {
        assert.equal(count(drawn, line(key, e.plain[key])), 1, `${id}: ${key} from plain: ${JSON.stringify(drawn)}`);
      }
      for (const key of ["question", "recommend", "if_yes", "if_no", "background", "why"]) {
        assert.ok(!drawn.some((x) => x.includes(e[key])), `${id}: the top-level ${key} is not drawn: ${JSON.stringify(drawn)}`);
      }
    }
  });

  test(`${at}: the fold of an entry with plain holds plain's background and why`, async () => {
    const d = read();
    const e = entry(d, WITH_BG);
    const { texts, click } = await open(d, width);
    texts();
    click(`control-fold:answer:${WITH_BG}`);
    const drawn = texts();
    assert.equal(count(drawn, line("background", e.plain.background)), 1, JSON.stringify(drawn));
    assert.equal(count(drawn, line("why", e.plain.why)), 1, JSON.stringify(drawn));
    assert.ok(!drawn.some((x) => x.includes(e.background) || x.includes(e.why)), "neither the English background nor the top-level why");
    assert.deepEqual(acts(), [], "a fold press runs nothing");
  });

  for (const [how, change] of [
    ["null", () => {}],
    ["absent", (e) => delete e.plain.background],
  ]) {
    test(`${at}: plain.background ${how}: no background part, and not the English one`, async () => {
      const d = read();
      const e = entry(d, NO_BG);
      change(e);
      const { texts, click } = await open(d, width);
      texts();
      click(`control-fold:answer:${NO_BG}`);
      const drawn = texts();
      assert.equal(count(drawn, line("why", e.plain.why)), 1, JSON.stringify(drawn));
      assert.ok(!drawn.some((x) => x.includes(e.background)), `the English background is not drawn: ${JSON.stringify(drawn)}`);
      assert.ok(!drawn.some((x) => x.startsWith("背景: ")), `no background part: ${JSON.stringify(drawn)}`);
    });
  }

  test(`${at}: an entry whose plain is null draws the top-level fields as before`, async () => {
    const d = read();
    const e = entry(d, NO_PLAIN);
    const { texts, click } = await open(d, width);
    texts();
    let drawn = texts();
    assert.equal(count(drawn, e.question), 1, JSON.stringify(drawn));
    for (const key of ["recommend", "if_yes", "if_no"]) assert.equal(count(drawn, line(key, e[key])), 1, `${key}: ${JSON.stringify(drawn)}`);
    click(`control-fold:answer:${NO_PLAIN}`);
    drawn = texts();
    assert.equal(count(drawn, line("background", e.background)), 1, JSON.stringify(drawn));
    assert.equal(count(drawn, line("why", e.why)), 1, JSON.stringify(drawn));
  });

  for (const answer of ["yes", "no"]) {
    test(`${at}: the confirmation of ${answer} on an entry with plain reads plain`, async () => {
      const d = read();
      const e = entry(d, WITH_BG);
      const { texts, click } = await open(d, width);
      texts();
      click(`control-answer-${answer}:${WITH_BG}`);
      const drawn = texts();
      assert.equal(count(drawn, e.plain.question), 2, `on the card and in the confirmation: ${JSON.stringify(drawn)}`);
      assert.equal(count(drawn, line(`if_${answer}`, e.plain[`if_${answer}`])), 2, `on the card and in the confirmation: ${JSON.stringify(drawn)}`);
      assert.ok(!drawn.some((x) => x.includes(e.question) || x.includes(e[`if_${answer}`])), "nothing of the top-level fields");
      assert.deepEqual(acts(), [], "the confirmation runs nothing");
    });

    test(`${at}: the confirmation of ${answer} on an entry whose plain is null reads the top-level fields`, async () => {
      const d = read();
      const e = entry(d, NO_PLAIN);
      const { texts, click } = await open(d, width);
      texts();
      click(`control-answer-${answer}:${NO_PLAIN}`);
      const drawn = texts();
      assert.equal(count(drawn, e.question), 2, `on the card and in the confirmation: ${JSON.stringify(drawn)}`);
      assert.equal(count(drawn, line(`if_${answer}`, e[`if_${answer}`])), 2, JSON.stringify(drawn));
    });
  }
}
