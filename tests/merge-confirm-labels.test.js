// Issue #152: the merge confirmation's labels and buttons read in makiba's
// words (model.merges_words), so in the model's language; with a makiba that
// does not send them they read as before. The screen is read as a person
// reads it (tests/merge-line-stand-in/ readLines), in both languages, at one
// column and at 1440 px. No recording holds merges_words yet: the words here
// are the ones approved with #152's design.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

register("./merge-line-stand-in/loader.mjs", import.meta.url);
const host = await import("./merge-line-stand-in/host.mjs");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");

const read = (name) => JSON.parse(readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8"));
const THEME = { foreground: "#000", muted: "#666", blocked: "#a00", border: "#ccc", background: "#fff", hover: "#eee" };

const LABELS = {
  en: { pull_request: "Pull request", head: "Head", method: "Method", verdict: "Gate's verdict", warnings: "Warnings", no_warnings: "none", cancel: "Cancel", send: "Send approval" },
  ja: { pull_request: "プルリクエスト", head: "先頭のコミット", method: "マージ方法", verdict: "ゲートの判定", warnings: "警告", no_warnings: "なし", cancel: "キャンセル", send: "承認を送る" },
};
const TYPE = { en: (n) => `Type ${n} to show its line.`, ja: (n) => `${n} と入力すると、実行する行を表示します` };
const CARD = {
  en: { ask: (n) => `Merge #${n}?`, gate: "CI passed at the head", count: "2 notes", reason: "The full text", approve: "Approve the merge" },
  ja: { ask: (n) => `#${n} をマージしますか?`, gate: "CI は成功", count: "2 件", reason: "ゲートの全文", approve: "マージを承認する" },
};

// 512 (two warnings) and 513 (none), with makiba's card words, and labels as merges_words.
function answer(lang, labels) {
  const d = read(`model-interface-2-rows-${lang}.json`);
  const c = CARD[lang];
  d.model.merges = read("model-merges-c51dc2f-en.json").model.merges.slice(0, 2);
  for (const e of d.model.merges) {
    e.approve.words = c.approve;
    e.approve.confirm.type_words = TYPE[lang](e.id);
    e.card = { title: null, ask_words: c.ask(e.pr), gate_words: c.gate, warnings_words: e.warnings.length > 0 ? c.count : null, reason_words: c.reason };
  }
  if (labels !== undefined) d.model.merges_words = labels;
  return JSON.stringify(d);
}

const flush = async () => {
  for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r));
};

async function open(lang, width, labels) {
  host.setModels(answer(lang, labels));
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
  const text = () => {
    host.drawn.byId.clear();
    return host.readLines(screen.render(cx)).map((l) => l.text).join("\n");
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
  return { text, click, reread };
}

// The confirmation of entry id, as read: its first line to the line of its buttons.
function panel(text, lang, id) {
  const lines = text.split("\n");
  const from = lines.findIndex((l) => l.includes("example-org/loom") && !l.includes("·") && l.includes(id === 512 ? "#1217" : "#1219"));
  const typed = lines.indexOf(TYPE[lang](id));
  assert.ok(from >= 0 && typed > from, `the confirmation of ${id} is drawn in\n${text}`);
  return lines.slice(from, typed + 4).join("\n");
}

function reads(got, l, id, why) {
  let at = -1;
  for (const w of [l.pull_request, l.head, l.method, l.verdict, l.warnings, ...(id === 513 ? [l.no_warnings] : []), l.cancel, l.send]) {
    const next = got.indexOf(w, at + 1);
    assert.ok(next > at, `${why}: ${JSON.stringify(w)} in its order in\n${got}`);
    at = next;
  }
}

const word = (w) => new RegExp(`(?<![A-Za-z])${w}(?![A-Za-z])`);
function noEnglish(got, why) {
  for (const w of Object.values(LABELS.en)) assert.doesNotMatch(got, word(w), `${why}: no ${JSON.stringify(w)}`);
}

for (const lang of ["en", "ja"])
  for (const width of [null, 1440]) {
    const name = `${lang}, width ${width}`;

    test(`${name}: the confirmation's labels and buttons are makiba's words`, async () => {
      const s = await open(lang, width, LABELS[lang]);
      const ran = host.calls.length;
      for (const id of [512, 513]) {
        s.click(`merge-approve:${id}`);
        const got = panel(s.text(), lang, id);
        reads(got, LABELS[lang], id, String(id));
        if (lang === "ja") noEnglish(got, String(id));
      }
      s.click("merge-cancel");
      assert.ok(!s.text().includes(TYPE[lang](513)), "the Cancel button cancels");
      await flush();
      assert.equal(host.calls.length, ran, "nothing ran");
    });

    test(`${name}: with a makiba that does not send them, they read as before, with no mark`, async () => {
      const s = await open(lang, width, undefined);
      for (const id of [512, 513]) {
        s.click(`merge-approve:${id}`);
        reads(panel(s.text(), lang, id), LABELS.en, id, String(id));
      }
      assert.doesNotMatch(s.text(), /merges_words/);
    });

    test(`${name}: a label that cannot be read reads as before, with its mark, and the rest are makiba's`, async () => {
      const l = LABELS[lang];
      for (const [change, mark] of [
        [(w) => delete w.head, "not in the model: merges_words.head"],
        [(w) => (w.head = ""), "not readable: merges_words.head"],
        [(w) => (w.head = 7), "not readable: merges_words.head"],
      ]) {
        const words = { ...l };
        change(words);
        const s = await open(lang, width, words);
        assert.ok(s.text().split("\n").includes(mark), mark);
        s.click("merge-approve:512");
        reads(panel(s.text(), lang, 512), { ...l, head: LABELS.en.head }, 512, mark);
      }
      const s = await open(lang, width, null);
      assert.ok(s.text().split("\n").includes("not readable: merges_words"));
      s.click("merge-approve:512");
      reads(panel(s.text(), lang, 512), LABELS.en, 512, "merges_words null");
    });

    test(`${name}: an open confirmation closes when its labels change under it`, async () => {
      const s = await open(lang, width, LABELS[lang]);
      s.click("merge-approve:512");
      await s.reread(LABELS[lang]);
      assert.ok(s.text().includes(TYPE[lang](512)), "open after the same read");
      await s.reread({ ...LABELS[lang], send: "Another word" });
      assert.ok(!s.text().includes(TYPE[lang](512)), "closed");
    });
  }
