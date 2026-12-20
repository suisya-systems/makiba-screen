// Issue #70: the sidebar's Task history entry is a control; in the column
// layouts it shows in the centre the task ids the model names, and the
// person's press of one reads that task's history with the read verb
// `makiba screen history --task <id>`, once, through the same program,
// prefix and machine as `makiba screen model`. Every row is drawn in the
// answer's order with every field kept. history.js and sidebar.js decide it
// under node; main.js imports herdr-app's modules and cannot run here, so its
// wiring is read from its text (the tokens this change registers). The
// fixtures keep only the shape and words of a recorded answer, with a
// placeholder task, ids and times. Runs under `node --test` with no herdr-app.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import { RUN_TIMEOUT_MS } from "../makiba-screen/answer.js";
import { readViews } from "../makiba-screen/views.js";
import { layoutRegions } from "../makiba-screen/layout.js";
import { CENTRE_START, centreReduce, sidebarAction, selectRegions, viewEntries } from "../makiba-screen/sidebar.js";
import {
  HISTORY_START,
  HISTORY_WORDS,
  historyTasks,
  historyAction,
  planHistory,
  readHistory,
  historyReduce,
  createHistoryReader,
  historyView,
} from "../makiba-screen/history.js";

const here = dirname(fileURLToPath(import.meta.url));
const main = readFileSync(new URL("../makiba-screen/main.js", import.meta.url), "utf8");
const fixture = (lang) => readFileSync(join(here, "fixtures", `history-${lang}.json`), "utf8");
const T = { foreground: "fg", muted: "mu", blocked: "bl", accent: "ac" };
const ok = (stdout) => ({ code: 0, stdout, stderr: "" });
const HISTORY = { kind: "history" };

test("the verb's argument vector: screen history --task <id>, through the prefix and the machine", () => {
  const plan = planHistory({ program: "/opt/makiba", on: "wsl", prefix: [] }, "loom-7");
  assert.deepEqual(plan, { ok: true, run: { program: "/opt/makiba", args: ["screen", "history", "--task", "loom-7"], on: "wsl" } });
  const via = planHistory({ program: "/opt/makiba", on: null, prefix: ["wsl.exe", "-e"] }, "loom-7");
  assert.deepEqual(via.run, { program: "wsl.exe", args: ["-e", "/opt/makiba", "screen", "history", "--task", "loom-7"], on: null });
  for (const bad of ["-x", "a b", "R1", "", "loom-7;rm", null, 7, "a".repeat(65)]) {
    assert.equal(planHistory({ program: "/opt/makiba", on: null, prefix: [] }, bad).ok, false, String(bad));
  }
  assert.equal(planHistory({ program: "", on: null, prefix: [] }, "loom-7").ok, false, "an unset program");
});

test("the tasks offered: each task id of the model once, in first-seen order; null and bad ids skipped", () => {
  const model = {
    ranges: [
      { items: [{ task_id: "loom-1" }, { task_id: null }, { task_id: "loom-2" }], active: [{ task_id: "loom-2" }, { task_id: "loom-3" }] },
      { items: [{ task_id: "loom-4" }], active: [] },
    ],
    one_off: [{ task_id: "loom-5" }, { task_id: "-bad" }],
    pull_requests: [{ task_id: "loom-6" }, { task_id: "loom-1" }],
    answers: { entries: [{ task_id: "loom-7" }] },
    failures: { rows: [{ task_id: "loom-8" }] },
  };
  assert.deepEqual(historyTasks(model), ["loom-1", "loom-2", "loom-3", "loom-4", "loom-5", "loom-6", "loom-7", "loom-8"]);
  assert.deepEqual(historyTasks({}), []);
  assert.deepEqual(historyTasks(null), []);
  assert.deepEqual(historyAction("hist:loom-7"), { task: "loom-7" });
  for (const id of ["hist:", "hist:-x", "hist:A", "side-history", "ask:0", null]) assert.equal(historyAction(id), null, String(id));
});

for (const lang of ["en", "ja"]) {
  test(`${lang}: every row in the answer's order, its words, detail, kind and id; a kind with no words is quiet`, () => {
    const a = readHistory(ok(fixture(lang)), "loom-7");
    assert.equal(a.ok, true);
    const raw = JSON.parse(fixture(lang)).history;
    assert.equal(a.rows.length, raw.length);
    const state = historyReduce(historyReduce(HISTORY_START, { type: "press", task: "loom-7" }).state, { type: "done", seq: 1, answer: a }).state;
    const v = historyView(state, ["loom-7", "loom-9"], T);
    assert.equal(v.guide, null);
    assert.deepEqual(v.controls, [
      { id: "hist:loom-7", label: "loom-7", selected: true },
      { id: "hist:loom-9", label: "loom-9", selected: false },
    ]);
    assert.deepEqual(v.heading, { text: "loom-7", color: "fg" });
    assert.equal(v.lines.length, raw.length, "one line per row, nothing else");
    v.lines.forEach((l, i) => {
      const r = raw[i];
      const texts = l.left.map((p) => p.text);
      assert.equal(texts[0], r.occurred_at);
      assert.equal(texts[1], r.words);
      assert.equal(l.left[1].color, r.words === r.kind ? "mu" : "fg", `row ${i}: quiet only without words`);
      if (r.detail !== null) assert.equal(texts[2], `· ${r.detail}`);
      else assert.equal(texts.length, 2);
      assert.deepEqual(l.right, { text: `${r.kind} #${r.id}`, color: "mu" });
    });
  });
}

