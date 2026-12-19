// Issue #235: a file transfer the secretary asks of makibad (makiba#2139)
// reaches the screen as an ordinary answers.entries[] item. makiba's
// own_words() puts the file's name, its size and the task into the entry's
// question (own.transfer.question), and its lines are the usual
// `makiba answer <id> yes|no`. The card draws the file, size and task in the
// conversation language, and a press of yes, then Send yes, runs
// `makiba answer <id> yes` for that entry, the answer path every other
// answer takes. Drawn by main.js through the stand-in, at one column and at
// 1440 px, in English and in Japanese.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

register("./acts-click-stand-in/loader.mjs", import.meta.url);
const host = await import("./acts-click-stand-in/host.mjs");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");

const THEME = { foreground: "#000", muted: "#666", blocked: "#a00", border: "#ccc", background: "#fff", hover: "#eee" };
const read = (name) => JSON.parse(readFileSync(new URL(`./fixtures/${name}.json`, import.meta.url), "utf8"));

const ID = 1301;
const TASK = "t1";
const NAME = "notes.md";
const SIZE = 2048;

// The five texts as makiba d8b5864 fills them (roles/locale/screen/*.tsv,
// own.transfer.*), with name, size and task put in.
const WORDS = {
  en: {
    question: `The secretary asks makibad to copy ${NAME} (${SIZE} bytes) from its folder into task ${TASK}'s kept folder. Should it be copied?`,
    if_yes: `makibad copies it to .makiba-keep/transferred/${NAME} in task ${TASK}'s worktree and tells the worker. No read list changes.`,
    if_no: "Nothing is copied, and makibad removes the copy it was holding.",
    recommend: "No recommendation.",
    why: "Only the secretary knows what the file is for.",
  },
  ja: {
    question: `秘書が、自分のフォルダにある ${NAME}（${SIZE} バイト）を、タスク ${TASK} の保管フォルダへコピーするよう makibad に求めています。コピーしますか?`,
    if_yes: `makibad がタスク ${TASK} のワークツリーの .makiba-keep/transferred/${NAME} にコピーし、作業者に知らせます。読み取りの一覧は変わりません。`,
    if_no: "何もコピーしません。makibad が預かっていた写しも消します。",
    recommend: "推奨はありません。",
    why: "このファイルが何のためのものかは、秘書だけが知っています。",
  },
};

// The rows fixture of `lang` with its one answer entry made a transfer
// entry: the keys makiba sets for any entry, the transfer's texts, and
// its answer lines.
function model(lang) {
  const d = read(`model-interface-2-rows-${lang}`);
  const [e] = d.model.answers.entries;
  Object.assign(e, WORDS[lang], {
    id: ID,
    task_id: TASK,
    range_id: null,
    stop_kind: null,
    stop_line: null,
    recommended_answer: null,
    lines: { yes: `makiba answer ${ID} yes`, no: `makiba answer ${ID} no` },
  });
  return d;
}

async function open(d, width) {
  host.setModel(JSON.stringify(d));
  host.setTheme(THEME);
  host.calls.length = 0;
  globalThis.localStorage = { getItem: () => JSON.stringify({ program: "/abs/stand-in-makiba", prefixText: "" }), setItem() {} };
  const spawned = [];
  const cx = {
    notify() {},
    focus_handle: () => ({ is_focused: () => false, focus() {} }),
    timer: { every() {} },
    bind_keys() {},
    stop_propagation() {},
    spawn(f) {
      spawned.push(f(cx));
    },
  };
  const screen = new MakibaScreen();
  screen.init({}, cx);
  let done = 1;
  const settle = async () => {
    while (done < spawned.length) {
      const now = spawned.length;
      await Promise.all(spawned.slice(done, now));
      done = now;
    }
  };
  await settle();
  screen.screenWidth = width;
  const texts = () => {
    host.drawn.byId.clear();
    host.drawn.keyDown.length = 0;
    return host.placedTexts(screen.render(cx));
  };
  const click = (id) => {
    const f = host.drawn.byId.get(id);
    assert.equal(typeof f, "function", `${id} is drawn with a click handler`);
    f({}, cx);
  };
  return { texts, click, settle };
}

const answers = () => host.calls.filter((c) => c.args[0] === "answer").map((c) => [c.program, ...c.args]);

for (const lang of ["en", "ja"]) {
  for (const width of [null, 1440]) {
    const at = `${lang}, width ${width}`;

    test(`${at}: a transfer entry draws the file's name, its size and the task once`, async () => {
      const { texts } = await open(model(lang), width);
      const drawn = texts();
      const question = drawn.filter((x) => x.includes(WORDS[lang].question));
      assert.equal(question.length, 1, `the question is drawn once: ${JSON.stringify(drawn)}`);
      for (const part of [NAME, String(SIZE), TASK]) assert.ok(question[0].includes(part), `${part} is in the drawn question`);
      assert.ok(host.drawn.byId.has(`control-answer-yes:${ID}`), "the yes is offered");
      assert.ok(host.drawn.byId.has(`control-answer-no:${ID}`), "the no is offered");
    });

    for (const answer of ["yes", "no"]) {
      test(`${at}: Answer ${answer}, then Send ${answer}, runs makiba answer ${ID} ${answer} once`, async () => {
        host.setAnswer(() => ({ code: 0, stdout: `answered ${ID} ${answer}\n`, stderr: "" }));
        const { texts, click, settle } = await open(model(lang), width);
        texts();
        click(`control-answer-${answer}:${ID}`);
        texts();
        assert.deepEqual(answers(), [], "Answer opens the confirmation only");
        click("control-act-yes");
        await settle();
        texts();
        assert.deepEqual(answers(), [["/abs/stand-in-makiba", "answer", String(ID), answer, "--via", "screen", "--control", "button:act-yes"]]);
      });
    }
  }
}
