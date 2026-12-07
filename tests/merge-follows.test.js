// Issue #168: the merge confirmation says what approving and refusing do:
// makiba's sentences (model.merges[].card.if_yes_words / if_no_words,
// makiba#1552), each with makiba's label (model.merges_words.if_yes / if_no,
// makiba#1602). The card itself reads as before. A sentence is read only with
// its label, and the confirmation is bound to both. The screen is read as a
// person reads it (tests/merge-line-stand-in/ readLines), in both languages,
// in one, two and three columns. No recording holds these keys yet: the words
// here are written for the test, but for the labels approved with the design.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

register("./merge-line-stand-in/loader.mjs", import.meta.url);
const host = await import("./merge-line-stand-in/host.mjs");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");

const read = (name) => JSON.parse(readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8"));
const THEME = { foreground: "#000", muted: "#666", blocked: "#a00", border: "#ccc", background: "#fff", hover: "#eee" };

const WORDS = {
  en: {
    ask: (n) => `Merge #${n}?`,
    gate: "CI passed at the head",
    count: "2 notes",
    reason: "The full text",
    approve: "Approve the merge",
    type: (n) => `Type ${n} to show its line.`,
    yesLabel: "If you approve",
    noLabel: "If you refuse",
    yes: (n) => `Pull request ${n} goes into main.`,
    no: (n) => `Pull request ${n} stays open.`,
  },
  ja: {
    ask: (n) => `#${n} をマージしますか?`,
    gate: "CI は先頭で成功",
    count: "2 件",
    reason: "ゲートの全文",
    approve: "マージを承認する",
    type: (n) => `${n} と入力すると、実行する行を表示します`,
    yesLabel: "承認すると",
    noLabel: "断ると",
    yes: (n) => `プルリクエスト ${n} は main に入ります`,
    no: (n) => `プルリクエスト ${n} は開いたままです`,
  },
};

// 512 (pull request 1217, two warnings) and 513 (1219, none, an approval to sign).
function model(lang) {
  const w = WORDS[lang];
  const d = read(`model-interface-2-rows-${lang}.json`);
  d.model.merges = read("model-merges-c51dc2f-en.json").model.merges.slice(0, 2);
  for (const e of d.model.merges) {
    e.approve.words = w.approve;
    e.approve.confirm.type_words = w.type(e.id);
    e.card = {
      title: null,
      ask_words: w.ask(e.pr),
      gate_words: w.gate,
      warnings_words: e.warnings.length > 0 ? w.count : null,
      reason_words: w.reason,
      if_yes_words: w.yes(e.pr),
      if_no_words: w.no(e.pr),
    };
  }
  d.model.merges_words = {
    pull_request: "Pull request", head: "Head", method: "Method", verdict: "Gate's verdict",
    warnings: "Warnings", no_warnings: "none", cancel: "Cancel", send: "Send approval",
    if_yes: w.yesLabel, if_no: w.noLabel,
  };
  return d;
}

// The same without any of the four keys: what a makiba before them sends.
function plainModel(lang) {
  const d = model(lang);
  for (const e of d.model.merges) {
    delete e.card.if_yes_words;
    delete e.card.if_no_words;
  }
  delete d.model.merges_words.if_yes;
  delete d.model.merges_words.if_no;
  return d;
}

// The four keys, each by where it is and its mark's name.
const KEYS = {
  if_yes_words: { at: (d) => d.model.merges[0].card, key: "if_yes_words", name: "merges[0].card.if_yes_words" },
  if_no_words: { at: (d) => d.model.merges[0].card, key: "if_no_words", name: "merges[0].card.if_no_words" },
  if_yes: { at: (d) => d.model.merges_words, key: "if_yes", name: "merges_words.if_yes" },
  if_no: { at: (d) => d.model.merges_words, key: "if_no", name: "merges_words.if_no" },
};

const flush = async () => {
  for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r));
};

async function open(lang, width, d) {
  host.setModels(JSON.stringify(d));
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
    host.setModels(JSON.stringify(next));
    screen.refresh(cx);
    await flush();
    screen.screenWidth = width;
  };
  return { text, click, reread };
}

const count = (text, words) => text.split(words).length - 1;

function inOrder(text, list) {
  let at = -1;
  for (const words of list) {
    const next = text.indexOf(words, at + 1);
    assert.ok(next > at, `${JSON.stringify(words)} stands in its order in\n${text}`);
    at = next;
  }
}

// How often entry n's two labels and sentences are read.
function says(text, lang, n, [yes, no], why) {
  const w = WORDS[lang];
  for (const [words, times] of [[w.yesLabel, yes], [w.yes(n), yes], [w.noLabel, no], [w.no(n), no]])
    assert.equal(count(text, words), times, `${why}: ${JSON.stringify(words)} ${times} time(s) in\n${text}`);
}

// The label and then its sentence, with nothing but space between them.
function paired(text, label, sentence) {
  const from = text.indexOf(label);
  const to = text.indexOf(sentence);
  assert.ok(from >= 0 && to > from, `${label} before ${sentence} in\n${text}`);
  assert.match(text.slice(from + label.length, to), /^\s+$/, `${label} stands with its sentence in\n${text}`);
}

