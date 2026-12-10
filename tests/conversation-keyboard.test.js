// Tests of the screen's keyboard (Issue #12): the panel line's controls are
// reached and pressed by keys once the screen itself holds the keyboard, and
// a key typed in the program or prefix field presses nothing.
//
// screenKey (conversation.js) decides what a key does; main.js's root holds
// the focus handle, is a tab stop and asks screenKey. main.js imports
// herdr-app's modules and cannot run under node, so its wiring is checked
// from its text; herdr-app's host check (docs/host-checks/conversation.md,
// check 7) is the check of the real keyboard. Runs under `node --test` with no herdr-app.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import {
  PANEL_COMMANDS,
  PANEL_START,
  PANEL_CLOSED,
  PANEL_WORDS,
  KEEP_PX,
  panelReduce,
  commandWanted,
  panelLine,
  screenKey,
} from "../makiba-screen/conversation.js";

const ADDRESS = "makiba/t1h9";
const TERMINALS = [{ name: "secretary", address: ADDRESS }];
const SCREEN = { pane: "s1", tab: "tab-a", terminal: null, mod: "makiba-screen" };
const BELOW = { pane: "p9", tab: "tab-a", terminal: ADDRESS };
const CONVERSATION = { ok: true, name: "secretary", words: PANEL_WORDS };
const FOUND = { ok: true, found: true };

const OPEN_LINE = [{ id: "half" }, { id: "whole" }, { id: "close" }];

test("a key typed in a field (the root does not hold the keyboard) presses nothing and moves nothing", () => {
  for (const key of ["enter", "space", " ", "left", "right", "h", "l", "a", "tab", "escape"]) {
    assert.deepEqual(
      screenKey({ focused: false, controls: OPEN_LINE, cursor: 1, key }),
      { cursor: 1, press: null, handled: false },
      key,
    );
  }
});

test("Tab is left to the window's Tab order, with or without shift", () => {
  for (const key of ["tab", "Tab"]) {
    assert.deepEqual(screenKey({ focused: true, controls: OPEN_LINE, cursor: 1, key }), {
      cursor: 1,
      press: null,
      handled: false,
    });
  }
});

test("while the screen holds the keyboard: Left/Right and h/l move, Enter and Space press", () => {
  const k = (cursor, key) => screenKey({ focused: true, controls: OPEN_LINE, cursor, key });
  assert.deepEqual(k(0, "right"), { cursor: 1, press: null, handled: true });
  assert.deepEqual(k(2, "right"), { cursor: 0, press: null, handled: true });
  assert.deepEqual(k(0, "left"), { cursor: 2, press: null, handled: true });
  assert.deepEqual(k(1, "l"), { cursor: 2, press: null, handled: true });
  assert.deepEqual(k(1, "h"), { cursor: 0, press: null, handled: true });
  assert.deepEqual(k(1, "enter"), { cursor: 1, press: "whole", handled: true });
  assert.deepEqual(k(2, "space"), { cursor: 2, press: "close", handled: true });
  assert.deepEqual(k(9, "enter"), { cursor: 0, press: "half", handled: true }, "a cursor past the end is 0");
  assert.deepEqual(k(1, "x"), { cursor: 1, press: null, handled: false });
  assert.deepEqual(k(1, "escape"), { cursor: 1, press: null, handled: false });
});

test("with no control drawn, no key presses anything", () => {
  for (const key of ["enter", "space", "right"]) {
    assert.deepEqual(screenKey({ focused: true, controls: [], cursor: 3, key }), {
      cursor: 0,
      press: null,
      handled: false,
    });
  }
});

test("keyboard only: Open, Whole, Half, Close, Open again through the reducer", () => {
  let state = PANEL_START;
  let panes = [SCREEN];
  const ran = [];
  const feed = (event) => {
    const got = panelReduce(state, event);
    state = got.state;
    for (const c of got.commands) {
      for (const step of c.steps) assert.ok(PANEL_COMMANDS.includes(step.name), step.name);
      if (commandWanted(state, c)) {
        ran.push(...c.steps);
        feed({ type: "command_done", id: c.id });
      } else {
        feed({ type: "command_skipped", id: c.id });
      }
    }
  };
  const controls = () =>
    panelLine({ conversation: CONVERSATION, terminal: FOUND, state: state.panel, available: true }).controls;
  let cursor = 0;
  const key = (k, focused = true) => {
    const got = screenKey({ focused, controls: controls(), cursor, key: k });
    cursor = got.cursor;
    if (got.press !== null) {
      feed({
        type: "press",
        id: got.press,
        name: "secretary",
        on: "makiba",
        terminals: TERMINALS,
        panes,
        screenHeight: 600,
      });
    }
    return got;
  };

  assert.deepEqual(controls().map((c) => c.id), ["open", "open_beside"]);
  key("enter", false);
  assert.deepEqual(state.panel, PANEL_CLOSED, "Enter typed in a field opens nothing");
  key("enter");
  panes = [SCREEN, BELOW];
  feed({ type: "tick", panes, screenHeight: 300 });
  // One tick later the open sizes the panel to a quarter (Issue #120): down by 300 / 2.
  feed({ type: "tick", panes, screenHeight: 300 });
  assert.equal(state.panel.size, "quarter");
  assert.deepEqual(controls().map((c) => c.id), ["quarter", "half", "whole", "close"]);
  ran.length = 0;
  cursor = 0;
  for (const k of ["right", "right", "enter", "left", "enter", "right", "right", "enter"]) key(k);
  assert.deepEqual(ran, [
    { name: "pane.resize", args: { direction: "up", pane: "p9", px: 600 - KEEP_PX } },
    { name: "pane.resize", args: { direction: "down", pane: "p9", px: 600 - KEEP_PX - 150 } },
    { name: "terminal.park", args: { terminal: ADDRESS } },
  ]);
  assert.deepEqual(state.panel, PANEL_CLOSED);
  panes = [SCREEN]; // the park took the pane below the screen away
  ran.length = 0;
  cursor = 0;
  key("space");
  assert.deepEqual(
    ran,
    [{ name: "terminal.keep", args: { terminal: ADDRESS, place: "down" } }],
    "Space on Open opens it again",
  );
});

// main.js cannot be imported under node (herdr-app's modules): its wiring
// to the keyboard is read from its text.
test("main.js: the root holds the focus handle, is a tab stop and asks screenKey with is_focused", () => {
  const src = readFileSync(new URL("../makiba-screen/main.js", import.meta.url), "utf8");
  const root = src.slice(src.indexOf('.id("root")'));
  const rootChain = root.slice(0, root.indexOf(".on_size_change("));
  assert.match(rootChain, /\.track_focus\(this\.focus\)/, "the root tracks the handle");
  assert.match(rootChain, /\.tab_index\(0\)/, "the root is a tab stop");
  assert.match(rootChain, /\.on_key_down\(/, "the root takes the keys");
  assert.equal((src.match(/\.track_focus\(/g) || []).length, 1, "only the root tracks the handle");
  assert.match(src, /screenKey\(\{\s*focused: this\.focus\.is_focused\(\)/, "keys act only while the root holds the keyboard");
  assert.match(src, /command === "focus"\)\s*\{\s*this\.focus\.focus\(\)/, "pane.go's focus lands on the root's handle");
});
