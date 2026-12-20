// The views band (Issue #31): each view's count and its failed or
// needs-you mark, read from model.views.
//
// Plain JavaScript with no herdr-app import, so it runs under node (see
// tests/views.test.js). readViews() reads the part; viewsRows() lays it out
// as the rows views-view.js draws, each text with its theme colour, so what
// the tests check is what the screen draws.
//
// Every word of a view comes from the model (Issue #45, makiba#1192): the
// heading and the Task history entry (views_words.heading, .history), each
// view's name (views.<name>.words), its mark (mark_words) and the issues
// entry's lines (not_ready_words, unchecked_words). A word that is null draws
// nothing. A word the model does not send (an older makiba) is drawn as a
// visible mark naming what is missing ("not in the model: tab.failures"),
// never dropped, and a word that cannot be read is marked with its value.
// Those marks are this screen's own words. In the one column the entries
// are not controls; in columns the sidebar draws them as controls that
// select the centre (Issue #63, sidebar.js viewEntries). At every width the
// issues entry's two lines are buttons that open their lists in place, when
// the model sends those lists (Issue #107, issue-lists.js).

/** The model part this module draws. */
export const VIEWS_PARTS = Object.freeze(["views"]);

/** The views in the order of makiba's screen.md section 2. */
export const VIEW_ORDER = Object.freeze(["failures", "issues", "one_off", "pull_requests"]);

// The en.tsv keys of the view names the model does not send.
const NAME_KEYS = Object.freeze({
  failures: "tab.failures",
  issues: "tab.issues",
  one_off: "tab.one_off",
  pull_requests: "tab.prs",
});

import { issueListMark, readIssueList } from "./issue-lists.js";
import { viewMarkLook } from "./look.js";

// The marks the model writes (screen.rs mark()) and their tones.
const MARK_TONES = Object.freeze({ failed: "failed", needs_you: "needs_you" });

// The extra counts an entry may carry, and what names their missing words.
const EXTRAS = Object.freeze([
  { field: "not_ready", words: (key) => `words for views.${key}.not_ready` },
  { field: "unchecked", words: () => "issues.unchecked" },
]);

function has(o, k) {
  return Object.prototype.hasOwnProperty.call(o, k);
}

