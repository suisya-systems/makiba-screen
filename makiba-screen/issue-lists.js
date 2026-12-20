// The lists behind the issues entry's two lines (Issue #107): the Issues
// that are not ready (model.ready.not_ready) and the projects not checked
// (model.ready.unranked). Each line is a button that opens its list in place
// and folds it again.
//
// Plain JavaScript with no herdr-app import, so it runs under node (see
// tests/issue-lists.test.js). views.js puts a list on its line; main.js draws
// it. The fold is the screen's memory only: a press sends nothing to makiba
// and runs no verb. Both lists are the whole organization's, as the counts
// beside them are.

import { modelLanguage } from "./hand-merges.js";

function isPlainObject(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

function has(o, k) {
  return Object.prototype.hasOwnProperty.call(o, k);
}

function isText(v) {
  return typeof v === "string" && v !== "";
}

// Each line's field of views.issues, its list in model.ready, the fields an
// entry's first line is made of, what names the entry, and whether its
// entries have blocker lines (Issue #264).
const LISTS = new Map([
  ["not_ready", { from: "not_ready", fields: ["ref", "title", "words"], name: "ref", blockers: true }],
  ["unchecked", { from: "unranked", fields: ["projects", "words"], name: "projects", blockers: false }],
]);

// A field as text: the projects joined, or null when it cannot be read.
function fieldText(entry, field) {
  if (!isPlainObject(entry) || !has(entry, field)) return null;
  const v = entry[field];
  if (field === "projects") return Array.isArray(v) && v.length > 0 && v.every(isText) ? v.join(", ") : null;
  return isText(v) ? v : null;
}

// Issue #264: the screen's own words of a not-ready entry's blockers
// (ready.not_ready[].blocked_by, interface 3, makiba#2386), in the model's
// language (hand-merges.js modelLanguage).
export const BLOCKER_WORDS = Object.freeze({
  en: Object.freeze({
    waits: (ref, open) => `Waits for ${ref} · ${open ? "open" : "closed"}`,
    alone: "only this holds it",
    notRead: "Blocking Issues: not read",
    none: "Blocking Issues: none",
  }),
  ja: Object.freeze({
    waits: (ref, open) => `${ref} 待ち · ${open ? "未完了" : "完了"}`,
    alone: "止めているのはこれだけ",
    notRead: "待ち先の Issue: 未読",
    none: "待ち先の Issue: なし",
  }),
});

const asJson = (v) => (v === undefined ? "absent" : JSON.stringify(v));

// The first field of a blocked_by element that cannot be read, or null.
function badField(b) {
  if (!isText(b.repo)) return "repo";
  if (!Number.isInteger(b.issue) || b.issue <= 0) return "issue";
  if (typeof b.open !== "boolean") return "open";
  if (typeof b.alone !== "boolean") return "alone";
  return null;
}

// The owner and name of a repo written "OWNER/NAME", or null.
function ownerName(repo) {
  if (!isText(repo)) return null;
  const parts = repo.split("/");
  return parts.length === 2 && parts[0] !== "" && parts[1] !== "" ? { owner: parts[0], name: parts[1] } : null;
}

// Issue #270: a blocker of the entry's own organization `home` (the owner of
// the entry's repo) is named NAME#N, the form of the entry's own line;
// another owner, or no home, keeps OWNER/NAME#N.
function blockerName(b, home) {
  const at = ownerName(b.repo);
  return home !== null && at !== null && at.owner === home ? `${at.name}#${b.issue}` : `${b.repo}#${b.issue}`;
}

// One line per element of a blocked_by list, in the model's order, uncut.
function blockerLines(list, words, home) {
  if (list === null) return [{ text: words.notRead, unreadable: false }];
  if (!Array.isArray(list)) return [{ text: `blocked_by · unreadable: ${asJson(list)}`, unreadable: true }];
  if (list.length === 0) return [{ text: words.none, unreadable: false }];
  return list.map((b, i) => {
    const at = `item ${i + 1} of blocked_by · unreadable:`;
    if (!isPlainObject(b)) return { text: `${at} ${asJson(b)}`, unreadable: true };
    const f = badField(b);
    if (f !== null) return { text: `${at} ${f} ${asJson(b[f])}`, unreadable: true };
    const line = words.waits(blockerName(b, home), b.open);
    return { text: b.alone ? `${line} · ${words.alone}` : line, unreadable: false };
  });
}

/**
 * The blocker lines of one row of ready.not_ready or ready.held read at the
 * answer's interface `iface` (answer.js readAnswer), the one place both
 * lists read blocked_by (Issues #264, #265): at 3 one line per element of
 * the row's blocked_by in `words` (BLOCKER_WORDS), with absent true and no
 * line when the row lacks the key (the caller marks it); at any other value
 * (2 included, Issue #266) no blocker line and one mark naming `name`.
 * `home` is the owner whose blockers are named NAME#N (Issue #270); null,
 * the default, names every blocker OWNER/NAME#N.
 * @returns {{lines: {text: string, unreadable: boolean}[], absent: boolean}}
 */
export function readBlockedBy(row, iface, words, name, home = null) {
  if (iface !== 3) return { lines: [{ text: `${name} · unreadable: interface ${asJson(iface)}, blocked_by not read`, unreadable: true }], absent: false };
  if (!(isPlainObject(row) && has(row, "blocked_by"))) return { lines: [], absent: true };
  return { lines: blockerLines(row.blocked_by, words, home), absent: false };
}

// Issue #270: whether a not-ready row's blocker lines say what its reason
// says. makiba writes the reason of kind "blocked" as "held by <open refs>
// still open" and nothing else (makiba fc6c8ff: src/daemon/triage.rs, and
// src/work_discovery/mod.rs excluded_note), so the lines say it when they
// are read whole (a non-empty list, no element marked) and name an open
// Issue. Known limit: this rests on the kind alone; a makiba that put more
// into that reason would need this changed.
function blockersSayReason(row, read) {
  return (
    has(row, "kind") &&
    row.kind === "blocked" &&
    Array.isArray(row.blocked_by) &&
    row.blocked_by.length > 0 &&
    read.lines.every((l) => !l.unreadable) &&
    row.blocked_by.some((b) => b.open === true)
  );
}

/**
 * readBlockedBy's lines of a held row as the range card draws them (Issue
 * #265, the person's decision on pull request 272): only a blocker still
 * open, with "only this holds it" when the model says it alone holds the
 * row, and every mark; nothing for an empty list or a closed blocker. The
 * not-read line of null stays.
 * @returns {{lines: {text: string, unreadable: boolean}[], absent: boolean}}
 */
export function readOpenBlockedBy(row, iface, words, name) {
  const read = readBlockedBy(row, iface, words, name);
  if (iface !== 3 || read.absent || !Array.isArray(row.blocked_by)) return read;
  const list = row.blocked_by;
  // Each element has one line, in order: keep a mark or an open blocker's line.
  return { lines: list.length === 0 ? [] : read.lines.filter((l, i) => l.unreadable || list[i].open === true), absent: false };
}

/** The screen's own blocker words in the model's language (Issue #264). */
export function blockerWords(model) {
  return BLOCKER_WORDS[modelLanguage(model)];
}

// One entry: its line and the model's reason, or a mark naming what cannot
// be read, in the range card's form (range-card.js readItem). An entry that
// lacks only its reason keeps its line, with the mark in the reason's place.
// A not-ready entry read at interface 3 also has its blockers (Issue #264):
// one line each under the reason; a row lacking blocked_by is marked, by the
// mark above where it already draws one, else by a line of its own. Its
// blockers are named in the short form when they share the owner of the
// entry's repo, and they replace a read reason that says the same (Issue
// #270, blockersSayReason).
function readEntry(entry, k, spec, iface, words) {
  const parts = spec.fields.map((f) => fieldText(entry, f));
  const reason = fieldText(entry, "reason");
  const missing = spec.fields.filter((_f, i) => parts[i] === null);
  const lineGone = missing.length > 0;
  if (reason === null) missing.push("reason");
  const name = fieldText(entry, spec.name) ?? `item ${k + 1}`;
  const home = isPlainObject(entry) && has(entry, "repo") ? (ownerName(entry.repo)?.owner ?? null) : null;
  const read = spec.blockers ? readBlockedBy(entry, iface, words, name, home) : { lines: [], absent: false };
  const noBlockers = read.absent;
  if (noBlockers) missing.push("blocked_by");
  const mark = `${name} · unreadable: no ${missing.join(", ")}`;
  let blockers = read.lines;
  const said = spec.blockers && iface === 3 && !noBlockers && blockersSayReason(entry, read);
  const why = reason === null || said ? null : { text: reason, unreadable: false };
  if (lineGone) return { text: mark, unreadable: true, why, blockers };
  if (reason === null) return { text: parts.join(" · "), unreadable: false, why: { text: mark, unreadable: true }, blockers };
  if (noBlockers) blockers = [{ text: mark, unreadable: true }];
  return { text: parts.join(" · "), unreadable: false, why, blockers };
}

/**
 * The list behind the issues entry's line `field` ("not_ready" or
 * "unchecked"), in the model's order, one entry per entry of the model's
 * list; null when the model sends no list (the line is then plain text).
 * `iface` is the answer's interface (answer.js readAnswer): at 3 a not-ready
 * entry has its blocker lines; any other value (2 included, Issue #266) draws
 * none and marks each not-ready entry.
 * @returns {{id: string, entries: {text: string, unreadable: boolean,
 *   why: {text: string, unreadable: boolean}|null,
 *   blockers: {text: string, unreadable: boolean}[]}[]} | null}
 */
export function readIssueList(model, field, iface) {
  const spec = LISTS.get(field);
  const ready = isPlainObject(model) ? model.ready : undefined;
  if (spec === undefined || !isPlainObject(ready) || !has(ready, spec.from) || !Array.isArray(ready[spec.from])) return null;
  const words = blockerWords(model);
  return { id: `side-list:${field}`, entries: ready[spec.from].map((e, k) => readEntry(e, k, spec, iface, words)) };
}

/** The mark of a count that is not its list's length, or null when they agree. */
export function issueListMark(field, count, list) {
  if (list === null || count === list.entries.length) return null;
  return `views.issues.${field}: count ${count}, ready.${LISTS.get(field).from} lists ${list.entries.length}`;
}

/** A pressed control's list, or null when the id is not one of the two lines. */
export function issueListAction(id) {
  if (typeof id !== "string" || !id.startsWith("side-list:")) return null;
  return LISTS.has(id.slice("side-list:".length)) ? { id } : null;
}
