// Issue #137: "Discuss it first" and "Ask to change it" send nothing before
// the person wrote a text. Their press opens a field; Send sends the fixed
// beginning and the text as one argument, once; with no text, or on Cancel,
// nothing is sent. Pressed through main.js and a stand-in of herdr-app, at
// one column and at 1440 px, in English and in Japanese.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

register("./write-first-stand-in/loader.mjs", import.meta.url);
const host = await import("./write-first-stand-in/host.mjs");
const { TAB_NEXT } = await import("../makiba-screen/conversation.js");
const { REREAD_MS } = await import("../makiba-screen/reread.js");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");

const PROGRAM = "/abs/stand-in-makiba";
const THEME = { foreground: "#000000", muted: "#666666", blocked: "#aa0000", border: "#cccccc", background: "#ffffff", hover: "#eeeeee" };
const recorded = (lang) => JSON.parse(readFileSync(new URL(`./fixtures/model-interface-2-rows-${lang}.json`, import.meta.url), "utf8"));
const WORDS = {
  en: { send: "Send", cancel: "Cancel", empty: "Write your message first.", long: "Too long: at most 2,000 characters.", sent: (m) => `Sent: ${m}`, failed: (m) => `Not sent: ${m}` },
  ja: { send: "送る", cancel: "キャンセル", empty: "先に本文を書いてください。", long: "長すぎます。2,000 文字までです。", sent: (m) => `送りました: ${m}`, failed: (m) => `送れませんでした: ${m}` },
};
const DISCUSS = { id: /^control-discuss:402$/, start: "Question 402:" };
const CHANGE = { id: /^control-change:90$/, start: "About approved work #90:" };
const HARD = `it's "this" $(touch x) \`id\`; rm -rf ~ && $HOME $& $' | > *`;

async function open(lang, width, { prefixText = "", d = recorded(lang) } = {}) {
  host.setModels(JSON.stringify(d));
  host.setTheme(THEME);
  host.setSend(() => ({ code: 0, stdout: "", stderr: "" }));
  host.setTerminals([{ address: "a1", name: "secretary", machine: null, alive: true }]);
  host.calls.length = 0;
  host.ran.length = 0;
  host.inputs.length = 0;
  host.keyboard.holder = null;
  globalThis.localStorage = { getItem: () => JSON.stringify({ program: PROGRAM, prefixText }), setItem() {} };
  const spawned = [];
  const timers = [];
  const cx = {
    notify() {},
    focus_handle: () => host.focusHandle(),
    timer: { every: (ms, f) => timers.push([ms, f]) },
    bind_keys() {},
    stop_propagation() {},
    spawn(f) {
      spawned.push(f(cx));
    },
  };
  host.setCx(cx);
  const screen = new MakibaScreen();
  screen.init({}, cx);
  let done = 1; // the first waits on herdr-app's next command forever
  const settle = async () => {
    while (done < spawned.length) {
      const now = spawned.length;
      await Promise.all(spawned.slice(done, now));
      done = now;
    }
  };
  await settle();
  screen.screenWidth = width;
  let root = null;
  const render = () => {
    host.drawn.byId.clear();
    host.drawn.keyDown.length = 0;
    host.drawn.actions.clear();
    root = screen.render(cx);
    return root;
  };
  const nodes = () => {
    const out = [];
    const walk = (x) => {
      if (typeof x === "string") out.push({ text: x });
      else if (x && (typeof x === "function" || typeof x === "object") && x[host.TREE]) {
        out.push({ own: x[host.TREE], el: x });
        for (const k of x[host.TREE].kids) walk(k);
      }
    };
    walk(root);
    return out;
  };
  const texts = () => nodes().filter((n) => n.text !== undefined).map((n) => n.text);
  const pressId = (re) => {
    const ids = [...host.drawn.byId.keys()].filter((k) => re.test(k));
    assert.equal(ids.length, 1, `one control ${re}`);
    host.drawn.byId.get(ids[0])({}, cx);
    render();
  };
  // The drawn pressable whose whole text is `words`.
  const pressWords = (words) => {
    const hits = nodes().filter((n) => n.own && host.drawn.byId.has(n.own.id) && host.placedTexts(n.el).join("") === words);
    assert.equal(hits.length, 1, `one control says ${words}`);
    host.drawn.byId.get(hits[0].own.id)({}, cx);
    render();
  };
  // The field the person writes in: the drawn Input that holds the keyboard.
  const field = () => {
    const st = host.keyboard.holder;
    assert.ok(st && typeof st === "object", "a field has the keyboard");
    assert.equal(nodes().filter((n) => n.own && n.own.input === st).length, 1, "it is drawn once");
    return st;
  };
  const drawnFields = () => nodes().filter((n) => n.own && n.own.input !== null && n.own.input !== undefined).length;
  render();
  // A key on the screen, and Tab, as herdr-app delivers them.
  const key = (name) => {
    for (const f of [...host.drawn.keyDown]) f({ key: name, keystroke: { key: name } }, cx);
    render();
  };
  const tab = () => {
    host.drawn.actions.get(TAB_NEXT)({}, cx);
    render();
  };
  // A read of the model that now answers `model` (Refresh), and one tick of the re-read timer.
  const refresh = async (model) => {
    host.setModels(typeof model === "string" ? model : JSON.stringify(model));
    host.drawn.byId.get("refresh")({}, cx);
    await settle();
    render();
  };
  const tick = async () => {
    for (const [ms, f] of timers) if (ms === REREAD_MS) f(cx);
    await settle();
    render();
  };
  return { key, tab, refresh, tick, screen, settle: async () => { await settle(); render(); }, render, texts, pressId, pressWords, field, drawnFields };
}

