// The confirmations' spacing, in one place (Issue #126), in px.
import { SPACE } from "./parts.js";

export const CONFIRM_SPACE = Object.freeze({
  groups: SPACE.blocks, // between the question, the field and the buttons
  rule: SPACE.blocks, // on each side of the dividing line
  buttons: SPACE.pieces, // between Cancel and Send
  label: SPACE.label, // from a label to its box, and between the lines of one group
});

/** A confirmation's groups (arrays of elements), one under the other; an empty group takes no space. */
export function confirmGroups(v_flex, groups) {
  const drawn = groups.filter((g) => g.length > 0);
  return v_flex()
    .w_full()
    .gap(CONFIRM_SPACE.groups)
    .children(drawn.map((g) => v_flex().w_full().gap(CONFIRM_SPACE.label).children(g)));
}

/** confirmGroups under the dividing line; `above` is the gap the parent leaves over it. */
export function confirmUnderRule(v_flex, color, above, groups) {
  return confirmGroups(v_flex, groups)
    .mt(Math.max(0, CONFIRM_SPACE.rule - above))
    .pt(CONFIRM_SPACE.rule)
    .border_t(1)
    .border_color(color);
}
