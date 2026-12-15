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
// still drawn.
//
// The heading and the fold lines come from failures.words (Issue #42, makiba
// 3e1262d): heading, more ("N more") and more_stuck ("N stuck (projects)"),
// drawn as sent. A null word draws nothing; an absent word draws "not in the
// model: failures.words.<name>", one of another type "unreadable: ...". A
// fold word that disagrees with its count (null while the count is above 0,
// text while it is 0) is drawn as unreadable, so no folded row goes unsaid.
// An older makiba that sends no failures.words keeps today's look: the
// heading mark "not in the model: fail.title" and the band's own fold line
// (frame.js moreWords).
//
// Only act.ask_look sends anything: its press sends the fixed message of
// Issue #17 ("Please look at <task id>.", built by cards.js askLookMessage,
// passed in as askMessage). act.history carries the row's task id, so the
// screen can show that task's history, which sends nothing (Issue #207). The
// other controls are drawn with their words and press nothing. A control's
// `line` and `confirm` are never read into the view, so act.abandon's line,
// which needs a typed confirmation, is never shown.
import { ageText, moreWords } from "./frame.js";

/** The model part this module draws. */
export const FAILURES_PARTS = Object.freeze(["failures"]);

/** The word the model does not send for the heading (makiba en.tsv fail.title). */
export const FAILURES_HEADING_KEY = "fail.title";

/** The words of the heading and fold lines (model.failures.words). */
export const FAILURES_WORDS = "failures.words";

/** The one control that sends something. */
export const ASK_LOOK_KEY = "act.ask_look";

/** The control that shows the row's task's history (Issue #207). */
export const HISTORY_KEY = "act.history";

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

// Today's fold line, for an older makiba with no failures.words.
function oldFold(more, moreUnattended) {
  const text = moreWords(more, moreUnattended);
  return text === null ? [] : [{ text, tone: moreUnattended > 0 ? "blocked" : "muted" }];
}

// One fold word of failures.words against its count: text (in tone) when the
// count is above 0, nothing when null and the count is 0, else a mark (an
// absent word is marked whatever its count).
function foldWord(w, name, count, tone) {
  const v = w[name];
  const path = `${FAILURES_WORDS}.${name}`;
  if (v === undefined) return [{ text: notInModel(path), tone: "blocked" }];
  if (v === null) return count > 0 ? [{ text: unreadable(path), tone: "blocked" }] : [];
  if (!isText(v) || count === 0) return [{ text: unreadable(path), tone: "blocked" }];
  return [{ text: v, tone }];
}

// The heading and the fold lines of the band, from failures.words.
function readWords(f) {
  const w = f.words;
  if (w === undefined) {
    return { heading: notInModel(FAILURES_HEADING_KEY), fold: oldFold(f.more, f.more_unattended), moreWords: moreWords(f.more, f.more_unattended) };
  }
  if (!isPlainObject(w)) {
    return { heading: unreadable(FAILURES_WORDS), fold: oldFold(f.more, f.more_unattended), moreWords: moreWords(f.more, f.more_unattended) };
  }
  let heading;
  if (w.heading === null) heading = null;
  else if (w.heading === undefined) heading = notInModel(`${FAILURES_WORDS}.heading`);
  else if (isText(w.heading)) heading = w.heading;
  else heading = unreadable(`${FAILURES_WORDS}.heading`);
  const fold = [...foldWord(w, "more", f.more, "muted"), ...foldWord(w, "more_stuck", f.more_unattended, "blocked")];
  return { heading, fold, moreWords: null };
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
    // The screen checks the id before it makes a control or a run of it.
    const past = c.key === HISTORY_KEY && isText(c.words) && isText(r.task_id);
    controls.push({ key: c.key, label, press, ...(past ? { task: r.task_id } : {}) });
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
 * The failures band (model.failures: {rows, shown, more, more_unattended, words}).
 * @param {object} model
 * @param {(row: object) => string|null} askMessage the message act.ask_look sends for a row
 * @returns {{ok: true, hidden: true}
 *   | {ok: true, hidden: false, heading: string|null, rows: object[], more: number, moreUnattended: number,
 *      fold: {text: string, tone: "muted"|"blocked"}[], moreWords: string|null}
 *   (moreWords: today's fold line, only when the model sends no failures.words)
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
  const words = readWords(f);
  return {
    ok: true,
    hidden: false,
    heading: words.heading,
    rows: f.shown.map((r, i) => readRow(r, i, askMessage)),
    more: f.more,
    moreUnattended: f.more_unattended,
    fold: words.fold,
    moreWords: words.moreWords,
  };
}

/** The message a press of shown failure row n's act.ask_look sends, or null. */
export function failMessage(failures, n) {
  if (!failures || failures.ok !== true || failures.hidden || !Number.isInteger(n)) return null;
  const row = failures.rows[n];
  if (!row || !row.controls.some((c) => c.press === `fail:${n}`)) return null;
  return typeof row.message === "string" ? row.message : null;
}
