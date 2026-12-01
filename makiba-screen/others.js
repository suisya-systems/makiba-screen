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
 * The range band from the model and readRanges(model)'s result.
 * @returns {{ok: false, error: string}
 *   | {ok: true,
 *      selected: object[], selectedMarks: string[], partMarks: string[],
 *      others: {id: number|null, text: string, change: boolean, changeWords: string|null, mark: boolean}[],
 *      runsMark: string|null, more: {count: number, text: string}|null}}
 */
export function readRangeBand(model, ranges) {
  if (!ranges || ranges.ok !== true) {
    return { ok: false, error: ranges && typeof ranges.error === "string" ? ranges.error : "the ranges are unreadable" };
  }
  const m = isPlainObject(model) ? model : {};
  const entries = Array.isArray(m.ranges) ? m.ranges : [];
  const selectedOf = new Map();
  for (const g of entries) if (isPlainObject(g) && isCount(g.id)) selectedOf.set(g.id, g.selected);

  // The selected range, and any range the screen cannot classify (no
  // boolean `selected`), drawn in full so that it is never dropped.
  const selected = [];
  const selectedMarks = [];
  for (const r of ranges.rows) {
    const s = selectedOf.get(r.id);
    if (s === true) selected.push(r);
    else if (typeof s !== "boolean") {
      selected.push(r);
      selectedMarks.push(`range ${r.id} · not in the model: ranges[].selected`);
    }
  }

  const partMarks = [];
  const drawn = new Set(selected.map((r) => r.id));
  const byId = new Map(ranges.rows.map((r) => [r.id, r]));
  const others = [];
  if (!own(m, "others")) partMarks.push("not in the model: others");
  else if (!Array.isArray(m.others)) partMarks.push("others unreadable: not a list");
  else {
    m.others.forEach((id, i) => {
      if (!isCount(id)) {
        others.push({ id: null, text: `others[${i}] · unreadable: not a range id`, change: false, changeWords: null, mark: true });
        return;
      }
      const r = byId.get(id);
      if (!r) {
        others.push({ id, text: `range ${id} · not in the model: ranges[] has no range ${id}`, change: false, changeWords: null, mark: true });
        return;
      }
      if (drawn.has(id)) {
        others.push({ id, text: `range ${id} · drawn above`, change: false, changeWords: null, mark: true });
        return;
      }
      drawn.add(id);
      const status = entries.find((g) => isPlainObject(g) && g.id === id);
      const text = [r.heading, r.project, status.status_words, ...(typeof status.budget_words === "string" ? [status.budget_words] : [])].join(" · ");
      others.push({ id, text, change: r.change, changeWords: r.changeWords, mark: false });
    });
  }

  let more = null;
  if (!own(m, "others_more")) partMarks.push("not in the model: others_more");
  else if (!isCount(m.others_more)) partMarks.push("others_more unreadable: not a count");
  else {
    if (m.others_more > 0) {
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

  const runsMark = others.some((o) => !o.mark) ? "not in the model: runs not closed (ranges[])" : null;
  return { ok: true, selected, selectedMarks, partMarks, others, runsMark, more };
}
