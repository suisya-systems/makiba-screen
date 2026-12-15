// Issue #244 with several copies of the screen listed: a card's open finds
// the screen's tab by the focused screen pane, and with no tab it can tell
// it leaves the secretary's pane where it is: never parked and kept below.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { PANEL_COMMANDS, PANEL_START, panelReduce, commandWanted } from "../makiba-screen/conversation.js";

const ADDRESS = "makiba/t1h9";
const TERMINALS = [{ name: "secretary", address: ADDRESS }];
const SCREEN = { pane: "s1", tab: "tab-a", terminal: null, mod: "makiba-screen" };
const SCREEN2 = { pane: "s7", tab: "tab-z", terminal: null, mod: "makiba-screen" };
const SIDE = { pane: "p9", tab: "tab-a", terminal: ADDRESS };
const OWN = { pane: "p2", tab: "tab-m", terminal: ADDRESS };

function run(panes, focusedPane, later) {
  let state = PANEL_START;
  const ran = [];
  const feed = (event) => {
    const got = panelReduce(state, event);
    state = got.state;
    for (const c of got.commands) {
      for (const step of c.steps) assert.ok(PANEL_COMMANDS.includes(step.name), step.name);
      if (commandWanted(state, c)) {
        ran.push(...c.steps);
        feed({ type: "command_done", id: c.id });
      } else feed({ type: "command_skipped", id: c.id });
    }
  };
  feed({ type: "press", id: "card_open", name: "secretary", on: "makiba", terminals: TERMINALS, panes, screenHeight: 600, focusedPane });
  for (let i = 0; i < 4; i += 1) feed({ type: "tick", panes: later, screenHeight: 600, focusedPane });
  return { ran, state };
}

test("two screens, this one focused: the side view in its tab is only focused", () => {
  const got = run([SCREEN, SCREEN2, SIDE], "s1", [SCREEN, SCREEN2, SIDE]);
  assert.deepEqual(got.ran, [{ name: "pane.focus", args: { pane: "p9" } }]);
});

test("two screens, the second focused: the secretary's pane in its tab is only focused", () => {
  const pane = { pane: "p8", tab: "tab-z", terminal: ADDRESS };
  const got = run([SCREEN, SCREEN2, pane], "s7", [SCREEN, SCREEN2, pane]);
  assert.deepEqual(got.ran, [{ name: "pane.focus", args: { pane: "p8" } }]);
});

test("two screens, none focused: the secretary's pane is left alone", () => {
  for (const pane of [SIDE, OWN]) {
    const got = run([SCREEN, SCREEN2, pane], null, [SCREEN, SCREEN2]);
    assert.deepEqual(got.ran, [], pane.pane);
    assert.equal(got.state.busy, false);
  }
});

test("main.js: a card's open reads the pane focused at the Send press, not at the send's end", () => {
  const src = readFileSync(new URL("../makiba-screen/main.js", import.meta.url), "utf8");
  const pressed = src.slice(src.indexOf("  sendPressed(message, cx) {"));
  const body = pressed.slice(0, pressed.indexOf("\n  }\n"));
  assert.ok(body.indexOf("const at = focusedPane();") >= 0, "the focus is read at the press");
  assert.ok(body.indexOf("const at = focusedPane();") < body.indexOf("cx.spawn("), "before the send runs");
  assert.match(body, /this\.sendFocus = at;\s*try \{\s*this\.talkSent\(wrote, cx\);\s*\} finally \{\s*this\.sendFocus = undefined;/);
  const panel = src.slice(src.indexOf("  pressPanel(id, cx) {"));
  assert.match(panel.slice(0, panel.indexOf("\n  }\n")), /id === "card_open" && this\.sendFocus !== undefined \? \{ focusedPane: this\.sendFocus \} : \{\}/);
});

test("two screens, this one focused: a pane in another tab is moved below as Open does", () => {
  const got = run([SCREEN, SCREEN2, OWN], "s1", [SCREEN, SCREEN2]);
  assert.deepEqual(got.ran.map((s) => s.name), ["terminal.park", "terminal.keep"]);
  assert.equal(got.ran[1].args.place, "down");
});
