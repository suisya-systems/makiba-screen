// Issue #95, host check of PR #98: the answer's outcome is drawn where the
// person pressed Send. In the answer card, under its buttons, while the
// entry's card is drawn; once at the top of the answers part when it is not
// (a real answer removes the entry at the one read after). The foot line
// stays. Success in theme.muted, failure in theme.blocked. Pressed through
// the drawn controls' own click handlers, read from the tree render() places.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

register("./acts-click-stand-in/loader.mjs", import.meta.url);
const host = await import("./acts-click-stand-in/host.mjs");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");
// The colours the screen draws with: herdr-app's theme as look.js reads it.
const { screenTheme } = await import("../makiba-screen/look.js");

const text = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const THEMES = {
  light: { background: "#fafaf9", foreground: "#1c1917", border: "#e7e5e4", muted: "#78716c", blocked: "#b91c1c" },
  dark: { background: "#1e2230", foreground: "#e5e7eb", border: "#374151", muted: "#9ca3af", blocked: "#f87171" },
};

// The today path: entry 307, question "Stand-in question 5.".
const today = () => ({ doc: JSON.parse(text("./fixtures/model-interface-2-answers-ranges.json")), id: 307, question: "Stand-in question 5." });
// The rows path: entry 402 with its row, given the two answer lines.
function rows() {
  const doc = JSON.parse(text("./fixtures/model-interface-2-rows-en.json"));
  for (const e of doc.model.answers.entries) e.lines = { yes: `makiba answer ${e.id} yes`, no: `makiba answer ${e.id} no` };
  const e = doc.model.answers.entries[0];
  return { doc, id: e.id, question: e.question };
}
// The same model once the entry is answered: it is no longer listed.
function without(doc, id) {
  const d = JSON.parse(JSON.stringify(doc));
  d.model.answers.entries = d.model.answers.entries.filter((e) => e.id !== id);
  return JSON.stringify(d);
}

async function readScreen(doc, theme) {
  host.setModel(JSON.stringify(doc));
  host.setTheme(theme);
  host.calls.length = 0;
  globalThis.localStorage = { getItem: () => JSON.stringify({ program: "/abs/stand-in-answer", prefixText: "" }), setItem() {} };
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
  let root = null;
  const render = () => {
    host.drawn.byId.clear();
    host.drawn.keyDown.length = 0;
    root = screen.render(cx);
    return root;
  };
  const click = (id) => {
    const f = host.drawn.byId.get(id);
    assert.equal(typeof f, "function", `${id} is drawn with a click handler`);
    f({}, cx);
  };
  return { screen, cx, settle, render, click, root: () => root };
}

// Every element of the placed tree with the strings under it.
function elements(root) {
  const out = [];
  const walk = (x) => {
    if (typeof x === "string") return [x];
    const own = x && (typeof x === "function" || typeof x === "object") ? x[host.TREE] : undefined;
    if (!own) return [];
    const texts = own.kids.flatMap(walk);
    out.push({ own, texts });
    return texts;
  };
  walk(root);
  return out;
}
// The answer card: the smallest placed element holding its question and its buttons.
function cardOf(root, question) {
  const all = elements(root).filter((e) => e.texts.includes(question) && e.texts.includes("Answer yes"));
  assert.ok(all.length > 0, "the answer card is placed");
  return all.reduce((a, b) => (b.texts.length < a.texts.length ? b : a));
}
// The colour of the element that holds the line itself.
const colourOf = (root, line) => elements(root).find((e) => e.own.kids.includes(line))?.own.color;
const placed = (root, line) => host.placedTexts(root).filter((x) => x === line).length;

async function answerOnce({ doc, id }, theme, width, result, after = null) {
  const sc = await readScreen(doc, theme);
  sc.screen.screenWidth = width;
  host.setAnswer(() => {
    if (after !== null) host.setModel(after);
    return result;
  });
  sc.render();
  sc.click(`control-answer-yes:${id}`);
  sc.render();
  sc.click("control-act-yes");
  await sc.settle();
  sc.render();
  assert.deepEqual(
    host.calls.filter((c) => c.args[0] === "answer").map((c) => c.args),
    [["answer", String(id), "yes", "--via", "screen", "--control", "button:act-yes"]],
    "one answer",
  );
  return sc;
}

for (const [path, make] of [
  ["today's card", today],
  ["the rows' card", rows],
]) {
  for (const width of [null, 1440]) {
    for (const [look, theme] of Object.entries(THEMES)) {
      test(`${path}, width ${width}, ${look}: a success stays in the card under its buttons, and in the foot`, async () => {
        const c = make();
        const line = `Answered entry ${c.id}: yes.`;
        const sc = await answerOnce(c, theme, width, { code: 0, stdout: `answered ${c.id} yes\n`, stderr: "" });
        assert.ok(cardOf(sc.root(), c.question).texts.includes(line), "the outcome in the answered card");
        const card = cardOf(sc.root(), c.question).texts;
        assert.ok(card.indexOf(line) > card.indexOf("Answer no"), "under its buttons");
        assert.equal(placed(sc.root(), line), 2, "the card's line and the foot's");
        assert.equal(colourOf(sc.root(), line), screenTheme(theme).muted);
      });

      test(`${path}, width ${width}, ${look}: a failure stays in the card in the blocked colour`, async () => {
        const c = make();
        const line = `Answer failed: makiba: not_found: no pending entry ${c.id}`;
        const sc = await answerOnce(c, theme, width, { code: 1, stdout: "", stderr: `makiba: not_found: no pending entry ${c.id}\n` });
        assert.ok(cardOf(sc.root(), c.question).texts.includes(line));
        assert.equal(placed(sc.root(), line), 2);
        assert.equal(colourOf(sc.root(), line), screenTheme(theme).blocked);
      });

      test(`${path}, width ${width}, ${look}: when the answered entry leaves the model, the line stands once at the top of the answers part`, async () => {
        const c = make();
        const line = `Answered entry ${c.id}: yes.`;
        const sc = await answerOnce(c, theme, width, { code: 0, stdout: `answered ${c.id} yes\n`, stderr: "" }, without(c.doc, c.id));
        const texts = host.placedTexts(sc.root());
        assert.ok(!texts.includes("Answer yes"), "the card is gone");
        assert.ok(!texts.includes(c.question), "the card is gone");
        assert.equal(placed(sc.root(), line), 2, "the part's line and the foot's");
        assert.equal(colourOf(sc.root(), line), screenTheme(theme).muted);
      });
    }
  }
}

test("the card's line lives as the foot's: kept through Refresh, gone at the next Answer press", async () => {
  const c = today();
  const line = "Answered entry 307: yes.";
  const sc = await answerOnce(c, THEMES.light, null, { code: 0, stdout: "answered 307 yes\n", stderr: "" });
  sc.click("refresh");
  await sc.settle();
  sc.render();
  assert.ok(cardOf(sc.root(), c.question).texts.includes(line), "kept through a Refresh");
  sc.click("control-answer-no:307");
  sc.render();
  assert.equal(placed(sc.root(), line), 0, "a new press clears it");
  assert.equal(host.calls.filter((x) => x.args[0] === "answer").length, 1, "nothing ran again");
});