for (const lang of ["en", "ja"])
  for (const width of [null, 1100, 1440]) {
    const w = WORDS[lang];
    const name = `${lang}, width ${width}`;

    test(`${name}: the card reads as before, without the sentences and their labels`, async () => {
      const before = (await open(lang, width, plainModel(lang))).text();
      const s = await open(lang, width, model(lang));
      assert.equal(s.text(), before);
      for (const n of [1217, 1219]) says(s.text(), lang, n, [0, 0], "the card");
    });

    test(`${name}: the confirmation says what approving and refusing do, each with its label, before the number is asked`, async () => {
      const s = await open(lang, width, model(lang));
      const ran = host.calls.length;
      for (const [id, n] of [[512, 1217], [513, 1219]]) {
        s.click(`merge-approve:${id}`);
        const c = s.text();
        says(c, lang, n, [1, 1], "the confirmation");
        const other = n === 1217 ? 1219 : 1217;
        for (const words of [w.yes(other), w.no(other)]) assert.equal(count(c, words), 0, `the other entry's ${words}`);
        paired(c, w.yesLabel, w.yes(n));
        paired(c, w.noLabel, w.no(n));
        inOrder(c, [w.gate, w.yesLabel, w.yes(n), w.noLabel, w.no(n), w.type(id), "<field>"]);
        if (id === 513) inOrder(c, ["Approval to sign: Text 25", w.yesLabel]);
        assert.ok(host.drawn.byId.has("control-merge-cancel") && host.drawn.byId.has("control-merge-send"), "Cancel and Send");
        s.click("merge-cancel");
        says(s.text(), lang, n, [0, 0], "cancelled");
      }
      await flush();
      assert.equal(host.calls.length, ran, "nothing ran");
    });

    test(`${name}: the open confirmation closes when a sentence or a label it showed changes, goes or comes`, async () => {
      for (const [k, { at, key }] of Object.entries(KEYS)) {
        const without = () => {
          const d = model(lang);
          delete at(d)[key];
          return d;
        };
        const changes = [
          [model(lang), (d) => (at(d)[key] = "Something else"), "changed"],
          [model(lang), (d) => delete at(d)[key], "gone"],
          [model(lang), (d) => (at(d)[key] = null), "null"],
          [without(), (d) => (at(d)[key] = at(model(lang))[key]), "came"],
        ];
        for (const [first, change, how] of changes) {
          const s = await open(lang, width, structuredClone(first));
          s.click("merge-approve:512");
          await s.reread(structuredClone(first));
          assert.equal(count(s.text(), w.type(512)), 1, `${k} ${how}: still open after the same read`);
          const next = structuredClone(first);
          change(next);
          await s.reread(next);
          assert.equal(count(s.text(), w.type(512)), 0, `${k} ${how}: closed`);
        }
        // Not sent and null are the same.
        const s = await open(lang, width, without());
        s.click("merge-approve:512");
        const next = without();
        at(next)[key] = null;
        await s.reread(next);
        assert.equal(count(s.text(), w.type(512)), 1, `${k}: not sent and then null keeps it open`);
      }
    });

    test(`${name}: a sentence is read only with its label; what is not sent or null reads as before, with no mark`, async () => {
      const read512 = async (d) => {
        const s = await open(lang, width, d);
        const card = s.text();
        s.click("merge-approve:512");
        return [card, s.text()];
      };
      const [card, panel] = await read512(plainModel(lang));
      for (const gone of [(at, key) => delete at[key], (at, key) => (at[key] = null)]) {
        // Neither pair complete: nothing at all.
        for (const keys of [Object.keys(KEYS), ["if_yes", "if_no"], ["if_yes_words", "if_no_words"], ["if_yes", "if_no_words"]]) {
          const d = model(lang);
          for (const k of keys) gone(KEYS[k].at(d), KEYS[k].key);
          assert.deepEqual(await read512(d), [card, panel], `without ${keys}`);
        }
        // One pair complete: that one only.
        for (const [k, expected] of [["if_yes", [0, 1]], ["if_yes_words", [0, 1]], ["if_no", [1, 0]], ["if_no_words", [1, 0]]]) {
          const d = model(lang);
          gone(KEYS[k].at(d), KEYS[k].key);
          const [c, p] = await read512(d);
          assert.equal(c, card, `without ${k}: the card`);
          says(p, lang, 1217, expected, `without ${k}`);
          assert.doesNotMatch(p, /not (readable|in the model)/);
        }
      }
    });

    test(`${name}: a value that cannot be read is a mark, and no pair is made of it`, async () => {
      for (const k of ["if_yes_words", "if_no_words"]) {
        // As every unreadable card field: the entry is drawn as before #123.
        const bare = plainModel(lang);
        delete bare.model.merges[0].card;
        const old = await open(lang, width, bare);
        const card = old.text();
        old.click("merge-approve:512");
        const panel = old.text();
        for (const bad of [7, "", []]) {
          const d = model(lang);
          KEYS[k].at(d)[KEYS[k].key] = bad;
          const mark = `not readable: ${KEYS[k].name}`;
          const s = await open(lang, width, d);
          const without = (text) => text.split("\n").filter((l) => l !== mark).join("\n");
          assert.equal(count(s.text(), mark), 1, `${k} ${JSON.stringify(bad)}: the mark`);
          assert.equal(without(s.text()), card);
          s.click("merge-approve:512");
          assert.equal(without(s.text()), panel);
        }
      }
      for (const [k, expected] of [["if_yes", [0, 1]], ["if_no", [1, 0]]]) {
        for (const bad of [7, "", []]) {
          const d = model(lang);
          d.model.merges = d.model.merges.slice(0, 1);
          KEYS[k].at(d)[KEYS[k].key] = bad;
          const mark = `not readable: ${KEYS[k].name}`;
          const s = await open(lang, width, d);
          assert.equal(count(s.text(), mark), 1, `${k} ${JSON.stringify(bad)}: the mark`);
          s.click("merge-approve:512");
          says(s.text(), lang, 1217, expected, `${k} unreadable`);
        }
      }
    });
  }