test("an empty history, a failed run and answers the screen cannot take", () => {
  const empty = readHistory(ok('{"interface": 3, "task": "loom-7", "history": []}'), "loom-7");
  const state = historyReduce(historyReduce(HISTORY_START, { type: "press", task: "loom-7" }).state, { type: "done", seq: 1, answer: empty }).state;
  assert.deepEqual(historyView(state, ["loom-7"], T).lines, [{ left: [{ text: HISTORY_WORDS.empty, color: "mu" }], right: null }]);
  assert.match(readHistory({ code: 2, stdout: "", stderr: "history names a task with --task" }, "loom-7").message, /^exit 2: history names a task/);
  assert.equal(readHistory(ok("not json"), "loom-7").ok, false);
  assert.match(readHistory(ok('{"interface": 4, "task": "loom-7", "history": []}'), "loom-7").message, /interface 4, this screen reads 3$/);
  assert.match(readHistory(ok('{"interface": 2, "task": "loom-7", "history": []}'), "loom-7").message, /interface 2, this screen reads 3$/);
  assert.match(readHistory(ok('{"interface": 3, "task": "loom-8", "history": []}'), "loom-7").message, /"loom-8", not loom-7/);
  assert.equal(readHistory(ok('{"interface": 3, "history": []}'), "loom-7").ok, false, "no task");
  assert.equal(readHistory(ok('{"interface": 3, "task": "loom-7", "history": {}}'), "loom-7").ok, false, "no list");
  const failed = historyReduce(historyReduce(HISTORY_START, { type: "press", task: "loom-7" }).state, {
    type: "done",
    seq: 1,
    answer: readHistory(ok("not json"), "loom-7"),
  }).state;
  assert.deepEqual(historyView(failed, ["loom-7"], T).lines, [
    { left: [{ text: `${HISTORY_WORDS.failed}the answer is not JSON`, color: "bl" }], right: null },
  ]);
});

test("a field missing or unreadable is a mark with its value; a key not drawn is a mark too", () => {
  const rows = [
    { id: 1, occurred_at: "t1", kind: "k", detail: null },
    { id: "x", occurred_at: 5, kind: "k", words: "w", detail: 3, extra: true },
    "row",
  ];
  const a = readHistory(ok(JSON.stringify({ interface: 3, task: "loom-7", history: rows, more: 1 })), "loom-7");
  assert.equal(a.ok, true);
  const state = { next: 2, task: "loom-7", phase: "read", seq: 1, rows: a.rows, marks: a.marks };
  const texts = historyView(state, [], T).lines.flatMap((l) => [...l.left, ...(l.right ? [l.right] : [])].map((p) => p.text));
  for (const want of [
    "not drawn: more = 1",
    "not in the answer: history[0].words",
    "not readable: history[1].occurred_at = 5",
    "not readable: history[1].detail = 3",
    "not readable: history[1].id = \"x\"",
    "not drawn: history[1].extra = true",
    "not readable: history[2] = \"row\"",
  ]) {
    assert.ok(texts.includes(want), want);
  }
});

