// Tests of Issue #205: the conversation panel can open beside the screen,
// each taking half. The closed line has Open (below, the default) and Open
// beside; Open beside keeps the secretary's terminal right of the screen
// (terminal.keep {place: "right"}), runs no resize, and its line has only
// Close. herdr-app keeps a terminal by the focused pane, so a keep beside
// runs only while the screen's pane is focused. Runs under `node --test`
// with no herdr-app; main.js's wiring is read from its text.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import {
  PANEL_COMMANDS,
  PANEL_START,
  PANEL_CLOSED,
  PANEL_WORDS,
  OPEN_LOOKS,
  BESIDE_WORDS,
  panelReduce,
  commandWanted,
  panelLine,
  panelAim,
  screenKey,
  readConversation,
} from "../makiba-screen/conversation.js";
import { controlAction } from "../makiba-screen/cards.js";

const ADDRESS = "makiba/t1h9";
const TERMINALS = [{ name: "secretary", address: ADDRESS }];
const SCREEN = { pane: "s1", tab: "tab-a", terminal: null, mod: "makiba-screen" };
const OTHER = { pane: "s2", tab: "tab-a", terminal: "here/t5" };
const OWN = { pane: "p2", tab: "tab-m", terminal: ADDRESS };
const RIGHT = { pane: "p9", tab: "tab-a", terminal: ADDRESS };
const FOUND = { ok: true, found: true, address: ADDRESS };

const PARK = { name: "terminal.park", args: { terminal: ADDRESS } };
const KEEP_RIGHT = { name: "terminal.keep", args: { terminal: ADDRESS, place: "right" } };
const KEEP_DOWN = { name: "terminal.keep", args: { terminal: ADDRESS, place: "down" } };
const FOCUS = { name: "pane.focus", args: { pane: "p9" } };

// Plays main.js: every command is run at once and ends well.
function driver(panes) {
  const d = { state: PANEL_START, panes, focused: "s1", ran: [] };
  d.feed = (event) => {
    const got = panelReduce(d.state, event);
    d.state = got.state;
    for (const c of got.commands) {
      for (const step of c.steps) assert.ok(PANEL_COMMANDS.includes(step.name), step.name);
      if (commandWanted(d.state, c)) {
        d.ran.push(...c.steps);
        d.feed({ type: "command_done", id: c.id });
      } else {
        d.feed({ type: "command_skipped", id: c.id });
      }
    }
  };
  d.press = (id) =>
    d.feed({ type: "press", id, name: "secretary", on: "makiba", terminals: TERMINALS, panes: d.panes, screenHeight: 600, focusedPane: d.focused });
  d.tick = () => d.feed({ type: "tick", panes: d.panes, screenHeight: 600, focusedPane: d.focused });
  return d;
}

function model(lang) {
  const needs_you = lang === "ja" ? "あなたの番" : "Needs you";
  return { top: { words: { needs_you } }, conv: { state: "ordinary", name: "secretary", words: { open: "Open" } } };
}

test("the closed line: Open, then Open beside in the screen's own words (en and ja)", () => {
  assert.deepEqual({ ...BESIDE_WORDS }, { en: "Open beside", ja: "横に開く" });
  for (const lang of ["en", "ja"]) {
    const line = panelLine({ conversation: readConversation(model(lang)), terminal: FOUND, state: PANEL_CLOSED, available: true });
    assert.equal(line.kind, "closed");
    assert.deepEqual(line.controls, [
      { id: "open", label: "Open", selected: false },
      { id: "open_beside", label: BESIDE_WORDS[lang], selected: false },
    ]);
  }
  assert.deepEqual(controlAction("open_beside"), { kind: "panel", id: "open_beside" }, "a press reaches the panel");
});

test("Open beside with no own pane: keep right at once, then focus; no resize; the line is Close only", () => {
  const d = driver([SCREEN]);
  d.press("open_beside");
  assert.deepEqual(d.ran, [KEEP_RIGHT]);
  d.panes = [SCREEN, RIGHT];
  d.tick();
  assert.deepEqual(d.ran, [KEEP_RIGHT, FOCUS]);
  assert.deepEqual(d.state.panel, { size: "beside", made: true });
  for (let i = 0; i < 3; i += 1) d.tick();
  d.feed({ type: "screen_size", height: 900 });
  assert.ok(!d.ran.some((s) => s.name === "pane.resize"), "nothing is resized beside");
  const line = panelLine({ conversation: { ok: true, name: "secretary", words: PANEL_WORDS }, terminal: FOUND, state: d.state.panel, available: true });
  assert.deepEqual(line.controls.map((c) => c.id), ["close"]);
  for (const size of ["quarter", "half", "whole"]) {
    d.press(size);
    assert.deepEqual(d.state.panel, { size: "beside", made: true }, size);
  }
  assert.deepEqual(d.ran, [KEEP_RIGHT, FOCUS], "a size press beside runs nothing");
  d.press("close");
  assert.deepEqual(d.ran.at(-1), PARK);
  assert.deepEqual(d.state.panel, PANEL_CLOSED);
});

