// Issue #132: what the conversation panel says when a press fails reads in
// the model's words, in English and in Japanese; without them, today's text.
// The recordings are older than the four words, so they are put into the
// model here: this pins what the screen draws when makiba sends them.
// The real main.js runs under tests/conversation-failed-stand-in/, pressed
// through its drawn controls. Runs under `node --test` with no herdr-app.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

register("./conversation-failed-stand-in/loader.mjs", import.meta.url);
const host = await import("./conversation-failed-stand-in/host.mjs");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");

const WORDS = {
  en: {
    open_failed: "The conversation didn't open here. Try again, or use the secretary's terminal.",
    press_failed: "That didn't work. Try again.",
    size_max: "The conversation can't get any bigger.",
    several: "Other terminals have the secretary's name. Close them to open the conversation here.",
  },
  ja: {
    open_failed: "ここに会話を開けませんでした。もう一度開くか、窓口の端末を使ってください。",
    press_failed: "うまくいきませんでした。もう一度試してください。",
    size_max: "会話の表示はこれ以上大きくできません。",
    several: "窓口と同じ名前の端末がほかにもあります。それを閉じると、ここで会話を開けます。",
  },
};
const AT = "makiba/t1";
const SECRETARY = { name: "secretary", address: AT };
const SCREEN = { pane: "p1", tab: "tab1", mod: "makiba-screen", terminal: null };
const BELOW = { pane: "p9", tab: "tab1", terminal: AT };
const boom = () => {
  throw new Error("no such pane");
};

function model(lang, words) {
  const doc = JSON.parse(readFileSync(new URL(`./fixtures/model-range-approve-eaa95bb-${lang}.json`, import.meta.url), "utf8"));
  Object.assign(doc.model.conv.words, words);
  return JSON.stringify(doc);
}

async function readScreen(lang, words, width) {
  host.setModel(model(lang, words));
  host.setTheme({ foreground: "#000", muted: "#666", blocked: "#a00", border: "#ccc", background: "#fff", hover: "#eee" });
  Object.assign(host.layout, { terminals: () => [SECRETARY], panes: () => [SCREEN], run: () => null });
  globalThis.localStorage = { getItem: () => JSON.stringify({ program: "/abs/makiba", prefixText: "" }), setItem() {} };
  const spawned = [];
  const looks = [];
  const cx = {
    notify() {},
    focus_handle: () => ({ is_focused: () => false, focus() {} }),
    timer: { every: (ms, f) => ms === 250 && looks.push(f) },
    bind_keys() {},
    stop_propagation() {},
    spawn: (f) => spawned.push(f(cx)),
  };
  const screen = new MakibaScreen();
  screen.init({}, cx);
  let done = 1; // The first spawn is the command loop, which never ends.
  const settle = async () => {
    while (done < spawned.length) await spawned[done++];
  };
  await settle();
  assert.equal(screen.state.phase, "ok", screen.state.message);
  screen.screenWidth = width;
  screen.screenHeight = 600;
  const texts = () => {
    host.drawn.byId.clear();
    return host.placedTexts(screen.render(cx));
  };
  const s = {
    screen,
    settle,
    texts,
    async press(id) {
      texts();
      const f = host.drawn.byId.get(`control-${id}`);
      assert.equal(typeof f, "function", `${id} is drawn`);
      f({}, cx);
      await settle();
    },
    async look(n) {
      for (let i = 0; i < n; i++) {
        for (const f of looks) f(cx);
        await settle();
      }
    },
    // The conversation opened below the screen, at a quarter.
    async open() {
      await s.press("open");
      host.layout.panes = () => [SCREEN, BELOW];
      await s.look(3);
      texts();
      assert.ok(host.drawn.byId.has("control-close"), "the conversation is open");
    },
    async readIn(other) {
      host.setModel(model(other, WORDS[other]));
      screen.refresh(cx);
      await settle();
      assert.equal(screen.state.phase, "ok", screen.state.message);
    },
    async failedRead() {
      host.setModel("not JSON");
      screen.refresh(cx);
      await settle();
      assert.notEqual(screen.state.phase, "ok");
    },
  };
  return s;
}

const refuses = (command) => (name) => (name === command ? boom() : null);

