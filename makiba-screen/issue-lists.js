// The lists behind the issues entry's two lines (Issue #107): the Issues
// that are not ready (model.ready.not_ready) and the projects not checked
// (model.ready.unranked). Each line is a button that opens its list in place
// and folds it again.
//
// Plain JavaScript with no herdr-app import, so it runs under node (see
// tests/issue-lists.test.js). views.js puts a list on its line; main.js draws
// it. The fold is the screen's memory only: a press sends nothing to makiba
// and runs no verb. Both lists are the whole organization's, as the counts
// beside them are.

function isPlainObject(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

function has(o, k) {
  return Object.prototype.hasOwnProperty.call(o, k);
}

function isText(v) {
  return typeof v === "string" && v !== "";
}

// Each line's field of views.issues, its list in model.ready, the fields an
// entry's first line is made of, and what names the entry.
const LISTS = new Map([
  ["not_ready", { from: "not_ready", fields: ["ref", "title", "words"], name: "ref" }],
  ["unchecked", { from: "unranked", fields: ["projects", "words"], name: "projects" }],
]);

// A field as text: the projects joined, or null when it cannot be read.
function fieldText(entry, field) {
  if (!isPlainObject(entry) || !has(entry, field)) return null;
  const v = entry[field];
  if (field === "projects") return Array.isArray(v) && v.length > 0 && v.every(isText) ? v.join(", ") : null;
  return isText(v) ? v : null;
}

// One entry: its line and the model's reason, or a mark naming what cannot
// be read, in the range card's form (range-card.js readItem). An entry that
// lacks only its reason keeps its line, with the mark in the reason's place.
function readEntry(entry, k, spec) {
  const parts = spec.fields.map((f) => fieldText(entry, f));
  const reason = fieldText(entry, "reason");
  const missing = spec.fields.filter((_f, i) => parts[i] === null);
  const lineGone = missing.length > 0;
  if (reason === null) missing.push("reason");
  const mark = `${fieldText(entry, spec.name) ?? `item ${k + 1}`} · unreadable: no ${missing.join(", ")}`;
  const why = reason === null ? null : { text: reason, unreadable: false };
  if (lineGone) return { text: mark, unreadable: true, why };
  return { text: parts.join(" · "), unreadable: false, why: why ?? { text: mark, unreadable: true } };
}

/**
 * The list behind the issues entry's line `field` ("not_ready" or
 * "unchecked"), in the model's order, one entry per entry of the model's
 * list; null when the model sends no list (the line is then plain text).
 * @returns {{id: string, entries: {text: string, unreadable: boolean,
 *   why: {text: string, unreadable: boolean}|null}[]} | null}
 */
export function readIssueList(model, field) {
  const spec = LISTS.get(field);
  const ready = isPlainObject(model) ? model.ready : undefined;
  if (spec === undefined || !isPlainObject(ready) || !has(ready, spec.from) || !Array.isArray(ready[spec.from])) return null;
  return { id: `side-list:${field}`, entries: ready[spec.from].map((e, k) => readEntry(e, k, spec)) };
}

/** The mark of a count that is not its list's length, or null when they agree. */
export function issueListMark(field, count, list) {
  if (list === null || count === list.entries.length) return null;
  return `views.issues.${field}: count ${count}, ready.${LISTS.get(field).from} lists ${list.entries.length}`;
}

/** A pressed control's list, or null when the id is not one of the two lines. */
export function issueListAction(id) {
  if (typeof id !== "string" || !id.startsWith("side-list:")) return null;
  return LISTS.has(id.slice("side-list:".length)) ? { id } : null;
}
