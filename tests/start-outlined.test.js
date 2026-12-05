// Issue #86: "Ask to start" (start:) is drawn as an outlined button, while
// the other controls that send (#17) stay solid and every other control
// stays plain. Only the look changes: what a press sends and its keys are
// ready.js's and send.js's, untouched (tests/ready.test.js).
// The pure look (look.js controlLook, buttonPaint) is checked under node;
// main.js's control() is then run through button() with the stand-in of
// herdr-app's modules (tests/render-stand-in/), which records every string
// handed to an element, so the colours that reach the drawn button are read.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { controlLook, buttonPaint, screenTheme, SCREEN_LIGHT, SCREEN_DARK } from "../makiba-screen/look.js";

register("./render-stand-in/loader.mjs", import.meta.url);
const host = await import("./render-stand-in/host.mjs");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");

const HOST_LIGHT = { background: "#fafaf9", foreground: "#1c1917", border: "#e7e5e4", muted: "#78716c" };
const HOST_DARK = { background: "#1e2230", foreground: "#e5e7eb", border: "#374151", muted: "#9ca3af" };
const THEMES = [
  ["light", HOST_LIGHT, SCREEN_LIGHT],
  ["dark", HOST_DARK, SCREEN_DARK],
];

test("controlLook: start: is outlined, the other sending controls solid, the rest plain", () => {
  assert.equal(controlLook("start:0"), "outlined");
  assert.equal(controlLook("start:94"), "outlined");
  for (const id of ["ask:0", "fail:1", "discuss:t1", "change:r1"]) assert.equal(controlLook(id), "solid", id);
  for (const id of ["pick:r1", "side-range:r1", "ranges-more", "refresh", "restart", "start", null, undefined]) {
    assert.equal(controlLook(id), null, String(id));
  }
});

test("buttonPaint: outlined is an ink border on the card's ground; solid and plain keep #65's colours", () => {
  for (const [name, hostTheme, own] of THEMES) {
    const t = screenTheme(hostTheme);
    assert.deepEqual(buttonPaint(t, "outlined", false, false), { px: 12, border: 1, borderColor: own.solid, bg: own.background, text: t.foreground, hover: "bg" }, name);
    assert.deepEqual(buttonPaint(t, "outlined", false, true), { px: 12, border: 2, borderColor: own.accent, bg: own.background, text: t.foreground, hover: "bg" }, name);
    assert.deepEqual(buttonPaint(t, "solid", false, false), { px: 12, border: 1, borderColor: own.solid, bg: own.solid, text: own.solid_foreground, hover: "opacity" }, name);
    assert.equal(buttonPaint(t, "solid", false, true).borderColor, own.accent_ground, name);
    assert.deepEqual(buttonPaint(t, null, false, false), { px: 8, border: 1, borderColor: own.border, bg: own.background, text: t.foreground, hover: "bg" }, name);
    assert.equal(buttonPaint(t, null, true, false).bg, own.selected, name);
    assert.equal(buttonPaint(t, null, false, true).borderColor, t.foreground, name);
  }
  // A theme without solid colours draws both looks plain.
  const bare = { background: "#ffffff", foreground: "#000000", border: "#cccccc", accent: "#00ff00" };
  assert.equal(buttonPaint(bare, "outlined").px, 8);
  assert.equal(buttonPaint(bare, "solid").bg, "#ffffff");
});

// A screen after init, with or without the keyboard on it.
function screenIn(hostTheme, focused) {
  host.setTheme(hostTheme);
  globalThis.localStorage = { getItem: () => null, setItem() {} };
  const cx = {
    notify() {},
    focus_handle: () => ({ is_focused: () => focused, focus() {} }),
    timer: { every() {} },
    bind_keys() {},
    spawn() {},
  };
  const screen = new MakibaScreen();
  screen.init({}, cx);
  return screen;
}

// The strings handed to the elements of one control drawn by main.js's
// control(): its id, its border colour, its ground, its text colour, its label.
function drawn(hostTheme, id, label, focused = false) {
  const screen = screenIn(hostTheme, focused);
  screen.lineControls = [];
  screen.keyCursor = 0;
  host.counts.texts.length = 0;
  screen.control(id, label, false);
  return host.counts.texts.slice();
}

test("main.js draws Ask to start outlined and Ask the secretary to look solid, in both themes", () => {
  for (const [name, hostTheme, own] of THEMES) {
    const start = drawn(hostTheme, "start:0", "Ask to start");
    assert.deepEqual(start, ["control-start:0", own.solid, own.background, hostTheme.foreground, "Ask to start"], name);
    const ask = drawn(hostTheme, "ask:0", "Ask the secretary to look");
    assert.deepEqual(ask, ["control-ask:0", own.solid, own.solid, own.solid_foreground, "Ask the secretary to look"], name);
    const plain = drawn(hostTheme, "ranges-more", "More");
    assert.deepEqual(plain, ["control-ranges-more", own.border, own.background, hostTheme.foreground, "More"], name);
  }
});

test("main.js draws the keyboard cursor on Ask to start in the accent colour", () => {
  for (const [name, hostTheme, own] of THEMES) {
    const start = drawn(hostTheme, "start:0", "Ask to start", true);
    assert.deepEqual(start, ["control-start:0", own.accent, own.background, hostTheme.foreground, "Ask to start"], name);
    const ask = drawn(hostTheme, "ask:0", "Ask the secretary to look", true);
    assert.equal(ask[1], own.accent_ground, name);
  }
});
