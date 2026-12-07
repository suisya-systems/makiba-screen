// Issue #151: the card of a range that waits for approval says what it would
// start in makiba's words (ranges[].proposal.would_start_words), as sent. With
// a makiba that does not send them it says what it said before; with null (no
// complete read yet) it gives no number; words that cannot be read are marked.
// Drawn by main.js through the stand-in, at one column and at 1440 px, in
// English and in Japanese.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

register("./range-waiting-stand-in/loader.mjs", import.meta.url);
const host = await import("./range-waiting-stand-in/host.mjs");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");

const THEME = { foreground: "#000000", muted: "#666666", blocked: "#aa0000", border: "#cccccc", background: "#ffffff", hover: "#eeeeee" };
const ID = 118;
// Not the count of the recording's one Issue: the words are drawn, not counted.
const SENT = { en: "Issues it would start: 2", ja: "着手予定の Issue 2 件" };

// Everything the card of range 118 says, as one text: what is drawn under the
// smallest element that holds the range's title, its id and its button.
async function cardText(lang, width, change) {
  const d = JSON.parse(readFileSync(new URL(`./fixtures/model-range-approve-eaa95bb-${lang}.json`, import.meta.url), "utf8"));
  const g = d.model.ranges.find((r) => r.id === ID);
  change(g.proposal);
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
    spawn(f) {
      spawned.push(f(cx));
    },
  };
  host.setCx(cx);
  const screen = new MakibaScreen();
  screen.init({}, cx);
  // The first task spawned waits on herdr-app's next command forever.
  for (let done = 1; done < spawned.length; ) {
    const now = spawned.length;
    await Promise.all(spawned.slice(done, now));
    done = now;
  }
  screen.screenWidth = width;
  const saysAll = (el) => {
    const texts = host.placedTexts(el);
    return [g.row.title, g.approve.words].every((w) => texts.some((x) => x.includes(w))) && texts.some((x) => x.includes(`#${ID}`));
  };
  let el = screen.render(cx);
  assert.ok(saysAll(el), "the range's card is drawn");
  for (;;) {
    const inner = el[host.TREE].kids.find((k) => k && k[host.TREE] && saysAll(k));
    if (inner === undefined) break;
    el = inner;
  }
  // The title and the id carry digits of their own.
  return host.placedTexts(el).filter((x) => x !== g.row.title).join("\n");
}

for (const lang of ["en", "ja"]) {
  for (const width of [null, 1440]) {
    test(`${lang}, width ${width}: makiba's words for what the range would start, as sent`, async () => {
      const text = await cardText(lang, width, (p) => (p.would_start_words = SENT[lang]));
      assert.equal(text.split(SENT[lang]).length, 2, `the words once: ${text}`);
      assert.ok(!text.includes("Would start"), `not the screen's own words: ${text}`);
    });

    test(`${lang}, width ${width}: a makiba that does not send the words: as before`, async () => {
      const text = await cardText(lang, width, (p) => delete p.would_start_words);
      assert.ok(text.includes("Would start: 1"), text);
    });

    test(`${lang}, width ${width}: null words: no number`, async () => {
      const text = await cardText(lang, width, (p) => (p.would_start_words = null));
      const rest = text.replace(`#${ID}`, "").replace("loom-2", "");
      assert.ok(!/[0-9]/.test(rest) && !text.includes("Would start") && !text.includes("null"), text);
    });

    test(`${lang}, width ${width}: words that cannot be read are marked, not counted`, async () => {
      for (const bad of ["", 2, {}]) {
        const text = await cardText(lang, width, (p) => (p.would_start_words = bad));
        assert.ok(text.includes("not readable: ") && text.includes("would_start_words"), text);
        assert.ok(!text.includes("Would start"), text);
      }
    });
  }
}
