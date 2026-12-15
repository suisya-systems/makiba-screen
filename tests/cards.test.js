// Tests of the answer cards, the range rows, the lines to type and the
// Sent and Discussing memories (Issue #6), over a recorded answer of
// `makiba screen model` at interface 2 with an escalated entry and ranges
// (tests/fixtures/model-interface-2-answers-ranges.json, scrubbed: values
// only). Runs under `node --test` with no herdr-app.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { readAnswer } from "../makiba-screen/answer.js";
import { frameView } from "../makiba-screen/frame.js";
import { PANEL_START, panelReduce, panelHeld } from "../makiba-screen/conversation.js";
import {
  DRAWN_PARTS,
  CARD_WORDS,
  readAnswers,
  readRanges,
  askLookLine,
  readyAskLine,
  bandAsks,
  readConvState,
  cardsView,
  sentStart,
  sentAfterRead,
  secretaryText,
  discussingAfter,
  markDiscussing,
  controlAction,
} from "../makiba-screen/cards.js";

const here = dirname(fileURLToPath(import.meta.url));
const fixture = (name) => readFileSync(join(here, "fixtures", name), "utf8");
const RECORDED = fixture("model-interface-2-answers-ranges.json");
const ORG_FAULT = fixture("model-interface-2-org-fault.json");
const modelOf = (raw) => {
  const a = readAnswer({ code: 0, stdout: raw, stderr: "" });
  assert.equal(a.ok, true);
  return a.model;
};
const fresh = () => modelOf(RECORDED);

test("the recorded answer is read: one escalated entry as a card", () => {
  const got = readAnswers(fresh());
  assert.equal(got.ok, true);
  assert.equal(got.withSecretary, 1);
  assert.equal(got.cards.length, 1);
  const [card] = got.cards;
  assert.equal(card.id, 307);
  assert.equal(card.taskId, "r68-12");
  assert.equal(typeof card.heading, "string");
  assert.ok(card.heading.length > 0);
  assert.equal(typeof card.question, "string");
  assert.ok(card.question.length > 0);
});

test("an answers part that cannot be read is an error, never no answers", () => {
  const cases = [
    (m) => delete m.answers,
    (m) => (m.answers = []),
    (m) => (m.answers.entries = {}),
    (m) => (m.answers.entries[0].id = "307"),
    (m) => delete m.answers.entries[0].question,
    (m) => m.answers.entries.push({ ...m.answers.entries[0] }),
  ];
  for (const [i, change] of cases.entries()) {
    const m = fresh();
    change(m);
    const got = readAnswers(m);
    assert.equal(got.ok, false, `case ${i + 1}`);
    assert.equal(typeof got.error, "string");
  }
});

test("each range is one row: heading, state words and budget words", () => {
  const got = readRanges(fresh());
  assert.equal(got.ok, true);
  assert.deepEqual(got.rows.map((r) => r.id), [65, 66, 67, 68]);
  const r68 = got.rows.find((r) => r.id === 68);
  assert.equal(r68.text, "Approved work #68 · in progress · 3 of 6 tasks started");
  assert.equal(r68.change, true, "a range in progress offers Ask to change it");
});

test("a ranges part that cannot be read is an error", () => {
  const cases = [
    (m) => delete m.ranges,
    (m) => (m.ranges = {}),
    (m) => (m.ranges[0].id = "65"),
    (m) => m.ranges.push({ ...m.ranges[0] }),
  ];
  for (const [i, change] of cases.entries()) {
    const m = fresh();
    change(m);
    assert.equal(readRanges(m).ok, false, `case ${i + 1}`);
  }
});

test("a range without status_words is drawn with a mark, not refused (#59)", () => {
  const m = fresh();
  delete m.ranges[0].status_words;
  const got = readRanges(m);
  assert.equal(got.ok, true);
  assert.ok(got.rows[0].text.includes("not in the model: status_words"), got.rows[0].text);
  assert.equal(got.rows.length, m.ranges.length);
});

