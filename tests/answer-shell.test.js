// A step that waits for the person's own shell (Issue #246, makiba #2176):
// an answers.entries[] entry whose `shell` is not null shows shell.command
// as one line with a copy button beside it, whose press puts the command on
// the clipboard (herdr-app's cx.write_to_clipboard) and runs nothing; the
// entry's why on the card's face; "after entry N" when the step has
// `after`; and no yes or no buttons (lines.yes and lines.no are null). The
// button's and the after line's words are the model's
// (answers.card_words.copy and .after_entry), else the screen's English,
// with no mark while the model does not send them (makiba #2183). A command
// of null draws no line and no button. The step leaves the card when the
// entry leaves the model. Drawn by main.js through the stand-in, in the
// card of the rows layout and in today's card, at one column and at 1440 px.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

register("./acts-click-stand-in/loader.mjs", import.meta.url);
const host = await import("./acts-click-stand-in/host.mjs");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");

const THEME = { foreground: "#000", muted: "#666", blocked: "#a00", border: "#ccc", background: "#fff", hover: "#eee" };
const read = (name) => JSON.parse(readFileSync(new URL(`./fixtures/${name}.json`, import.meta.url), "utf8"));

const ID = 2176;
const COMMAND = "makiba settings set loom merge_approval_mode acceptance";
const COPY = `copy:answer:${ID}`;
// The command is drawn as word and no-break-space elements, so a wrap cannot
// swallow a space: its elements' joined text, spaces as U+00A0.
const NB = (text) => text.replaceAll(" ", " ");
const EARLIER = "makiba config set network_hosts index.crates.io,static.crates.io --project machiakari";
const EARLIER_ID = 2170;
const PLAIN = {
  question: `Type this in your own shell, not in the secretary's conversation: ${COMMAND}`,
  recommend: "Text 21",
  if_yes: "Text 22",
  if_no: "Text 23",
  background: "Text 24",
  why: "Text 25",
};
const SHELL = { step: "setting", command: COMMAND, key: "merge_approval_mode", project: "loom", value: "acceptance", how: "down_up", after: null, task: "t1" };

// A fixture with its first answer entry made a shell step: `shell` over
// SHELL, and `words` as answers.card_words when given.
function model(fixture, shell = {}, words) {
  const d = read(fixture);
  const [e] = d.model.answers.entries;
  Object.assign(e, {
    id: ID,
    question: `Run in your own shell: ${COMMAND}`,
    why: "Text 26",
    recommended_answer: null,
    lines: { yes: null, no: null },
    plain: PLAIN,
    shell: { ...SHELL, ...shell },
  });
  if (words !== undefined) d.model.answers.card_words = words;
  if (shell.after === EARLIER_ID && !shell.unlisted) {
    d.model.answers.entries.push({ ...structuredClone(e), id: EARLIER_ID, shell: { ...SHELL, command: EARLIER, after: null } });
  }
  delete e.shell.unlisted;
  return d;
}

