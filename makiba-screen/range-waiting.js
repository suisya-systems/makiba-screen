// The ranges that wait for the person's approval (Issue #131): one card per
// proposed range, drawn with the answer cards and the merge cards.
//
// Plain JavaScript with no herdr-app import, so it runs under node (see
// tests/range-waiting.test.js). main.js draws what readWaitingRanges()
// returns, with the approve control of range-approve.js (Issue #96) in the
// card. A range is here only while the model sends it as proposed.
//
// Issue #218: the card also says what approving the range will change, from
// ranges[].statement (makiba#1970), and each Issue's number opens the Issue
// on GitHub (gpui-kit's open_url, as pr-open.js) when the range's project
// has a repository the screen can read. The URL is built again from the
// shown model at the press, never kept from the draw; the press sends
// nothing to makiba and runs no verb.
import { modelLanguage } from "./hand-merges.js";
import { isRepo } from "./pr-open.js";
import { RANGE_APPROVE_WORDS, isRangeId } from "./range-approve.js";

/** The screen's own words for the statement (the model sends none), approved with #218's design. */
export const STATEMENT_WORDS = Object.freeze({
  en: Object.freeze({ heading: "What it will change", title: "from its title" }),
  ja: Object.freeze({ heading: "変わること", title: "タイトルより" }),
});

const ISSUE_OPEN = /^issue-open:([1-9][0-9]{0,15}):([1-9][0-9]{0,15})$/;
const isIssue = (v) => Number.isSafeInteger(v) && v > 0;
const own = (o, k) => Object.hasOwn(o, k);

/** The control id of an Issue's number on a waiting range's card. */
export function issueOpenId(rangeId, issue) {
  return `issue-open:${rangeId}:${issue}`;
}

/** A pressed control's Issue, or null when the id is not an Issue's number. */
export function issueOpenAction(id) {
  const m = typeof id === "string" ? ISSUE_OPEN.exec(id) : null;
  if (m === null) return null;
  const range = Number(m[1]);
  const issue = Number(m[2]);
  return isIssue(range) && isIssue(issue) ? { range, issue } : null;
}

// The repository of a range's project (model.projects[] by slug), or null
// when it is not recorded or cannot be read. Also read by range-report.js (#221).
export function repoOf(model, g) {
  const list = isPlainObject(model) && Array.isArray(model.projects) ? model.projects : [];
  const p = list.find((x) => isPlainObject(x) && own(x, "slug") && x.slug === g.project);
  return p && own(p, "repo") && isRepo(p.repo) ? p.repo : null;
}

/**
 * What a waiting range's card says of its statement (ranges[].statement):
 * nothing when it is null, absent or has no lines; else the heading, then
 * one line per entry of `lines` ("#<issue> · <text>", muted and marked when
 * made from the Issue's title), or a mark in the place of what cannot be
 * read. `open` is the Issue's control (its id and label, and the rest of the
 * line after it) when `repo` is known, for the first line of each Issue.
 * @returns {{text: string, tone: "foreground"|"muted"|"blocked", open: {id: string, label: string, rest: string}|null}[]}
 */
export function readStatement(g, lang, repo) {
  if (!isPlainObject(g) || !own(g, "statement") || g.statement === null) return [];
  const s = g.statement;
  const W = STATEMENT_WORDS[lang === "ja" ? "ja" : "en"];
  const at = `ranges[id ${g.id}].statement`;
  const head = { text: W.heading, tone: "muted", open: null };
  const mark = (text) => ({ text, tone: "blocked", open: null });
  if (!isPlainObject(s)) return [head, mark(`not readable: ${at}`)];
  if (!own(s, "lines")) return [head, mark(`not in the model: ${at}.lines`)];
  if (!Array.isArray(s.lines)) return [head, mark(`not readable: ${at}.lines`)];
  if (s.lines.length === 0) return [];
  const out = [head];
  const opened = new Set();
  s.lines.forEach((l, k) => {
    const ok =
      isPlainObject(l) &&
      own(l, "issue") && isIssue(l.issue) &&
      own(l, "text") && isText(l.text) &&
      own(l, "from") && (l.from === "words" || l.from === "title");
    if (!ok) {
      out.push(mark(`not readable: ${at}.lines[${k}]`));
      return;
    }
    const title = l.from === "title";
    const label = `#${l.issue}`;
    const rest = ` · ${l.text}${title ? ` · ${W.title}` : ""}`;
    const open = repo !== null && isRangeId(g.id) && !opened.has(l.issue) ? { id: issueOpenId(g.id, l.issue), label, rest } : null;
    opened.add(l.issue);
    out.push({ text: label + rest, tone: title ? "muted" : "foreground", open });
  });
  return out;
}

/**
 * The page a press on an Issue's number opens, read again from the shown
 * model: only while the range is still proposed, its statement still gives
 * that Issue a control, and its project's repository can be read; else null.
 */
export function issueOpenUrl(model, action) {
  if (action === null || !isPlainObject(model) || !Array.isArray(model.ranges)) return null;
  const g = model.ranges.find((x) => isPlainObject(x) && x.id === action.range);
  if (!g || g.status !== "proposed") return null;
  const repo = repoOf(model, g);
  if (repo === null) return null;
  const id = issueOpenId(action.range, action.issue);
  if (!readStatement(g, "en", repo).some((l) => l.open !== null && l.open.id === id)) return null;
  return `https://github.com/${repo}/issues/${action.issue}`;
}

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
 * `statement`: readStatement's lines (Issue #218).
 * @returns {{id: number, title: string, ask: string, detail: string, statement: object[]}[]}
 */
export function readWaitingRanges(model) {
  const ranges = isPlainObject(model) && Array.isArray(model.ranges) ? model.ranges : [];
  const lang = modelLanguage(model);
  const reading = STILL_READING_WORDS[lang];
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
      statement: readStatement(g, lang, repoOf(model, g)),
    });
  }
  return out;
}
