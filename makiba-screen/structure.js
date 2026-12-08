// The screen in the reference's structure (Issue #65, approved in pending
// 451): the fields makiba's `screen model` sends beside its sentences
// (makiba#1262), read here into what the view draws:
//
// - top.tiles: the large numbers, each {key, count, words};
// - top.updated_words: the quiet words beside the organization;
// - headings.<part>.words: a part's heading (its count is the screen's:
//   the number of entries the part draws, after the project filter);
// - <entry>.row: a three-layer row {title, detail, state, state_words,
//   age_words, bar, bar_more_words}: a bold title, a small monospace detail
//   line, a state tag (the model's words beside its state key) at the right
//   end, the age, and an optional bar of state keys (oldest first) with, for
//   a history, the model's words for what it leaves out (Issue #87);
// - <entry>.line: a left-column line {name, count, state, state_words}.
//
// An entry with no `row` (or `line`) is drawn as today. A `row` (or
// `line`) with a field that cannot be read is a mark naming the field, and
// the entry is drawn as today with the mark under it: never a dropped
// entry. Plain JavaScript with no herdr-app import, so it runs under node.
import { STATE_LOOKS } from "./look.js";

function own(o, k) {
  return o !== null && typeof o === "object" && !Array.isArray(o) && Object.prototype.hasOwnProperty.call(o, k);
}

