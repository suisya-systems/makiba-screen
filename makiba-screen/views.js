// The views band (Issue #31): each view's count and its failed or
// needs-you mark, read from model.views.
//
// Plain JavaScript with no herdr-app import, so it runs under node (see
// tests/views.test.js). readViews() reads the part; viewsRows() lays it out
// as the rows views-view.js draws, each text with its theme colour, so what
// the tests check is what the screen draws.
//
// Every word of a view comes from the model (mark_words). The model sends no
// view names, no heading, no words for the issues entry's extra counts and no
// Task history entry: each is drawn as a visible mark naming what is missing
// ("not in the model: tab.failures"), never dropped. Those marks, and the
// marks of a field the screen cannot read, are this screen's own words.
// The entries are not controls: nothing opens a view.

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

function readEntry(key, v) {
  const name = gap(has(NAME_KEYS, key) ? NAME_KEYS[key] : `name of views.${key}`);
  if (!isPlainObject(v)) {
    return { key, name, count: { text: `absent from the model: views.${key}`, tone: "unreadable" }, mark: null, extras: [] };
  }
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
  }
  const extras = [];
  for (const x of EXTRAS) {
    if (!has(v, x.field) && key !== "issues") continue;
    const value = v[x.field];
    extras.push(
      isCount(value)
        ? { text: `${value} · not in the model: ${x.words(key)}`, tone: "gap" }
        : { text: `not a count: views.${key}.${x.field}`, tone: "unreadable" },
    );
  }
  return { key, name, count, mark, extras };
}

/**
 * The views band (model.views): one entry per view in VIEW_ORDER, then any
 * other key of model.views in the model's order, each with its name (a mark,
 * since the model sends none), its count, its mark words (or null) and its
 * extra counts; the heading and the Task history entry, which the model does
 * not send, are marks.
 * @returns {{ok: true, heading: {text: string, tone: string}, entries: object[], tail: {text: string, tone: string}[]}
 *   | {ok: false, error: string}}
 */
export function readViews(model) {
  const v = isPlainObject(model) ? model.views : undefined;
  if (v === undefined) return { ok: false, error: "the views part is absent from the answer" };
  if (!isPlainObject(v)) return { ok: false, error: "the views part is not an object keyed by view" };
  const keys = [...VIEW_ORDER, ...Object.keys(v).filter((k) => !VIEW_ORDER.includes(k))];
  return {
    ok: true,
    heading: gap("col.more"),
    entries: keys.map((k) => readEntry(k, v[k])),
    tail: [gap("the Task history view")],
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
 * with its colour.
 * @returns {{left: {text: string, color: string}, right: {text: string, color: string}|null, heading: boolean}[]}
 */
export function viewsRows(views, t) {
  const c = (p) => ({ text: p.text, color: toneColor(p.tone, t) });
  if (!views || views.ok !== true) {
    const error = views && typeof views.error === "string" ? views.error : "not read";
    return [{ left: { text: `Views unreadable: ${error}`, color: t.blocked }, right: null, heading: false }];
  }
  const rows = [{ left: c(views.heading), right: null, heading: true }];
  for (const e of views.entries) {
    rows.push({ left: c(e.name), right: c(e.count), heading: false });
    if (e.mark !== null) rows.push({ left: c(e.mark), right: null, heading: false });
    for (const x of e.extras) rows.push({ left: c(x), right: null, heading: false });
  }
  for (const x of views.tail) rows.push({ left: c(x), right: null, heading: false });
  return rows;
}
