// Tests of Tab on the screen (follow-up of Issue #12, the host check of
// PR #13): the cursor and the keyboard cycle only through the controls the
// screen draws, never onto tab stops it does not draw. tabKey
// (conversation.js) decides; main.js binds Tab and Shift-Tab in the screen's
// own key context, which is checked from its text (main.js imports
// herdr-app's modules and cannot run under node).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import {
  PANEL_WORDS,
  PANEL_CLOSED,
  panelLine,
  tabKey,
  SCREEN_KEY_CONTEXT,
  TAB_NEXT,
  TAB_PREV,
  TAB_BINDINGS,
} from "../makiba-screen/conversation.js";

const CONVERSATION = { ok: true, name: "secretary", words: PANEL_WORDS };
const FOUND = { ok: true, found: true };
const line = (state) => panelLine({ conversation: CONVERSATION, terminal: FOUND, state, available: true });

test("panel closed: Open and Open beside are drawn, and Tab and Shift-Tab cycle between them", () => {
  const controls = line(PANEL_CLOSED).controls;
  assert.deepEqual(controls.map((c) => c.id), ["open", "open_beside"]);
  for (const back of [false, true]) {
    assert.deepEqual(tabKey({ focused: true, controls, cursor: 0, back }), { cursor: 1, focusScreen: false });
    assert.deepEqual(tabKey({ focused: true, controls, cursor: 1, back }), { cursor: 0, focusScreen: false });
  }
  assert.deepEqual(
    tabKey({ focused: true, controls, cursor: 2, back: false }),
    { cursor: 1, focusScreen: false },
    "a cursor left from the open panel's Close is read as Open, and Tab moves on to Open beside",
  );
});

test("panel open: Tab cycles Quarter, Half, Whole, Close; Shift-Tab goes back", () => {
  const controls = line({ size: "half", made: true }).controls;
  assert.deepEqual(controls.map((c) => c.id), ["quarter", "half", "whole", "close"]);
  const seen = [];
  let cursor = 0;
  for (let i = 0; i < 5; i += 1) {
    cursor = tabKey({ focused: true, controls, cursor, back: false }).cursor;
    seen.push(controls[cursor].id);
  }
  assert.deepEqual(seen, ["half", "whole", "close", "quarter", "half"]);
  assert.equal(tabKey({ focused: true, controls, cursor: 0, back: true }).cursor, 3);
});

test("no control drawn: Tab moves nothing", () => {
  assert.deepEqual(tabKey({ focused: true, controls: [], cursor: 1, back: false }), { cursor: 0, focusScreen: false });
});

test("Tab from one of the screen's fields brings the keyboard back to the screen, cursor kept", () => {
  const controls = line({ size: "half", made: true }).controls;
  assert.deepEqual(tabKey({ focused: false, controls, cursor: 1, back: false }), { cursor: 1, focusScreen: true });
  assert.deepEqual(tabKey({ focused: false, controls, cursor: 1, back: true }), { cursor: 1, focusScreen: true });
});

test("the Tab bindings apply only in the screen's key context", () => {
  assert.deepEqual(
    TAB_BINDINGS.map((b) => ({ ...b })),
    [
      { keystroke: "tab", action: TAB_NEXT, context: SCREEN_KEY_CONTEXT },
      { keystroke: "shift-tab", action: TAB_PREV, context: SCREEN_KEY_CONTEXT },
    ],
  );
});

test("main.js: binds Tab once, the root declares the key context and answers both actions", () => {
  const src = readFileSync(new URL("../makiba-screen/main.js", import.meta.url), "utf8");
  assert.match(src, /cx\.bind_keys\(TAB_BINDINGS/);
  const root = src.slice(src.indexOf('.id("root")'));
  const rootChain = root.slice(0, root.indexOf(".on_size_change("));
  assert.match(rootChain, /\.key_context\(SCREEN_KEY_CONTEXT\)/);
  assert.match(rootChain, /\.on_action\(TAB_NEXT, \(_e, cx\) => this\.rootTab\(false, cx\)\)/);
  assert.match(rootChain, /\.on_action\(TAB_PREV, \(_e, cx\) => this\.rootTab\(true, cx\)\)/);
  assert.match(src, /tabKey\(\{\s*focused: this\.focus\.is_focused\(\)/);
});
