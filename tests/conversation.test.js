// Tests of the conversation panel (Issue #1): reading the secretary's
// terminal from model.conv, finding it among herdr-app's terminals() and
// panes(), the panel's states, the herdr-app commands planned for each
// press, and what the secretary's line draws. Runs under `node --test` with
// no herdr-app.
//
// The fixture is real output of makiba's screen model (--lang en) with the
// secretary waiting for input; the other cases are built from its conv.
// The terminals() and panes() entries follow herdr-app's herdr.d.ts as the
// person read it on the host: terminals() entries carry address and name
// (the address is "machine/id", a bare id on this computer); panes()
// entries carry pane and terminal (that address).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import { readAnswer } from "../makiba-screen/answer.js";
import { frameView } from "../makiba-screen/frame.js";
import {
  PANEL_COMMANDS,
  PANEL_CLOSED,
  readConversation,
  machineOf,
  findTerminal,
  findPane,
  panelStep,
  panelPlan,
  panelLine,
} from "../makiba-screen/conversation.js";

const here = dirname(fileURLToPath(import.meta.url));
const raw = readFileSync(join(here, "fixtures", "model-interface-2-org-fault.json"), "utf8");
const model = () => JSON.parse(raw).model;

const TERMINALS = [
  { address: "t1h9", name: "secretary", agent: "claude", state: "blocked" },
  { address: "t2aa", name: "r65-1", agent: "claude", state: "working" },
];
const HALF = { size: "half", made: true };
const WHOLE = { size: "whole", made: true };

test("the recorded conv names the secretary's terminal; missing words show by record name", () => {
  const conv = readConversation(model());
  assert.equal(conv.ok, true);
  assert.equal(conv.name, "secretary");
  assert.equal(conv.state, "waiting_input");
  assert.equal(conv.termState, "blocked");
  assert.deepEqual(conv.words, {
    open: "conv.open",
    close: "conv.close",
    half: "conv.size_half",
    whole: "conv.size_whole",
    inTerminal: "conv.in_terminal",
    where: "terminal secretary",
  });
});

test("words the model gives are used as given (synthetic, from the recorded conv)", () => {
  const m = model();
  Object.assign(m.conv.words, {
    open: "Open the conversation",
    close: "Close",
    size_half: "Half",
    size_whole: "Whole",
    in_terminal: "The conversation is in the terminal",
  });
  const conv = readConversation(m);
  assert.equal(conv.words.open, "Open the conversation");
  assert.equal(conv.words.half, "Half");
  assert.equal(conv.words.inTerminal, "The conversation is in the terminal");
});

test("no secretary has no terminal; an absent conv or unknown state is an error", () => {
  const m = model();
  Object.assign(m.conv, { state: "no_secretary", name: null, term_state: null });
  m.conv.words.where = null;
  const conv = readConversation(m);
  assert.equal(conv.ok, true);
  assert.equal(conv.name, null);
  assert.equal(conv.words.where, null);
  const bad = model();
  bad.conv.state = "blocked";
  assert.equal(readConversation(bad).ok, false);
  const gone = model();
  delete gone.conv;
  assert.equal(readConversation(gone).ok, false);
});

test("frameView carries the conversation", () => {
  const view = frameView(readAnswer({ code: 0, stdout: raw, stderr: "" }));
  assert.equal(view.conversation.ok, true);
  assert.equal(view.conversation.name, "secretary");
});

test("the machine is the prefix of an address", () => {
  assert.equal(machineOf("t1h9"), null);
  assert.equal(machineOf("wsl/t1h9"), "wsl");
});

test("only the one terminal of that name on that machine is found", () => {
  assert.deepEqual(findTerminal(TERMINALS, "secretary", null), { ok: true, found: true, address: "t1h9" });
  const remote = [{ address: "wsl/t9", name: "secretary" }, ...TERMINALS];
  assert.deepEqual(findTerminal(remote, "secretary", "wsl"), { ok: true, found: true, address: "wsl/t9" });
  assert.deepEqual(findTerminal(remote, "secretary", null), { ok: true, found: true, address: "t1h9" });
  // Another machine's terminal of the same name is never taken.
  assert.deepEqual(findTerminal(TERMINALS, "secretary", "wsl"), { ok: true, found: false });
  assert.deepEqual(findTerminal(TERMINALS, "nobody", null), { ok: true, found: false });
  assert.deepEqual(findTerminal(TERMINALS, null, null), { ok: true, found: false });
});

test("several matches, a non-list or a match without an address is refused", () => {
  const twice = [...TERMINALS, { address: "t3", name: "secretary" }];
  assert.equal(findTerminal(twice, "secretary", null).ok, false);
  assert.equal(findTerminal(undefined, "secretary", null).ok, false);
  assert.equal(findTerminal({}, "secretary", null).ok, false);
  assert.equal(findTerminal([{ name: "secretary" }], "secretary", null).ok, false);
  assert.equal(findTerminal([{ name: "secretary", address: "" }], "secretary", null).ok, false);
});

test("the secretary's pane is found by its terminal's address", () => {
  const panes = [
    { pane: "p1", terminal: "t2aa" },
    { pane: "p2", terminal: "t1h9" },
  ];
  assert.deepEqual(findPane(panes, "t1h9"), { ok: true, pane: "p2" });
  assert.deepEqual(findPane(panes, "t9"), { ok: true, pane: null });
  assert.equal(findPane([...panes, { pane: "p3", terminal: "t1h9" }], "t1h9").ok, false);
  assert.equal(findPane(null, "t1h9").ok, false);
});

