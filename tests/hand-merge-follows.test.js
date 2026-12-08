// Issue #173: a hand-merge card says what merging and not merging do, in
// makiba's words (hand_merges[].if_yes_words and if_no_words, makiba#1552).
// if_yes_words stands where the screen's own sentence of what follows stood,
// if_no_words under it, in the same grey. Not sent or null: the screen's
// sentence, as before. A value that is not a non-empty string is a mark.
// Drawn by main.js through the waiting ranges' stand-in of herdr-app (used as
// it is), at one column and at 1440 px, in English and in Japanese.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

register("./range-waiting-stand-in/loader.mjs", import.meta.url);
const host = await import("./range-waiting-stand-in/host.mjs");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");
const { screenTheme } = await import("../makiba-screen/look.js");

const THEME = { foreground: "#000000", muted: "#666666", blocked: "#aa0000", border: "#cccccc", background: "#ffffff", hover: "#eeeeee" };
const OPEN = "Open on GitHub";
const LANGS = {
  en: { ask: "Please merge by hand on GitHub", next: "Once merged, work goes on by itself.", tag: "Needs you", why: "Stand-in reason.", yes: "Stand-in: what merging does.", no: "Stand-in: what not merging does." },
  ja: { ask: "GitHub で手動マージしてください", next: "マージすれば自動で次に進みます", tag: "判断待ち", why: "仮の理由。", yes: "仮の文：マージするとどうなるか。", no: "仮の文：マージしないとどうなるか。" },
};

// The entry of pull request `pr`, with `over` for the two keys.
function entry(lang, pr, over = {}) {
  const w = LANGS[lang];
  return {
    row: { title: "Row title", detail: "loom", state: "needs_you", state_words: w.tag, age_words: null, bar: null },
    id: pr, task_id: "t3", project: "loom", repo: "example-org/loom", pr, head: "0".repeat(40), age_s: 720,
    title: null, link: null, cause: "told", reason: w.why,
    ...over,
  };
}

async function draw(lang, entries, width) {
  const d = JSON.parse(readFileSync(new URL(`./fixtures/model-interface-2-rows-${lang}.json`, import.meta.url), "utf8"));
  d.model.hand_merges = entries;
  host.setModels(JSON.stringify(d));
  host.setTheme(THEME);
  globalThis.localStorage = { getItem: () => JSON.stringify({ program: "/abs/stand-in-makiba", prefixText: "" }), setItem() {} };
  const spawned = [];
  const cx = {
    notify() {},
    focus_handle: () => host.focusHandle(),
    timer: { every() {} },
    bind_keys() {},
    stop_propagation() {},
    open_url() {},
    spawn(f) {
      spawned.push(f(cx));
    },
  };
  host.setCx(cx);
  const screen = new MakibaScreen();
  screen.init({}, cx);
  // The first task spawned waits on herdr-app's next command forever.
  let done = 1;
  while (done < spawned.length) {
    const now = spawned.length;
    await Promise.all(spawned.slice(done, now));
    done = now;
  }
  screen.screenWidth = width;
  return screen.render(cx);
}

// Every string drawn, in order, with the text colour it is drawn in.
function read(root) {
  const out = [];
  const walk = (x, color) => {
    if (typeof x === "string") out.push({ text: x, color });
    else if (x && (typeof x === "function" || typeof x === "object") && x[host.TREE]) {
      const own = x[host.TREE];
      for (const k of own.kids) walk(k, own.color ?? color);
    }
  };
  walk(root, null);
  return out;
}

// What the person reads on the card of pull request `pr`, from its first
// line to its button.
function card(root, lang, pr) {
  const all = read(root);
  const from = all.findIndex((x) => x.text === `${LANGS[lang].ask}: example-org/loom#${pr}`);
  assert.ok(from >= 0, `the card of #${pr} is drawn`);
  const to = all.findIndex((x, i) => i > from && x.text === OPEN);
  assert.ok(to > from, `the button of #${pr} is drawn`);
  return all.slice(from + 1, to);
}

const mark = (i, k) => `not readable: hand_merges[${i}].${k}`;

for (const lang of Object.keys(LANGS)) {
  const W = LANGS[lang];
  const both = { if_yes_words: W.yes, if_no_words: W.no };
  // Each case: what the entry sends, and the card's lines under its first.
  const CASES = [
    ["both sentences", both, [W.why, W.yes, W.no]],
    ["only if_yes_words", { if_yes_words: W.yes }, [W.why, W.yes]],
    ["only if_no_words", { if_no_words: W.no }, [W.why, W.next, W.no]],
    ["neither key", {}, [W.why, W.next]],
    ["both null", { if_yes_words: null, if_no_words: null }, [W.why, W.next]],
    ["if_yes_words null", { if_yes_words: null, if_no_words: W.no }, [W.why, W.next, W.no]],
    ["if_no_words null", { if_yes_words: W.yes, if_no_words: null }, [W.why, W.yes]],
  ];
  // Not a non-empty string.
  const BAD = ["", 5, false, ["x"], { en: "x" }];

  for (const width of [null, 1440]) {
    test(`${lang}, width ${width}: makiba's sentences are read where the screen's own stood`, async () => {
      const root = await draw(lang, CASES.map(([, over], i) => entry(lang, i + 1, over)), width);
      CASES.forEach(([name, , want], i) => assert.deepEqual(card(root, lang, i + 1).map((x) => x.text), want, name));
    });

    test(`${lang}, width ${width}: both sentences are grey, as the screen's own is`, async () => {
      const root = await draw(lang, [entry(lang, 1, both), entry(lang, 2)], width);
      const colors = (pr) => card(root, lang, pr).slice(1).map((x) => x.color);
      const { muted } = screenTheme(THEME);
      assert.deepEqual(colors(2), [muted], "the screen's sentence");
      assert.deepEqual(colors(1), [muted, muted]);
    });

    for (const bad of BAD) {
      test(`${lang}, width ${width}: ${JSON.stringify(bad)} is a mark, and the screen's sentence stays`, async () => {
        const root = await draw(lang, [
          entry(lang, 1, { if_yes_words: bad, if_no_words: W.no }),
          entry(lang, 2, { if_yes_words: W.yes, if_no_words: bad }),
          entry(lang, 3, { if_yes_words: bad, if_no_words: bad }),
        ], width);
        const lines = (pr) => card(root, lang, pr).map((x) => x.text);
        assert.deepEqual(lines(1), [W.why, W.next, W.no, mark(0, "if_yes_words")]);
        assert.deepEqual(lines(2), [W.why, W.yes, mark(1, "if_no_words")]);
        assert.deepEqual(lines(3), [W.why, W.next, mark(2, "if_yes_words"), mark(2, "if_no_words")]);
        assert.equal(card(root, lang, 3).at(-1).color, screenTheme(THEME).blocked, "the mark's colour");
      });
    }
  }
}