function isObject(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

function isText(v) {
  return typeof v === "string" && v !== "";
}

function isCount(v) {
  return Number.isInteger(v) && v >= 0;
}

function textOrNull(v) {
  return v === null || v === undefined || typeof v === "string";
}

/**
 * The look of a state tag: look.js's one table (colour name and mark), so a
 * tag, a view mark and a band mark of the same state match; needs you is
 * the filled tag.
 */
export const TAG_LOOKS = Object.freeze(
  Object.fromEntries(
    Object.entries(STATE_LOOKS).map(([k, v]) => [k, Object.freeze({ color: v.color, mark: v.mark, strong: k === "needs_you" })]),
  ),
);

/** The look of a state key, or null for a key that is not a state. */
export function tagLook(key) {
  return typeof key === "string" && Object.prototype.hasOwnProperty.call(TAG_LOOKS, key) ? TAG_LOOKS[key] : null;
}

const unreadable = (field) => `not readable: ${field}`;

/**
 * An entry's row: null when the entry has no `row`; {ok: false, mark} when
 * a field cannot be read; else the three layers.
 * @returns {null | {ok: false, mark: string} | {ok: true, title: string, detail: string|null,
 *   state: string|null, stateWords: string|null, age: string|null, bar: (string|null)[]|null,
 *   barMore?: string}}
 */
export function readRow(entry, where) {
  if (!own(entry, "row")) return null;
  const r = entry.row;
  const at = `${where}.row`;
  if (!isObject(r)) return { ok: false, mark: unreadable(at) };
  if (!isText(r.title)) return { ok: false, mark: unreadable(`${at}.title`) };
  if (!textOrNull(r.detail)) return { ok: false, mark: unreadable(`${at}.detail`) };
  const state = r.state === undefined ? null : r.state;
  if (state !== null && tagLook(state) === null) return { ok: false, mark: `${unreadable(`${at}.state`)} = ${JSON.stringify(state)}` };
  if (state !== null && !isText(r.state_words)) return { ok: false, mark: unreadable(`${at}.state_words`) };
  if (!textOrNull(r.age_words)) return { ok: false, mark: unreadable(`${at}.age_words`) };
  const bar = r.bar === undefined ? null : r.bar;
  if (bar !== null && (!Array.isArray(bar) || !bar.every((k) => k === null || tagLook(k) !== null))) {
    return { ok: false, mark: unreadable(`${at}.bar`) };
  }
  if (!textOrNull(r.bar_more_words)) return { ok: false, mark: unreadable(`${at}.bar_more_words`) };
  return {
    ok: true,
    title: r.title,
    detail: isText(r.detail) ? r.detail : null,
    state,
    stateWords: state === null ? null : r.state_words,
    age: isText(r.age_words) ? r.age_words : null,
    bar: bar === null ? null : [...bar],
    // Issue #87: only when the model says there is more.
    ...(isText(r.bar_more_words) ? { barMore: r.bar_more_words } : {}),
  };
}

/**
 * A sidebar entry's line: null when it has none; {ok: false, mark} when a
 * field cannot be read; else {ok: true, name, count, state, stateWords}.
 */
export function readLine(entry, where) {
  if (!own(entry, "line")) return null;
  const l = entry.line;
  const at = `${where}.line`;
  if (!isObject(l)) return { ok: false, mark: unreadable(at) };
  if (!isText(l.name)) return { ok: false, mark: unreadable(`${at}.name`) };
  const count = l.count === undefined ? null : l.count;
  if (count !== null && !isCount(count)) return { ok: false, mark: unreadable(`${at}.count`) };
  const state = l.state === undefined ? null : l.state;
  if (state !== null && tagLook(state) === null) return { ok: false, mark: `${unreadable(`${at}.state`)} = ${JSON.stringify(state)}` };
  if (state !== null && !isText(l.state_words)) return { ok: false, mark: unreadable(`${at}.state_words`) };
  return { ok: true, name: l.name, count, state, stateWords: state === null ? null : l.state_words };
}

/** A part's heading words (model.headings[part].words), or null. */
export function readHeading(model, part) {
  if (!own(model, "headings") || !own(model.headings, part)) return null;
  const h = model.headings[part];
  return own(h, "words") && isText(h.words) ? h.words : null;
}

/**
 * The large numbers (model.top.tiles), or null when the model sends none;
 * every tile is kept, one that cannot be read as {ok: false, mark}.
 */
export function readTiles(model) {
  const top = own(model, "top") ? model.top : null;
  if (!own(top, "tiles") || !Array.isArray(top.tiles)) return null;
  return top.tiles.map((x, i) => {
    const at = `top.tiles[${i}]`;
    if (!isObject(x)) return { ok: false, mark: unreadable(at) };
    if (!isText(x.words)) return { ok: false, mark: unreadable(`${at}.words`) };
    if (!isCount(x.count)) return { ok: false, mark: unreadable(`${at}.count`) };
    const key = x.key === undefined ? null : x.key;
    if (key !== null && tagLook(key) === null) return { ok: false, mark: unreadable(`${at}.key`) };
    return { ok: true, key, count: x.count, words: x.words };
  });
}

/** The top's quiet words beside the organization (model.top.updated_words), or null. */
export function readUpdated(model) {
  return own(model, "top") && own(model.top, "updated_words") && isText(model.top.updated_words) ? model.top.updated_words : null;
}

// Where each part's entries are in the model, and the path the marks name.
const PARTS = Object.freeze({
  answers: { list: (m) => (own(m, "answers") && isObject(m.answers) ? m.answers.entries : undefined), at: "answers.entries" },
  failures: { list: (m) => (own(m, "failures") && isObject(m.failures) ? m.failures.shown : undefined), at: "failures.shown" },
  ranges: { list: (m) => (own(m, "ranges") ? m.ranges : undefined), at: "ranges" },
  ready: { list: (m) => (own(m, "ready") && isObject(m.ready) ? m.ready.rows : undefined), at: "ready.rows" },
  one_off: { list: (m) => (own(m, "one_off") ? m.one_off : undefined), at: "one_off" },
  pull_requests: { list: (m) => (own(m, "pull_requests") ? m.pull_requests : undefined), at: "pull_requests" },
});

function partList(model, part) {
  if (!Object.prototype.hasOwnProperty.call(PARTS, part)) return null;
  const list = PARTS[part].list(model);
  return Array.isArray(list) ? list : null;
}

function rowOf(e, where) {
  const r = readRow(e, where);
  if (r === null) return { row: null, mark: null };
  return r.ok ? { row: r, mark: null } : { row: null, mark: r.mark };
}

/**
 * Every entry of a part, in the model's order: {row, mark}, row the read
 * row (null when the entry has none or it cannot be read), mark the mark of
 * a row that cannot be read (else null). Null when the part has no list.
 */
export function entryRows(model, part) {
  const list = partList(model, part);
  if (list === null) return null;
  return list.map((e, i) => rowOf(e, `${PARTS[part].at}[${i}]`));
}

/** The rows of one range's Issues (ranges[].items[]), as entryRows. */
export function itemRows(range) {
  if (!isObject(range) || !Array.isArray(range.items)) return [];
  return range.items.map((e, k) => rowOf(e, `ranges[id ${range.id}].items[${k}]`));
}

/** The secretary's row (conv.row), as one entry of entryRows. */
export function convRow(model) {
  return rowOf(own(model, "conv") ? model.conv : null, "conv");
}

/**
 * A part heading's count: the number of entries the part draws from this
 * (shown, so filtered) model, plus the failures' own `more`; null when the
 * part has no list.
 */
export function headingCount(model, part) {
  const list = partList(model, part);
  if (list === null) return null;
  if (part === "failures") return list.length + (isCount(model.failures.more) ? model.failures.more : 0);
  return list.length;
}
