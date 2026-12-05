// The top's tiles share the full width of the top row (Issue #85): each
// tile is drawn with flex_auto, so it starts at its own width and the tiles
// of a row grow equally into the width left over. main.js's render() runs
// under node through the stand-in of herdr-app's modules
// (tests/render-stand-in/), at the opening width (not known yet: one
// column), in one column and in three. The stand-in lays nothing out, so
// this counts the call each tile makes: a model with one tile more draws
// exactly one more flex_auto. Where the tiles wrap and how wide they are is
// seen only in herdr-app (docs/host-checks/rows-top.md).
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

register("./render-stand-in/loader.mjs", import.meta.url);
const host = await import("./render-stand-in/host.mjs");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");

const LIGHT = { background: "#fafaf9", foreground: "#1c1917", border: "#e7e5e4", muted: "#78716c" };
const FIXTURE = readFileSync(new URL("./fixtures/model-interface-2-rows-en.json", import.meta.url), "utf8");

async function readScreen(answer) {
  host.setAnswer(answer);
  host.setTheme(LIGHT);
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
  return { screen, cx };
}

// How many times one render at a width calls flex_auto, for a model whose
// tiles are the given list.
async function growsWith(tiles, width) {
  const doc = JSON.parse(FIXTURE);
  doc.model.top.tiles = tiles;
  const { screen, cx } = await readScreen(JSON.stringify(doc));
  assert.equal(screen.state.phase, "ok", screen.state.message);
  screen.screenWidth = width;
  host.counts.calls = {};
  screen.render(cx);
  return host.counts.calls.flex_auto ?? 0;
}

const WIDTHS = [null, 900, 1440];

test("each of the top's tiles grows into the row's width", async () => {
  const tiles = JSON.parse(FIXTURE).model.top.tiles;
  assert.ok(tiles.length >= 2, "the fixture has tiles to share the row");
  for (const width of WIDTHS) {
    const fewer = await growsWith(tiles.slice(0, -1), width);
    const all = await growsWith(tiles, width);
    assert.equal(all - fewer, 1, `width ${width}: one more tile draws one more flex_auto`);
  }
});

test("an unreadable tile grows into the row's width as a readable one does", async () => {
  const tiles = JSON.parse(FIXTURE).model.top.tiles;
  const unreadable = { key: "needs_you", words: "Needs you" }; // no count
  for (const width of WIDTHS) {
    const without = await growsWith(tiles.slice(1), width);
    const withMarked = await growsWith([unreadable, ...tiles.slice(1)], width);
    assert.equal(withMarked - without, 1, `width ${width}: the marked tile draws one more flex_auto`);
  }
});