// Each way to fail: what makes it, the word it reads, and today's text.
const CAUSES = {
  "several terminals of the name": {
    word: "several",
    today: "several terminals are named secretary (on makiba, wsl)",
    make: async () => (host.layout.terminals = () => [SECRETARY, { name: "secretary", address: "wsl/t8" }]),
  },
  "the open is refused": {
    word: "open_failed",
    today: "herdr-app refused: no such pane",
    make: async (s) => {
      host.layout.run = boom;
      await s.press("open");
    },
  },
  "the pane does not appear": {
    word: "open_failed",
    today: "the secretary's pane did not appear after 8 looks",
    make: async (s) => {
      await s.press("open");
      await s.look(8);
    },
  },
  "the secretary's own pane does not go": {
    word: "open_failed",
    today: "the secretary's own pane did not go after 8 looks",
    make: async (s) => {
      host.layout.panes = () => [SCREEN, BELOW];
      await s.press("open");
      await s.look(8);
    },
  },
  "the pane appears in another tab": {
    word: "open_failed",
    today: "the secretary's pane is not in the screen's tab",
    make: async (s) => {
      await s.press("open");
      host.layout.panes = () => [SCREEN, { ...BELOW, tab: "tab2" }];
      await s.look(1);
    },
  },
  "the terminal is in several panes": {
    word: "open_failed",
    today: "the secretary's terminal is in several panes",
    make: async (s) => {
      host.layout.panes = () => [SCREEN, BELOW, { ...BELOW, pane: "p8" }];
      await s.press("open");
    },
  },
  "the panes are no list at Open": {
    word: "open_failed",
    today: "herdr-app's panes are not a list",
    make: async (s) => {
      host.layout.panes = boom;
      await s.press("open");
    },
  },
  "the pane has no id": {
    word: "open_failed",
    today: "the secretary's pane has no id",
    make: async (s) => {
      host.layout.panes = () => [SCREEN, { ...BELOW, pane: null }];
      await s.press("open");
    },
  },
  "the focus is refused": {
    word: "press_failed",
    today: "herdr-app refused: no such pane",
    make: async (s) => {
      host.layout.run = refuses("pane.focus");
      await s.open();
    },
  },
  "the height is not known at the open": {
    word: "press_failed",
    today: "the screen's height is not known yet",
    make: async (s) => {
      s.screen.screenHeight = null;
      await s.open();
      await s.look(8);
    },
  },
  "a size is refused": {
    open: true,
    word: "press_failed",
    today: "herdr-app refused: no such pane",
    make: async (s) => {
      host.layout.run = boom;
      await s.press("half");
    },
  },
  "Close is refused": {
    open: true,
    word: "press_failed",
    today: "herdr-app refused: no such pane",
    make: async (s) => {
      host.layout.run = boom;
      await s.press("close");
    },
  },
  "the panes cannot be read": {
    open: true,
    word: "press_failed",
    today: "herdr-app's panes could not be read",
    make: async (s) => {
      host.layout.panes = boom;
      await s.press("half");
    },
  },
  "the height is not known at Whole": {
    open: true,
    word: "press_failed",
    today: "the screen's height is not known yet",
    make: async (s) => {
      s.screen.screenHeight = null;
      await s.press("whole");
    },
  },
  "the screen is already small": {
    open: true,
    word: "size_max",
    today: "the screen is already small",
    make: async (s) => {
      s.screen.screenHeight = 120;
      await s.press("whole");
    },
  },
};

for (const lang of ["en", "ja"]) {
  for (const [cause, c] of Object.entries(CAUSES)) {
    for (const width of [null, 1440]) {
      test(`${lang}, width ${width}: ${cause}: the panel reads the model's word`, async () => {
        const s = await readScreen(lang, WORDS[lang], width);
        if (c.open) await s.open();
        await c.make(s);
        const texts = s.texts();
        assert.ok(texts.includes(WORDS[lang][c.word]), `"${WORDS[lang][c.word]}" is drawn`);
        assert.ok(!texts.some((t) => t.includes(c.today)), `"${c.today}" is not drawn`);
      });
    }

    test(`${lang}: ${cause}: without the word, today's text`, async () => {
      const { [c.word]: _, ...others } = WORDS[lang];
      for (const words of [{}, others, { ...WORDS[lang], [c.word]: "" }, { ...WORDS[lang], [c.word]: null }]) {
        const s = await readScreen(lang, words, null);
        if (c.open) await s.open();
        await c.make(s);
        const texts = s.texts();
        assert.ok(texts.includes(c.today), `"${c.today}" is drawn`);
        for (const w of Object.values(WORDS[lang])) assert.ok(!texts.includes(w), `"${w}" is not drawn`);
      }
    });

    test(`${lang}: ${cause}: a read in the other language turns the same line into it`, async () => {
      const other = lang === "en" ? "ja" : "en";
      const s = await readScreen(lang, WORDS[lang], null);
      if (c.open) await s.open();
      await c.make(s);
      assert.ok(s.texts().includes(WORDS[lang][c.word]));
      await s.readIn(other);
      const texts = s.texts();
      assert.ok(texts.includes(WORDS[other][c.word]), `"${WORDS[other][c.word]}" is drawn`);
      assert.ok(!texts.includes(WORDS[lang][c.word]), `"${WORDS[lang][c.word]}" is not drawn`);
    });

    if (!c.open) continue;
    test(`${lang}: ${cause}, after a failed read: the panel reads the last model's word`, async () => {
      const s = await readScreen(lang, WORDS[lang], null);
      await s.open();
      await s.failedRead();
      await c.make(s);
      const texts = s.texts();
      assert.ok(texts.includes(WORDS[lang][c.word]), `"${WORDS[lang][c.word]}" is drawn`);
      assert.ok(!texts.some((t) => t.includes(c.today)), `"${c.today}" is not drawn`);
    });
  }

  for (const [why, terminals, today] of [
    ["the terminals cannot be read", boom, "herdr-app's terminals are not a list"],
    ["the terminal has no address", () => [{ name: "secretary", address: "" }], "a terminal named secretary has no address"],
  ]) {
    test(`${lang}: ${why}: only where the conversation is, with no button and no English of the screen's own`, async () => {
      const s = await readScreen(lang, WORDS[lang], null);
      host.layout.terminals = terminals;
      const texts = s.texts();
      assert.ok(texts.includes({ en: "The conversation is in the terminal · terminal secretary", ja: "会話は端末で · 端末 secretary" }[lang]));
      assert.ok(!host.drawn.byId.has("control-open"));
      assert.ok(!texts.some((t) => t.includes(today)), `"${today}" is not drawn`);
    });
  }
}
