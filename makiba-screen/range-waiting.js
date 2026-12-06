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

// How many Issues the approval would start, or null while makiba has no
// complete read of them.
function startCount(g) {
  const p = g.proposal;
  if (!isPlainObject(p) || p.read_complete === false || !Array.isArray(p.would_start)) return null;
  return p.would_start.length;
}

/**
 * The cards of the proposed ranges, in the model's order: the range's title,
 * the model's status words (what is asked), and "#id · project · Would
 * start: N". Words that cannot be read are marks in their place.
 * @returns {{id: number, title: string, ask: string, detail: string}[]}
 */
export function readWaitingRanges(model) {
  const ranges = isPlainObject(model) && Array.isArray(model.ranges) ? model.ranges : [];
  const out = [];
  for (const g of ranges) {
    if (!isPlainObject(g) || g.status !== "proposed" || !isRangeId(g.id) || out.some((w) => w.id === g.id)) continue;
    const at = `ranges[id ${g.id}]`;
    const word = (v, k) => (isText(v) ? v : `not readable: ${at}.${k}`);
    const n = startCount(g);
    out.push({
      id: g.id,
      title: isPlainObject(g.row) && isText(g.row.title) ? g.row.title : word(g.heading, "heading"),
      ask: word(g.status_words, "status_words"),
      detail: [`#${g.id}`, word(g.project, "project"), ...(n === null ? [] : [`${RANGE_APPROVE_WORDS.wouldStart} ${n}`])].join(" · "),
    });
  }
  return out;
}
