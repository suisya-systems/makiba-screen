// The label of a range that ended with tasks still open (Issue #150): a
// replaced range takes no new Issue, but the tasks it started go on, and
// makiba's word for it is the same "ended" as for one that is all done.
// Such a range is drawn with the screen's own words and in the look of a
// range in progress. Its `status` stays "ended": it still offers no change.
//
// Plain JavaScript with no herdr-app import, so it runs under node (see
// tests/range-label.test.js).
import { modelLanguage } from "./hand-merges.js";

/** The screen's own words (the model sends none for this), approved with #150's design. */
export const ENDED_OPEN_WORDS = Object.freeze({ en: "finishing started tasks", ja: "着手分のみ進行中" });

function isPlainObject(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

function isText(v) {
  return typeof v === "string" && v !== "";
}

/** Whether a range (ranges[]) ended and has tasks not closed. */
export function endedWithOpenTasks(g) {
  return isPlainObject(g) && g.status === "ended" && Number.isInteger(g.open_runs) && g.open_runs > 0;
}

/**
 * A range with its label told apart, or the range itself where nothing is
 * to change. The row's tag and the sidebar's line change where the model
 * says ended; the range's status words where they are text and say no more
 * than the row's tag does, so words of their own are kept. Words that cannot
 * be read stay as sent, for their reader to mark.
 */
export function labelledRange(g, words) {
  if (!endedWithOpenTasks(g)) return g;
  const out = { ...g };
  for (const k of ["row", "line"]) {
    if (isPlainObject(g[k]) && g[k].state === "ended" && isText(g[k].state_words)) out[k] = { ...g[k], state: "in_progress", state_words: words };
  }
  const tag = isPlainObject(g.row) && typeof g.row.state_words === "string" ? g.row.state_words : null;
  const said = g.status_words;
  if (isText(said) && (tag === null || said.toLowerCase() === tag.toLowerCase())) out.status_words = words;
  return out;
}

/** The model with every range labelled (the model itself when none changes). */
export function labelledModel(model) {
  if (!isPlainObject(model) || !Array.isArray(model.ranges) || !model.ranges.some(endedWithOpenTasks)) return model;
  const words = ENDED_OPEN_WORDS[modelLanguage(model)];
  return { ...model, ranges: model.ranges.map((g) => labelledRange(g, words)) };
}
