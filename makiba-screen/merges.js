// Reading the pending merges of `makiba screen model` (Issue #97, slice A):
// the open merge entries (model.merges, makiba#1414), drawn as cards in the
// answers part after the answer cards. Read only: the model's
// "Approve exactly this" is drawn as a label that presses nothing; the
// approve act is Issue #103.
//
// Plain JavaScript with no herdr-app import, so it runs under node (see
// tests/merges.test.js). main.js draws what readMerges() returns.
//
// Every text comes from the model: the row (structure.js readRow), the
// pull request (repo#pr) and method, the gate's reason, each warning, and
// approve.words. A field the model does not send, or sends in a form that
// cannot be read, is a mark on the card ("not in the model: merges[i].f",
// "not readable: merges[i].f"); the card is never dropped. A field the
// producer may send as null (repo, pr, method, reason, approve) draws
// nothing. An older makiba that sends no `merges` draws no card.
// An entry with `card` (Issue #123, merge-card.js) has its words in `plain`:
// its first line says what is asked, in the place of the row's title.
import { readIssue } from "./issue.js";
import { readRow } from "./structure.js";
import { unsaid } from "./row-words.js";
import { mergeAskLine, readMergeCard, readWarningLines } from "./merge-card.js";

/** The model part this module draws. */
export const MERGES_PARTS = Object.freeze(["merges"]);

/** The key of the approve control the model sends (its words: range.approve). */
export const APPROVE_KEY = "range.approve";

function isPlainObject(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

function own(o, k) {
  return isPlainObject(o) && Object.prototype.hasOwnProperty.call(o, k);
}

function isText(v) {
  return typeof v === "string" && v !== "";
}

function isId(v) {
  return Number.isInteger(v) && v > 0;
}

const notInModel = (at) => `not in the model: ${at}`;
const notReadable = (at) => `not readable: ${at}`;

// A field that is text or null: {value, mark}.
function textOrNull(e, k, at, marks) {
  if (!own(e, k)) {
    marks.push(notInModel(`${at}.${k}`));
    return null;
  }
  const v = e[k];
  if (v === null || isText(v)) return v;
  marks.push(notReadable(`${at}.${k}`));
  return null;
}

/**
 * The words of the approve label, or null: approve null draws nothing; an
 * absent approve, or one with another key or no words, is a mark.
 */
function approveWords(e, at, marks) {
  if (!own(e, "approve")) {
    marks.push(notInModel(`${at}.approve`));
    return null;
  }
  const a = e.approve;
  if (a === null) return null;
  if (!isPlainObject(a) || a.key !== APPROVE_KEY) {
    marks.push(notReadable(`${at}.approve`));
    return null;
  }
  if (!isText(a.words)) {
    marks.push(notReadable(`${at}.approve.words`));
    return null;
  }
  return a.words;
}

function readCard(e, i, list) {
  const at = `merges[${i}]`;
  if (!isPlainObject(e)) {
    return { id: null, project: null, row: null, rowMark: null, heading: null, ref: null, line: null, reason: null, warnings: [], approve: null, marks: [notReadable(at)] };
  }
  const marks = [];
  let id = null;
  if (!own(e, "id")) marks.push(notInModel(`${at}.id`));
  else if (isId(e.id)) id = e.id;
  else marks.push(notReadable(`${at}.id`));
  const repo = textOrNull(e, "repo", at, marks);
  let pr = null;
  if (!own(e, "pr")) marks.push(notInModel(`${at}.pr`));
  else if (e.pr === null || isId(e.pr)) pr = e.pr;
  else marks.push(notReadable(`${at}.pr`));
  const method = textOrNull(e, "method", at, marks);
  const reason = textOrNull(e, "reason", at, marks);
  const warnings = [];
  if (!own(e, "warnings")) marks.push(notInModel(`${at}.warnings`));
  else if (!Array.isArray(e.warnings)) marks.push(notReadable(`${at}.warnings`));
  else
    e.warnings.forEach((w, k) => {
      if (isText(w)) warnings.push(w);
      else marks.push(notReadable(`${at}.warnings[${k}]`));
    });
  const { lines: warningLines, mark } = readWarningLines(e);
  if (mark) marks.push(notReadable(`${at}.warning_lines`));
  const approve = approveWords(e, at, marks);
  const ref = repo !== null && pr !== null ? `${repo}#${pr}` : null;
  const r = readRow(e, at);
  const got = r !== null && r.ok ? r : null;
  const { card: plain, marks: cardMarks } = readMergeCard(list, i);
  marks.push(...cardMarks);
  const asked = plain === null ? null : mergeAskLine(plain);
  const row = got !== null && asked !== null ? { ...got, title: asked } : got;
  const rowMark = r !== null && !r.ok ? r.mark : null;
  // Today's line: OWNER/NAME#N · method; under a row, only what the row does not say.
  // Under #123's first line, the model's own row title is one of those words.
  const said = got !== null && plain !== null && got.title !== plain.title ? [got.title] : [];
  const pieces = [...new Set([...said, ref, method])];
  const line = row !== null ? unsaid(row, pieces) : pieces.filter((p) => p !== null).join(" · ") || null;
  // The heading where no row is drawn: the pull request, else the entry's number.
  const heading = asked ?? ref ?? (id !== null ? `#${id}` : null);
  // The project the filter reads (project-filter.js, rule K keeps a card
  // whose project cannot be read): a missing or unreadable one is a mark.
  const project = textOrNull(e, "project", at, marks);
  const issue = readIssue(e, at);
  return { id, project, row, rowMark, heading, ref, line, reason, warnings, approve, marks, ...(plain === null ? {} : { plain }), ...(warningLines === null ? {} : { warningLines }), ...(issue === null ? {} : { issue }) };
}

/**
 * The merge cards of a model, in the model's order.
 * @returns {{ok: true, cards: object[]} | {ok: false, error: string}}
 *   ok with no cards when the model sends no `merges` (an older makiba).
 */
export function readMerges(model) {
  if (!own(model, "merges")) return { ok: true, cards: [] };
  if (!Array.isArray(model.merges)) return { ok: false, error: notReadable("merges") };
  return { ok: true, cards: model.merges.map((e, i) => readCard(e, i, model.merges)) };
}
