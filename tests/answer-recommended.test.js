// Issue #99: an answer card marks the secretary's recommended answer
// (answers.entries[].recommended_answer). That answer's button is the card's
// filled one, in its place; the confirmation says which answer is
// recommended; what a press sends does not change.
// main.js is run with the click stand-in of herdr-app's modules
// (tests/acts-click-stand-in/): a filled button is read by its text colour,
// which only the solid look draws in the theme's solid_foreground.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

register("./acts-click-stand-in/loader.mjs", import.meta.url);
const host = await import("./acts-click-stand-in/host.mjs");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");
const { screenTheme } = await import("../makiba-screen/look.js");
const { readAnswerActs } = await import("../makiba-screen/acts.js");

const THEMES = {
  light: { background: "#fafaf9", foreground: "#1c1917", border: "#e7e5e4", muted: "#78716c", blocked: "#b91c1c" },
  dark: { background: "#1e2230", foreground: "#e5e7eb", border: "#374151", muted: "#9ca3af", blocked: "#f87171" },
};
const FIXTURES = {
  "today's card": "./fixtures/model-interface-2-answers-ranges.json",
  "the rows' card": "./fixtures/model-interface-2-rows-en.json",
};
const WIDTHS = [null, 900, 1100, 1440];
const other = (a) => (a === "yes" ? "no" : "yes");

// A fixture with each entry's two answer lines and the recommendation given.
function model(path, recommended) {
  const doc = JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
  for (const e of doc.model.answers.entries) {
    e.lines = { yes: `makiba answer ${e.id} yes`, no: `makiba answer ${e.id} no` };
    e.recommended_answer = recommended;
  }
  return { doc, entry: doc.model.answers.entries[0], id: doc.model.answers.entries[0].id };
}

async function open(doc, theme = THEMES.light, width = null) {
  host.setModel(JSON.stringify(doc));
  host.setTheme(theme);
  host.setAnswer(() => ({ code: 0, stdout: "", stderr: "" }));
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
  screen.screenWidth = width;
  let root = null;
  const render = () => {
    host.drawn.byId.clear();
    host.drawn.keyDown.length = 0;
    root = screen.render(cx);
  };
  const click = (id) => {
    const f = host.drawn.byId.get(`control-${id}`);
    assert.equal(typeof f, "function", `${id} is drawn with a click handler`);
    f({}, cx);
    render();
  };
  render();
  return { screen, settle, click, root: () => root };
}

// Every placed element's record, in the order placed.
function placed(root) {
  const out = [];
  const walk = (x) => {
    const own = x && (typeof x === "function" || typeof x === "object") ? x[host.TREE] : undefined;
    if (!own) return;
    out.push(own);
    own.kids.forEach(walk);
  };
  walk(root);
  return out;
}

// The buttons of the entry's card in the order placed: [id, filled].
function buttons(sc, id, theme) {
  const t = screenTheme(theme);
  const ids = [`discuss:${id}`, `answer-yes:${id}`, `answer-no:${id}`, "act-cancel", "act-yes"].map((x) => `control-${x}`);
  return placed(sc.root())
    .filter((o) => ids.includes(o.id))
    .map((o) => {
      assert.ok(o.color === t.solid_foreground || o.color === t.foreground, `${o.id} has a button's text colour`);
      return [o.id.slice("control-".length), o.color === t.solid_foreground];
    });
}
const recommendedLines = (sc) => host.placedTexts(sc.root()).filter((x) => x.startsWith("Recommended"));

test("the model's recommended_answer is read as yes, no, or none for anything else", () => {
  const { doc, entry } = model(FIXTURES["today's card"], "yes");
  for (const [given, read] of [["yes", "yes"], ["no", "no"], [null, null], ["Text 8", null], ["YES", null], [true, null], [1, null]]) {
    entry.recommended_answer = given;
    assert.equal(readAnswerActs(doc.model)[0].recommended, read, String(given));
  }
  delete entry.recommended_answer;
  assert.equal(readAnswerActs(doc.model)[0].recommended, null, "missing");
});

for (const [form, path] of Object.entries(FIXTURES)) {
  for (const [look, theme] of Object.entries(THEMES)) {
    for (const width of WIDTHS) {
      test(`${form}, ${look}, width ${width}: only the recommended answer is filled, in its place`, async () => {
        for (const rec of ["yes", "no", null]) {
          const { doc, id } = model(path, rec);
          const sc = await open(doc, theme, width);
          const row = [
            [`discuss:${id}`, false],
            [`answer-yes:${id}`, rec === "yes"],
            [`answer-no:${id}`, rec === "no"],
          ];
          assert.deepEqual(buttons(sc, id, theme), row, `recommended ${rec}`);
          assert.deepEqual(recommendedLines(sc), [], "no line before a press");

          sc.click(`answer-${rec === null ? "yes" : other(rec)}:${id}`);
          assert.deepEqual(
            buttons(sc, id, theme).filter(([, filled]) => filled),
            [["act-yes", true]],
            `recommended ${rec}: Send is the one filled button while the confirmation is open`,
          );
          sc.click("act-cancel");
          assert.deepEqual(buttons(sc, id, theme), row, `recommended ${rec}: as before after Cancel`);
        }
      });
    }
  }

  for (const rec of ["yes", "no", null]) {
    for (const pressed of ["yes", "no"]) {
      test(`${form}: recommended ${rec}, ${pressed} pressed: the confirmation says it, and Send sends what was pressed`, async () => {
        const { doc, id } = model(path, rec);
        const sc = await open(doc);
        sc.click(`answer-${pressed}:${id}`);
        assert.deepEqual(recommendedLines(sc), rec === null ? [] : [`Recommended: ${rec}`]);
        if (rec !== null) {
          const texts = host.placedTexts(sc.root());
          const at = texts.indexOf(`Answer entry ${id}: ${pressed}`);
          assert.ok(at >= 0, "the confirmation is open");
          assert.equal(texts[at + 1], `Recommended: ${rec}`, "right under the confirmation's line");
          const own = placed(sc.root()).find((o) => o.kids.includes(`Recommended: ${rec}`));
          assert.equal(own.color, THEMES.light.foreground);
        }
        assert.equal(sc.screen.lineControls[sc.screen.keyCursor].id, "act-cancel", "the cursor is on Cancel");
        assert.equal(host.calls.filter((c) => c.args[0] === "answer").length, 0, "nothing ran yet");
        sc.click("act-yes");
        await sc.settle();
        assert.deepEqual(
          host.calls.filter((c) => c.args[0] === "answer").map((c) => c.args),
          [["answer", String(id), pressed, "--via", "screen", "--control", "button:act-yes"]],
        );
      });
    }
  }

  test(`${form}: a recommended answer that is not offered is not drawn, and the other is not filled`, async () => {
    for (const rec of ["yes", "no"]) {
      const { doc, entry, id } = model(path, rec);
      entry.lines[rec] = `makiba answer ${id} ${rec} --note x`;
      const sc = await open(doc);
      assert.deepEqual(buttons(sc, id, THEMES.light), [
        [`discuss:${id}`, false],
        [`answer-${other(rec)}:${id}`, false],
      ]);
    }
  });
}
