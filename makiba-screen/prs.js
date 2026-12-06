// The pull requests band (Issue #30): the rows of model.pull_requests.
//
// Plain JavaScript with no herdr-app import, so it runs under node (see
// tests/pull-requests.test.js). prs-view.js draws what readPullRequests()
// returns.
//
// makiba orders the rows (checks failed, running, passed or open, closed
// outside, merged); they are kept in that order, none sorted or cut. The
// words of a row are the model's `words`; `title` and `merged_by` are shown
// as written.
//
// The heading and the sentence for an empty list are the model's
// `pull_requests_words` (heading, none); a row's merge state, its "also
// under" line and each merge order entry are the model's
// `merge_state_words`, `also_words` and the entry's `words` and
// `landed_words` (Issue #44), drawn as said lines under the row. A field
// that is null draws nothing. A field that is absent (an older makiba)
// keeps the visible mark "not in the model: ..." of Issue #30, with its
// record value where it has one; one the frame cannot read keeps that mark
// and is marked with its value as well, never dropped.
//
// The band sends nothing. Each row carries `open` (pr-open.js prPage,
// Issue #109): the page its "Open on GitHub" control opens, or the lines
// that say why it has none.

/** The model part this module draws. */
import { prLook } from "./look.js";
import { prPage } from "./pr-open.js";

export const PR_PARTS = Object.freeze(["pull_requests"]);

/** The start of every mark of a gap in the model. */
export const NOT_IN = "not in the model: ";

