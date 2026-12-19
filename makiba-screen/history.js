// The Task history view (Issue #70): the answer of the read verb
// `makiba screen history --task <id>` for a task the person picks.
//
// Plain JavaScript with no herdr-app import, so it runs under node (see
// tests/history.test.js). In the column layouts the sidebar's Task history
// entry selects this view (sidebar.js); the centre then lists the task ids
// the shown model names, one control each (historyTasks), and a press reads
// that task's history once (historyReduce gives the run, createHistoryReader
// runs it). The verb is a read verb: it changes nothing and sends nothing.
// It runs only on the person's press of a task, and once more on Refresh
// while a task is shown; never on render, the timer, focus or a selection.
// The task id goes into the argument vector only after cards.js isTaskId
// (the check the four sends use), so it never starts with "-"; no shell line
// is built.
//
// Every row of the answer is drawn in the answer's order, every field kept:
// a field that is missing or cannot be read is a mark with its value, and a
// key the screen does not draw is a mark too. The words are makiba's; the
// screen's own words are the guide lines below and the marks.

import { planVerb, describeRun, readRejection, ACCEPTED_INTERFACES, INTERFACE_WORDS, RUN_TIMEOUT_MS } from "./answer.js";
import { isTaskId } from "./cards.js";

/** The verb's arguments before the task id, after the makiba program. */
export const HISTORY_ARGS = Object.freeze(["screen", "history", "--task"]);

/** The screen's own words of this view (the owner's, #70's design). */
export const HISTORY_WORDS = Object.freeze({
  pick: "Pick a task to see its history.",
  noTask: "No task in the model to pick.",
  loading: "Loading…",
  empty: "No events for this task.",
  failed: "Could not read makiba screen history: ",
});

// The keys of a row the view draws, in the order they are read.
const ROW_KEYS = Object.freeze(["id", "occurred_at", "kind", "words", "detail"]);
const TOP_KEYS = Object.freeze(["interface", "task", "history"]);

const STDERR_CAP = 400;

/** The view's state before any press: no task, no read. `next` only grows. */
export const HISTORY_START = Object.freeze({ next: 1, task: null, phase: null });

function has(o, k) {
  return o !== null && typeof o === "object" && Object.prototype.hasOwnProperty.call(o, k);
}

