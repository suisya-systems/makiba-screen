// Where a card's actions stand (Issue #126).
import { SPACE } from "./parts.js";

/** A card's footer row: its actions at the right end, in order; none, no row. */
export function actionRow(h_flex, controls, gap = SPACE.label) {
  const drawn = controls.filter((c) => c !== null);
  return drawn.length === 0 ? [] : [h_flex().w_full().justify_end().items_center().gap(gap).flex_wrap().children(drawn)];
}

/**
 * The label's line: the state's pieces at the left and, where a card has
 * one action only, that action at the right end. The auto margin keeps it
 * at the right also when it wraps to a line of its own.
 */
export function labelRow(h_flex, div, left, action = null) {
  if (action === null) return left.length === 0 ? [] : [h_flex().w_full().gap(SPACE.pieces).items_center().flex_wrap().children(left)];
  if (left.length === 0) return actionRow(h_flex, [action]);
  return [h_flex().w_full().gap(SPACE.pieces).items_center().flex_wrap().children(left).child(div().flex_none().ml_auto().child(action))];
}
