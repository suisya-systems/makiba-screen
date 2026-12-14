// Issue #226: makiba's screen model says in `behind_words` (makiba#1991) how
// far the running build is behind the default branch, null when there is
// nothing to say. The screen draws it as one row on every render where it is
// a non-empty string, above the "interface · ran" line, in every layout;
// nothing when it is null, empty or absent (today's makiba sends no such
// field), and nothing else is read from it. Drawn by main.js through the
// render stand-in at the opening width (one column), in three columns and
// in one.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

register("./render-stand-in/loader.mjs", import.meta.url);
const host = await import("./render-stand-in/host.mjs");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");
const { behindWords } = await import("../makiba-screen/update.js");

const fixture = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
const THEME = { background: "#fafaf9", foreground: "#1c1917", border: "#e7e5e4", muted: "#78716c", blocked: "#aa0000" };
const WIDTHS = [null, 1440, 900];
const BEHIND = "The running build is 3 commits behind main.";
// A model without rows (drawn as today), one with rows, one with an update offered.
const MODELS = ["./fixtures/model-interface-2.json", "./fixtures/model-interface-2-rows-en.json", "./fixtures/model-update-en.json"];

// A screen whose first read of `doc` has arrived (as after Refresh).
async function readScreen(doc) {
  host.setAnswer(JSON.stringify(doc));
  host.setTheme(THEME);
  globalThis.localStorage = { getItem: () => JSON.stringify({ program: "/abs/makiba", prefixText: "" }), setItem() {} };
  const spawned = [];
  const cx = {
    notify() {},
    focus_handle: () => ({ is_focused: () => false, focus() {} }),
    timer: { every() {} },
    bind_keys() {},
    spawn(f) {
      spawned.push(f(cx));
    },
  };
  const screen = new MakibaScreen();
  screen.init({}, cx);
  await Promise.all(spawned.slice(1));
  assert.equal(screen.state.phase, "ok", screen.state.message);
  return { screen, cx };
}

// Every text handed to an element in one render at a width.
function drawnTexts(screen, cx, width) {
  screen.screenWidth = width;
  host.counts.texts.length = 0;
  screen.render(cx);
  return [...host.counts.texts];
}

test("behindWords gives a non-empty string, and null for anything else", () => {
  assert.equal(behindWords({ behind_words: BEHIND }), BEHIND);
  assert.equal(behindWords({}), null);
  for (const v of [null, "", 3, true, ["x"], { words: "x" }]) assert.equal(behindWords({ behind_words: v }), null, JSON.stringify(v));
  for (const m of [null, undefined, "x", []]) assert.equal(behindWords(m), null, JSON.stringify(m));
});

for (const name of MODELS) {
  test(`${name}: behind_words is drawn once at every width`, async () => {
    const doc = fixture(name);
    doc.model.behind_words = BEHIND;
    const { screen, cx } = await readScreen(doc);
    for (const width of WIDTHS) {
      const texts = drawnTexts(screen, cx, width);
      assert.equal(texts.filter((x) => x.includes(BEHIND)).length, 1, `width ${width}`);
      // Drawn again on the next render, still once.
      assert.equal(drawnTexts(screen, cx, width).filter((x) => x.includes(BEHIND)).length, 1, `width ${width}, second render`);
    }
  });

  test(`${name}: null, empty or absent behind_words draws nothing`, async () => {
    const absent = fixture(name);
    assert.ok(!Object.hasOwn(absent.model, "behind_words"), "the fixture has no behind_words, as today's makiba");
    const base = await readScreen(absent);
    for (const v of [null, "", 7, { words: BEHIND }]) {
      const doc = fixture(name);
      doc.model.behind_words = v;
      const got = await readScreen(doc);
      for (const width of WIDTHS) {
        assert.deepEqual(drawnTexts(got.screen, got.cx, width), drawnTexts(base.screen, base.cx, width), `${JSON.stringify(v)} at width ${width}`);
      }
    }
  });
}
