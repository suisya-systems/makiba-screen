// Tests of Issue #130: the conversation panel's buttons read in the model's
// words, in English and in Japanese. The screen has no word of its own for
// them: each label is model.conv.words (a missing word shows its record
// name, tests/conversation.test.js).
// The recordings (makiba eaa95bb) are older than the four short words, which
// come from makiba#1446, so the words are put into the model here: this pins
// what the screen draws when makiba sends them, not that makiba sends them.
// The real main.js is rendered under the stand-in of tests/render-stand-in/.
// Runs under `node --test` with no herdr-app.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

register("./render-stand-in/loader.mjs", import.meta.url);
const host = await import("./render-stand-in/host.mjs");
const { panelLine, readConversation, BESIDE_WORDS } = await import("../makiba-screen/conversation.js");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");

const IDS = ["quarter", "half", "whole", "close"];
const SIZES = ["quarter", "half", "whole"];
const WORDS = {
  en: { size_quarter: "Quarter", size_half: "Half", size_whole: "Whole", close: "Close" },
  ja: { size_quarter: "クォーター", size_half: "ハーフ", size_whole: "全体", close: "閉じる" },
};
// As recorded.
const OPEN = { en: "Open the conversation", ja: "会話を開く" };
const LABELS = Object.fromEntries(Object.entries(WORDS).map(([lang, w]) => [lang, [w.size_quarter, w.size_half, w.size_whole, w.close]]));

function answer(lang) {
  const doc = JSON.parse(readFileSync(new URL(`./fixtures/model-range-approve-eaa95bb-${lang}.json`, import.meta.url), "utf8"));
  Object.assign(doc.model.conv.words, WORDS[lang]);
  return doc;
}

// A screen whose first read of `doc` has arrived.
async function readScreen(doc) {
  host.setAnswer(JSON.stringify(doc));
  host.setTheme({ background: "#fafaf9", foreground: "#1c1917", border: "#e7e5e4", muted: "#78716c" });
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
  // The first spawn is the command loop, which never ends; the rest are reads.
  const settle = () => Promise.all(spawned.slice(1));
  await settle();
  assert.equal(screen.state.phase, "ok", screen.state.message);
  return { screen, cx, settle };
}

// The open panel's line as drawn at `width` with `size` marked.
function assertLine({ screen, cx }, lang, size, width, when) {
  screen.panelState = { ...screen.panelState, panel: { size, made: true }, error: null };
  screen.screenWidth = width;
  host.counts.texts.length = 0;
  screen.render(cx);
  const drawn = screen.lineControls.filter((c) => IDS.includes(c.id));
  const at = `${when}, ${size}, width ${width}`;
  assert.deepEqual(drawn.map((c) => c.id), IDS, at);
  assert.deepEqual(drawn.map((c) => c.label), LABELS[lang], at);
  for (const word of LABELS[lang]) assert.ok(host.counts.texts.includes(word), `${at}: "${word}" is drawn`);
  if (lang === "ja") for (const c of drawn) assert.doesNotMatch(c.label, /[A-Za-z]/, at);
}

for (const lang of ["en", "ja"]) {
  for (const width of [null, 1440]) {
    test(`${lang}, width ${width}: the open panel's line reads ${LABELS[lang].join(" / ")}, also after a failed read`, async () => {
      const s = await readScreen(answer(lang));
      for (const size of SIZES) assertLine(s, lang, size, width, "read");
      host.setAnswer("not JSON");
      s.screen.refresh(s.cx);
      await s.settle();
      assert.notEqual(s.screen.state.phase, "ok", "the read failed");
      for (const size of SIZES) assertLine(s, lang, size, width, "read failed");
    });
  }

  test(`${lang}: the closed panel's buttons read the recorded ${OPEN[lang]}, then the screen's ${BESIDE_WORDS[lang]}`, () => {
    const line = panelLine({
      conversation: readConversation(answer(lang).model),
      terminal: { ok: true, found: true, address: "makiba/t1h9" },
      state: { size: "closed", made: false },
      available: true,
    });
    assert.deepEqual(line.controls.map((c) => c.label), [OPEN[lang], BESIDE_WORDS[lang]]);
  });
}
