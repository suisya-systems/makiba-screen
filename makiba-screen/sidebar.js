// The sidebar's entries select what the centre shows (Issue #63; makiba
// docs/design/screen.md section 2: the sidebar "only navigates", the centre
// shows "the view the sidebar selected, by default the selected range").
//
// Plain JavaScript with no herdr-app import, so it runs under node (see
// tests/sidebar-select.test.js). In the column layouts (layout.js, 1024 px
// and wider) the sidebar holds one control per range ("Approved work") and
// one per view (Failures, Issues to start, One-off tasks, Pull requests),
// and the Task history entry (Issue #70, history.js); a press selects what
// the centre shows. The selection is the screen's own
// state: it sends nothing and runs no verb. A range entry shares #57's pick
// (range-pick.js): main.js feeds its press to pickReduce as a press of the
// range's line in the band does, so there is one selected range on the
// screen. The one column (below 1024 px) does not use it.
//
// The words are the model's (readRanges' row text, the views' words); the
// only words added here are marks naming what cannot be read.

import { viewMarkLook } from "./look.js";
import { shownSelected } from "./range-pick.js";
import { toneColor } from "./views.js";

/** The centre before any press: the selected range. */
export const CENTRE_START = Object.freeze({ kind: "range" });

/** The view keys whose entry is a control, and the part each shows in the centre. */
const VIEW_PARTS = Object.freeze({
  failures: "failures",
  issues: "ready",
  one_off: "one_off",
  pull_requests: "pull_requests",
});

/** The watch column's parts (in "two" they are folded into the centre). */
const WATCH_PARTS = Object.freeze(["failures", "ready"]);

/** The Task history entry's control id (Issue #70) and the part it shows. */
const HISTORY_ID = "side-history";

/** The parts the centre ends with, whatever is selected. */
const CENTRE_TAIL = Object.freeze(["placeholders", "ran"]);

function has(o, k) {
  return o !== null && typeof o === "object" && Object.prototype.hasOwnProperty.call(o, k);
}