test("Ask to start: the fixed line names OWNER/NAME#N and nothing else", () => {
  const m = fresh();
  const row = m.ready.rows[0];
  assert.equal(readyAskLine(row), "makiba send secretary 'Please take up example-org/loom#1167.'");
  for (const repo of ["example-org/lo'om", "example org/loom", "example-org/$(id)", "example-org", "a/b/c", ""]) {
    assert.equal(readyAskLine({ ...row, repo }), null, repo);
  }
  for (const issue of [0, -1, "1167", 1.5, null]) {
    assert.equal(readyAskLine({ ...row, issue }), null, String(issue));
  }
  assert.equal(readyAskLine({ ...row, lines: [] }), null, "a row that offers no line gets none");
  // The title never reaches the line.
  assert.equal(readyAskLine({ ...row, title: "x'; rm -rf ~; '" }), "makiba send secretary 'Please take up example-org/loom#1167.'");
});

test("Ask the secretary to look: a task id only, never the model's text", () => {
  const band = modelOf(ORG_FAULT).band;
  const row = band.shown[0];
  assert.equal(row.task_id, null);
  assert.equal(askLookLine(row), null, "a fault kind is neither a task id nor OWNER/NAME#N");
  assert.deepEqual(bandAsks(modelOf(ORG_FAULT)), [null]);
  assert.equal(askLookLine({ ...row, task_id: "r68-12" }), "makiba send secretary 'Please look at r68-12.'");
  for (const task_id of ["r68'12", "r68 12", "R68-12", "r68-12;id", "$(id)", ""]) {
    assert.equal(askLookLine({ ...row, task_id }), null, task_id);
  }
  assert.equal(askLookLine({ ...row, task_id: "r68-12", controls: [] }), null, "no act.ask_look control, no line");
  // The model's own line is not copied.
  const odd = { ...row, task_id: "r68-12", controls: [{ ...row.controls[0], line: "rm -rf ~" }] };
  assert.equal(askLookLine(odd), "makiba send secretary 'Please look at r68-12.'");
});

test("Sent: sent only until a read shows working, then sent, then the ordinary line", () => {
  const m = fresh();
  const conv = readConvState(m);
  assert.deepEqual(conv, { name: "secretary", termState: "done", since: m.conv.since });
  const line = frameView(readAnswer({ code: 0, stdout: RECORDED, stderr: "" })).secretary;
  assert.equal(line.ok, true);

  let sent = sentStart(conv);
  assert.equal(sent.stage, "sent_only");
  assert.equal(secretaryText(line, sent), `Secretary: ${CARD_WORDS.sentOnly} · terminal secretary · 1 questions with the secretary`);

  sent = sentAfterRead(sent, conv);
  assert.equal(sent.stage, "sent_only", "the same read again changes nothing");
  sent = sentAfterRead(sent, null);
  assert.equal(sent.stage, "sent_only", "an unreadable conversation changes nothing");

  const working = { ...conv, termState: "working", since: "2026-12-01T11:30:00.000Z" };
  sent = sentAfterRead(sent, working);
  assert.equal(sent.stage, "sent");
  assert.equal(secretaryText(line, sent), `Secretary: ${CARD_WORDS.sent} · terminal secretary · 1 questions with the secretary`);
  sent = sentAfterRead(sent, working);
  assert.equal(sent.stage, "sent", "still working");

  sent = sentAfterRead(sent, { ...conv, termState: "done", since: "2026-12-01T11:35:00.000Z" });
  assert.equal(sent, null, "done after the send: the ordinary line");
  assert.equal(secretaryText(line, sent), line.text);
});

test("Discussing: marked only when the panel is held, kept while the entry is listed", () => {
  assert.deepEqual(markDiscussing([], 307, false), [], "no panel opened: no mark");
  assert.deepEqual(markDiscussing([], 307, true), [307]);
  assert.deepEqual(markDiscussing([307], 307, true), [307]);
  assert.deepEqual(discussingAfter([307], { entryIds: [307, 310], panelHeld: true }), [307]);
  assert.deepEqual(discussingAfter([307], { entryIds: [310], panelHeld: true }), [], "no longer escalated");
  assert.deepEqual(discussingAfter([307], { entryIds: [307], panelHeld: false }), [], "the panel is closed");
});

const ADDRESS = "makiba/t1h9";
const TERMINALS = [{ name: "secretary", address: ADDRESS }];
const SCREEN = { pane: "s1", tab: "tab-a", terminal: null, mod: "makiba-screen" };
const BELOW = { pane: "p9", tab: "tab-a", terminal: ADDRESS };
const openPress = { type: "press", id: "open", name: "secretary", on: "makiba", terminals: TERMINALS, panes: [SCREEN], screenHeight: 600 };

