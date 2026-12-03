// The screen's layout (Issue #58): which columns the screen draws at its
// width, and where each of today's parts goes, as makiba's screen.md
// section 2 lays them out (top line and band across the width, then a
// sidebar, the centre and a watch column), in the layout the owner
// approved for #58.
//
// Plain JavaScript with no herdr-app import, so it runs under node (see
// tests/layout.test.js). main.js measures the screen's width (the root's
// on_size_change over the app zoom), asks layoutMode() for the mode, and
// draws the parts layoutRegions() names, building them in BUILD_ORDER so
// the keys' order of the controls (built while drawn) is controlOrder().
//
// - THREE columns from THREE_COLUMNS_FROM: the sidebar (SIDEBAR_PX), the
//   centre (the rest) and the watch column (WATCH_PX).
// - TWO columns from TWO_COLUMNS_FROM: the watch column folds; its parts
//   (failures, ready) are drawn in the centre under the ranges, so no part
//   is lost. Which parts the centre and the watch column show for the
//   sidebar's selection is decided in sidebar.js (Issue #63).
// - ONE column below TWO_COLUMNS_FROM, or while the width is not known:
//   today's screen, drawn as before (layoutRegions gives null).
//
// Nothing here sends, reads makiba or adds a control: the same parts are
// drawn with the same controls, only placed in columns.

/** The sidebar's width, in px at zoom 1. */
export const SIDEBAR_PX = 248;
/** The watch column's width, in px at zoom 1. */
export const WATCH_PX = 360;
/** From this width the screen draws columns; below it, today's one column. */
export const TWO_COLUMNS_FROM = 1024;
/** From this width the watch column is drawn; below it, it folds into the centre. */
export const THREE_COLUMNS_FROM = 1200;

/** The order the regions are built in, so the keys meet their controls in this order. */
export const BUILD_ORDER = Object.freeze(["sidebar", "foot", "centre", "watch"]);

/** The parts that carry controls the keys reach. */
export const CONTROL_PARTS = Object.freeze(["panel", "answers", "ranges", "failures", "ready"]);

const SIDEBAR = Object.freeze(["projects", "views", "settings"]);
const FOOT = Object.freeze(["secretary", "send", "panel"]);

const REGIONS = Object.freeze({
  three: Object.freeze({
    sidebar: SIDEBAR,
    centre: Object.freeze(["answers", "ranges", "one_off", "pull_requests", "placeholders", "ran"]),
    foot: FOOT,
    watch: Object.freeze(["failures", "ready"]),
  }),
  two: Object.freeze({
    sidebar: SIDEBAR,
    centre: Object.freeze(["answers", "ranges", "failures", "ready", "one_off", "pull_requests", "placeholders", "ran"]),
    foot: FOOT,
    watch: Object.freeze([]),
  }),
});

/**
 * The layout at a width (px at zoom 1): "three", "two" or "one". A width
 * that is not a positive number (not measured yet) is "one".
 * @param {number|null|undefined} width
 * @returns {"one"|"two"|"three"}
 */
export function layoutMode(width) {
  if (typeof width !== "number" || !Number.isFinite(width) || width <= 0) return "one";
  if (width >= THREE_COLUMNS_FROM) return "three";
  if (width >= TWO_COLUMNS_FROM) return "two";
  return "one";
}

/**
 * The parts of each region for a mode, or null for "one" (today's screen).
 * The band is drawn across the width above the regions and is not in them.
 * @returns {{sidebar: string[], centre: string[], foot: string[], watch: string[]}|null}
 */
export function layoutRegions(mode) {
  return mode === "three" || mode === "two" ? REGIONS[mode] : null;
}

/**
 * Whether a part is drawn now: the send line only after a press was shown,
 * the panel's line in the foot only while the panel is closed (an open
 * panel's line is on top of the screen), the band only when it is shown;
 * every other part always.
 * @param {string} name
 * @param {{bandShown: boolean, sendShown: boolean, panelClosed: boolean}} flags
 */
export function partShown(name, flags) {
  const f = flags ?? {};
  if (name === "send") return f.sendShown === true;
  if (name === "panel") return f.panelClosed === true;
  if (name === "band") return f.bandShown === true;
  return true;
}

/**
 * The parts in the order they are built (BUILD_ORDER), for "two" and
 * "three"; null for "one".
 * @returns {string[]|null}
 */
export function controlOrder(mode) {
  const regions = layoutRegions(mode);
  if (regions === null) return null;
  return BUILD_ORDER.flatMap((r) => regions[r]);
}
