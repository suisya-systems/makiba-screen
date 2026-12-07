// Issue #123: the card of a pending merge whose entry carries makiba's plain
// words (model.merges[].card, makiba#1469). Its first line says what is asked;
// the gate is one line; the warnings are a count and the gate's raw text a
// name, each opened by a press and folded by the next; the approve button
// names the act; the confirmation says each thing once. Without readable card
// words the card is as before. The screen is read as a person reads it
// (tests/merge-line-stand-in/ readLines), in both languages, at one column
// and at 1440 px. No recording holds `card` yet: the words here are written
// from makiba#1469's fields.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

register("./merge-line-stand-in/loader.mjs", import.meta.url);
const host = await import("./merge-line-stand-in/host.mjs");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");

const read = (name) => JSON.parse(readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8"));
const THEME = { foreground: "#000", muted: "#666", blocked: "#a00", border: "#ccc", background: "#fff", hover: "#eee" };
const TITLE = "Weave the long selvedge";
const HEAD = "0123456789abcdef0123456789abcdef01234567";

const WORDS = {
  en: {
    ask: (n) => `Merge #${n}?`,
    gate: "CI failed at the test commit, passed at the head · review passed: 0 blockers, 1 major, 2 minors",
    warnings: "2 warnings",
    reason: "The gate's full text",
    approve: "Approve the merge",
    type: (n) => `Type ${n} to show its line.`,
  },
  ja: {
    ask: (n) => `#${n} をマージしますか?`,
    gate: "CI はテストのコミットで失敗、先頭で成功 · レビュー通過: ブロッカー 0、メジャー 1、マイナー 2",
    warnings: "警告 2 件",
    reason: "ゲートの全文",
    approve: "マージを承認する",
    type: (n) => `${n} と入力すると、実行する行を表示します`,
  },
};

// Two entries: 512 with two warnings and a title; 513 with neither, and an
// approval text to sign. withCard false: as a makiba without #1469 sends them.
function entries(lang, withCard = true) {
  const w = WORDS[lang];
  const [a, b] = read("model-merges-c51dc2f-en.json").model.merges;
  a.head = HEAD;
  for (const e of [a, b]) {
    e.approve.words = w.approve;
    e.approve.confirm.type_words = w.type(e.id);
    if (!withCard) continue;
    e.card = {
      title: e === a ? TITLE : null,
      ask_words: w.ask(e.pr),
      gate_words: w.gate,
      warnings_words: e === a ? w.warnings : null,
      reason_words: w.reason,
    };
  }
  return [a, b];
}

function answer(lang, merges) {
  const d = read(`model-interface-2-rows-${lang}.json`);
  d.model.merges = merges;
  return JSON.stringify(d);
}

const flush = async () => {
  for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r));
};

async function open(lang, width, merges) {
  host.setModels(answer(lang, merges));
  host.setTheme(THEME);
  host.calls.length = 0;
  host.inputs.length = 0;
  host.keyboard.holder = null;
  globalThis.localStorage = { getItem: () => JSON.stringify({ program: "/abs/stand-in-makiba", prefixText: "" }), setItem() {} };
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
  // What the screen reads, whole.
  const text = () => {
    host.drawn.byId.clear();
    return host.readLines(screen.render(cx)).map((l) => l.text).join("\n");
  };
  // What 512's card reads: from its first words to 513's.
  const card = () => {
    const all = text();
    const from = all.indexOf(WORDS[lang].ask(1217));
    const to = all.indexOf(WORDS[lang].ask(1219));
    assert.ok(from >= 0, "512's card says what is asked");
    assert.ok(to > from, "513's card follows it");
    return all.slice(from, to);
  };
  const click = (id) => {
    text();
    const f = host.drawn.byId.get(`control-${id}`);
    assert.equal(typeof f, "function", `${id} can be pressed`);
    f({}, cx);
  };
  const reread = async (next) => {
    host.setModels(answer(lang, next));
    screen.refresh(cx);
    await flush();
    screen.screenWidth = width;
  };
  return { text, card, click, reread, merge: () => host.inputs[3] };
}

