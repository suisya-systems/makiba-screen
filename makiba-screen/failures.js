// Reading the failures band of `makiba screen model` (Issue #27): the task
// failures, who is on each, and its actions.
//
// Plain JavaScript with no herdr-app import, so it runs under node (see
// tests/failures.test.js). failures-view.js draws what readFailures() returns.
//
// Every text comes from the model (a row's words, who_words, reason and its
// controls' words). Where the model does not send a word or a field the
// frame needs, a visible mark ("not in the model: ..." or "unreadable: ...")
// stands in its place, on that row or heading; the other fields and rows are
// still drawn. The fold line is the band's own (frame.js moreWords).
//
// Only act.ask_look presses anything: its press sends the fixed message of
// Issue #17 ("Please look at <task id>.", built by cards.js askLookMessage,
// passed in as askMessage). The other controls are drawn with their words and
// press nothing. A control's `line` and `confirm` are never read into the
// view, so act.abandon's line, which needs a typed confirmation, is never shown.
import { ageText, moreWords } from "./frame.js";

/** The model part this module draws. */
export const FAILURES_PARTS = Object.freeze(["failures"]);

/** The word the model does not send for the heading (makiba en.tsv fail.title). */
export const FAILURES_HEADING_KEY = "fail.title";

/** The one control that presses something. */
export const ASK_LOOK_KEY = "act.ask_look";

function isPlainObject(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

function isCount(v) {
  return Number.isInteger(v) && v >= 0;
}

function isText(v) {
  return typeof v === "string" && v !== "";
}

/** The mark drawn where the model sends no such field or word. */
export function notInModel(name) {
  return `not in the model: ${name}`;
}

/** The mark drawn where a field is sent but cannot be read. */
export function unreadable(name) {
  return `unreadable: ${name}`;
}

// The mark for one field: absent (undefined) or of another type.
function gap(r, field) {
  return r[field] === undefined ? notInModel(field) : unreadable(field);
}

function readControls(r, i, message) {
  const marks = [];
  if (!Array.isArray(r.controls)) return { controls: [], marks: [gap(r, "controls")] };
  const controls = [];
  let pressed = false;
  r.controls.forEach((c, k) => {
    if (!isPlainObject(c) || !isText(c.key)) {
      controls.push({ key: null, label: unreadable(`control ${k + 1}`), press: null });
      return;
    }
    const label = isText(c.words) ? c.words : notInModel(c.key);
    let press = null;
    if (c.key === ASK_LOOK_KEY && !pressed && message !== null) {
      press = `fail:${i}`;
      pressed = true;
    }
    controls.push({ key: c.key, label, press });
  });
  return { controls, marks };
}

function readRow(r, i, askMessage) {
  if (!isPlainObject(r)) {
    return {
      ref: null,
      title: null,
      head: null,
      text: null,
      blocked: false,
      reason: null,
      controls: [],
      marks: [unreadable(`failure row ${i + 1}`)],
      message: null,
    };
  }
  const marks = [];
  const head = [];
  if (r.ref !== null && r.ref !== undefined) {
    if (typeof r.ref === "string") head.push(r.ref);
    else marks.push(unreadable("ref"));
  }
  if (typeof r.title === "string") head.push(r.title);
  else marks.push(gap(r, "title"));
  const line = [];
  if (typeof r.words === "string") line.push(r.words);
  else marks.push(gap(r, "words"));
  if (Array.isArray(r.who_words) && r.who_words.every((w) => typeof w === "string")) line.push(...r.who_words);
  else marks.push(gap(r, "who_words"));
  if (r.age_s !== null && r.age_s !== undefined && !isCount(r.age_s)) marks.push(unreadable("age_s"));
  const age = ageText(r.age_s);
  if (age !== null) line.push(age);
  if (typeof r.unattended !== "boolean") marks.push(gap(r, "unattended"));
  let reason = null;
  if (typeof r.reason === "string") reason = r.reason;
  else if (r.reason !== null && r.reason !== undefined) marks.push(unreadable("reason"));
  const raw = typeof askMessage === "function" ? askMessage(r) : null;
  const message = typeof raw === "string" ? raw : null;
  const got = readControls(r, i, message);
  marks.push(...got.marks);
  return {
    ref: typeof r.ref === "string" ? r.ref : null,
    title: typeof r.title === "string" ? r.title : null,
    head: head.length > 0 ? head.join(" · ") : null,
    text: line.length > 0 ? line.join(" · ") : null,
    blocked: r.unattended === true,
    reason,
    controls: got.controls,
    marks,
    message,
  };
}

/**
 * The failures band (model.failures: {rows, shown, more, more_unattended}).
 * @param {object} model
 * @param {(row: object) => string|null} askMessage the message act.ask_look sends for a row
 * @returns {{ok: true, hidden: true}
 *   | {ok: true, hidden: false, heading: string, rows: object[], more: number, moreUnattended: number,
 *      moreWords: string|null}
 *   | {ok: false, error: string}}
 */
export function readFailures(model, askMessage) {
  const f = isPlainObject(model) ? model.failures : undefined;
  if (!isPlainObject(f)) return { ok: false, error: "the failures are absent from the answer or not an object" };
  if (!Array.isArray(f.rows) || !Array.isArray(f.shown) || !isCount(f.more) || !isCount(f.more_unattended)) {
    return { ok: false, error: "the failures do not have rows, shown, more and more_unattended" };
  }
  // Every count must agree before anything is hidden or cut (as the band).
  if (f.shown.length > f.rows.length || f.more !== f.rows.length - f.shown.length || f.more_unattended > f.more) {
    return { ok: false, error: "the failures' rows, shown and more do not agree" };
  }
  if (f.rows.length === 0) return { ok: true, hidden: true };
  if (f.shown.length === 0) return { ok: false, error: "the failures have rows but show none" };
  return {
    ok: true,
    hidden: false,
    heading: notInModel(FAILURES_HEADING_KEY),
    rows: f.shown.map((r, i) => readRow(r, i, askMessage)),
    more: f.more,
    moreUnattended: f.more_unattended,
    moreWords: moreWords(f.more, f.more_unattended),
  };
}

/** The message a press of shown failure row n's act.ask_look sends, or null. */
export function failMessage(failures, n) {
  if (!failures || failures.ok !== true || failures.hidden || !Number.isInteger(n)) return null;
  const row = failures.rows[n];
  if (!row || !row.controls.some((c) => c.press === `fail:${n}`)) return null;
  return typeof row.message === "string" ? row.message : null;
}
