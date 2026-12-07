// The ranges that wait for the person's approval (Issue #131): one card per
// proposed range, drawn with the answer cards and the merge cards.
//
// Plain JavaScript with no herdr-app import, so it runs under node (see
// tests/range-waiting.test.js). main.js draws what readWaitingRanges()
// returns, with the approve control of range-approve.js (Issue #96) in the
// card. A range is here only while the model sends it as proposed.
import { RANGE_APPROVE_WORDS, isRangeId } from "./range-approve.js";

function isPlainObject(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

function isText(v) {
  return typeof v === "string" && v !== "";
}

// What the approval would start, as the pieces of the detail line: makiba's
// own words as sent (proposal.would_start_words, Issue #151), nothing when
// they are null (no complete read yet), a mark when they cannot be read. A
// makiba that does not send them: the screen's words and the count, or
// nothing while makiba has no complete read of the Issues.
function startPieces(p, at) {
  if (!isPlainObject(p)) return [];
  if (Object.hasOwn(p, "would_start_words")) {
    const w = p.would_start_words;
    if (w === null) return [];
    return [isText(w) ? w : `not readable: ${at}.proposal.would_start_words`];
  }
  if (p.read_complete === false || !Array.isArray(p.would_start)) return [];
  return [`${RANGE_APPROVE_WORDS.wouldStart} ${p.would_start.length}`];
}

/**
 * The cards of the proposed ranges, in the model's order: the range's title,
 * the model's status words (what is asked), and "#id · project · what it
 * would start". Words that cannot be read are marks in their place.
 * @returns {{id: number, title: string, ask: string, detail: string}[]}
 */
export function readWaitingRanges(model) {
  const ranges = isPlainObject(model) && Array.isArray(model.ranges) ? model.ranges : [];
  const out = [];
  for (const g of ranges) {
    if (!isPlainObject(g) || g.status !== "proposed" || !isRangeId(g.id) || out.some((w) => w.id === g.id)) continue;
    const at = `ranges[id ${g.id}]`;
    const word = (v, k) => (isText(v) ? v : `not readable: ${at}.${k}`);
    out.push({
      id: g.id,
      title: isPlainObject(g.row) && isText(g.row.title) ? g.row.title : word(g.heading, "heading"),
      ask: word(g.status_words, "status_words"),
      detail: [`#${g.id}`, word(g.project, "project"), ...startPieces(g.proposal, at)].join(" · "),
    });
  }
  return out;
}
