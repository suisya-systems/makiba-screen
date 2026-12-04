// Which long contents stand in a box of their own that scrolls (Issue #74).
//
// Plain JavaScript with no herdr-app import, so it runs under node (see
// tests/scroll-boxes.test.js). A scroll area capped only by max_h never
// scrolls in herdr-app: on the host it reports a content size equal to its
// viewport, so what lies past the cap cannot be reached (Issue #66's probe).
// A box of fixed height does scroll. So, as for the ready rows (reveal.js),
// a content longer than its threshold stands in a box of fixed height that
// scrolls, and a shorter one stands with no box and no cap, reached by the
// screen's or the column's own scroll. The thresholds only choose between
// those two; neither cuts anything, except in the centre's foot, which does
// not scroll: there the unboxed text is kept short and free of line breaks,
// so its height stays under the box's.

/** More range lines than this stand in the full list's box (h(240)). */
export const RANGE_LIST_BOX_LINES = 6;
/** More pull request rows than this stand in their box (h(320)). */
export const PR_BOX_ROWS = 4;
/** A question longer than this many characters stands in its box (h(96)). */
export const QUESTION_BOX_CHARS = 160;
/** The send foot's texts longer than this many characters together stand in its box (h(96)). */
export const SEND_BOX_CHARS = 120;

// The line breaks a text may hold; any one of them boxes the send foot.
const LINE_BREAK = /[\n\r\u000b\u000c\u0085\u2028\u2029]/;

const chars = (text) => [...text].length;

/** Whether the open full range list stands in its box. @param {unknown[]} list (range-pick.js rangeList) */
export function rangeListBoxed(list) {
  return Array.isArray(list) && list.length > RANGE_LIST_BOX_LINES;
}

/** Whether the pull request rows stand in their box. @param {{ok: boolean, rows?: unknown[]}} prs (prs.js readPullRequests) */
export function prRowsBoxed(prs) {
  return !!prs && prs.ok === true && Array.isArray(prs.rows) && prs.rows.length > PR_BOX_ROWS;
}

/** Whether a card's question stands in its box. @param {unknown} text */
export function questionBoxed(text) {
  return typeof text === "string" && chars(text) > QUESTION_BOX_CHARS;
}

/**
 * Whether the send foot's texts (the shown line, the detail; null is
 * nothing) stand in their box: any line break, or too long together.
 * @param {(string|null)[]} texts
 */
export function sendBoxed(texts) {
  if (!Array.isArray(texts)) return false;
  const shown = texts.filter((t) => typeof t === "string");
  if (shown.some((t) => LINE_BREAK.test(t))) return true;
  return shown.reduce((n, t) => n + chars(t), 0) > SEND_BOX_CHARS;
}

/**
 * The child of the range list's box to reveal for the keys' cursor: the
 * line's index among the list's lines, while the list is boxed and the
 * line is in it; else null (unboxed lines stand in the part).
 * @param {unknown[]} list (range-pick.js rangeList)
 * @param {number|null} k (range-pick.js rangeListRowAt)
 */
export function rangeListReveal(list, k) {
  if (!rangeListBoxed(list) || !Number.isInteger(k) || k < 0 || k >= list.length) return null;
  return k;
}
