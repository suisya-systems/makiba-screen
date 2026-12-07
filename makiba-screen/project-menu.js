// The project dropdown (Issue #108): one control in place of the project
// entries, and the list it opens. Plain JavaScript with no herdr-app import,
// so it runs under node. The list's rows are project-filter.js
// projectEntries'; the open state is the screen's own and sends nothing.

import { ALL_ID, projectAction } from "./project-filter.js";

/** The dropdown control's id. */
export const MENU_ID = "side-projects:menu";

/** More choices than this stand in the list's box that scrolls. */
export const MENU_BOX_CHOICES = 6;

/** The row the control shows: the chosen entry of projectEntries' rows. */
export function chosenRow(rows) {
  return rows.find((r) => r.kind === "control" && r.selected) ?? rows.find((r) => r.id === ALL_ID) ?? null;
}

/** Whether the list stands in its box. */
export function menuBoxed(rows) {
  return rows.filter((r) => r.kind === "control").length > MENU_BOX_CHOICES;
}

/** The index of the row of control `id` among the list's rows, or null. */
export function menuReveal(rows, id) {
  if (!menuBoxed(rows)) return null;
  const i = rows.findIndex((r) => r.id === id);
  return i < 0 ? null : i;
}

/**
 * What a key does while the list is open: the cursor moves among the list's
 * controls only (wrapping), Enter or Space presses, Escape closes. `key` is
 * the key's name, or "next" / "prev" for the screen's Tab / Shift-Tab
 * actions; a "tab" key itself is left alone, as conversation.js screenKey
 * leaves it.
 * @returns {{handled: boolean, cursor: number, press: string|null, close: boolean}}
 */
export function menuKey({ controls, cursor, key: name }) {
  const key = typeof name === "string" ? name.toLowerCase() : "";
  const at = controls.map((c, i) => (projectAction(c.id) === null ? -1 : i)).filter((i) => i >= 0);
  const none = { handled: false, cursor, press: null, close: false };
  if (key === "escape") return { ...none, handled: true, close: true };
  if (at.length === 0) return none;
  const here = at.indexOf(cursor);
  const go = (step) => ({ ...none, handled: true, cursor: at[here < 0 ? 0 : (here + step + at.length) % at.length] });
  if (["down", "right", "l", "next"].includes(key)) return go(1);
  if (["up", "left", "h", "prev"].includes(key)) return go(-1);
  if (["enter", "space", " "].includes(key)) {
    return here < 0 ? go(0) : { ...none, handled: true, press: controls[cursor].id };
  }
  return none;
}