test("Open beside with an own pane elsewhere: park, then keep right once it is gone, then focus", () => {
  const d = driver([SCREEN, OWN]);
  d.press("open_beside");
  assert.deepEqual(d.ran, [PARK]);
  d.panes = [SCREEN];
  d.tick();
  assert.deepEqual(d.ran, [PARK, KEEP_RIGHT]);
  d.panes = [SCREEN, RIGHT];
  d.tick();
  assert.deepEqual(d.ran, [PARK, KEEP_RIGHT, FOCUS]);
  assert.equal(d.state.panel.size, "beside");
});

test("a keep beside does not run while another pane is focused: at the press, and at the tick until the screen is", () => {
  const d = driver([SCREEN, OTHER]);
  d.focused = "s2";
  d.press("open_beside");
  assert.deepEqual(d.ran, [], "nothing at the press");
  assert.equal(d.state.error, "the screen is not focused");
  assert.equal(d.state.errorWord, "open_failed");
  assert.deepEqual(d.state.panel, PANEL_CLOSED);

  const e = driver([SCREEN, OTHER, OWN]);
  e.press("open_beside");
  assert.deepEqual(e.ran, [PARK]);
  e.panes = [SCREEN, OTHER];
  e.focused = "s2";
  e.tick();
  e.tick();
  assert.deepEqual(e.ran, [PARK], "no keep while another pane is focused");
  e.focused = "s1";
  e.tick();
  assert.deepEqual(e.ran, [PARK, KEEP_RIGHT], "kept once the screen is focused");

  const f = driver([SCREEN, OTHER, OWN]);
  f.press("open_beside");
  f.panes = [SCREEN, OTHER];
  f.focused = null;
  for (let i = 0; i <= OPEN_LOOKS; i += 1) f.tick();
  assert.deepEqual(f.ran, [PARK]);
  assert.match(f.state.error, /^the screen was not focused after \d+ looks$/);
  assert.equal(f.state.busy, false);
  assert.deepEqual(f.state.panel, PANEL_CLOSED);
});

test("a refresh with the beside pane gone closes the panel, with nothing run", () => {
  const d = driver([SCREEN]);
  d.press("open_beside");
  d.panes = [SCREEN, RIGHT];
  d.tick();
  d.panes = [SCREEN];
  d.feed({ type: "refresh_ok", panes: d.panes });
  assert.deepEqual(d.state.panel, PANEL_CLOSED);
  assert.deepEqual(d.ran, [KEEP_RIGHT, FOCUS]);
});

test("keys: Right then Enter presses Open beside; the cursor goes to Close; Open below still ends at Quarter", () => {
  const d = driver([SCREEN]);
  const conversation = { ok: true, name: "secretary", words: PANEL_WORDS };
  const controls = () => panelLine({ conversation, terminal: FOUND, state: d.state.panel, available: true }).controls;
  let got = screenKey({ focused: true, controls: controls(), cursor: 0, key: "right" });
  assert.equal(got.cursor, 1);
  got = screenKey({ focused: true, controls: controls(), cursor: got.cursor, key: "enter" });
  assert.equal(got.press, "open_beside");
  d.press(got.press);
  d.panes = [SCREEN, RIGHT];
  d.tick();
  assert.deepEqual(panelAim("closed", "beside", { id: "open_beside", inList: false, at: 0 }), { id: "close", inList: false, at: 0 });
  assert.deepEqual(panelAim("beside", "closed", { id: "close", inList: false, at: 0 }), { id: "open", inList: false, at: 0 });
  got = screenKey({ focused: true, controls: controls(), cursor: 0, key: "enter" });
  assert.equal(got.press, "close");
  d.press("close");
  assert.deepEqual(d.state.panel, PANEL_CLOSED);

  const b = driver([SCREEN]);
  b.press("open");
  assert.deepEqual(b.ran, [KEEP_DOWN], "Open stays below");
  b.panes = [SCREEN, RIGHT];
  b.tick();
  b.tick();
  assert.equal(b.state.panel.size, "quarter");
});

test("main.js: presses and ticks carry the focused pane, and runPanel checks it again before a keep beside", () => {
  const src = readFileSync(new URL("../makiba-screen/main.js", import.meta.url), "utf8");
  assert.match(src, /type: "tick", panes: listPanes\(\), screenHeight: this\.screenHeight, focusedPane: focusedPane\(\)/);
  assert.match(src, /screenHeight: this\.screenHeight,\s*focusedPane: focusedPane\(\),/);
  const runPanel = src.slice(src.indexOf("async function runPanel("), src.indexOf("function appZoom("));
  assert.match(runPanel, /place === "right" && !besideFocused\(focusedPane\(\), listPanes\(\)\)/);
  assert.ok(runPanel.indexOf("besideFocused") < runPanel.indexOf("await run("), "checked before run");
});
