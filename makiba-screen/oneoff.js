// The one-off tasks part (Issue #29): the runs outside any range, stopped
// ones first, from model.one_off.
//
// Plain JavaScript with no herdr-app import, so it runs under node (see
// tests/one-off.test.js). oneoff-view.js draws what readOneOff() returns.
//
// The rows come in the model's order ("stopped first", makiba screen.rs
// one_off()); they are neither sorted nor cut here. The words are the
// model's; what the model does not send (the heading words, a run's kind,
// the "Show its history" control, the words for an empty list, the state a
// row's words name) and every field the frame cannot read is drawn as a
// visible mark `not in the model: ...`, never dropped.
//
// A row's `status` is the run's own status: "failed" is a failed launch and
// is drawn in the blocked colour. An anomaly or a "needs you" row keeps the
// run's status (e.g. "in_use") and the model sends no field that says which
// state its words name, only the words; so such a row is drawn muted, with
// the mark that its state is not in the model.
import { ageText } from "./frame.js";

/** The model part this module draws. */
export const ONE_OFF_PARTS = Object.freeze(["one_off"]);

/** The prefix of every mark for what the model does not give. */
export const NOT_IN_MODEL = "not in the model: ";

/** What the model does not send for this part (Issue #29), named by their records. */
export const MISSING = Object.freeze({
  heading: `${NOT_IN_MODEL}tab.one_off`,
  empty: `${NOT_IN_MODEL}the words for no one-off task`,
  title: `${NOT_IN_MODEL}title`,
  kindAndHistory: `${NOT_IN_MODEL}task.kind · Show its history`,
  state: `${NOT_IN_MODEL}the row's state (anomaly, needs you or other)`,
});

/** The theme colour (herdr theme() names) each row tone's words are drawn in. */
export const TONE_COLORS = Object.freeze({ blocked: "blocked", muted: "muted" });

function isPlainObject(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

function isCount(v) {
  return Number.isInteger(v) && v >= 0;
}

function fieldMark(i, field) {
  return `${NOT_IN_MODEL}one_off[${i}].${field}`;
}

function readRow(r, i) {
  if (!isPlainObject(r)) {
    return { text: `${NOT_IN_MODEL}one_off[${i}]`, words: null, age: null, tone: "blocked", marks: [] };
  }
  const marks = [];
  const pieces = [];
  // ref, when not null.
  if (typeof r.ref === "string" && r.ref !== "") pieces.push(r.ref);
  else if (r.ref !== null) pieces.push(fieldMark(i, "ref"));
  // title as written; a null title is a mark, never an empty space.
  if (typeof r.title === "string" && r.title !== "") pieces.push(r.title);
  else if (r.title === null || r.title === "") pieces.push(MISSING.title);
  else pieces.push(fieldMark(i, "title"));
  pieces.push(typeof r.task_id === "string" && r.task_id !== "" ? r.task_id : fieldMark(i, "task_id"));
  const wordsOk = typeof r.words === "string" && r.words !== "";
  const statusOk = typeof r.status === "string" && r.status !== "";
  let age = null;
  if (isCount(r.age_s)) age = ageText(r.age_s);
  else if (r.age_s !== null) marks.push(fieldMark(i, "age_s"));
  if (!statusOk) marks.push(fieldMark(i, "status"));
  const failed = statusOk && r.status === "failed";
  if (statusOk && !failed) marks.push(MISSING.state);
  marks.push(MISSING.kindAndHistory);
  return {
    text: pieces.join(" · "),
    words: wordsOk ? r.words : fieldMark(i, "words"),
    age,
    tone: failed || !wordsOk || !statusOk ? "blocked" : "muted",
    marks,
  };
}

/**
 * The one-off tasks part (model.one_off).
 * @returns {{ok: true, heading: string, count: number, empty: string|null,
 *   rows: {text: string, words: string|null, age: string|null, tone: "blocked"|"muted", marks: string[]}[]}
 *   | {ok: false, error: string}}
 */
export function readOneOff(model) {
  if (!isPlainObject(model) || !Object.prototype.hasOwnProperty.call(model, "one_off")) {
    return { ok: false, error: "the one-off tasks part is absent from the answer" };
  }
  const list = model.one_off;
  if (!Array.isArray(list)) return { ok: false, error: "the one-off tasks part is not a list" };
  const count = list.length;
  return {
    ok: true,
    heading: `${MISSING.heading} · ${count}`,
    count,
    empty: count === 0 ? MISSING.empty : null,
    rows: list.map(readRow),
  };
}
