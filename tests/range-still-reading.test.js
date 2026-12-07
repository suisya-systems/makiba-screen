// Issue #162: until makiba's first complete read of a proposed range, its card
// says that makiba is still reading it and shows no number, with a makiba that
// sends would_start_words (null then) and with one that does not. A complete
// read that would start nothing keeps its 0. Drawn by main.js through the
// stand-in, at one column and at 1440 px, in English and in Japanese.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

register("./range-waiting-stand-in/loader.mjs", import.meta.url);
const host = await import("./range-waiting-stand-in/host.mjs");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");

const THEME = { foreground: "#000000", muted: "#666666", blocked: "#aa0000", border: "#cccccc", background: "#ffffff", hover: "#eeeeee" };
const ID = 118;
const READING = {
  en: "makiba is still reading it, so it cannot be approved yet",
  ja: "makiba が読み込み中のため、まだ承認できません",
};
const SENT_ZERO = { en: "Issues it would start: 0", ja: "着手予定の Issue 0 件" };

// What the card of range 118 says, as one text: what is drawn under the
// smallest element that holds the range's title, its id and what is asked.
async function cardText(lang, width, change) {
  const d = JSON.parse(readFileSync(new URL(`./fixtures/model-range-approve-eaa95bb-${lang}.json`, import.meta.url), "utf8"));
  const g = d.model.ranges.find((r) => r.id === ID);
  change(g.proposal, g);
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
    return [g.row.title, g.status_words].every((w) => texts.some((x) => x.includes(w))) && texts.some((x) => x.includes(`#${ID}`));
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

const noRead = (p, g) => {
  Object.assign(p, { read_id: null, read_at: null, would_start: [] });
  g.approve = null;
};
// With no read yet, whatever is sent for whether the read is complete.
const UNREAD = [
  ["no read yet, read_complete null", (p, g) => (noRead(p, g), (p.read_complete = null))],
  ["no read yet, read_complete false", (p, g) => (noRead(p, g), (p.read_complete = false))],
  ["no read yet, read_complete not sent", (p, g) => (noRead(p, g), delete p.read_complete)],
  ["an incomplete read that found none", (p, g) => ((p.read_complete = false), (p.would_start = []), (g.approve = null))],
  ["an incomplete read that found one", (p, g) => ((p.read_complete = false), (g.approve = null))],
];

for (const lang of ["en", "ja"]) {
  for (const width of [null, 1440]) {
    for (const [name, unread] of UNREAD) {
      for (const sends of [true, false]) {
        test(`${lang}, width ${width}, ${name}, would_start_words ${sends ? "null" : "not sent"}: still being read, no number`, async () => {
          const text = await cardText(lang, width, (p, g) => {
            unread(p, g);
            if (sends) p.would_start_words = null;
            else delete p.would_start_words;
          });
          assert.equal(text.split(READING[lang]).length, 2, `said once: ${text}`);
          // The range's id and its project carry digits of their own.
          const rest = text.replace(`#${ID}`, "").replace("loom-2", "");
          assert.ok(!/[0-9]/.test(rest) && !text.includes("Would start") && !text.includes("null") && !text.includes("undefined"), text);
        });
      }
    }

    test(`${lang}, width ${width}: still being read, with words that cannot be read: said, and marked`, async () => {
      for (const bad of ["", 2, {}]) {
        const text = await cardText(lang, width, (p, g) => {
          p.read_complete = false;
          g.approve = null;
          p.would_start_words = bad;
        });
        assert.ok(text.includes(READING[lang]) && text.includes("not readable: ") && text.includes("would_start_words"), text);
      }
    });

    test(`${lang}, width ${width}: a complete read that would start nothing keeps its 0`, async () => {
      const counted = await cardText(lang, width, (p) => {
        p.would_start = [];
        delete p.would_start_words;
      });
      assert.ok(counted.includes("Would start: 0") && !counted.includes(READING[lang]), counted);
      const sent = await cardText(lang, width, (p) => {
        p.would_start = [];
        p.would_start_words = SENT_ZERO[lang];
      });
      assert.ok(sent.includes(SENT_ZERO[lang]) && !sent.includes("Would start:") && !sent.includes(READING[lang]), sent);
    });

    test(`${lang}, width ${width}: a complete read that would start one: as before`, async () => {
      const text = await cardText(lang, width, (p) => delete p.would_start_words);
      assert.ok(text.includes("Would start: 1") && !text.includes(READING[lang]), text);
    });
  }
}