function isPlainObject(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

function isCount(v) {
  return Number.isInteger(v) && v >= 0;
}

/** Whether a key names a view whose entry is a control. */
export function isViewKey(key) {
  return typeof key === "string" && has(VIEW_PARTS, key);
}

/**
 * The selection after one event:
 *   {type: "range"}             a press of a range entry
 *   {type: "view", key}         a press of a view entry (a key of VIEW_PARTS)
 *   {type: "history"}           a press of the Task history entry (#70)
 *   {type: "settings_changed"}  back to CENTRE_START
 * Anything else (a Refresh's read, an unknown view) leaves it as it is.
 * @returns {{kind: "range"} | {kind: "view", key: string} | {kind: "history"}}
 */
export function centreReduce(state, event) {
  const s =
    isPlainObject(state) && (state.kind === "range" || state.kind === "history" || (state.kind === "view" && isViewKey(state.key)))
      ? state
      : CENTRE_START;
  const e = isPlainObject(event) ? event : {};
  if (e.type === "range") return CENTRE_START;
  if (e.type === "view") return isViewKey(e.key) ? { kind: "view", key: e.key } : s;
  if (e.type === "history") return { kind: "history" };
  if (e.type === "settings_changed") return CENTRE_START;
  return s;
}

/**
 * A sidebar control's id read back: `side-range:<id>`, `side-ranges` (the
 * marked line of a range list that cannot be read: id null),
 * `side-view:<key>` or `side-history`; null for any other id.
 * @returns {{kind: "range", id: number|null} | {kind: "view", key: string} | {kind: "history"} | null}
 */
export function sidebarAction(id) {
  if (typeof id !== "string") return null;
  if (id === HISTORY_ID) return { kind: "history" };
  // The ranges' own line when their list cannot be read: back to the range band.
  if (id === "side-ranges") return { kind: "range", id: null };
  const r = /^side-range:(0|[1-9][0-9]{0,9})$/.exec(id);
  if (r) return { kind: "range", id: Number(r[1]) };
  const v = /^side-view:([a-z_]{1,32})$/.exec(id);
  if (v && isViewKey(v[1])) return { kind: "view", key: v[1] };
  return null;
}

/** The part the centre shows for a selection. */
export function selectionPart(centre) {
  if (isPlainObject(centre) && centre.kind === "view" && isViewKey(centre.key)) return VIEW_PARTS[centre.key];
  if (isPlainObject(centre) && centre.kind === "history") return "history";
  return "ranges";
}

/**
 * The regions for a selection, from layout.js layoutRegions(mode) (null,
 * the one column, stays null): the sidebar with the range entries
 * ("ranges_side") after the projects; the centre with the answer cards,
 * then the selection's part, then the watch column's parts folded into it
 * (in "two") that the selection does not show, then the placeholders and
 * the ran line; the watch column without the selection's part. A part is
 * never in two regions.
 */
export function selectRegions(regions, centre) {
  if (!isPlainObject(regions)) return null;
  const sel = selectionPart(centre);
  const sidebar = [];
  for (const p of regions.sidebar) {
    sidebar.push(p);
    if (p === "projects") sidebar.push("ranges_side");
  }
  if (!sidebar.includes("ranges_side")) sidebar.unshift("ranges_side");
  const folded = regions.centre.filter((p) => WATCH_PARTS.includes(p) && p !== sel);
  const tail = regions.centre.filter((p) => CENTRE_TAIL.includes(p));
  return {
    sidebar,
    centre: ["answers", sel, ...folded, ...tail],
    foot: [...regions.foot],
    watch: regions.watch.filter((p) => p !== sel),
  };
}

/**
 * The range entries from cards.js readRanges' result and the band read for
 * the pick (others.js readRangeBand). A list readRanges cannot read is one
 * marked line, drawn as the control `side-ranges` that brings the range
 * band (and its error) back to the centre, and no range control. Otherwise one control per range, worded as
 * readRanges words it; selected only while the centre shows the range and
 * the band shows that range as selected, so at most one is.
 * @returns {{ok: true, entries: {id: number, text: string, selected: boolean}[]} | {ok: false, text: string}}
 */
export function rangeEntries(ranges, band, centre) {
  if (!ranges || ranges.ok !== true || !Array.isArray(ranges.rows)) {
    const error = ranges && typeof ranges.error === "string" ? ranges.error : "not read";
    return { ok: false, text: `Ranges unreadable: ${error}` };
  }
  const shown = selectionPart(centre) === "ranges" ? shownSelected(band) : null;
  return {
    ok: true,
    entries: ranges.rows.filter((r) => isCount(r.id)).map((r) => ({ id: r.id, text: String(r.text), selected: r.id === shown, status: r.status })),
  };
}

/**
 * The views entries as the sidebar draws them, from views.js readViews():
 * the heading (text), one row per view (a control for a key of VIEW_PARTS,
 * selected when the centre shows it; a text row for any other key), each
 * view's mark and extra lines (text, or a list line when the model sends the
 * list it opens, Issue #107), then the tail: the Task history entry,
 * the control `side-history` (Issue #70), selected while the centre shows it.
 * Each text comes with its colour. An unreadable part is one marked row.
 * @returns {{kind: "heading"|"text"|"control"|"list", id?: string, left: {text: string, color: string},
 *   right: {text: string, color: string}|null, selected?: boolean, list?: object}[]}
 */
export function viewEntries(views, centre, t) {
  // Issue #65: the mark's state rides on the piece, not enumerable,
  // so the pieces compare as before.
  const c = (p) => Object.defineProperty({ text: p.text, color: toneColor(p.tone, t) }, "look", { value: viewMarkLook(p.tone) });
  const selKey = isPlainObject(centre) && centre.kind === "view" ? centre.key : null;
  const historySel = isPlainObject(centre) && centre.kind === "history";
  if (!views || views.ok !== true) {
    // The views' words cannot be read, but each view's part may be: its
    // control stays, named by a mark, so no part is out of reach.
    const error = views && typeof views.error === "string" ? views.error : "not read";
    return [
      { kind: "text", left: { text: `Views unreadable: ${error}`, color: t.blocked }, right: null },
      ...Object.keys(VIEW_PARTS).map((key) => ({
        kind: "control",
        id: `side-view:${key}`,
        left: { text: `not in the model: views.${key}`, color: t.muted },
        right: null,
        selected: key === selKey,
      })),
      { kind: "control", id: HISTORY_ID, left: { text: "not in the model: views_words.history", color: t.muted }, right: null, selected: historySel },
    ];
  }
  const rows = views.heading === null ? [] : [{ kind: "heading", left: c(views.heading), right: null }];
  for (const e of views.entries) {
    if (isViewKey(e.key)) {
      rows.push({ kind: "control", id: `side-view:${e.key}`, left: c(e.name), right: c(e.count), selected: e.key === selKey });
    } else {
      rows.push({ kind: "text", left: c(e.name), right: c(e.count) });
    }
    if (e.mark !== null) rows.push({ kind: "text", left: c(e.mark), right: null });
    for (const x of e.extras) rows.push(x.list ? { kind: "list", left: c(x), right: null, list: x.list } : { kind: "text", left: c(x), right: null });
  }
  for (const x of views.tail) rows.push({ kind: "control", id: HISTORY_ID, left: c(x), right: null, selected: historySel });
  return rows;
}
