// The ready part (Issue #15): the rows of model.ready, each with an
// "Ask to start" button.
//
// Plain JavaScript with no herdr-app import, so it runs under node (see
// tests/ready.test.js). main.js draws what readReady() returns, and draws each
// row's button from the row's `control`, the same descriptor readyControls()
// lists, so what the tests check is what the keys walk.
//
// The button's press sends the fixed message built by cards.js
// readyAskMessage (a constant template and the checked OWNER/NAME#N, never
// the model's text) with `makiba send secretary` (Issue #17, send.js). It
// types nothing.
import { CARD_WORDS, readyAskLine, readyAskMessage, controlAction } from "./cards.js";

/** The model part this module draws. */
export const READY_PARTS = Object.freeze(["ready"]);

function isPlainObject(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

function isText(v) {
  return typeof v === "string" && v !== "";
}

// The model's words for the row's first line, else the record name.
function askLabel(row) {
  const first = Array.isArray(row.lines) ? row.lines[0] : undefined;
  return isPlainObject(first) && isText(first.words) ? first.words : CARD_WORDS.readyAsk;
}

/**
 * The ready part (model.ready): its heading words, one row per entry of
 * ready.rows in the model's order (no sort, no cut), and the model's words
 * for the entries it does not list. A row's control is null when the row
 * offers no line (or its repo or issue cannot make one).
 * @returns {{ok: true, heading: string|null, rows: {n: number, text: string, why: string|null,
 *   line: string|null, message: string|null, control: {id: string, label: string}|null}[], moreWords: string[]}
 *   | {ok: false, error: string}}
 */
export function readReady(model) {
  const r = isPlainObject(model) ? model.ready : undefined;
  if (!isPlainObject(r)) return { ok: false, error: "the ready part is absent from the answer" };
  if (!Array.isArray(r.rows)) return { ok: false, error: "the ready part has no rows" };
  const rows = [];
  for (let n = 0; n < r.rows.length; n++) {
    const row = r.rows[n];
    if (!isPlainObject(row)) return { ok: false, error: `ready row ${n + 1} is not an object` };
    if (typeof row.ref !== "string" || typeof row.title !== "string") {
      return { ok: false, error: `ready row ${n + 1} has no ref or title` };
    }
    const text = [row.ref, row.title, row.size_words, row.also_words].filter(isText).join(" · ");
    const line = readyAskLine(row);
    rows.push({
      n,
      text,
      why: isText(row.why) ? row.why : null,
      line,
      message: line === null ? null : readyAskMessage(row),
      control: line === null ? null : { id: `start:${n}`, label: askLabel(row) },
    });
  }
  const moreWords = [r.not_listed_words, r.left_out_not_listed_words].filter(isText);
  return { ok: true, heading: isText(r.words) ? r.words : null, rows, moreWords };
}

/** The ready part's buttons, in row order: the descriptors main.js draws. */
export function readyControls(ready) {
  if (!ready || ready.ok !== true) return [];
  return ready.rows.filter((r) => r.control !== null).map((r) => r.control);
}

/** The shell form of a ready row's message (`makiba send secretary '...'`), or null. */
export function readyLine(ready, n) {
  if (!ready || ready.ok !== true || !Number.isInteger(n)) return null;
  const row = ready.rows[n];
  return row && typeof row.line === "string" ? row.line : null;
}

/** The message a press of a ready button sends, or null. */
export function readyMessage(ready, n) {
  if (!ready || ready.ok !== true || !Number.isInteger(n)) return null;
  const row = ready.rows[n];
  return row && typeof row.message === "string" ? row.message : null;
}

/**
 * The ready row to scroll into view when the keys' cursor is on a ready
 * button: its index, which is also its child index in the rows' box.
 * @param {{id: string}[]} controls the controls drawn, in draw order
 * @returns {number|null}
 */
export function readyRowAt(controls, cursor) {
  if (!Array.isArray(controls) || !Number.isInteger(cursor)) return null;
  const c = controls[cursor];
  const action = c ? controlAction(c.id) : null;
  return action !== null && action.kind === "start" ? action.n : null;
}
