// Tests of Issue #244: a card's "Discuss it first" (and "Ask to change it")
// opens the conversation after its send with the press "card_open", which
// keeps the placement the person chose. A secretary's pane already in the
// screen's tab (beside it, or below it), which the panel does not hold, is
// only focused: never parked and kept below again. With no such pane, or an
// open panel, it is Open as before. Runs under `node --test` with no
// herdr-app; main.js's wiring is read from its text.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { PANEL_COMMANDS, PANEL_START, PANEL_CLOSED, panelReduce, commandWanted } from "../makiba-screen/conversation.js";

const ADDRESS = "makiba/t1h9";
const TERMINALS = [{ name: "secretary", address: ADDRESS }];
const SCREEN = { pane: "s1", tab: "tab-a", terminal: null, mod: "makiba-screen" };
// The secretary's pane in the screen's tab (the person's side view), and in a tab of its own.
const BESIDE_PANE = { pane: "p9", tab: "tab-a", terminal: ADDRESS };
const OWN = { pane: "p2", tab: "tab-m", terminal: ADDRESS };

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

test("a side view the panel does not hold: a card's open only focuses it, and runs no park, keep or resize", () => {
  const d = driver([SCREEN, BESIDE_PANE]);
  d.press("card_open");
  for (let i = 0; i < 4; i += 1) d.tick();
  assert.deepEqual(d.ran, [FOCUS], "the side view stays where it is; the conversation goes on there");
  assert.equal(d.state.error, null);
  assert.equal(d.state.busy, false);
});

test("the side view the screen opened (Open beside): a card's open leaves it beside, running nothing", () => {
  const d = driver([SCREEN]);
  d.press("open_beside");
  d.panes = [SCREEN, BESIDE_PANE];
  d.tick();
  assert.deepEqual(d.ran, [KEEP_RIGHT, FOCUS]);
  d.press("card_open");
  for (let i = 0; i < 4; i += 1) d.tick();
  assert.deepEqual(d.ran, [KEEP_RIGHT, FOCUS], "nothing more runs");
  assert.deepEqual(d.state.panel, { size: "beside", made: true });
});

test("not open, or open below: a card's open does what Open did before", () => {
  // No pane: keep below, then the quarter, as Open.
  const a = driver([SCREEN]);
  a.press("card_open");
  assert.deepEqual(a.ran, [KEEP_DOWN]);
  a.panes = [SCREEN, BESIDE_PANE];
  a.tick();
  a.tick();
  assert.equal(a.state.panel.size, "quarter");
  // Open below already: nothing runs, the size stays.
  a.press("card_open");
  assert.equal(a.state.panel.size, "quarter");
  assert.equal(a.ran.filter((s) => s.name === "terminal.keep" || s.name === "terminal.park").length, 1);
  // The secretary's own pane in another tab: parked, then kept below, as Open.
  const b = driver([SCREEN, OWN]);
  b.press("card_open");
  assert.deepEqual(b.ran, [PARK]);
  b.panes = [SCREEN];
  b.tick();
  assert.deepEqual(b.ran, [PARK, KEEP_DOWN]);
});

test("the panel line's own Open is unchanged: it still moves a pane it does not hold below", () => {
  const d = driver([SCREEN, BESIDE_PANE]);
  d.press("open");
  assert.deepEqual(d.ran, [PARK]);
  assert.deepEqual(d.state.panel, PANEL_CLOSED);
});

test("main.js: a card's send opens the conversation with the card's open", () => {
  const src = readFileSync(new URL("../makiba-screen/main.js", import.meta.url), "utf8");
  const sent = src.slice(src.indexOf("  talkSent(action, cx) {"));
  const body = sent.slice(0, sent.indexOf("\n  }\n"));
  assert.match(body, /this\.pressPanel\("card_open", cx\)/);
  assert.doesNotMatch(src, /this\.pressPanel\("open", cx\)/, "no card opens with the line's Open");
});
