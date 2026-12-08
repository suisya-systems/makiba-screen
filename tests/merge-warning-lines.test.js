// Issue #177: a pending merge whose entry carries `warning_lines` (makiba#1603,
// the merge warnings in the person's language) draws them where it drew
// `warnings`: behind the card's warnings button, on the card and in its
// confirmation. The English `warnings` are behind the gate's-full-text button,
// unless they read the same. An entry without the key is drawn as before; one
// whose `warning_lines` is not one text per warning is too, with a mark. An
// open confirmation closes when the lines it showed change. The screen is read
// as a person reads it (tests/merge-line-stand-in/ readLines), in both
// languages, at one column and at 1440 px.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";
import { scrub } from "../reference/makiba/scrub.js";

register("./merge-line-stand-in/loader.mjs", import.meta.url);
const host = await import("./merge-line-stand-in/host.mjs");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");

const read = (name) => JSON.parse(readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8"));
const THEME = { foreground: "#000", muted: "#666", blocked: "#a00", border: "#ccc", background: "#fff", hover: "#eee" };

const WORDS = {
  en: { ask: (n) => `Merge #${n}?`, gate: "Zq gate line", warnings: "2 warnings", reason: "The gate's full text", type: (n) => `Type ${n} to show its line.` },
  ja: { ask: (n) => `#${n} をマージしますか?`, gate: "Zq ゲートの一行", warnings: "警告 2 件", reason: "ゲートの全文", type: (n) => `${n} と入力すると、実行する行を表示します` },
};
const LINES = {
  en: ["Zq first warning line", "Zq second warning line"],
  ja: ["Zq 一つ目の警告の文", "Zq 二つ目の警告の文"],
};
const REASON = "Gate: Text 21";
const W1 = "Text 22";
const W2 = "Text 23";

// 512 with two warnings and 513 with none; `lines` undefined: no `warning_lines`.
function entries(lang, lines, withCard = true) {
  const w = WORDS[lang];
  const [a, b] = read("model-merges-c51dc2f-en.json").model.merges;
  for (const e of [a, b]) {
    e.approve.confirm.type_words = w.type(e.id);
    if (withCard) e.card = { title: null, ask_words: w.ask(e.pr), gate_words: w.gate, warnings_words: e === a ? w.warnings : null, reason_words: w.reason };
  }
  if (lines !== undefined) a.warning_lines = lines;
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
  const text = () => {
    host.drawn.byId.clear();
    return host.readLines(screen.render(cx)).map((l) => l.text).join("\n");
  };
  // What 512's card reads: from its first words to 513's.
  const card = () => {
    const all = text();
    const from = all.indexOf(WORDS[lang].ask(1217));
    const to = all.indexOf(WORDS[lang].ask(1219));
    assert.ok(from >= 0 && to > from, `512's card, then 513's:\n${all}`);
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
  return { text, card, click, reread };
}

const count = (text, words) => text.split(words).length - 1;

function times(text, expected, why) {
  for (const [words, n] of expected) assert.equal(count(text, words), n, `${why}: ${JSON.stringify(words)} ${n} time(s) in\n${text}`);
}

// The four texts of 512's warnings: each of the two lists, drawn n times.
const shown = (lang, inPersons, inEnglish) => [[LINES[lang][0], inPersons], [LINES[lang][1], inPersons], [W1, inEnglish], [W2, inEnglish]];

// The card, then its confirmation: what each fold opens, alone and together.
async function folds(lang, width, merges, when) {
  const s = await open(lang, width, merges);
  const ran = host.calls.length;
  for (const place of ["card", "confirmation"]) {
    if (place === "confirmation") s.click("merge-approve:512");
    const c = () => s.card();
    times(c(), [...shown(lang, 0, 0), [REASON, 0], [WORDS[lang].warnings, 1], [WORDS[lang].reason, 1]], `${place}, folded`);
    s.click("merge-fold:512:warnings");
    times(c(), [...shown(lang, ...when.warnings), [REASON, 0]], `${place}, the warnings open`);
    s.click("merge-fold:512:warnings");
    s.click("merge-fold:512:reason");
    times(c(), [...shown(lang, ...when.reason), [REASON, 1]], `${place}, the full text open`);
    s.click("merge-fold:512:warnings");
    times(c(), [...shown(lang, when.warnings[0] + when.reason[0], when.warnings[1] + when.reason[1]), [REASON, 1]], `${place}, both open`);
    s.click("merge-fold:512:warnings");
    s.click("merge-fold:512:reason");
    times(c(), [...shown(lang, 0, 0), [REASON, 0]], `${place}, folded again`);
    times(c(), [[WORDS[lang].type(512), place === "card" ? 0 : 1]], place);
  }
  await flush();
  assert.equal(host.calls.length, ran, "nothing ran");
}

for (const lang of ["en", "ja"])
  for (const width of [null, 1440]) {
    const name = `${lang}, width ${width}`;

    test(`${name}: the warnings button opens the lines; the English ones are behind the gate's full text`, async () => {
      await folds(lang, width, entries(lang, LINES[lang]), { warnings: [1, 0], reason: [0, 1] });
    });

    test(`${name}: an entry without warning_lines, or with null, is drawn as before`, async () => {
      for (const lines of [undefined, null]) {
        await folds(lang, width, entries(lang, lines), { warnings: [0, 1], reason: [0, 0] });
        const s = await open(lang, width, entries(lang, lines));
        times(s.text(), [["warning_lines", 0]], "no mark");
      }
    });

    test(`${name}: lines that read as the English ones are not drawn a second time`, async () => {
      await folds(lang, width, entries(lang, [W1, W2]), { warnings: [0, 1], reason: [0, 0] });
    });

    test(`${name}: warning_lines that are not one text per warning draw the English ones, with a mark, and Approve stays`, async () => {
      const [one, two] = LINES[lang];
      for (const bad of [one, [one], [one, two, "Zq third"], [one, 7], [one, ""], [], {}]) {
        const s = await open(lang, width, entries(lang, bad));
        times(s.card(), [["not readable: merges[0].warning_lines", 1], ...shown(lang, 0, 0)], JSON.stringify(bad));
        s.click("merge-fold:512:warnings");
        times(s.card(), shown(lang, 0, 1), JSON.stringify(bad));
        s.click("merge-approve:512");
        times(s.card(), [[WORDS[lang].type(512), 1]], "offered");
      }
    });

    test(`${name}: with no gate reason, the English ones are still behind the full text and Approve is not offered`, async () => {
      const merges = entries(lang, LINES[lang]);
      merges[0].reason = null;
      const s = await open(lang, width, merges);
      s.click("merge-fold:512:reason");
      times(s.card(), [...shown(lang, 0, 1), [REASON, 0]], "the full text open");
      assert.ok(!host.drawn.byId.has("control-merge-approve:512"), "no Approve");
    });

    test(`${name}: an entry without card words is drawn as before`, async () => {
      const old = await open(lang, width, entries(lang, undefined, false));
      const before = old.text();
      const now = await open(lang, width, entries(lang, LINES[lang], false));
      assert.equal(now.text(), before);
      old.click("merge-approve:512");
      const panel = old.text();
      const again = await open(lang, width, entries(lang, LINES[lang], false));
      again.click("merge-approve:512");
      assert.equal(again.text(), panel);
    });

    test(`${name}: an open confirmation closes when the lines it showed change, appear or go`, async () => {
      const [one, two] = LINES[lang];
      const changes = [
        [LINES[lang], [one, "Zq another line"]],
        [LINES[lang], [two, one]],
        [LINES[lang], undefined],
        [undefined, LINES[lang]],
      ];
      for (const [from, to] of changes) {
        const s = await open(lang, width, entries(lang, from));
        s.click("merge-approve:512");
        await s.reread(entries(lang, from));
        times(s.card(), [[WORDS[lang].type(512), 1]], "still open after the same read");
        await s.reread(entries(lang, to));
        times(s.card(), [[WORDS[lang].type(512), 0]], `closed: ${JSON.stringify(to)}`);
      }
    });
  }

test("a recording's warning_lines are replaced as its warnings are", () => {
  const raw = { interface: 2, model: { merges: [{ warnings: ["Zq secret path"], warning_lines: ["Zq 秘密のパス"] }] } };
  const got = scrub(raw).model.merges[0];
  assert.match(got.warning_lines[0], /^Text [0-9]+$/);
  assert.match(got.warnings[0], /^Text [0-9]+$/);
});