test("only open leaves closed; nothing opens by itself", () => {
  assert.deepEqual(panelStep(PANEL_CLOSED, { type: "open", paneListed: false }), HALF);
  for (const event of [
    { type: "model" },
    { type: "gone" },
    { type: "close" },
    { type: "size", size: "half" },
    { type: "size", size: "whole" },
    { type: "key", key: "Escape" },
  ]) {
    assert.deepEqual(panelStep(PANEL_CLOSED, event), PANEL_CLOSED, JSON.stringify(event));
  }
});

test("open with a pane already listed only moves the input: the state stays closed", () => {
  assert.deepEqual(panelStep(PANEL_CLOSED, { type: "open", paneListed: true }), PANEL_CLOSED);
  assert.deepEqual(
    panelPlan({ before: PANEL_CLOSED, after: PANEL_CLOSED, event: { type: "open", paneListed: true }, address: "t1h9", pane: "p2" }),
    [{ name: "pane.focus", args: { pane: "p2" } }],
  );
});

test("open while open is ignored; Half and Whole change only an open panel; close and gone close", () => {
  assert.deepEqual(panelStep(WHOLE, { type: "open", paneListed: true }), WHOLE);
  assert.deepEqual(panelStep(HALF, { type: "size", size: "whole" }), WHOLE);
  assert.deepEqual(panelStep(WHOLE, { type: "size", size: "half" }), HALF);
  assert.deepEqual(panelStep(HALF, { type: "size", size: "sideways" }), HALF);
  assert.deepEqual(panelStep(HALF, { type: "model" }), HALF);
  assert.deepEqual(panelStep(WHOLE, { type: "key", key: "Escape" }), WHOLE);
  assert.deepEqual(panelStep(WHOLE, { type: "close" }), PANEL_CLOSED);
  assert.deepEqual(panelStep(HALF, { type: "gone" }), PANEL_CLOSED);
});

test("each press plans only herdr-app layout commands, never a kill, a close, a send or keys", () => {
  const plan = (before, event, pane) =>
    panelPlan({ before, after: panelStep(before, event), event, address: "t1h9", pane });
  const open = plan(PANEL_CLOSED, { type: "open", paneListed: false }, null);
  assert.deepEqual(open, [
    { name: "terminal.keep", args: { terminal: "t1h9", place: "down" } },
    { name: "pane.focus", args: { terminal: "t1h9" } },
  ]);
  assert.deepEqual(plan(HALF, { type: "size", size: "whole" }, "p2"), [{ name: "pane.zoom", args: { pane: "p2" } }]);
  assert.deepEqual(plan(WHOLE, { type: "size", size: "half" }, "p2"), [{ name: "pane.zoom", args: { pane: "p2" } }]);
  assert.deepEqual(plan(HALF, { type: "size", size: "half" }, "p2"), []);
  assert.deepEqual(plan(HALF, { type: "close" }, "p2"), [{ name: "terminal.park", args: { terminal: "t1h9" } }]);
  assert.deepEqual(plan(HALF, { type: "gone" }, null), []);
  assert.deepEqual(plan(WHOLE, { type: "open", paneListed: true }, "p2"), []);
  assert.deepEqual(plan(PANEL_CLOSED, { type: "close" }, "p2"), [], "a pane the panel did not make is never parked");
  assert.deepEqual(
    panelPlan({ before: PANEL_CLOSED, after: HALF, event: { type: "open", paneListed: false }, address: null, pane: null }),
    [],
    "no terminal, nothing run",
  );
  const all = [open, plan(HALF, { type: "size", size: "whole" }, "p2"), plan(HALF, { type: "close" }, "p2")].flat();
  for (const step of all) assert.ok(PANEL_COMMANDS.includes(step.name), step.name);
  assert.deepEqual([...PANEL_COMMANDS].sort(), ["pane.focus", "pane.zoom", "terminal.keep", "terminal.park"]);
  assert.ok(Object.isFrozen(PANEL_COMMANDS));
});

test("the line: Open when closed, Half/Whole/Close when open, the in-terminal words with no terminal", () => {
  const conversation = readConversation(model());
  const found = findTerminal(TERMINALS, "secretary", null);
  const closed = panelLine({ conversation, terminal: found, state: PANEL_CLOSED, available: true });
  assert.equal(closed.kind, "closed");
  assert.deepEqual(closed.controls, [{ id: "open", label: "conv.open", selected: false }]);
  const open = panelLine({ conversation, terminal: found, state: WHOLE, available: true });
  assert.equal(open.kind, "open");
  assert.deepEqual(open.controls, [
    { id: "half", label: "conv.size_half", selected: false },
    { id: "whole", label: "conv.size_whole", selected: true },
    { id: "close", label: "conv.close", selected: false },
  ]);
  for (const [terminal, available] of [
    [{ ok: true, found: false }, true],
    [{ ok: false, error: "several" }, true],
    [found, false],
  ]) {
    const line = panelLine({ conversation, terminal, state: PANEL_CLOSED, available });
    assert.equal(line.kind, "in_terminal");
    assert.deepEqual(line.controls, []);
    assert.equal(line.text, "conv.in_terminal · terminal secretary");
  }
  const m = model();
  Object.assign(m.conv, { state: "no_secretary", name: null, term_state: null });
  m.conv.words.where = null;
  const none = panelLine({ conversation: readConversation(m), terminal: { ok: true, found: false }, state: PANEL_CLOSED, available: true });
  assert.equal(none.text, "conv.in_terminal");
  assert.deepEqual(none.controls, []);
  const unreadable = panelLine({ conversation: { ok: false, error: "x" }, terminal: found, state: PANEL_CLOSED, available: true });
  assert.deepEqual(unreadable.controls, []);
});
