// The screen's drawing parts (Issue #139): the cards, the round labels, the
// corners of what can be pressed, and the spacing. Every other module draws
// with these and rounds no corner and writes no spacing number of its own
// (tests/shared-parts.test.js).
//
// Imports nothing of herdr-app: each part styles the element it is given, so
// it runs under node.

/** The screen's spacing, in px at zoom 1. */
export const SPACE = Object.freeze({
  hair: 1, // a compact button, over and under its words
  lines: 2, // between the lines of one entry
  rows: 4, // between the entries of a part, and from a mark to its words
  label: 6, // inside a label, and between the buttons of a card
  pieces: 8, // between pieces side by side, and between the items of a column
  blocks: 12, // a card's padding, and between the blocks inside a card
  cards: 16, // between cards and columns, and around them
});

/** How far an entry stands in from the left, in px: under its range, and under a group of it. */
export const INDENT = Object.freeze({ entry: 12, nested: 28, row: 4 });

/** A card on the ground (Issue #65); `border`: its border's colour. */
export function card(el, t, border = t.border) {
  return el.p(SPACE.blocks).rounded_lg().border(1).border_color(border).bg(t.background ?? t.surface).shadow_sm();
}

/**
 * A round label, one shape in three paints: "filled" (needs you, on the
 * accent), "outlined" (any other state) and "count" (a heading's number).
 */
export function roundLabel(el, t, paint) {
  const label = el.flex_none().px(10).py(2).rounded_full().text_xs();
  if (paint === "filled") return label.bg(t.accent_ground).text_color(t.accent_foreground).font_weight(600);
  if (paint === "count") return label.bg(t.hover).font_family("Geist Mono").text_color(t.muted);
  return label.border(1).border_color(t.border);
}

/** The frame of what can be pressed or typed in (Issue #126): a rectangle with rounded corners (look.js paints). */
export function pressable(el, paint) {
  return el.rounded(6).border(paint.border).border_color(paint.borderColor).bg(paint.bg);
}

/** The bar of the chosen one of several buttons (Issue #164), drawn over the button's own lower padding: no size changes. */
export function chosenBar(el, t) {
  return el.absolute().bottom_0().left(SPACE.pieces).right(SPACE.pieces).h(3).bg(t.solid ?? t.foreground);
}

/** A box with nothing in it (Issue #274): the part of a bar whose length is not known. */
export function emptyBox(el, t) {
  return el.border(1).border_color(t.foreground);
}

/** One cell of a bar. */
export function barCell(el, height, color) {
  return el.w(4).h(height).rounded(1).bg(color);
}
