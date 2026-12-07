// The ranges that wait for the person's approval (Issue #131): one card per
// proposed range, drawn with the answer cards and the merge cards.
//
// Plain JavaScript with no herdr-app import, so it runs under node (see
// tests/range-waiting.test.js). main.js draws what readWaitingRanges()
// returns, with the approve control of range-approve.js (Issue #96) in the
// card. A range is here only while the model sends it as proposed.
import { modelLanguage } from "./hand-merges.js";
import { RANGE_APPROVE_WORDS, isRangeId } from "./range-approve.js";

/** The screen's own words (the model sends none for this), approved with #162's design. */
export const STILL_READING_WORDS = Object.freeze({
  en: "makiba is still reading it, so it cannot be approved yet",
  ja: "makiba が読み込み中のため、まだ承認できません",
});

function isPlainObject(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

function isText(v) {
  return typeof v === "string" && v !== "";
}

// Whether makiba has no complete read of the range's Issues yet (Issue #162):
// no read at all, or one that is not complete. What it would start is not
// known then, and makiba offers no approval.
function stillReading(p) {
  return p.read_id === null || p.read_complete === false;
}

// What the approval would start, as the pieces of the detail line: that
// makiba is still reading the range, with no number; then makiba's own words
// as sent (proposal.would_start_words, Issue #151), nothing when they are
// null, a mark when they cannot be read. A makiba that does not send them:
// the screen's words and the count.
function startPieces(p, at, reading) {
  if (!isPlainObject(p)) return [];
  const sent = Object.hasOwn(p, "would_start_words");
  const w = p.would_start_words;
  const mark = sent && w !== null && !isText(w) ? [`not readable: ${at}.proposal.would_start_words`] : [];
  if (stillReading(p)) return [reading, ...mark];
  if (sent) return isText(w) ? [w] : mark;
  if (!Array.isArray(p.would_start)) return [];
  return [`${RANGE_APPROVE_WORDS.wouldStart} ${p.would_start.length}`];
}

/**
 * The cards of the proposed ranges, in the model's order: the range's title,
 * the model's status words (what is asked), and "#id · project · what it
 * would start" (or that makiba is still reading it). Words that cannot be read are marks in their place.
 * @returns {{id: number, title: string, ask: string, detail: string}[]}
 */
export function readWaitingRanges(model) {
  const ranges = isPlainObject(model) && Array.isArray(model.ranges) ? model.ranges : [];
  const reading = STILL_READING_WORDS[modelLanguage(model)];
  const out = [];
  for (const g of ranges) {
    if (!isPlainObject(g) || g.status !== "proposed" || !isRangeId(g.id) || out.some((w) => w.id === g.id)) continue;
    const at = `ranges[id ${g.id}]`;
    const word = (v, k) => (isText(v) ? v : `not readable: ${at}.${k}`);
    out.push({
      id: g.id,
      title: isPlainObject(g.row) && isText(g.row.title) ? g.row.title : word(g.heading, "heading"),
      ask: word(g.status_words, "status_words"),
      detail: [`#${g.id}`, word(g.project, "project"), ...startPieces(g.proposal, at, reading)].join(" · "),
    });
  }
  return out;
}
