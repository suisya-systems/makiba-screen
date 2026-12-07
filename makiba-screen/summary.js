// The fold of an entry whose title makiba put in the person's words (Issue
// #167): `summary` and `original` (the title it stands for) beside that
// title (makiba#1532).
//
// Plain JavaScript with no herdr-app import, so it runs under node (see
// tests/summary-fold.test.js). Only an entry with a text `original` has a
// fold. A value that cannot be read is a mark; a `summary` that is not sent
// draws nothing. main.js draws the fold; a press only opens or closes it.

const PREFIX = "summary:";

/** The record name shown while the model sends no word for the fold. */
export const SUMMARY_OPEN_KEY = "summary.open";

const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const isText = (v) => typeof v === "string" && v !== "";
const sent = (o, k) => Object.hasOwn(o, k) && o[k] !== null;

/**
 * What one card or row's fold holds; equal pairs are held once.
 * @param {[unknown, string][]} places each object that may carry the two keys, with its name
 * @returns {{pairs: {summary: string|null, original: string}[], marks: string[]}}
 */
export function readSummary(places) {
  const pairs = [];
  const marks = [];
  for (const [o, at] of places) {
    if (!isObject(o) || !sent(o, "original")) continue;
    if (!isText(o.original)) {
      marks.push(`not readable: ${at}.original`);
      continue;
    }
    if (sent(o, "summary") && !isText(o.summary)) marks.push(`not readable: ${at}.summary`);
    const summary = isText(o.summary) ? o.summary : null;
    if (!pairs.some((p) => p.original === o.original && p.summary === summary)) pairs.push({ summary, original: o.original });
  }
  return { pairs, marks };
}

/** The fold's button: the model's word (`summary_words.open`), else its record name, and ▾. */
export function summaryLabel(model) {
  const w = isObject(model) && isObject(model.summary_words) ? model.summary_words.open : undefined;
  return `${isText(w) ? w : SUMMARY_OPEN_KEY} ▾`;
}

/**
 * The fold's control id: the place, the entry's own name and what it holds,
 * so that a reorder keeps the right one open. `drawn` counts the ids of this
 * render: an entry the same in all of these gets ":2", ":3", …
 * @param {Map<string, number>} drawn
 */
export function summaryId(place, key, pairs, drawn) {
  const base = `${PREFIX}${place}:${key}:${JSON.stringify(pairs.map((p) => [p.original, p.summary]))}`;
  const n = (drawn.get(base) ?? 0) + 1;
  drawn.set(base, n);
  return n === 1 ? base : `${base}:${n}`;
}

/** A pressed control's fold, or null when the id is not a summary's. */
export function summaryAction(id) {
  return typeof id === "string" && id.startsWith(PREFIX) ? { id } : null;
}
