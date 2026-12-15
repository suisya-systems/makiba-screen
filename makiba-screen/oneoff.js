// The one-off tasks part (Issue #29): the runs outside any range, stopped
// ones first, from model.one_off.
//
// Plain JavaScript with no herdr-app import, so it runs under node (see
// tests/one-off.test.js and tests/one-off-words.test.js). oneoff-view.js
// draws what readOneOff() returns.
//
// The rows come in the model's order ("stopped first", makiba screen.rs
// one_off()); they are neither sorted nor cut here. The words are the
// model's. Since makiba#1192 (Issue #43) the model also sends the heading
// and the empty-list words (model.one_off_words), and per row its state,
// its kind's words and the "Show its history" control. Where one of those
// is null the frame draws nothing for it; where it is absent (an older
// makiba) the frame draws the visible mark `not in the model: ...` it drew
// before, and where it is sent but cannot be read, a mark `unreadable: ...`
// with the value, so nothing is dropped.
//
// A row's tone follows its `state` (launch_failed and anomaly: blocked;
// needs_you: waiting, drawn in the theme's accent; other: muted). Without a
// readable state the tone is read from the run's `status` as before: a
// "failed" run is a failed launch, drawn blocked; any other is drawn muted.
import { ageText } from "./frame.js";

/** The model part this module draws. */
export const ONE_OFF_PARTS = Object.freeze(["one_off"]);

/** The prefix of every mark for what the model does not give. */
export const NOT_IN_MODEL = "not in the model: ";

/** The prefix of every mark for what the model sends but the frame cannot read. */
export const UNREADABLE = "unreadable: ";

/** What an older model does not send for this part (Issues #29 and #43), named by their records. */
export const MISSING = Object.freeze({
  heading: `${NOT_IN_MODEL}tab.one_off`,
  empty: `${NOT_IN_MODEL}the words for no one-off task`,
  title: `${NOT_IN_MODEL}title`,
  kindAndHistory: `${NOT_IN_MODEL}task.kind · Show its history`,
  kind: `${NOT_IN_MODEL}task.kind`,
  history: `${NOT_IN_MODEL}act.history`,
  state: `${NOT_IN_MODEL}the row's state (anomaly, needs you or other)`,
});

/** The theme colour (herdr theme() names) each row tone's words are drawn in. */
export const TONE_COLORS = Object.freeze({ blocked: "blocked", waiting: "accent", muted: "muted" });

/** The tone of each row state the model sends (one_off[].state). */
export const STATE_TONES = Object.freeze({
  launch_failed: "blocked",
  anomaly: "blocked",
  needs_you: "waiting",
  other: "muted",
});

function has(obj, key) {
  return Object.prototype.hasOwnProperty.call(obj, key);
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

function fieldMark(i, field) {
  return `${NOT_IN_MODEL}one_off[${i}].${field}`;
}

function valueText(v) {
  try {
    const s = JSON.stringify(v);
    return s === undefined ? String(v) : s;
  } catch {
    return String(v);
  }
}

function unreadableMark(i, field, v) {
  return `${UNREADABLE}one_off[${i}].${field} = ${valueText(v)}`;
}

// The history control's label: the control's words ({key: "act.history",
// words, line: null, confirm: null}, makiba screen.rs control()). Its line is
// never read and nothing is sent; a press reads the row's task's history
// (Issue #207).
function historyLabel(h) {
  return isPlainObject(h) && isText(h.words) ? h.words : null;
}

function readRow(r, i) {
  if (!isPlainObject(r)) {
    return {
      text: `${NOT_IN_MODEL}one_off[${i}]`,
      words: null,
      age: null,
      tone: "blocked",
      kind: null,
      history: null,
      marks: [],
    };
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

  // The state: a known state gives the tone; otherwise the status does, as before.
  const stateSent = has(r, "state");
  const stateKnown = stateSent && typeof r.state === "string" && has(STATE_TONES, r.state);
  let tone;
  if (stateKnown) {
    tone = STATE_TONES[r.state];
  } else {
    tone = failed ? "blocked" : "muted";
    if (stateSent) marks.push(unreadableMark(i, "state", r.state));
    else if (statusOk && !failed) marks.push(MISSING.state);
  }
  if (!wordsOk || !statusOk) tone = "blocked";

  // The kind's words and the history control: null draws nothing.
  const kindSent = has(r, "kind_words");
  const historySent = has(r, "history");
  let kind = null;
  let history = null;
  if (!kindSent && !historySent) {
    marks.push(MISSING.kindAndHistory);
  } else {
    if (!kindSent) marks.push(MISSING.kind);
    else if (isText(r.kind_words)) kind = r.kind_words;
    else if (r.kind_words !== null) marks.push(unreadableMark(i, "kind_words", r.kind_words));
    if (!historySent) marks.push(MISSING.history);
    else if (r.history !== null) {
      history = historyLabel(r.history);
      if (history === null) marks.push(unreadableMark(i, "history", r.history));
    }
  }

  return {
    text: pieces.join(" · "),
    words: wordsOk ? r.words : fieldMark(i, "words"),
    age,
    tone,
    kind,
    history,
    task: isText(r.task_id) ? r.task_id : null,
    marks,
  };
}

// The part's words (model.one_off_words): the heading, and the empty list's words.
function readWords(model, count) {
  const w = has(model, "one_off_words") && isPlainObject(model.one_off_words) ? model.one_off_words : null;
  const heading = w !== null && isText(w.heading) ? w.heading : MISSING.heading;
  if (count !== 0) {
    // A present one_off_words without none (#59): marked even while the list has rows.
    return { heading, empty: w !== null && !has(w, "none") ? `${NOT_IN_MODEL}one_off_words.none` : null };
  }
  if (w === null || !has(w, "none")) return { heading, empty: MISSING.empty };
  if (w.none === null) return { heading, empty: null };
  return { heading, empty: isText(w.none) ? w.none : `${UNREADABLE}one_off_words.none = ${valueText(w.none)}` };
}

/**
 * The one-off tasks part (model.one_off, model.one_off_words).
 * @returns {{ok: true, heading: string, count: number, empty: string|null,
 *   rows: {text: string, words: string|null, age: string|null, tone: "blocked"|"waiting"|"muted",
 *     kind: string|null, history: string|null, marks: string[]}[]}
 *   | {ok: false, error: string}}
 */
export function readOneOff(model) {
  if (!isPlainObject(model) || !has(model, "one_off")) {
    return { ok: false, error: "the one-off tasks part is absent from the answer" };
  }
  const list = model.one_off;
  if (!Array.isArray(list)) return { ok: false, error: "the one-off tasks part is not a list" };
  const count = list.length;
  const words = readWords(model, count);
  return {
    ok: true,
    heading: `${words.heading} · ${count}`,
    count,
    empty: words.empty,
    rows: list.map(readRow),
  };
}
