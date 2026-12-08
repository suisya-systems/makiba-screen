// Where the keys' cursor on a ready button is revealed (Issue #66).
//
// Plain JavaScript with no herdr-app import, so it runs under node (see
// tests/ready-reveal.test.js). herdr-app's ScrollHandle.scroll_to_item
// reveals only a direct child of its scroll area (gpui-kit.d.ts,
// ScrollHandle), and an area capped only by max_h never scrolls (on the
// host it reports a content size equal to its viewport, Issue #66). In one
// column, more than READY_BOX_ROWS rows stand in a box of fixed height that
// scrolls, and the box is asked for the row; fewer rows stand with no box
// and no cap, all in view of the screen's own scroll. In columns (Issue #58) a box
// nested inside a scrolling column could not keep the row in view: the
// column could only be asked for the whole ready part. So in columns the
// ready part is drawn flat, each row a direct child of its column, and the
// column is asked for the row: one request per key, on one handle.
//
// columnChildren() says what a column's children are; main.js draws them
// in that order, and readyReveal() takes the row's index from the same
// list, so the drawing and the request cannot drift apart.

/** More ready rows than this are drawn in a box of fixed height (one column). */
export const READY_BOX_ROWS = 6;

/**
 * Whether one column draws the ready rows in their scrolling box.
 * @param {{ok: boolean, rows?: object[]}} ready (ready.js readReady)
 */
export function readyBoxed(ready) {
  return !!ready && ready.ok === true && Array.isArray(ready.rows) && ready.rows.length > READY_BOX_ROWS;
}

/** The ready rows drawn until the person asks for the rest (Issue #186). */
export const READY_SHOWN = 10;
/** The control that draws the rest of the ready rows, and folds them again. */
export const READY_ALL_ID = "ready-all";

/**
 * The ready part as it is drawn: herdr-app interrupts a render that runs too
 * long, so more than READY_SHOWN rows are cut to the first ones (the model's
 * order) unless the person opened them. `all` is there when the control is:
 * `hidden` counts the rows a folded part leaves out. A row keeps its number.
 * @param {{ok: boolean, rows?: object[]}} ready (ready.js readReady)
 * @param {boolean} open
 */
export function readyShown(ready, open) {
  if (!ready || ready.ok !== true || ready.rows.length <= READY_SHOWN) return ready;
  const rows = open === true ? ready.rows : ready.rows.slice(0, READY_SHOWN);
  return { ...ready, rows, all: { open: open === true, hidden: ready.rows.length - READY_SHOWN } };
}

/**
 * The ready part's children when drawn flat in a column, in order.
 * @param {{ok: boolean, heading?: string|null, rows?: {n: number}[], moreWords?: string[], all?: object}} ready (readyShown)
 * @returns {({kind: "heading"}|{kind: "row", n: number}|{kind: "all"}|{kind: "words", text: string}|{kind: "error"})[]}
 */
export function readyChildren(ready) {
  if (!ready || ready.ok !== true) return [{ kind: "error" }];
  const out = [];
  if (ready.heading !== null && ready.heading !== undefined) out.push({ kind: "heading" });
  for (const r of ready.rows) out.push({ kind: "row", n: r.n });
  if (ready.all) out.push({ kind: "all" });
  for (const text of ready.moreWords) out.push({ kind: "words", text });
  return out;
}

/**
 * A column's children, in order: one per shown part, except the ready
 * part, whose children stand in its place.
 * @param {string[]} shown the parts of the column drawn now (layout.js)
 * @returns {({kind: "part", name: string}|ReturnType<typeof readyChildren>[number])[]}
 */
export function columnChildren(shown, ready) {
  return shown.flatMap((name) => (name === "ready" ? readyChildren(ready) : [{ kind: "part", name }]));
}

/**
 * Where to reveal ready row `row` ("all": the control after the rows): the
 * scroll area ("box" in one column, else the "watch" or "centre" column that
 * holds the ready part) and the index of the direct child to ask for; null
 * when there is nothing to reveal (in one column, when the rows are not in a
 * box, and for the control, which stands under the box).
 * @param {{mode: string, shown?: {watch: string[], centre: string[]}, ready?: object, row: number|"all"|null}} at
 * @returns {{area: "box"|"watch"|"centre", index: number}|null}
 */
export function readyReveal({ mode, shown, ready, row }) {
  const control = row === "all";
  if (!control && (!Number.isInteger(row) || row < 0)) return null;
  if (control && mode === "one") return null;
  if (mode === "one") return readyBoxed(ready) && row < ready.rows.length ? { area: "box", index: row } : null;
  if (mode !== "two" && mode !== "three") return null;
  for (const area of ["watch", "centre"]) {
    const parts = shown && Array.isArray(shown[area]) ? shown[area] : [];
    if (!parts.includes("ready")) continue;
    const index = columnChildren(parts, ready).findIndex((c) => (control ? c.kind === "all" : c.kind === "row" && c.n === row));
    return index >= 0 ? { area, index } : null;
  }
  return null;
}
