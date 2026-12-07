// Issue #150: a range that ended with tasks still open (a replaced range
// takes no new Issue, but the tasks it started go on) reads differently from
// one whose tasks are all done. In the recordings range 114 is ended with 2
// open tasks, and range 116 is ended with none. Drawn by main.js through the
// stand-in, at one column and at 1440 px, in English and in Japanese.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

register("./range-waiting-stand-in/loader.mjs", import.meta.url);
const host = await import("./range-waiting-stand-in/host.mjs");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");

const recorded = (lang) => JSON.parse(readFileSync(new URL(`./fixtures/model-range-approve-eaa95bb-${lang}.json`, import.meta.url), "utf8"));
const THEME = { foreground: "#000000", muted: "#666666", blocked: "#aa0000", border: "#cccccc", background: "#ffffff", hover: "#eeeeee" };
const WORDS = {
  en: { open: "finishing started tasks", ended: "ended" },
  ja: { open: "着手分のみ進行中", ended: "終了" },
};
const OPEN = 114;
const DONE = 116;

const rangeOf = (d, id) => d.model.ranges.find((g) => g.id === id);

async function open(d, width) {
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
  return { screen, cx, root: () => screen.render(cx) };
}

// What a control reads: its words, joined, and the last state mark drawn up
// to its end (in it, or before it).
function reads(root, id) {
  let mark = null;
  let found = null;
  const walk = (x) => {
    if (typeof x === "string") {
      if (/^[●○◆✕▲■✓◇‖]$/.test(x)) mark = x;
    } else if (x && (typeof x === "function" || typeof x === "object") && x[host.TREE]) {
      for (const k of x[host.TREE].kids) walk(k);
      if (x[host.TREE].id === `control-${id}`) found ??= { text: host.placedTexts(x).join(" · "), mark };
    }
  };
  walk(root);
  assert.ok(found, `${id} is drawn`);
  return found;
}

const all = (root) => host.placedTexts(root).join("\n");
const bare = (d) => {
  for (const g of d.model.ranges) {
    delete g.row;
    delete g.line;
  }
  return d;
};

for (const lang of ["en", "ja"]) {
  const w = WORDS[lang];
  // A range's words, as pieces, so that "ended" is not found inside another word.
  const says = (text, word) => text.split(" · ").includes(word);

  for (const width of [null, 1440]) {
    for (const rows of [true, false]) {
      const where = `${lang}, width ${width}${rows ? "" : ", no rows"}`;

      test(`${where}: an ended range with open tasks is told apart from one that is all done`, async () => {
        const d = rows ? recorded(lang) : bare(recorded(lang));
        const root = (await open(d, width)).root();
        const a = reads(root, `pick:${OPEN}`);
        const b = reads(root, `pick:${DONE}`);
        assert.ok(says(a.text, w.open), `range ${OPEN} reads "${w.open}": ${a.text}`);
        assert.ok(!says(a.text, w.ended), `and not "${w.ended}": ${a.text}`);
        assert.equal(a.mark, "●");
        assert.ok(says(b.text, w.ended), `range ${DONE} reads "${w.ended}": ${b.text}`);
        assert.ok(!says(b.text, w.open));
        assert.equal(b.mark, "○");
        // The word is not left anywhere else for range 114 either.
        const left = all(root).split(/\n| · /).filter((x) => x === w.ended).length;
        const none = recorded(lang);
        none.model.ranges = none.model.ranges.filter((g) => g.id !== OPEN);
        none.model.others = none.model.others.filter((id) => id !== OPEN);
        const without = all((await open(rows ? none : bare(none), width)).root());
        assert.equal(left, without.split(/\n| · /).filter((x) => x === w.ended).length, `"${w.ended}" is drawn as often as without range ${OPEN}`);
        // It still offers no change, and its open tasks are still counted.
        assert.throws(() => reads(root, `change:${OPEN}`), /is drawn/);
        assert.ok(all(root).includes(rangeOf(d, OPEN).open_runs_words));
        if (width === null) return;
        assert.equal(reads(root, `side-range:${OPEN}`).mark, "●", "the sidebar's mark");
        assert.equal(reads(root, `side-range:${DONE}`).mark, "○");
      });

      test(`${where}: once its last task is closed, the range reads ended`, async () => {
        const d = rows ? recorded(lang) : bare(recorded(lang));
        Object.assign(rangeOf(d, OPEN), { open_runs: 0, open_runs_words: null });
        const root = (await open(d, width)).root();
        const a = reads(root, `pick:${OPEN}`);
        assert.ok(says(a.text, w.ended), a.text);
        assert.equal(a.mark, "○");
        assert.ok(!all(root).includes(w.open));
      });
    }

    test(`${lang}, width ${width}: the full list of ranges tells them apart`, async () => {
      const d = recorded(lang);
      d.model.others = [118];
      d.model.others_more = 2;
      d.model.others_words.more = "more";
      const { screen, cx, root } = await open(d, width);
      root();
      screen.pressControl("ranges-more", cx);
      const drawn = root();
      const a = reads(drawn, `pick:${OPEN}`).text;
      const b = reads(drawn, `pick:${DONE}`).text;
      assert.ok(says(a, w.open) && !says(a, w.ended), a);
      assert.ok(says(b, w.ended) && !says(b, w.open), b);
    });

    test(`${lang}, width ${width}: the range picked as the selected one reads the same`, async () => {
      const { screen, cx, root } = await open(recorded(lang), width);
      root();
      screen.pressControl(`pick:${OPEN}`, cx);
      const drawn = all(root()).split(/\n| · /);
      assert.equal(drawn.filter((x) => x === w.open).length, 1, `"${w.open}" once, on its card`);
    });
  }
}
