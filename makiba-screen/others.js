// The range band: the selected range first, then the other ranges' lines
// and how many are left (Issue #28; makiba docs/design/screen.md 2.1, 3.5).
//
// Plain JavaScript with no herdr-app import, so it runs under node (see
// tests/others.test.js). main.js draws what readRangeBand() returns.
//
// The model picks the ranges (makiba src/screen.rs ranges()): ranges[].selected
// marks the selected one, `others` lists at most three other range ids
// (flagged ones first) and `others_more` counts the rest. The words are the
// model's (heading, status_words, budget_words, change.words, through
// cards.js readRanges); the only English added here are marks naming a field
// the model does not send or that cannot be read, so nothing is dropped
// silently.
//
// Issue #47 (makiba#1192): the fold line is the model's others_words.more
// and each range's open-tasks line its ranges[].open_runs_words, both null
// when there is nothing to say. Each is read on its own, as an own property:
// null draws nothing; absent or unreadable keeps a visible mark. With no
// others_words at all (an older makiba) the band is drawn as before.

import { sendsTotalWords } from "./projects.js";
import { totalWordsOf } from "./cards.js";

/** The model parts this module draws (ranges is drawn with them, cards.js reads it). */
export const OTHERS_PARTS = Object.freeze(["others", "others_more"]);

