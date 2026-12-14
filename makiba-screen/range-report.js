// A range's report at its pause or end (Issue #221): what the range
// changed, from ranges[].report (makiba#1970), drawn on the selected
// range's card after its Issues and before its footer.
//
// Plain JavaScript with no herdr-app import, so it runs under node (see
// tests/range-report.test.js). Each Issue's number is the Issue control of
// #218 (range-waiting.js issueOpenId): it opens the Issue on GitHub when the
// range's project has a repository the screen can read, and the URL is
// built again from the shown model at the press; the press sends nothing to
// makiba and runs no verb. Only the fields of makiba#1970's design are read
// (trigger, reason, at, landed, unlanded, waiting; language is not drawn),
// through own keys; what cannot be read is a mark in its place.
import { issueOpenId, repoOf } from "./range-waiting.js";

/** The screen's own words for the report (the model sends none), approved with #221's design. */
export const REPORT_WORDS = Object.freeze({
  en: Object.freeze({
    heading: Object.freeze({ ended: "Report at its end", paused: "Report at its pause" }),
    landed: "Landed",
    unlanded: "Not landed",
    waiting: "Waits on you",
    pr: "PR",
  }),
  ja: Object.freeze({
    heading: Object.freeze({ ended: "終了時の報告", paused: "一時停止時の報告" }),
    landed: "取り込まれたもの",
    unlanded: "取り込まれなかったもの",
    waiting: "あなたを待っているもの",
    pr: "PR",
  }),
});

// Each list, in the order drawn, with the field of its own drawn under an entry.
const LISTS = Object.freeze([
  Object.freeze({ key: "landed", under: null }),
  Object.freeze({ key: "unlanded", under: "why" }),
  Object.freeze({ key: "waiting", under: "ask" }),
]);

const own = (o, k) => Object.hasOwn(o, k);
const isIssue = (v) => Number.isSafeInteger(v) && v > 0;
const isText = (v) => typeof v === "string" && v !== "";
const isPlainObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

/**
 * What the selected range's card says of its report: nothing when it is
 * null or absent; else the heading, the reason, and for each non-empty list
 * its sub-heading and entries, each in its place or a mark in the blocked
 * colour. `pad` is the line's indent (none, entry, nested); `open` the
 * Issue's control (its id and label, and the rest of the line after it),
 * given for the first line of each Issue when `repo` is known and the range
 * is not proposed (a proposed range's card draws those ids for its statement).
 * @returns {{text: string, tone: "foreground"|"muted"|"blocked", pad: "none"|"entry"|"nested", open: {id: string, label: string, rest: string}|null}[]}
 */
export function readReport(g, lang, repo) {
  if (!isPlainObject(g) || !own(g, "report") || g.report === null) return [];
  const r = g.report;
  const W = REPORT_WORDS[lang === "ja" ? "ja" : "en"];
  const at = `ranges[id ${g.id}].report`;
  const line = (text, tone, pad = "none") => ({ text, tone, pad, open: null });
  const mark = (text, pad = "none") => line(text, "blocked", pad);
  const gap = (o, k, where) => mark(own(o, k) ? `not readable: ${where}.${k}` : `not in the model: ${where}.${k}`);
  if (!isPlainObject(r)) return [mark(`not readable: ${at}`)];
  const out = [];

  // The heading by trigger, with `at` as given.
  // Only a string is looked up: an object or a list as key would be turned
  // into text (or throw) before the own-key test.
  const trigger = own(r, "trigger") && typeof r.trigger === "string" && own(W.heading, r.trigger) ? W.heading[r.trigger] : null;
  const when = own(r, "at") && isText(r.at) ? r.at : null;
  if (trigger !== null) out.push(line(when === null ? trigger : `${trigger} · ${when}`, "muted"));
  else {
    out.push(gap(r, "trigger", at));
    if (when !== null) out.push(line(when, "muted"));
  }
  if (when === null) out.push(gap(r, "at", at));

  // The reason, when it is not null.
  if (own(r, "reason") && isText(r.reason)) out.push(line(r.reason, "foreground"));
  else if (!own(r, "reason") || r.reason !== null) out.push(gap(r, "reason", at));

  const controls = repo !== null && g.status !== "proposed" && isIssue(g.id);
  const opened = new Set();
  for (const { key, under } of LISTS) {
    if (!own(r, key) || !Array.isArray(r[key])) {
      out.push(gap(r, key, at));
      continue;
    }
    if (r[key].length === 0) continue;
    out.push(line(W[key], "muted"));
    r[key].forEach((e, k) => {
      const where = `${at}.${key}[${k}]`;
      if (!isPlainObject(e) || !own(e, "issue") || !isIssue(e.issue) || !own(e, "text") || !isText(e.text)) {
        out.push(mark(`not readable: ${where}`, "entry"));
        return;
      }
      const pr = key === "landed" && own(e, "pr") && isIssue(e.pr) ? ` · ${W.pr} #${e.pr}` : "";
      const label = `#${e.issue}`;
      const rest = ` · ${e.text}${pr}`;
      const open = controls && !opened.has(e.issue) ? { id: issueOpenId(g.id, e.issue), label, rest } : null;
      opened.add(e.issue);
      out.push({ text: label + rest, tone: "foreground", pad: "entry", open });
      if (key === "landed") {
        if (!own(e, "pr") || (e.pr !== null && !isIssue(e.pr))) out.push({ ...gap(e, "pr", where), pad: "nested" });
      } else if (own(e, under) && isText(e[under])) out.push(line(e[under], "muted", "nested"));
      else out.push({ ...gap(e, under, where), pad: "nested" });
    });
  }
  return out;
}

/**
 * The page a press on an Issue's number in a report opens, read again from
 * the shown model: only while the range is not proposed, its report still
 * gives that Issue a control, and its project's repository can be read;
 * else null.
 */
export function reportIssueUrl(model, action) {
  if (action === null || !isPlainObject(model) || !Array.isArray(model.ranges)) return null;
  const g = model.ranges.find((x) => isPlainObject(x) && x.id === action.range);
  if (!g) return null;
  const repo = repoOf(model, g);
  if (repo === null) return null;
  const id = issueOpenId(action.range, action.issue);
  if (!readReport(g, "en", repo).some((l) => l.open !== null && l.open.id === id)) return null;
  return `https://github.com/${repo}/issues/${action.issue}`;
}