async function open(d, width) {
  host.setModel(JSON.stringify(d));
  host.setTheme(THEME);
  host.calls.length = 0;
  globalThis.localStorage = { getItem: () => JSON.stringify({ program: "/abs/stand-in-makiba", prefixText: "" }), setItem() {} };
  const spawned = [];
  const clipboard = [];
  const cx = {
    notify() {},
    focus_handle: () => ({ is_focused: () => false, focus() {} }),
    timer: { every() {} },
    bind_keys() {},
    stop_propagation() {},
    write_to_clipboard(text) {
      clipboard.push(text);
    },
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
  const reread = async (next) => {
    host.setModel(JSON.stringify(next));
    screen.refresh(cx);
    await settle();
    assert.equal(screen.state.phase, "ok", screen.state.message);
  };
  return { texts, click, reread, clipboard };
}

const count = (drawn, text) => drawn.filter((x) => x === text).length;
// How many times the command is drawn as its elements, in a row.
const joined = (drawn, command) => drawn.join("").split(NB(command)).length - 1;
const acts = () => host.calls.filter((c) => c.args[0] !== "screen");
const MARK = /^not (in the model|readable): answers\.card_words/;

for (const fixture of ["model-interface-2-rows-en", "model-interface-2-answers-ranges"]) {
  for (const width of [null, 1440]) {
    const at = `${fixture}, width ${width}`;

    test(`${at}: the command is one line with Copy beside it, the why is on the face, and there is no yes or no`, async () => {
      const { texts } = await open(model(fixture), width);
      const drawn = texts();
      assert.equal(joined(drawn, COMMAND), 1, `the command is drawn once as its own line: ${JSON.stringify(drawn)}`);
      assert.equal(count(drawn, COMMAND), 0, "never as one text a wrap can eat a space from");
      assert.ok(host.drawn.byId.has(`control-${COPY}`), "the copy button is drawn");
      assert.equal(count(drawn, "Copy"), 1, "the copy button reads Copy");
      assert.equal(count(drawn, `Why: ${PLAIN.why}`), 1, "the entry's why stands on the card's face");
      assert.ok(!drawn.some((x) => x.includes(PLAIN.background)), "the background stays behind the fold");
      for (const a of ["yes", "no"]) assert.ok(!host.drawn.byId.has(`control-answer-${a}:${ID}`), `no ${a} button`);
      assert.ok(!drawn.includes(`If yes: ${PLAIN.if_yes}`) && !drawn.includes(`If no: ${PLAIN.if_no}`), `no yes/no rows: ${JSON.stringify(drawn)}`);
      assert.ok(!drawn.some((x) => x.startsWith("After entry")), "no after line without `after`");
      assert.ok(!drawn.some((x) => MARK.test(x)), "no mark of the card's words");
    });

    test(`${at}: Copy puts the command on the clipboard and runs nothing`, async () => {
      const { texts, click, clipboard } = await open(model(fixture), width);
      texts();
      click(`control-${COPY}`);
      assert.deepEqual(clipboard, [COMMAND]);
      assert.deepEqual(acts(), [], "no program is run");
      assert.equal(joined(texts(), COMMAND), 1, "the card stays as it was");
    });

    test(`${at}: a step with after names the earlier step by its command, not its number`, async () => {
      const { texts } = await open(model(fixture, { after: EARLIER_ID }), width);
      const drawn = texts();
      assert.equal(count(drawn, `After entry ${EARLIER}`), 1, JSON.stringify(drawn));
      assert.ok(!drawn.some((x) => x.includes(String(EARLIER_ID))), "no id is drawn");
    });

    test(`${at}: an after entry no longer listed draws no after line`, async () => {
      const { texts } = await open(model(fixture, { after: EARLIER_ID, unlisted: true }), width);
      assert.ok(!texts().some((x) => x.startsWith("After entry")));
    });

    test(`${at}: a command holding " --project" is drawn with its space and copied exactly`, async () => {
      const { texts, click, clipboard } = await open(model(fixture, { command: EARLIER }), width);
      const drawn = texts();
      assert.equal(joined(drawn, EARLIER), 1);
      assert.ok(drawn.includes(" ") && drawn.includes("project"), "the space is its own element");
      assert.ok(!drawn.some((x) => x.includes("--")), "no element holds two hyphens: the font would draw them as one ligature");
      click(`control-${COPY}`);
      assert.deepEqual(clipboard, [EARLIER]);
    });

    test(`${at}: the drawn text of "a --b" keeps the hyphens apart and Copy sends the raw command`, async () => {
      const raw = "a --b";
      const { texts, click, clipboard } = await open(model(fixture, { command: raw }), width);
      const drawn = texts();
      assert.equal(joined(drawn, raw), 1);
      assert.ok(!drawn.some((x) => x.includes("--")), JSON.stringify(drawn));
      assert.equal(drawn.filter((x) => x === "-").length, 2, "each hyphen is its own element");
      click(`control-${COPY}`);
      assert.deepEqual(clipboard, [raw]);
    });

    test(`${at}: the model's words for Copy and after are drawn when sent, with no mark`, async () => {
      const words = { copy: "コピー", after_entry: "エントリ {n} の後" };
      const { texts } = await open(model(fixture, { after: EARLIER_ID }, words), width);
      const drawn = texts();
      assert.equal(count(drawn, "コピー"), 2, JSON.stringify(drawn));
      assert.equal(count(drawn, `エントリ ${EARLIER} の後`), 1);
      assert.ok(!drawn.includes("Copy") && !drawn.some((x) => x.startsWith("After entry")));
    });

    test(`${at}: card words sent without copy and after_entry draw the English with no mark`, async () => {
      const { texts } = await open(model(fixture, { after: EARLIER_ID }, { why: "Why: {text}" }), width);
      const drawn = texts();
      assert.equal(count(drawn, "Copy"), 2);
      assert.equal(count(drawn, `After entry ${EARLIER}`), 1);
      assert.ok(!drawn.some((x) => /card_words\.(copy|after_entry)/.test(x)), JSON.stringify(drawn));
    });

    test(`${at}: a command of null draws no line and no copy button`, async () => {
      const { texts } = await open(model(fixture, { command: null }), width);
      const drawn = texts();
      assert.ok(!host.drawn.byId.has(`control-${COPY}`));
      assert.equal(joined(drawn, COMMAND), 0);
      assert.equal(count(drawn, "Copy"), 0);
    });

    test(`${at}: the step leaves the card when the entry leaves the model`, async () => {
      const d = model(fixture);
      const { texts, reread } = await open(d, width);
      assert.equal(joined(texts(), COMMAND), 1);
      const gone = structuredClone(d);
      gone.model.answers.entries = [];
      await reread(gone);
      const drawn = texts();
      assert.equal(joined(drawn, COMMAND), 0);
      assert.ok(!host.drawn.byId.has(`control-${COPY}`));
    });
  }
}

test("an entry whose shell is null draws no copy line", async () => {
  const d = read("model-interface-2-rows-en");
  d.model.answers.entries[0].shell = null;
  const { texts } = await open(d, null);
  texts();
  assert.ok(![...host.drawn.byId.keys()].some((k) => k.startsWith("control-copy:")));
});