function isPlainObject(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

function isCount(v) {
  return Number.isInteger(v) && v >= 0;
}

function gap(what) {
  return { text: `not in the model: ${what}`, tone: "gap" };
}

function notReadable(path, value) {
  return { text: `not readable: ${path} = ${JSON.stringify(value) ?? String(value)}`, tone: "unreadable" };
}

// One word of the model at container[key], read as: absent (the container or
// its own key is missing: an older makiba), null (draw nothing), the words, or
// a value that cannot be read.
function word(container, key) {
  if (!isPlainObject(container) || !has(container, key)) return { state: "absent" };
  const value = container[key];
  if (value === null) return { state: "null" };
  if (typeof value === "string" && value !== "") return { state: "words", text: value };
  return { state: "unreadable", value };
}

// A word drawn on its own line: the words, nothing (null), the given mark
// when absent, or a mark with its value when it cannot be read.
function wordOr(w, path, mark) {
  switch (w.state) {
    case "words":
      return { text: w.text, tone: "plain" };
    case "null":
      return null;
    case "absent":
      return mark;
    default:
      return notReadable(path, w.value);
  }
}

function readEntry(key, v, newer, model, iface) {
  const nameMark = gap(has(NAME_KEYS, key) ? NAME_KEYS[key] : `name of views.${key}`);
  if (!isPlainObject(v)) {
    return { key, name: nameMark, count: { text: `absent from the model: views.${key}`, tone: "unreadable" }, mark: null, extras: [] };
  }
  const name = wordOr(word(v, "words"), `views.${key}.words`, nameMark) ?? { text: "", tone: "plain" };
  const count = isCount(v.count)
    ? { text: String(v.count), tone: "plain" }
    : { text: `not a count: views.${key}.count`, tone: "unreadable" };
  let mark = null;
  if (v.mark !== null && v.mark !== undefined) {
    const tone = typeof v.mark === "string" && has(MARK_TONES, v.mark) ? MARK_TONES[v.mark] : null;
    if (tone === null) mark = { text: `not a mark: views.${key}.mark`, tone: "unreadable" };
    else if (typeof v.mark_words === "string" && v.mark_words !== "") mark = { text: v.mark_words, tone };
    else mark = { text: `not in the model: views.${key}.mark_words`, tone };
  } else if (v.mark === undefined) {
    mark = { text: `absent from the model: views.${key}.mark`, tone: "unreadable" };
  } else if (newer && !has(v, "mark_words")) {
    // A makiba that sends views_words sends mark_words on every view (#59).
    mark = gap(`views.${key}.mark_words`);
  }
  const extras = [];
  // Issue #257: the pull requests a failed mark counts (mark_names,
  // makiba#2369) follow its words on the same line; an older makiba sends
  // none and the mark is drawn as before.
  if (mark !== null && v.mark === "failed" && has(v, "mark_names")) {
    const names = v.mark_names;
    if (Array.isArray(names) && names.every((n) => typeof n === "string" && n !== "")) {
      if (names.length > 0) mark = { ...mark, text: [mark.text, ...names].join(" · ") };
    } else {
      extras.push(notReadable(`views.${key}.mark_names`, names));
    }
  }
  for (const x of EXTRAS) {
    if (!has(v, x.field) && key !== "issues") continue;
    const value = v[x.field];
    const notCount = { text: `not a count: views.${key}.${x.field}`, tone: "unreadable" };
    const list = key === "issues" ? readIssueList(model, x.field, iface) : null;
    const wrong = isCount(value) ? issueListMark(x.field, value, list) : null;
    const w = word(v, `${x.field}_words`);
    if (w.state === "absent") {
      // An older makiba: the count with a mark naming its missing words.
      extras.push(isCount(value) ? { text: `${value} · not in the model: ${x.words(key)}`, tone: "gap" } : notCount);
      if (wrong !== null) extras.push({ text: wrong, tone: "unreadable" });
      continue;
    }
    // The words carry the count; a count that cannot be read is still marked.
    const line = wordOr(w, `views.${key}.${x.field}_words`, null);
    if (line !== null) extras.push(list !== null && w.state === "words" ? { ...line, list } : line);
    if (!isCount(value)) extras.push(notCount);
    // Issue #107: a count that is not its list's length says so.
    if (wrong !== null) extras.push({ text: wrong, tone: "unreadable" });
  }
  return { key, name, count, mark, extras };
}

/**
 * The views band (model.views): one entry per view in VIEW_ORDER, then any
 * other key of model.views in the model's order, each with its name (the
 * model's words), its count, its mark words (or null) and its extra lines
 * (the issues entry's not-ready and unchecked words); the heading (null when
 * the model's heading is null) and the tail (the Task history entry, with no
 * count) come from model.views_words. A word an older makiba does not send is
 * a mark. `iface` is the answer's interface, handed on to the issues
 * entry's lists (issue-lists.js readIssueList, Issue #264).
 * @returns {{ok: true, heading: {text: string, tone: string}|null, entries: object[], tail: {text: string, tone: string}[]}
 *   | {ok: false, error: string}}
 */
export function readViews(model, iface) {
  const v = isPlainObject(model) ? model.views : undefined;
  if (v === undefined) return { ok: false, error: "the views part is absent from the answer" };
  if (!isPlainObject(v)) return { ok: false, error: "the views part is not an object keyed by view" };
  const keys = [...VIEW_ORDER, ...Object.keys(v).filter((k) => !VIEW_ORDER.includes(k))];
  const headingMark = gap("col.more");
  const historyMark = gap("the Task history view");
  let heading;
  let history;
  if (!has(model, "views_words")) {
    // An older makiba: today's marks.
    heading = headingMark;
    history = historyMark;
  } else if (!isPlainObject(model.views_words)) {
    heading = notReadable("views_words", model.views_words);
    history = null;
  } else {
    heading = wordOr(word(model.views_words, "heading"), "views_words.heading", headingMark);
    history = wordOr(word(model.views_words, "history"), "views_words.history", historyMark);
  }
  return {
    ok: true,
    heading,
    entries: keys.map((k) => readEntry(k, v[k], has(model, "views_words"), model, iface)),
    tail: history === null ? [] : [history],
  };
}

/**
 * The colour of a tone: the blocked colour for a failure or a field the
 * screen cannot read, the waiting colour for needs-you (the theme's accent:
 * herdr's theme() names no waiting colour, and the screen draws every
 * needs-you word in accent, as decided for the top line in #26), muted for a
 * missing word, else the foreground.
 * @param {Record<string, string>} t herdr's theme() colours
 */
export function toneColor(tone, t) {
  switch (tone) {
    case "failed":
    case "unreadable":
      return t.blocked;
    case "needs_you":
      return t.accent ?? t.foreground;
    case "gap":
      return t.muted;
    default:
      return t.foreground;
  }
}

/**
 * The rows the view draws, in order: `left` on the left and, when not
 * null, `right` (the count, in plain figures) on the right. Each text comes
 * with its colour. A line that opens a list (Issue #107) carries it as `list`.
 * @returns {{left: {text: string, color: string}, right: {text: string, color: string}|null, heading: boolean, list?: object}[]}
 */
export function viewsRows(views, t) {
  // Issue #65: the mark's state rides on the piece, not enumerable,
  // so the pieces compare as before.
  const c = (p) => Object.defineProperty({ text: p.text, color: toneColor(p.tone, t) }, "look", { value: viewMarkLook(p.tone) });
  if (!views || views.ok !== true) {
    const error = views && typeof views.error === "string" ? views.error : "not read";
    return [{ left: { text: `Views unreadable: ${error}`, color: t.blocked }, right: null, heading: false }];
  }
  const rows = views.heading === null ? [] : [{ left: c(views.heading), right: null, heading: true }];
  for (const e of views.entries) {
    rows.push({ left: c(e.name), right: c(e.count), heading: false });
    if (e.mark !== null) rows.push({ left: c(e.mark), right: null, heading: false });
    for (const x of e.extras) rows.push({ left: c(x), right: null, heading: false, ...(x.list ? { list: x.list } : {}) });
  }
  for (const x of views.tail) rows.push({ left: c(x), right: null, heading: false });
  return rows;
}