function isPlainObject(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

function isCount(v) {
  return Number.isInteger(v) && v >= 0;
}

function isText(v) {
  return typeof v === "string" && v !== "";
}

function cut(text, cap) {
  return text.length > cap ? `${text.slice(0, cap)}…` : text;
}

// A value in a mark, whole: nothing read is dropped behind a mark.
function valueText(v) {
  let s;
  try {
    s = JSON.stringify(v);
  } catch {
    s = undefined;
  }
  return s ?? String(v);
}

function gap(path) {
  return { text: `not in the answer: ${path}`, tone: "gap" };
}

function notReadable(path, value) {
  return { text: `not readable: ${path} = ${valueText(value)}`, tone: "unreadable" };
}

function notDrawn(path, value) {
  return { text: `not drawn: ${path} = ${valueText(value)}`, tone: "unreadable" };
}

/**
 * The task ids the shown model names, each once, in first-seen order: each
 * range's items then its active rows (the ranges in the model's order), then
 * the one-off tasks, the pull requests, the answer cards and the failures
 * band's rows. Only ids that pass cards.js isTaskId; null ids are skipped.
 * @returns {string[]}
 */
export function historyTasks(model) {
  const out = [];
  const add = (row) => {
    if (has(row, "task_id") && isTaskId(row.task_id) && !out.includes(row.task_id)) out.push(row.task_id);
  };
  const each = (list, f) => {
    if (Array.isArray(list)) list.forEach(f);
  };
  if (!isPlainObject(model)) return out;
  if (has(model, "ranges")) {
    each(model.ranges, (r) => {
      if (has(r, "items")) each(r.items, add);
      if (has(r, "active")) each(r.active, add);
    });
  }
  if (has(model, "one_off")) each(model.one_off, add);
  if (has(model, "pull_requests")) each(model.pull_requests, add);
  if (has(model, "answers") && has(model.answers, "entries")) each(model.answers.entries, add);
  if (has(model, "failures") && has(model.failures, "rows")) each(model.failures.rows, add);
  return out;
}

/** A task control's id read back: `hist:<task id>`; null for any other id. */
export function historyAction(id) {
  if (typeof id !== "string" || !id.startsWith("hist:")) return null;
  const task = id.slice("hist:".length);
  return isTaskId(task) ? { task } : null;
}

/**
 * The id of a row's "Show its history" control (Issue #207):
 * `history:<place>:<task id>`. The place keeps the ids apart where one task
 * stands in two parts.
 */
export function historyOpenId(place, task) {
  return `history:${place}:${task}`;
}

/** A row's "Show its history" id read back; null for any other id. */
export function historyOpen(id) {
  const m = typeof id === "string" ? /^history:[a-z]+:(.*)$/.exec(id) : null;
  return m !== null && isTaskId(m[1]) ? { task: m[1] } : null;
}

/**
 * Plan the run of `makiba screen history --task <id>` from the settings,
 * through the same program, prefix and machine as `makiba screen model`.
 * @returns {{ok: true, run: {program: string, args: string[], on: string|null}} | {ok: false, error: string}}
 */
export function planHistory(settings, task) {
  if (!isTaskId(task)) return { ok: false, error: `not a task id: ${valueText(task)}` };
  return planVerb(settings, [...HISTORY_ARGS, task]);
}

// One field of a row: [piece or null, mark or null].
function readRow(r, i) {
  const at = `history[${i}]`;
  if (!isPlainObject(r)) return { at: null, words: null, detail: null, tag: null, marks: [notReadable(at, r)] };
  const marks = [];
  const field = (k, ok) => {
    if (!has(r, k)) {
      marks.push(gap(`${at}.${k}`));
      return false;
    }
    if (!ok(r[k])) {
      marks.push(notReadable(`${at}.${k}`, r[k]));
      return false;
    }
    return true;
  };
  const when = field("occurred_at", isText) ? { text: r.occurred_at, tone: "plain" } : null;
  const kindOk = field("kind", isText);
  // A kind with no person's words carries its kind name: drawn quiet.
  const words = field("words", isText) ? { text: r.words, tone: kindOk && r.words === r.kind ? "quiet" : "plain" } : null;
  let detail = null;
  if (field("detail", (v) => v === null || isText(v)) && r.detail !== null) detail = { text: r.detail, tone: "plain" };
  const idOk = field("id", isCount);
  const tagParts = [];
  if (kindOk) tagParts.push(r.kind);
  if (idOk) tagParts.push(`#${r.id}`);
  const tag = tagParts.length === 0 ? null : { text: tagParts.join(" "), tone: "quiet" };
  for (const k of Object.keys(r)) {
    if (!ROW_KEYS.includes(k)) marks.push(notDrawn(`${at}.${k}`, r[k]));
  }
  return { at: when, words, detail, tag, marks };
}

/**
 * Read what exec resolved to for the asked task.
 * @returns {{ok: true, task: string, rows: object[], marks: object[]} | {ok: false, kind: string, message: string}}
 */
export function readHistory(result, task) {
  const r = result || {};
  if (r.code !== 0) {
    const err = typeof r.stderr === "string" ? r.stderr.trim() : "";
    return { ok: false, kind: "exit", message: `exit ${r.code}${err === "" ? "" : `: ${cut(err, STDERR_CAP)}`}` };
  }
  let v;
  try {
    v = JSON.parse(typeof r.stdout === "string" ? r.stdout : "");
  } catch {
    return { ok: false, kind: "not_json", message: "the answer is not JSON" };
  }
  if (!isPlainObject(v) || !has(v, "interface") || typeof v.interface !== "number") {
    return { ok: false, kind: "shape", message: "the answer has no interface number" };
  }
  if (!ACCEPTED_INTERFACES.includes(v.interface)) {
    return { ok: false, kind: "interface", message: `interface ${v.interface}, this screen reads ${INTERFACE_WORDS}` };
  }
  if (!has(v, "task")) return { ok: false, kind: "shape", message: `the answer names no task (asked for ${task})` };
  if (v.task !== task) {
    return { ok: false, kind: "task", message: `the answer is for ${valueText(v.task)}, not ${task}` };
  }
  if (!has(v, "history") || !Array.isArray(v.history)) {
    return { ok: false, kind: "shape", message: "the answer has no history list" };
  }
  const marks = Object.keys(v)
    .filter((k) => !TOP_KEYS.includes(k))
    .map((k) => notDrawn(k, v[k]));
  return { ok: true, task, rows: v.history.map(readRow), marks };
}

/**
 * The history view's state after one event, and the read to run (or null):
 *   {type: "press", task}        a press of a task control
 *   {type: "refresh"}            the person's Refresh
 *   {type: "done", seq, answer}  a read's end (readHistory's answer)
 *   {type: "leave"}              another sidebar entry was pressed
 *   {type: "settings_changed"}
 * `next` only grows and is kept through every event, so a read's end is
 * taken only by the read it belongs to: a late end from before a leave, a
 * re-entry, another press or a settings change is dropped.
 * @returns {{state: object, run: {task: string, seq: number}|null}}
 */
export function historyReduce(state, event) {
  const s = isPlainObject(state) && Number.isInteger(state.next) && state.next >= 1 ? state : HISTORY_START;
  const e = isPlainObject(event) ? event : {};
  const start = (task) => ({
    state: { next: s.next + 1, task, phase: "reading", seq: s.next },
    run: { task, seq: s.next },
  });
  switch (e.type) {
    case "press":
      if (!isTaskId(e.task)) return { state: s, run: null };
      if (s.task === e.task && s.phase === "reading") return { state: s, run: null };
      return start(e.task);
    case "refresh":
      if (s.task === null || s.phase === "reading") return { state: s, run: null };
      return start(s.task);
    case "done": {
      if (s.phase !== "reading" || e.seq !== s.seq) return { state: s, run: null };
      const a = isPlainObject(e.answer) ? e.answer : { ok: false, message: "no answer" };
      if (a.ok === true) return { state: { next: s.next, task: s.task, phase: "read", seq: s.seq, rows: a.rows, marks: a.marks ?? [] }, run: null };
      return { state: { next: s.next, task: s.task, phase: "failed", seq: s.seq, message: String(a.message) }, run: null };
    }
    case "leave":
    case "settings_changed":
      return { state: { next: s.next, task: null, phase: null }, run: null };
    default:
      return { state: s, run: null };
  }
}

/**
 * One run per read, through the settings at the call; the answer is
 * readHistory's, readRejection's for a rejected exec, or the plan's error
 * (nothing run) for an id that is not a task id or settings that cannot run.
 * @param {{exec: Function, settings: () => object, timeout?: number}} deps
 */
export function createHistoryReader({ exec, settings, timeout = RUN_TIMEOUT_MS }) {
  return {
    async read(task) {
      const plan = planHistory(settings(), task);
      if (!plan.ok) return { ran: null, answer: { ok: false, kind: "settings", message: plan.error } };
      const { run } = plan;
      const opts = { timeout };
      if (run.on !== null) opts.on = run.on;
      const ran = describeRun(run);
      try {
        return { ran, answer: readHistory(await exec(run.program, run.args, opts), task) };
      } catch (err) {
        return { ran, answer: readRejection(err) };
      }
    },
  };
}

/** The colour of a piece's tone. @param {Record<string, string>} t herdr's theme() colours */
export function historyColor(tone, t) {
  if (tone === "unreadable" || tone === "failed") return t.blocked;
  if (tone === "quiet" || tone === "gap") return t.muted;
  return t.foreground;
}

/**
 * What the view draws, from its state and the task ids of the shown model:
 * the guide line (or null), one control per task (selected: the chosen one),
 * the chosen task's id as a heading (or null), and the lines, each a list of
 * pieces on the left and a piece on the right (or null), with colours.
 * @returns {{guide: {text: string, color: string}|null, controls: {id: string, label: string, selected: boolean}[],
 *   heading: {text: string, color: string}|null, lines: {left: {text: string, color: string}[], right: {text: string, color: string}|null}[]}}
 */
export function historyView(state, tasks, t) {
  const s = isPlainObject(state) ? state : HISTORY_START;
  const c = (p) => ({ text: p.text, color: historyColor(p.tone, t) });
  const list = Array.isArray(tasks) ? tasks.filter(isTaskId) : [];
  let guide = null;
  if (list.length === 0) guide = { text: HISTORY_WORDS.noTask, color: t.muted };
  else if (s.task === null) guide = { text: HISTORY_WORDS.pick, color: t.muted };
  const controls = list.map((task) => ({ id: `hist:${task}`, label: task, selected: task === s.task }));
  if (s.task === null) return { guide, controls, heading: null, lines: [] };
  const heading = { text: s.task, color: t.foreground };
  const one = (p) => ({ left: [c(p)], right: null });
  let lines;
  if (s.phase === "reading") lines = [one({ text: HISTORY_WORDS.loading, tone: "quiet" })];
  else if (s.phase === "failed") lines = [one({ text: `${HISTORY_WORDS.failed}${s.message}`, tone: "failed" })];
  else if (s.phase === "read") {
    lines = (s.marks ?? []).map(one);
    if (!Array.isArray(s.rows) || s.rows.length === 0) lines.push(one({ text: HISTORY_WORDS.empty, tone: "quiet" }));
    else {
      for (const r of s.rows) {
        const left = [];
        if (r.at !== null) left.push(c(r.at));
        if (r.words !== null) left.push(c(r.words));
        if (r.detail !== null) left.push(c({ text: `· ${r.detail.text}`, tone: r.detail.tone }));
        if (left.length > 0 || r.tag !== null) lines.push({ left, right: r.tag === null ? null : c(r.tag) });
        for (const m of r.marks) lines.push(one(m));
      }
    }
  } else lines = [];
  return { guide, controls, heading, lines };
}