function isPlainObject(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

function isCount(v) {
  return Number.isInteger(v) && v >= 0;
}

function own(obj, key) {
  return Object.prototype.hasOwnProperty.call(obj, key);
}

/**
 * A range's open-tasks line from ranges[].open_runs_words (Issue #47).
 * @returns {{absent: boolean, open: {text: string, mark: boolean}|null}}
 */
function readOpen(g) {
  if (!own(g, "open_runs_words")) return { absent: true, open: null };
  const w = g.open_runs_words;
  if (w === null) return { absent: false, open: null };
  if (typeof w === "string") return { absent: false, open: { text: w, mark: false } };
  return { absent: false, open: { text: `range ${g.id} · open_runs_words unreadable: not words`, mark: true } };
}

/**
 * The range band from the model and readRanges(model)'s result.
 * @returns {{ok: false, error: string}
 *   | {ok: true,
 *      selected: object[] (readRanges' rows, each with open: {text, mark}|null),
 *      selectedMarks: string[], partMarks: string[],
 *      others: {id: number|null, text: string, change: boolean, changeWords: string|null, mark: boolean,
 *               open: {text: string, mark: boolean}|null}[],
 *      runsMark: string|null, more: {count: number|null, text: string}|null}}
 */
export function readRangeBand(model, ranges) {
  if (!ranges || ranges.ok !== true) {
    return { ok: false, error: ranges && typeof ranges.error === "string" ? ranges.error : "the ranges are unreadable" };
  }
  const m = isPlainObject(model) ? model : {};
  const entries = Array.isArray(m.ranges) ? m.ranges : [];
  const selectedOf = new Map();
  const entryOf = new Map();
  for (const g of entries) {
    if (isPlainObject(g) && isCount(g.id)) {
      selectedOf.set(g.id, g.selected);
      entryOf.set(g.id, g);
    }
  }

  // The selected range, and any range the screen cannot classify (no
  // boolean `selected`), drawn in full so that it is never dropped.
  // Its open-tasks line: a makiba that sends others_words (makiba#1192)
  // sends open_runs_words on every range, so one missing there is marked;
  // an older makiba (no others_words) never drew a mark here and draws none.
  const newer = own(m, "others_words");
  // A makiba that sends others_words sends budget_words on every range (#59);
  // cards.js reads an absent one as null, so it is marked here.
  const budgetAbsent = (g) => newer && isPlainObject(g) && !own(g, "budget_words");
  // total_words (makiba#1216) is drawn on the selected range's card (Issue
  // #73) and on each other line (Issue #83); an absent one is marked only
  // when the answer's makiba sends it (projects.js sendsTotalWords), as one
  // before #1216 does not.
  const sendsTotal = sendsTotalWords(m);
  const totalAbsent = (g) => newer && sendsTotal && isPlainObject(g) && !own(g, "total_words");
  const selectedOpen = (id) => {
    const o = readOpen(entryOf.get(id));
    if (o.absent && newer) return { text: `range ${id} · not in the model: open_runs_words`, mark: true };
    return o.open;
  };
  const selected = [];
  const selectedMarks = [];
  for (const r of ranges.rows) {
    const s = selectedOf.get(r.id);
    if (s === true || typeof s !== "boolean") {
      if (budgetAbsent(entryOf.get(r.id))) selectedMarks.push(`range ${r.id} · not in the model: budget_words`);
      if (totalAbsent(entryOf.get(r.id))) selectedMarks.push(`range ${r.id} · not in the model: total_words`);
    }
    if (s === true) selected.push({ ...r, open: selectedOpen(r.id) });
    else if (typeof s !== "boolean") {
      selected.push({ ...r, open: selectedOpen(r.id) });
      selectedMarks.push(`range ${r.id} · not in the model: ranges[].selected`);
    }
  }

  const partMarks = [];
  const drawn = new Set(selected.map((r) => r.id));
  const byId = new Map(ranges.rows.map((r) => [r.id, r]));
  const others = [];
  let openAbsent = false;
  if (!own(m, "others")) partMarks.push("not in the model: others");
  else if (!Array.isArray(m.others)) partMarks.push("others unreadable: not a list");
  else {
    m.others.forEach((id, i) => {
      if (!isCount(id)) {
        others.push({ id: null, text: `others[${i}] · unreadable: not a range id`, change: false, changeWords: null, mark: true, open: null });
        return;
      }
      const r = byId.get(id);
      if (!r) {
        others.push({ id, text: `range ${id} · not in the model: ranges[] has no range ${id}`, change: false, changeWords: null, mark: true, open: null });
        return;
      }
      if (drawn.has(id)) {
        others.push({ id, text: `range ${id} · drawn above`, change: false, changeWords: null, mark: true, open: null });
        return;
      }
      drawn.add(id);
      const status = entryOf.get(id);
      const budget = typeof status.budget_words === "string" ? [status.budget_words] : budgetAbsent(status) ? ["not in the model: budget_words"] : [];
      // The range's total right after its budget words (Issue #83).
      const total = totalAbsent(status) ? ["not in the model: total_words"] : totalWordsOf(status);
      const text = [r.heading, r.project, r.statusWords, ...budget, ...total].join(" · ");
      const o = readOpen(status);
      if (o.absent) openAbsent = true;
      others.push({ id, text, change: r.change, changeWords: r.changeWords, mark: false, open: o.open, status: r.status, cells: r.cells });
    });
  }

  // The fold line's words (others_words.more), read apart from the count.
  let words = null;
  if (own(m, "others_words")) {
    const ow = m.others_words;
    if (!isPlainObject(ow)) partMarks.push("others_words unreadable: not an object");
    else if (!own(ow, "more")) words = { text: "not in the model: others_words.more" };
    else if (ow.more === null) words = { text: null };
    else if (typeof ow.more === "string") words = { text: ow.more };
    else words = { text: "others_words.more unreadable: not words" };
  }

  let more = null;
  const count = isCount(m.others_more) ? m.others_more : null;
  if (words !== null && words.text !== null) {
    const absent = words.text === "not in the model: others_words.more" && count !== null;
    more = { count, text: absent ? `others_more: ${count} · ${words.text}` : words.text };
  }
  if (!own(m, "others_more")) partMarks.push("not in the model: others_more");
  else if (!isCount(m.others_more)) partMarks.push("others_more unreadable: not a count");
  else {
    if (words === null && m.others_more > 0) {
      more = {
        count: m.others_more,
        text: `others_more: ${m.others_more} · not in the model: words for "and N more ranges"`,
      };
    }
    const hidden = ranges.rows.filter((r) => !drawn.has(r.id)).length;
    if (hidden !== m.others_more) {
      partMarks.push(`ranges[] has ${hidden} ranges not drawn, others_more says ${m.others_more}`);
    }
  }

  const runsMark = openAbsent ? "not in the model: runs not closed (ranges[])" : null;
  return { ok: true, selected, selectedMarks, partMarks, others, runsMark, more };
}
