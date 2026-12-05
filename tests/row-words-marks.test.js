// Kept words beside a reader's marks (Issue #89, diff review round 1): when
// today's line of an entry holds a mark (a field not in the model), main.js
// keeps that whole line under the row (diagnostics()), so the kept line
// must not say its readable words again; and model words that merely
// contain a mark's phrase are model words, kept like any other. Runs main.js's
// render() under node through tests/render-stand-in/, like row-words.test.js.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

register("./render-stand-in/loader.mjs", import.meta.url);
const host = await import("./render-stand-in/host.mjs");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");
const { unsaid } = await import("../makiba-screen/row-words.js");

const FIXTURE = readFileSync(new URL("./fixtures/model-interface-2-rows-en.json", import.meta.url), "utf8");

async function drawn(doc, width) {
  host.setAnswer(JSON.stringify(doc));
  host.setTheme({ background: "#fafaf9", foreground: "#1c1917", border: "#e7e5e4", muted: "#78716c" });
  globalThis.localStorage = { getItem: () => JSON.stringify({ program: "/abs/makiba", prefixText: "" }), setItem() {} };
  const spawned = [];
  const cx = {
    notify() {},
    focus_handle: () => ({ is_focused: () => false, focus() {} }),
    timer: { every() {} },
    bind_keys() {},
    spawn(f) {
      spawned.push(f(cx));
    },
  };
  const screen = new MakibaScreen();
  screen.init({}, cx);
  await Promise.all(spawned.slice(1));
  assert.equal(screen.state.phase, "ok", screen.state.message);
  screen.screenWidth = width;
  host.counts.texts.length = 0;
  screen.render(cx);
  return [...host.counts.texts];
}

// Lines, other than a line that holds a mark, that say `word` among other
// words: the kept line would be one. A mark line itself is drawn under the
// row and, in columns, in the sidebar's range entry too; a bare heading is
// the sidebar's entry of a range with no mark.
const kept = (all, word) => all.filter((x) => x !== word && !x.includes("not in the model") && x.split(" · ").includes(word));

test("a range whose line holds a mark: its words are not said again in a kept line", async () => {
  const doc = JSON.parse(FIXTURE);
  const sel = doc.model.ranges.find((g) => g.selected === true);
  delete sel.status_words;
  sel.heading = "heading-selected";
  sel.budget_words = "budget-selected";
  const other = doc.model.ranges.find((g) => g.id === doc.model.others[0]);
  delete other.budget_words;
  other.heading = "heading-other";
  for (const width of [null, 1440, 900]) {
    const all = await drawn(doc, width);
    assert.ok(all.some((x) => x.startsWith("heading-selected · not in the model: status_words")), `width ${width}: the selected range's mark line`);
    assert.deepEqual(kept(all, "heading-selected"), [], `width ${width}: the selected range's heading`);
    assert.deepEqual(kept(all, "budget-selected"), [], `width ${width}: its budget`);
    assert.ok(all.some((x) => x.startsWith("heading-other · ") && x.includes("not in the model: budget_words")), `width ${width}: the other range's mark line`);
    assert.deepEqual(kept(all, "heading-other"), [], `width ${width}: the other range's heading`);
  }
});

test("model words that contain a mark's phrase are kept", async () => {
  const doc = JSON.parse(FIXTURE);
  doc.model.ready.rows[0].also_words = "Also fixes unreadable output";
  for (const width of [null, 1440, 900]) {
    const all = await drawn(doc, width);
    assert.equal(all.filter((x) => x === "Also fixes unreadable output").length, 1, `width ${width}`);
  }
});

test("unsaid: pieces of a line already drawn under the row are said; only a mark's form is left out", () => {
  const row = { title: "T", detail: "loom#5", stateWords: null };
  assert.equal(unsaid(row, ["h", "b", "k"], ["h · not in the model: status_words · b"]), "k");
  assert.equal(unsaid(row, ["fixes unreadable output", "unreadable: x"]), "fixes unreadable output");
  assert.equal(unsaid(row, ["h"], "not a list"), "h");
});