const sends = () => host.calls.filter((c) => c.args.includes("send")).map((c) => [c.program, ...c.args]);
const says = (s, text) => s.texts().some((x) => x.includes(text));

for (const lang of ["en", "ja"]) {
  for (const width of [null, 1440]) {
    const w = WORDS[lang];
    for (const [name, c] of [["discuss", DISCUSS], ["change", CHANGE]]) {
      test(`${lang} ${width} ${name}: the press sends nothing and opens a field; Send with no text sends nothing`, async () => {
        const s = await open(lang, width);
        const before = s.drawnFields();
        s.pressId(c.id);
        await s.settle();
        assert.deepEqual(sends(), []);
        assert.deepEqual(host.ran, [], "the conversation panel stays closed");
        assert.equal(s.drawnFields(), before + 1);
        assert.ok(s.texts().includes(c.start), "how the message begins is drawn");
        for (const blank of ["", "   ", "\n\t "]) {
          s.field().type(blank);
          s.pressWords(w.send);
          await s.settle();
          assert.deepEqual(sends(), [], JSON.stringify(blank));
          assert.ok(says(s, w.empty));
        }
        assert.deepEqual(s.screen.discussing, []);
      });

      test(`${lang} ${width} ${name}: a text goes once, as one argument after the beginning`, async () => {
        const s = await open(lang, width);
        const before = s.drawnFields();
        s.pressId(c.id);
        s.field().type(HARD);
        s.pressWords(w.send);
        await s.settle();
        const message = `${c.start} ${HARD}`;
        assert.deepEqual(sends(), [[PROGRAM, "send", "secretary", message]]);
        assert.ok(says(s, w.sent(message)), "what was sent is shown as written");
        assert.equal(s.drawnFields(), before, "the field is closed");
        assert.deepEqual(host.ran, ["terminal.keep"], "the conversation panel opens");
        assert.deepEqual(s.screen.discussing, name === "discuss" ? [402] : []);
        s.pressId(c.id);
        assert.equal(s.field().value(), "", "the next message starts empty");
      });

      test(`${lang} ${width} ${name}: Cancel sends nothing and leaves no text behind`, async () => {
        const s = await open(lang, width);
        const before = s.drawnFields();
        s.pressId(c.id);
        s.field().type("a text");
        s.pressWords(w.cancel);
        await s.settle();
        assert.deepEqual(sends(), []);
        assert.deepEqual(host.ran, []);
        assert.deepEqual(s.screen.discussing, []);
        assert.equal(s.drawnFields(), before);
        assert.equal(host.keyboard.holder, "root");
        s.pressId(c.id);
        assert.equal(s.field().value(), "");
      });
    }

    test(`${lang} ${width}: line breaks go as spaces; a text too long is not sent`, async () => {
      const s = await open(lang, width);
      s.pressId(DISCUSS.id);
      s.field().type("x".repeat(2001));
      s.pressWords(w.send);
      await s.settle();
      assert.deepEqual(sends(), []);
      assert.ok(says(s, w.long));
      s.field().type("one\r\ntwo\nthree");
      s.pressWords(w.send);
      await s.settle();
      assert.deepEqual(sends(), [[PROGRAM, "send", "secretary", "Question 402: one two three"]]);
    });

    test(`${lang} ${width}: a text that was not sent stays in the field, and a second Send sends once more`, async () => {
      const s = await open(lang, width);
      host.setSend(() => ({ code: 1, stdout: "", stderr: "no secretary" }));
      s.pressId(DISCUSS.id);
      s.field().type("a text");
      s.pressWords(w.send);
      await s.settle();
      assert.equal(sends().length, 1);
      assert.ok(says(s, w.failed("Question 402: a text")));
      assert.deepEqual(s.screen.discussing, [], "nothing was sent, so nothing is marked");
      assert.deepEqual(host.ran, []);
      host.setSend(() => ({ code: 0, stdout: "", stderr: "" }));
      s.pressWords(w.send);
      await s.settle();
      assert.deepEqual(sends().map((a) => a.at(-1)), ["Question 402: a text", "Question 402: a text"]);
      assert.deepEqual(s.screen.discussing, [402]);
    });

    test(`${lang} ${width}: while a message is out, no second one can be sent`, async () => {
      const s = await open(lang, width);
      let end;
      host.setSend(() => new Promise((r) => (end = r)));
      s.pressId(DISCUSS.id);
      s.field().type("a text");
      s.pressWords(w.send);
      assert.ok(!s.texts().includes(w.send), "Send is not drawn meanwhile");
      s.pressId(DISCUSS.id);
      assert.ok(!s.texts().includes(w.send));
      await new Promise((r) => setImmediate(r));
      end({ code: 0, stdout: "", stderr: "" });
      await s.settle();
      assert.equal(sends().length, 1);
    });

    test(`${lang} ${width}: Enter in the field sends nothing; Tab, then Enter, sends once`, async () => {
      const s = await open(lang, width);
      s.pressId(DISCUSS.id);
      s.field().type("a text");
      s.key("enter");
      await s.settle();
      assert.deepEqual(sends(), []);
      s.tab();
      assert.equal(host.keyboard.holder, "root");
      s.key("enter");
      await s.settle();
      assert.deepEqual(sends().map((a) => a.at(-1)), ["Question 402: a text"]);
    });

    test(`${lang} ${width}: the field stays through reads while its question or work stays, and goes with it`, async () => {
      for (const [c, gone] of [
        [DISCUSS, (d) => (d.model.answers.entries = [])],
        [CHANGE, (d) => (d.model.ranges.find((g) => g.id === 90).status = "ended")],
      ]) {
        const s = await open(lang, width);
        const before = s.drawnFields();
        s.pressId(c.id);
        s.field().type("a text");
        const reads = host.calls.length;
        await s.tick();
        assert.equal(host.calls.length, reads, "the screen does not read on its own while the person writes");
        await s.refresh("not JSON");
        await s.refresh(recorded(lang));
        assert.equal(s.drawnFields(), before + 1);
        assert.equal(s.field().value(), "a text");
        const d = recorded(lang);
        gone(d);
        await s.refresh(d);
        assert.ok(!s.texts().includes(w.send));
        assert.equal(host.keyboard.holder, "root");
        const after = host.calls.length;
        await s.tick();
        assert.equal(host.calls.length, after + 1, "the screen reads on its own again");
        assert.deepEqual(sends(), []);
      }
    });

    test(`${lang} ${width}: a setting changed while a message is out: its end opens and marks nothing`, async () => {
      const s = await open(lang, width);
      let end;
      host.setSend(() => new Promise((r) => (end = r)));
      s.pressId(DISCUSS.id);
      s.field().type("a text");
      s.pressWords(w.send);
      await new Promise((r) => setImmediate(r));
      host.inputs[0].edit("/abs/another-makiba");
      end({ code: 0, stdout: "", stderr: "" });
      await s.settle();
      assert.deepEqual(host.ran, []);
      assert.deepEqual(s.screen.discussing, []);
      await s.refresh(recorded(lang));
      s.pressId(DISCUSS.id);
      assert.equal(s.field().value(), "");
    });

    test(`${lang} ${width}: a model without rows opens the same field`, async () => {
      for (const c of [DISCUSS, CHANGE]) {
        const d = recorded(lang);
        for (const e of [...d.model.answers.entries, ...d.model.ranges]) delete e.row;
        const s = await open(lang, width, { d });
        s.pressId(c.id);
        s.field().type(HARD);
        s.pressWords(w.send);
        await s.settle();
        assert.deepEqual(sends(), [[PROGRAM, "send", "secretary", `${c.start} ${HARD}`]]);
      }
    });

    test(`${lang} ${width}: the field and an answer's confirmation close each other; the text is kept`, async () => {
      const d = recorded(lang);
      for (const e of d.model.answers.entries) e.lines = { yes: `makiba answer ${e.id} yes`, no: `makiba answer ${e.id} no` };
      const s = await open(lang, width, { d });
      const before = s.drawnFields();
      s.pressId(DISCUSS.id);
      s.field().type("a text");
      s.pressId(/^control-answer-yes:402$/);
      assert.ok(!s.texts().includes(w.send));
      assert.ok(s.texts().includes("Send yes"));
      s.pressId(DISCUSS.id);
      assert.ok(!s.texts().includes("Send yes"));
      assert.equal(s.drawnFields(), before + 1);
      assert.equal(s.field().value(), "a text");
      await s.settle();
      assert.deepEqual(host.calls.filter((c) => c.args.includes("send") || c.args.includes("answer")), []);
    });

    test(`${lang} ${width}: the other control takes the field; each keeps its own text`, async () => {
      const s = await open(lang, width);
      s.pressId(DISCUSS.id);
      s.field().type("about the question");
      s.pressId(CHANGE.id);
      assert.equal(s.field().value(), "");
      s.field().type("about the work");
      s.pressId(DISCUSS.id);
      assert.equal(s.field().value(), "about the question");
      s.pressWords(w.send);
      await s.settle();
      assert.deepEqual(sends().map((a) => a.at(-1)), ["Question 402: about the question"]);
      s.pressId(CHANGE.id);
      assert.equal(s.field().value(), "about the work");
    });
  }
}

test("the person's text is not run through a prefix that may be a shell", async () => {
  for (const [prefixText, ok] of [
    ['["wsl.exe", "-e"]', true],
    ['["wsl.exe", "-d", "Ubuntu", "--exec"]', true],
    ['["wsl.exe"]', false],
    ['["wsl.exe", "sh", "-e"]', false],
    ['["wsl.exe", "--"]', false],
    ['["ssh", "host"]', false],
    ['["sh", "-c"]', false],
  ]) {
    const s = await open("en", 1440, { prefixText });
    s.pressId(DISCUSS.id);
    s.field().type(HARD);
    s.pressWords("Send");
    await s.settle();
    const got = sends();
    assert.equal(got.length, ok ? 1 : 0, prefixText);
    if (ok) assert.deepEqual(got[0].slice(-4), [PROGRAM, "send", "secretary", `Question 402: ${HARD}`]);
    else {
      assert.ok(says(s, `Not sent: Question 402: ${HARD}`));
      assert.ok(says(s, "your own text is sent only with an empty prefix or wsl.exe -e"), "and why");
    }
  }
});
