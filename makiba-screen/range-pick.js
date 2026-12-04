// The screen's own choice of range (Issue #57; makiba docs/design/screen.md
// 2.1, the row "The range"): pressing another range's line selects it, and
// "and N more ranges" opens the full list of them in place.
//
// Plain JavaScript with no herdr-app import, so it runs under node (see
// tests/range-pick.test.js). The pick is the screen's memory only: it sends
// nothing to makiba and runs no verb. It survives a Refresh while its range
// is still in the model; otherwise the screen falls back to the model's own
// ranges[].selected.
//
// The band itself is still read by others.js readRangeBand: pickedModel()
// gives it the model with only ranges[].selected and `others` rewritten, and
// only when the model is in a form readRangeBand draws without a mark, so
// every mark of a model that does not agree with itself is kept.

import { totalWordsOf } from "./cards.js";
import { sendsTotalWords } from "./projects.js";

/** The pick before any press: the model's own selection, the list closed. */
export const PICK_START = Object.freeze({ id: null, list: false });

function isPlainObject(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

function isCount(v) {
  return Number.isInteger(v) && v >= 0;
}

function own(obj, key) {
  return Object.prototype.hasOwnProperty.call(obj, key);
}

function rangeIds(model) {
  const m = isPlainObject(model) ? model : {};
  const list = own(m, "ranges") && Array.isArray(m.ranges) ? m.ranges : [];
  return list.filter((g) => isPlainObject(g) && own(g, "id") && isCount(g.id)).map((g) => g.id);
}

/**
 * The pick after one event:
 *   {type: "pick", id}          a press on a drawn range line; closes the list
 *   {type: "open_list"}         a press on "and N more ranges"
 *   {type: "read", model}       a readable model after a Refresh
 *   {type: "settings_changed"}  the settings changed: back to PICK_START
 * Anything else leaves the pick as it is.
 * @returns {{id: number|null, list: boolean}}
 */
export function pickReduce(state, event) {
  const s = isPlainObject(state) ? state : PICK_START;
  const e = isPlainObject(event) ? event : {};
  if (e.type === "pick") return isCount(e.id) ? { id: e.id, list: false } : s;
  if (e.type === "open_list") return { id: s.id, list: true };
  if (e.type === "settings_changed") return PICK_START;
  if (e.type === "read") {
    const ids = rangeIds(e.model);
    const id = s.id !== null && ids.includes(s.id) ? s.id : null;
    const m = isPlainObject(e.model) ? e.model : {};
    const more = own(m, "others_more") && isCount(m.others_more) && m.others_more > 0;
    return { id, list: s.list === true && more };
  }
  return s;
}

// The model's own selected range id, when the model is in the form the
// rewrite needs (see pickedModel), else null.
function cleanSelected(m) {
  if (!own(m, "ranges") || !Array.isArray(m.ranges)) return null;
  const ids = [];
  let selected = null;
  for (const g of m.ranges) {
    if (!isPlainObject(g) || !own(g, "id") || !isCount(g.id) || !own(g, "selected")) return null;
    if (ids.includes(g.id)) return null;
    ids.push(g.id);
    if (g.selected === true) {
      if (selected !== null) return null;
      selected = g.id;
    } else if (g.selected !== false) return null;
  }
  if (selected === null) return null;
  if (!own(m, "others") || !Array.isArray(m.others)) return null;
  const seen = new Set();
  for (const id of m.others) {
    if (!isCount(id) || !ids.includes(id) || id === selected || seen.has(id)) return null;
    seen.add(id);
  }
  if (!own(m, "others_more") || !isCount(m.others_more)) return null;
  if (ids.length - 1 - seen.size !== m.others_more) return null;
  return selected;
}

/**
 * The model the range band is read from for a pick: the model itself when
 * nothing is picked, the pick is the model's own selection, or the model
 * does not agree with itself (readRangeBand then marks it as today).
 * Otherwise a copy with the picked range selected and the previous one first
 * among the lines; the lines are cut to the model's own number, so
 * others_more and its words stay true.
 * `prev` is the range shown as selected when the person pressed (main.js
 * keeps it): it comes first, so that after several picks the range shown
 * before is still among the lines; without it, the model's own selection.
 */
export function pickedModel(model, id, prev = null) {
  if (!isCount(id) || !isPlainObject(model)) return model;
  const selected = cleanSelected(model);
  const ids = rangeIds(model);
  if (selected === null || !ids.includes(id)) return model;
  const first = isCount(prev) && prev !== id && ids.includes(prev) ? [prev] : [];
  if (selected === id && first.length === 0) return model;
  const order = [...first, selected, ...model.others].filter((o, i, all) => o !== id && all.indexOf(o) === i);
  const others = order.slice(0, model.others.length);
  return {
    ...model,
    ranges: model.ranges.map((g) => ({ ...g, selected: g.id === id })),
    others,
  };
}

/** The one range a read band shows as selected, or null (none, several, unreadable). */
export function shownSelected(band) {
  if (!band || band.ok !== true || band.selected.length !== 1) return null;
  return band.selected[0].id;
}

/**
 * The full list "and N more ranges" opens: every range read by readRanges
 * but the ones drawn as selected, in ranges[] order, worded as an other
 * line is (heading · project · status words · budget words · total words), then the
 * range's open-tasks words (#59); a key a newer makiba leaves out is marked.
 * @returns {{id: number, text: string}[]}
 */
export function rangeList(model, ranges, band) {
  if (!ranges || ranges.ok !== true) return [];
  const m = isPlainObject(model) ? model : {};
  const entries = Array.isArray(m.ranges) ? m.ranges : [];
  const selected = new Set(band && band.ok === true ? band.selected.map((r) => r.id) : []);
  // A makiba that sends others_words sends budget_words and open_runs_words
  // on every range (#59): one absent is marked; the open-tasks words are on
  // the line, as a folded range has no other place to show them.
  const newer = Object.prototype.hasOwnProperty.call(m, "others_words");
  // total_words is marked when absent only if the answer's makiba sends it.
  const sendsTotal = sendsTotalWords(m);
  const lines = [];
  for (const r of ranges.rows) {
    if (selected.has(r.id)) continue;
    const g = entries.find((e) => isPlainObject(e) && e.id === r.id) ?? {};
    const own = (k) => Object.prototype.hasOwnProperty.call(g, k);
    const words = [r.heading, r.project, r.statusWords];
    if (typeof g.budget_words === "string") words.push(g.budget_words);
    else if (newer && !own("budget_words")) words.push("not in the model: budget_words");
    // The range's total right after its budget words (Issue #83).
    if (newer && sendsTotal && !own("total_words")) words.push("not in the model: total_words");
    else words.push(...totalWordsOf(g));
    if (typeof g.open_runs_words === "string") words.push(g.open_runs_words);
    else if (newer && !own("open_runs_words")) words.push("not in the model: open_runs_words");
    else if (own("open_runs_words") && g.open_runs_words !== null) words.push("open_runs_words unreadable: not words");
    lines.push({ id: r.id, text: words.join(" · ") });
  }
  return lines;
}

/**
 * The control the keys' cursor goes to after a press of a range line or the
 * fold (the lines and the list change the controls' order, so the old index
 * could point at another control, e.g. an "Ask to start"), decided from the
 * band read after the press: the fold ("more") aims at the list's first
 * line; a pick at the line of the range shown before (`prev`), else the
 * first range line. null: no range control will be drawn.
 * @returns {{id: string, inList: boolean}|null}
 */
export function pickAim(kind, band, list, prev) {
  if (kind === "more") {
    return Array.isArray(list) && list.length > 0 ? { id: `pick:${list[0].id}`, inList: true } : null;
  }
  const lines = band && band.ok === true ? band.others.filter((o) => !o.mark && isCount(o.id)) : [];
  const line = lines.find((o) => o.id === prev) ?? lines[0];
  return line ? { id: `pick:${line.id}`, inList: false } : null;
}

/**
 * One control drawn (main.js control()): whether it gets the cursor's
 * border, and the cursor and aim after it. While an aim is pending no
 * control but the aimed one gets the border, and drawing the aimed one
 * puts the cursor on it, so the border and Enter never point at different
 * controls.
 * @param {{cursor: number, aim: {id: string, inList: boolean}|null}} at
 * @param {number} i the control's index in draw order
 * @param {{id: string, inList: boolean}} control
 * @returns {{border: boolean, cursor: number, aim: {id: string, inList: boolean}|null}}
 */
export function drawCursor({ cursor, aim }, i, control) {
  if (aim !== null && aim !== undefined) {
    if (control.id === aim.id && control.inList === aim.inList) return { border: true, cursor: i, aim: null };
    return { border: false, cursor, aim };
  }
  return { border: i === cursor, cursor, aim: null };
}

/**
 * Where the keys' cursor is in the full list: the index among the drawn
 * controls marked inList of the one under the cursor, or null when the
 * cursor is not on a line of the list.
 */
export function rangeListRowAt(controls, cursor) {
  if (!Array.isArray(controls) || !Number.isInteger(cursor)) return null;
  const c = controls[cursor];
  if (!c || c.inList !== true) return null;
  return controls.slice(0, cursor).filter((x) => x && x.inList === true).length;
}