const count = (text, words) => text.split(words).length - 1;

function times(text, expected, why) {
  for (const [words, n] of expected) assert.equal(count(text, words), n, `${why}: ${JSON.stringify(words)} ${n} time(s) in\n${text}`);
}

function inOrder(text, list) {
  let at = -1;
  for (const words of list) {
    const next = text.indexOf(words, at + 1);
    assert.ok(next > at, `${JSON.stringify(words)} stands in its order in\n${text}`);
    at = next;
  }
}

const REF = "example-org/loom-3#1217";
const REASON = "Gate: Text 21";
const W1 = "Text 22";
const W2 = "Text 23";

for (const lang of ["en", "ja"])
  for (const width of [null, 1440]) {
    const w = WORDS[lang];
    const name = `${lang}, width ${width}`;

    test(`${name}: the card says what is asked, the task, the pull request and one gate line; the warnings are a count, the raw text a name`, async () => {
      const { text, card } = await open(lang, width, entries(lang));
      const c = card();
      assert.ok(c.startsWith(`${w.ask(1217)} ${TITLE}`), `the first line is the ask and the title:\n${c}`);
      inOrder(c, [TITLE, "loom-3 · t3", `${REF} · squash`, w.gate]);
      times(c, [[TITLE, 1], [REF, 1], [w.gate, 1], [w.warnings, 1], [w.reason, 1], [w.approve, 1], [REASON, 0], [W1, 0], [W2, 0]], "folded");
      times(text(), [[w.approve, 2], ["Approve exactly this", 0], ["Gate: Text 24", 0]], "whole screen");
      assert.ok(!host.drawn.byId.has("control-merge-fold:513:warnings"), "no warnings fold on an entry with none");
    });

    test(`${name}: each fold opens its own text once and folds again, and runs nothing`, async () => {
      const { text, card, click } = await open(lang, width, entries(lang));
      const ran = host.calls.length;
      click("merge-fold:512:warnings");
      times(card(), [[W1, 1], [W2, 1], [REASON, 0], [w.warnings, 1]], "warnings open");
      click("merge-fold:512:reason");
      times(card(), [[W1, 1], [W2, 1], [REASON, 1]], "both open");
      click("merge-fold:512:warnings");
      times(card(), [[W1, 0], [W2, 0], [REASON, 1]], "warnings folded");
      click("merge-fold:512:reason");
      times(card(), [[W1, 0], [W2, 0], [REASON, 0]], "both folded");
      click("merge-fold:513:reason");
      times(text(), [["Gate: Text 24", 1], [REASON, 0]], "513's own text");
      await flush();
      assert.equal(host.calls.length, ran, "nothing ran");
    });

    test(`${name}: the confirmation says each thing once; its folds open each text once; the typed id shows its line`, async () => {
      const { text, card, click, merge } = await open(lang, width, entries(lang));
      const ran = host.calls.length;
      click("merge-approve:512");
      const once = [[w.ask(1217), 1], [TITLE, 1], [REF, 1], ["squash", 1], [HEAD.slice(0, 12), 1], [w.gate, 1], [w.warnings, 1], [w.reason, 1], [w.type(512), 1]];
      let c = card();
      times(c, [...once, [HEAD.slice(0, 13), 0], [REASON, 0], [W1, 0], [W2, 0], ["Approve merge entry", 0]], "the confirmation");
      inOrder(c, [TITLE, REF, HEAD.slice(0, 12), "squash", w.gate, w.type(512), "<field>"]);
      assert.ok(host.drawn.byId.has("control-merge-cancel") && host.drawn.byId.has("control-merge-send"), "Cancel and Send approval");
      click("merge-fold:512:warnings");
      click("merge-fold:512:reason");
      times(card(), [...once, [REASON, 1], [W1, 1], [W2, 1]], "both open in the confirmation");
      click("merge-cancel");
      times(card(), [[REASON, 1], [W1, 1], [W2, 1]], "still open on the card after Cancel");
      click("merge-approve:512");
      times(card(), [...once, [REASON, 1], [W1, 1], [W2, 1]], "what was opened on the card is open in the confirmation");
      merge().edit("512");
      times(card(), [["makiba merge approve 512 --yes", 1]], "the id typed");
      click("merge-cancel");
      times(card(), [[w.type(512), 0], [w.approve, 1], [w.gate, 1]], "cancelled");
      // 513: no warning, and an approval text to sign.
      click("merge-approve:513");
      assert.match(text(), /Warnings\s+none/);
      times(text(), [["Approval to sign: Text 25", 1], [w.type(513), 1], ["Gate: Text 24", 0]], "513's confirmation");
      await flush();
      assert.equal(host.calls.length, ran, "nothing ran");
    });

    test(`${name}: an open confirmation closes when the title or the gate line it showed changes`, async () => {
      for (const change of [(c) => (c.title = "Another title"), (c) => (c.gate_words = "Another gate line")]) {
        const { card, click, reread } = await open(lang, width, entries(lang));
        click("merge-approve:512");
        await reread(entries(lang));
        times(card(), [[w.type(512), 1]], "still open after the same read");
        const next = entries(lang);
        change(next[0].card);
        await reread(next);
        times(card(), [[w.type(512), 0], [w.approve, 1]], "closed");
      }
    });

    test(`${name}: an entry without readable card words is drawn as before, each unreadable field a mark`, async () => {
      const old = await open(lang, width, entries(lang, false));
      const before = old.text();
      times(before, [[REASON, 1], [W1, 1], [W2, 1]], "without card");
      old.click("merge-approve:512");
      const panel = old.text();
      times(panel, [["Approve merge entry 512", 1], [HEAD, 1]], "the confirmation without card");
      const bad = [
        [(e) => (e.card = null), ["not readable: merges[0].card"]],
        [(e) => (e.card.title = 7), ["not readable: merges[0].card.title"]],
        [(e) => delete e.card.title, ["not in the model: merges[0].card.title"]],
        [(e) => (e.card.ask_words = ""), ["not readable: merges[0].card.ask_words"]],
        [(e) => (e.card.gate_words = null), ["not readable: merges[0].card.gate_words"]],
        [(e) => (e.card.warnings_words = null), ["not readable: merges[0].card.warnings_words"]],
        [(e) => (e.card.reason_words = []), ["not readable: merges[0].card.reason_words"]],
        [(e) => ((e.card.title = 7), delete e.card.reason_words), ["not readable: merges[0].card.title", "not in the model: merges[0].card.reason_words"]],
        // No pull request makiba could name: nothing unreadable.
        [(e) => (e.card.ask_words = null), []],
      ];
      for (const [change, marks] of bad) {
        const merges = entries(lang, false);
        merges[0] = entries(lang)[0];
        change(merges[0]);
        const s = await open(lang, width, merges);
        const without = (text) => text.split("\n").filter((l) => !marks.includes(l)).join("\n");
        const drawn = s.text();
        times(drawn, marks.map((m) => [m, 1]), "marks");
        assert.equal(without(drawn), before);
        s.click("merge-approve:512");
        assert.equal(without(s.text()), panel);
      }
    });

    test(`${name}: an entry whose id cannot name a fold is drawn unfolded`, async () => {
      const twice = [entries(lang)[0], entries(lang)[0]];
      const long = entries(lang);
      long[0].id = 12345678901;
      const none = entries(lang);
      delete none[0].id;
      for (const [merges, n] of [[twice, 2], [long, 1], [none, 1]]) {
        const s = await open(lang, width, merges);
        times(s.text(), [[REASON, n], [W1, n], [W2, n], [w.ask(1217), 0]], "unfolded");
      }
    });
  }
