// Whether the centre pane holds more below what is in view (Issue #229).
//
// Plain JavaScript with no herdr-app import, so it runs under node (see
// tests/centre-more-below.test.js). The centre's bar shows only while the
// pane is scrolled or hovered (Scrollbar mode "hover", gpui-kit.d.ts
// ScrollbarMode), so a short marker under the pane says that more lies
// below, drawn only while the pane holds more than fits and its end is not
// in view. That is read from the pane's ScrollHandle (gpui-kit.d.ts,
// ScrollPosition): the area is at its end when
// `offset().y + viewport_size().height >= content_size().height - 1`. The
// values are the last layout's and all zero before the first frame, which
// reads as nothing below.

/**
 * How often a tick compares the drawn marker with the handle (main.js
 * followCentreEnd): scrolling does not render the screen by itself.
 */
export const CENTRE_END_MS = 250;
/** The id of the marker's element. */
export const MORE_BELOW_ID = "centre-more-below";
/** The marker's words. */
export const MORE_BELOW_WORDS = "More below ↓";

function read(f) {
  try {
    return typeof f === "function" ? f() : null;
  } catch {
    return null;
  }
}

/**
 * True when the area behind `pos` holds more than fits and its end is not in
 * view; false for anything unreadable.
 * @param {{offset?: () => {y: number}, viewport_size?: () => {height: number}, content_size?: () => {height: number}}|null|undefined} pos
 */
export function moreBelow(pos) {
  if (pos === null || (typeof pos !== "object" && typeof pos !== "function")) return false;
  const off = read(pos.offset?.bind(pos));
  const view = read(pos.viewport_size?.bind(pos));
  const content = read(pos.content_size?.bind(pos));
  const y = off?.y;
  const h = view?.height;
  const c = content?.height;
  if (![y, h, c].every((v) => typeof v === "number" && Number.isFinite(v))) return false;
  if (h <= 0 || c <= h + 1) return false;
  return y + h < c - 1;
}
