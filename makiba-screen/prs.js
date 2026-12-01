// The pull requests band (Issue #30): the rows of model.pull_requests.
//
// Plain JavaScript with no herdr-app import, so it runs under node (see
// tests/pull-requests.test.js). prs-view.js draws what readPullRequests()
// returns.
//
// makiba orders the rows (checks failed, running, passed or open, closed
// outside, merged); they are kept in that order, none sorted or cut. The
// words of a row are the model's `words`; `title` and `merged_by` are shown
// as written. What the model sends with no words (the heading `tab.prs`,
// `merge_state`, `merge_order`, the "also under" words `shared.also` for
// `projects`, the sentence for an empty list), and any field the frame
// cannot read, is drawn as a visible mark "not in the model: ...", with its
// record value where it has one, never dropped.
//
// The band is read-only: it has no control and sends nothing.

/** The model part this module draws. */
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

function readRow(row, n) {
  if (!isPlainObject(row)) {
    return { left: `${NOT_IN}row ${n + 1}`, words: `${NOT_IN}words`, blocked: false, marks: [gap("row", row)] };
  }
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
  if (typeof row.merge_state === "string") {
    marks.push(`${NOT_IN}merge_state words · ${oneLine(row.merge_state)}`);
  } else if (row.state === "open" || row.merge_state !== null) {
    marks.push(gap("merge_state", row.merge_state));
  }
  if (Array.isArray(row.merge_order)) {
    for (const entry of row.merge_order) marks.push(orderMark(entry));
  } else {
    marks.push(gap("merge_order", row.merge_order));
  }
  if (Array.isArray(row.projects)) {
    if (row.projects.length > 0) marks.push(`${NOT_IN}shared.also · ${row.projects.map(value).join(", ")}`);
  } else {
    marks.push(gap("projects", row.projects));
  }

  return { left: `${ref} · ${title}`, words, blocked: row.ci === "failed" && row.state === "open", marks };
}

/**
 * The pull requests band (model.pull_requests): a heading with the count,
 * one row per entry in the model's order, and a sentence for an empty list.
 * @returns {{ok: true, count: number, heading: string, empty: string|null,
 *   rows: {left: string, words: string, blocked: boolean, marks: string[]}[]}
 *   | {ok: false, error: string}}
 */
export function readPullRequests(model) {
  const list = isPlainObject(model) ? model.pull_requests : undefined;
  if (list === undefined) return { ok: false, error: "the pull requests are absent from the answer" };
  if (!Array.isArray(list)) return { ok: false, error: "the pull requests are not a list" };
  const rows = list.map(readRow);
  return {
    ok: true,
    count: rows.length,
    heading: `${NOT_IN}tab.prs · ${rows.length}`,
    empty: rows.length === 0 ? `${NOT_IN}words for no pull requests · pull_requests has 0 rows` : null,
    rows,
  };
}