test("the reads: one per press, none while the same task is read, a late end never lands", () => {
  let s = HISTORY_START;
  const step = (e) => {
    const out = historyReduce(s, e);
    s = out.state;
    return out.run;
  };
  const answer = (task) => readHistory(ok(JSON.stringify({ interface: 3, task, history: [] })), task);
  const first = step({ type: "press", task: "loom-7" });
  assert.deepEqual(first, { task: "loom-7", seq: 1 });
  assert.equal(step({ type: "press", task: "loom-7" }), null, "the same task while it is read");
  // Leave, come back and press it again: the first read's end is dropped.
  step({ type: "leave" });
  assert.equal(s.task, null);
  const second = step({ type: "press", task: "loom-7" });
  assert.notEqual(second.seq, first.seq);
  step({ type: "done", seq: first.seq, answer: { ok: false, message: "late" } });
  assert.equal(s.phase, "reading", "the late end of the first read is dropped");
  step({ type: "done", seq: second.seq, answer: answer("loom-7") });
  assert.equal(s.phase, "read");
  // Another task while one is read: the earlier end is dropped.
  const a = step({ type: "press", task: "loom-8" });
  const b = step({ type: "press", task: "loom-9" });
  step({ type: "done", seq: a.seq, answer: answer("loom-8") });
  assert.equal(s.phase, "reading");
  step({ type: "done", seq: b.seq, answer: answer("loom-9") });
  assert.equal(s.task, "loom-9");
  // A Refresh reads the shown task once more; the old end does not land again.
  const again = step({ type: "refresh" });
  assert.deepEqual(again, { task: "loom-9", seq: b.seq + 1 });
  assert.equal(step({ type: "refresh" }), null, "no second read while it is read");
  step({ type: "done", seq: b.seq, answer: { ok: false, message: "old" } });
  assert.equal(s.phase, "reading");
  // A settings change drops it; a late end after it does not land.
  const before = s.next;
  step({ type: "settings_changed" });
  assert.equal(s.task, null);
  step({ type: "done", seq: again.seq, answer: answer("loom-9") });
  assert.equal(s.task, null);
  assert.ok(s.next >= before, "the counter never goes down");
  assert.equal(step({ type: "refresh" }), null, "a Refresh with no task reads nothing");
  assert.equal(step({ type: "press", task: "-x" }), null, "not a task id");
});

test("the reader runs exec once with the vector, the machine and the timeout; a rejection is an error; a bad plan runs nothing", async () => {
  const calls = [];
  const exec = async (program, args, opts) => {
    calls.push({ program, args, opts });
    return ok(fixture("en"));
  };
  let settings = { program: "/opt/makiba", on: "wsl", prefix: [] };
  const reader = createHistoryReader({ exec, settings: () => settings });
  const got = await reader.read("loom-7");
  assert.equal(got.answer.ok, true);
  assert.deepEqual(calls, [{ program: "/opt/makiba", args: ["screen", "history", "--task", "loom-7"], opts: { timeout: RUN_TIMEOUT_MS, on: "wsl" } }]);
  settings = { program: "/opt/makiba", on: null, prefix: [] };
  await reader.read("loom-7");
  assert.deepEqual(calls[1].opts, { timeout: RUN_TIMEOUT_MS }, "no machine: no on");
  const rejecting = createHistoryReader({ exec: async () => { throw new Error("unreachable"); }, settings: () => settings });
  const r = await rejecting.read("loom-7");
  assert.equal(r.answer.ok, false);
  assert.match(r.answer.message, /unreachable/);
  const before = calls.length;
  assert.equal((await reader.read("-x")).answer.ok, false);
  settings = { program: "", on: null, prefix: [] };
  assert.equal((await reader.read("loom-7")).answer.ok, false);
  assert.equal(calls.length, before, "nothing run");
});

test("before a press: the guide line, or the line for no task", () => {
  assert.deepEqual(historyView(HISTORY_START, ["loom-7"], T).guide, { text: HISTORY_WORDS.pick, color: "mu" });
  assert.deepEqual(historyView(HISTORY_START, [], T).guide, { text: HISTORY_WORDS.noTask, color: "mu" });
  assert.deepEqual(historyView(HISTORY_START, [], T).lines, []);
});

test("the sidebar: Task history is the control side-history; it selects the history part, in the centre only", () => {
  assert.deepEqual(sidebarAction("side-history"), { kind: "history" });
  assert.deepEqual(centreReduce(CENTRE_START, { type: "history" }), HISTORY);
  assert.deepEqual(centreReduce(HISTORY, { type: "read" }), HISTORY, "a Refresh keeps it");
  assert.deepEqual(centreReduce(HISTORY, { type: "range" }), CENTRE_START);
  for (const mode of ["two", "three"]) {
    const r = selectRegions(layoutRegions(mode), HISTORY);
    assert.deepEqual(r.centre.slice(0, 2), ["answers", "history"], mode);
    assert.equal([...r.sidebar, ...r.foot, ...r.watch].includes("history"), false, mode);
  }
  const VIEWS = readFileSync(join(here, "fixtures", "model-10705f3-views-en.json"), "utf8");
  const views = readViews(JSON.parse(VIEWS).model);
  const at = (centre) => viewEntries(views, centre, T).find((r) => r.id === "side-history");
  assert.equal(at(HISTORY).kind, "control");
  assert.equal(at(HISTORY).left.text, "Task history");
  assert.equal(at(HISTORY).selected, true);
  assert.equal(at(CENTRE_START).selected, false);
  // The views' words cannot be read: the control stays, named by a mark.
  assert.equal(viewEntries({ ok: false, error: "x" }, HISTORY, T).find((r) => r.id === "side-history").selected, true);
});

test("main.js runs the history read through the reader and draws the history part", () => {
  for (const token of ["createHistoryReader(", "historyAction(", "historyReduce(", 'case "history"']) {
    assert.ok(main.includes(token), token);
  }
});