function isPlainObject(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

function isText(v) {
  return typeof v === "string" && v !== "";
}

// One line: control characters become spaces; nothing is cut.
function oneLine(v) {
  return String(v).replace(/[\u0000-\u001f\u007f]/g, " ");
}

// A record value of a merge order entry, as written, or a mark of its absence.
function value(v) {
  return v === undefined ? "(absent)" : oneLine(typeof v === "string" ? v : JSON.stringify(v));
}

// The mark of a field the frame cannot read, with its value as written.
function gap(field, v) {
  return `${NOT_IN}${field} · ${value(v)}`;
}

const ORDER_KEYS =["after", "number", "by", "landed", "reason"];

// A merge order entry's record values, marked; every key beyond the five
// named ones (event_id, and any the model adds) is carried as written.
function orderMark(entry) {
  if (!isPlainObject(entry)) return `${NOT_IN}merge_order entry · ${value(entry)}`;
  const rest = Object.keys(entry)
    .filter((k) => !ORDER_KEYS.includes(k))
    .map((k) => `, ${oneLine(k)} ${value(entry[k])}`)
    .join("");
  return (
    `${NOT_IN}merge_order words · after ${value(entry.after)} #${value(entry.number)} by ${value(entry.by)}, ` +
    `landed ${value(entry.landed)}, reason ${value(entry.reason)}${rest}`
  );
}

// A words field of a record, looked up as its own property: "absent",
// "null", "text" (a non-empty string) or "unreadable".
function wordsOf(record, key) {
  if (!isPlainObject(record) || !Object.hasOwn(record, key)) return { kind: "absent" };
  const v = record[key];
  if (v === null) return { kind: "null" };
  if (isText(v)) return { kind: "text", text: oneLine(v) };
  return { kind: "unreadable", value: v };
}

// A merge order entry: its words (and landed words) as a said line once
// the model words it; else the marked record values of Issue #30. Null
// words draw nothing of their own; the landed words are still read.
function readOrderEntry(entry, said, marks) {
  const words = wordsOf(entry, "words");
  if (words.kind !== "text" && words.kind !== "null") {
    marks.push(orderMark(entry));
    return;
  }
  const landed = wordsOf(entry, "landed_words");
  const line = [words, landed].filter((w) => w.kind === "text").map((w) => w.text);
  if (line.length > 0) said.push(line.join(" · "));
  if (landed.kind === "absent" || landed.kind === "unreadable") {
    marks.push(`${NOT_IN}merge_order landed_words · landed ${value(entry.landed)}`);
  }
  if (landed.kind === "unreadable") marks.push(gap("landed_words", landed.value));
}

function readRow(row, n, newer) {
  if (!isPlainObject(row)) {
    return {
      left: `${NOT_IN}row ${n + 1}`,
      words: `${NOT_IN}words`,
      blocked: false,
      said: [],
      marks: [gap("row", row)],
      open: prPage(row),
    };
  }
  const said = [];
  const marks = [];
  // A field the frame cannot read keeps its place in the line as a short
  // mark, and its value, as written, in a mark under the row.
  const ref = isText(row.ref) ? oneLine(row.ref) : `${NOT_IN}ref`;
  if (!isText(row.ref)) marks.push(gap("ref", row.ref));
  const title = typeof row.title === "string" ? oneLine(row.title) : `${NOT_IN}title`;
  if (typeof row.title !== "string") marks.push(gap("title", row.title));
  let words = isText(row.words) ? oneLine(row.words) : `${NOT_IN}words`;
  if (!isText(row.words)) marks.push(gap("words", row.words));
  // merged_by follows the words of a merged row; any other merged_by that
  // is not null (an unreadable state, a non-merged row) is a mark.
  const merged = row.state === "merged";
  if (merged && typeof row.merged_by === "string") words += ` · ${oneLine(row.merged_by)}`;
  else if (merged || row.merged_by !== null) marks.push(gap("merged_by", row.merged_by));

  // state and ci choose the colour and the merged_by suffix; one the frame
  // cannot read is marked with its value, never taken as an ordinary row.
  if (!isText(row.state)) marks.push(gap("state", row.state));
  if (row.ci !== null && !isText(row.ci)) marks.push(gap("ci", row.ci));
  const stateWords = wordsOf(row, "merge_state_words");
  if (stateWords.kind === "text") {
    said.push(stateWords.text);
  } else if (stateWords.kind !== "null") {
    if (typeof row.merge_state === "string") {
      marks.push(`${NOT_IN}merge_state words · ${oneLine(row.merge_state)}`);
    } else if (row.state === "open" || row.merge_state !== null) {
      marks.push(gap("merge_state", row.merge_state));
    }
    if (stateWords.kind === "unreadable") marks.push(gap("merge_state_words", stateWords.value));
    // A makiba that sends pull_requests_words sends merge_state_words on every
    // row (#59): one absent there is marked even where the row has no merge state.
    else if (newer && !marks.some((mk) => mk.startsWith(`${NOT_IN}merge_state`))) marks.push(gap("merge_state_words", undefined));
  }
  if (Array.isArray(row.merge_order)) {
    for (const entry of row.merge_order) readOrderEntry(entry, said, marks);
  } else {
    marks.push(gap("merge_order", row.merge_order));
  }
  const also = wordsOf(row, "also_words");
  if (also.kind === "text") said.push(also.text);
  if (Array.isArray(row.projects)) {
    if (row.projects.length > 0 && (also.kind === "absent" || also.kind === "unreadable")) {
      marks.push(`${NOT_IN}shared.also · ${row.projects.map(value).join(", ")}`);
    }
  } else {
    marks.push(gap("projects", row.projects));
  }
  if (also.kind === "unreadable") marks.push(gap("also_words", also.value));
  else if (newer && also.kind === "absent" && Array.isArray(row.projects) && row.projects.length === 0) {
    marks.push(gap("also_words", undefined));
  }

  return { left: `${ref} · ${title}`, words, blocked: row.ci === "failed" && row.state === "open", said, marks, look: prLook(row.state, row.ci), open: prPage(row) };
}

/**
 * The pull requests band (model.pull_requests): a heading with the count,
 * one row per entry in the model's order, and a sentence for an empty list.
 * headingMark and emptyMark say the heading or the sentence is a mark of a
 * gap; marks are the band's own marks (an unreadable pull_requests_words).
 * @returns {{ok: true, count: number, heading: string, headingMark: boolean,
 *   empty: string|null, emptyMark: boolean, marks: string[],
 *   rows: {left: string, words: string, blocked: boolean, said: string[], marks: string[]}[]}
 *   | {ok: false, error: string}}
 */
export function readPullRequests(model) {
  const list = isPlainObject(model) ? model.pull_requests : undefined;
  if (list === undefined) return { ok: false, error: "the pull requests are absent from the answer" };
  if (!Array.isArray(list)) return { ok: false, error: "the pull requests are not a list" };
  // The heading (tab.prs) is never left out: one that is null, absent or
  // unreadable keeps the mark of #30, and an unreadable value is marked.
  const words = Object.hasOwn(model, "pull_requests_words") ? model.pull_requests_words : undefined;
  const newer = isPlainObject(words);
  const rows = list.map((row, n) => readRow(row, n, newer));
  const marks = [];
  if (words !== undefined && !isPlainObject(words)) marks.push(gap("pull_requests_words", words));
  const heading = wordsOf(words, "heading");
  if (heading.kind === "unreadable") marks.push(gap("pull_requests_words heading", heading.value));
  let empty = null;
  let emptyMark = false;
  if (rows.length === 0) {
    const none = wordsOf(words, "none");
    if (none.kind === "text") {
      empty = none.text;
    } else {
      empty = `${NOT_IN}words for no pull requests · pull_requests has 0 rows`;
      emptyMark = true;
      if (none.kind === "unreadable") marks.push(gap("pull_requests_words none", none.value));
    }
  } else if (newer && !Object.hasOwn(words, "none")) {
    // A present pull_requests_words without none (#59): marked even while the list has rows.
    marks.push(gap("pull_requests_words none", undefined));
  }
  return {
    ok: true,
    count: rows.length,
    heading: heading.kind === "text" ? `${heading.text} · ${rows.length}` : `${NOT_IN}tab.prs · ${rows.length}`,
    headingMark: heading.kind !== "text",
    empty,
    emptyMark,
    marks,
    rows,
  };
}