test("Discuss it first and Ask to change it open the panel at a quarter through its open event", () => {
  assert.equal(panelHeld(PANEL_START), false);
  let got = panelReduce(PANEL_START, openPress);
  assert.equal(got.commands.length, 1);
  assert.deepEqual(got.commands[0].steps, [{ name: "terminal.keep", args: { terminal: ADDRESS, place: "down" } }]);
  assert.equal(panelHeld(got.state), true, "an open under way holds the panel");
  got = panelReduce(got.state, { type: "command_done", id: got.commands[0].id });
  assert.equal(panelHeld(got.state), true, "waiting for the pane");
  got = panelReduce(got.state, { type: "tick", panes: [SCREEN, BELOW], screenHeight: 300 });
  assert.equal(got.state.panel.size, "half");
  assert.equal(panelHeld(got.state), true);
  got = panelReduce(got.state, { type: "command_done", id: got.commands[0].id });
  // One tick later the open sizes the panel to a quarter (Issue #120).
  got = panelReduce(got.state, { type: "tick", panes: [SCREEN, BELOW], screenHeight: 300 });
  assert.equal(panelHeld(got.state), true);
  got = panelReduce(got.state, { type: "command_done", id: got.commands[0].id });
  assert.equal(got.state.panel.size, "quarter");
  const again = panelReduce(got.state, { ...openPress, panes: [SCREEN, BELOW] });
  assert.equal(again.commands.length, 0, "an open panel is not opened again");
  assert.equal(again.state.panel.size, "quarter");
  const closing = panelReduce(got.state, { type: "press", id: "close", panes: [SCREEN, BELOW] });
  const closed = panelReduce(closing.state, { type: "command_done", id: closing.commands[0].id });
  assert.equal(closed.state.panel.size, "closed");
  assert.equal(panelHeld(closed.state), false);
  const refused = panelReduce(PANEL_START, { ...openPress, terminals: [] });
  assert.equal(panelHeld(refused.state), false, "no secretary's terminal: nothing opens, no mark");
});

test("each drawn control's id says what it does", () => {
  for (const id of ["open", "half", "whole", "close"]) assert.deepEqual(controlAction(id), { kind: "panel", id });
  assert.deepEqual(controlAction("discuss:307"), { kind: "discuss", n: 307 });
  assert.deepEqual(controlAction("change:68"), { kind: "change", n: 68 });
  assert.deepEqual(controlAction("ask:0"), { kind: "ask", n: 0 });
  for (const id of ["", "discuss", "discuss:", "discuss:-1", "discuss:07", "discuss:1x", "run:1", "ask:0:1", null, 3]) {
    assert.equal(controlAction(id), null, String(id));
  }
});

test("cardsView reads the parts this module draws", () => {
  assert.deepEqual([...DRAWN_PARTS], ["answers", "ranges"]);
  const v = cardsView(fresh());
  assert.equal(v.answers.ok, true);
  assert.equal(v.ranges.ok, true);
  assert.deepEqual(v.asks, []);
  assert.equal(v.conv.name, "secretary");
});

test("main.js draws the cards and rows and routes every press through controlAction", () => {
  const src = readFileSync(new URL("../makiba-screen/main.js", import.meta.url), "utf8");
  assert.match(src, /from "\.\/cards\.js"/);
  assert.match(src, /s\.cards = parts\.cards/, "the cards are read through shownParts (#69)");
  assert.match(src, /if \(got\.press !== null\) this\.pressControl\(got\.press, cx\)/, "keys press any drawn control");
  assert.match(src, /controlAction\(id\)/);
  assert.match(src, /questionBoxed\(/, "a long question scrolls in its box (#74)");
  assert.match(src, /this\.pressPanel\("card_open", cx\)/, "discuss and change use the card's open event");
  assert.match(src, /markDiscussing\(this\.discussing, action\.n, panelHeld\(this\.panelState\)\)/);
  assert.match(src, /sentAfterRead\(this\.sent, cards\.conv\)/);
  const changed = src.slice(src.indexOf("settingsChanged(cx) {"));
  const body = changed.slice(0, changed.indexOf("\n  }\n"));
  for (const memory of ['sendReduce(this.sendState, { type: "settings_changed" })', "this.sent = null", "this.discussing = []"]) {
    assert.ok(body.includes(memory), `a settings change clears ${memory}`);
  }
  assert.ok(!/\bexec\(/.test(src), "main.js runs no program itself (sends go through send.js's sender)");
});
