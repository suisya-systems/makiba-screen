// The project filter (Issue #69): the project entries filter the screen to
// one repository.
//
// Plain JavaScript with no herdr-app import, so it runs under node (see
// tests/project-filter.test.js). "All repositories" and each readable
// project row are controls of the project dropdown (Issue #108,
// project-menu.js); a press sets the filter, the screen's own state: it
// sends nothing and runs no verb. The filter holds at every width (before
// #108 the one column, below 1024 px, drew everything unfiltered).
//
// The filter acts on a copy of the model (filterModel), and every existing
// reader reads the copy (shownParts), so the drawing and every press read
// the same rows. The band of the whole organization, the top line, the
// secretary's line, the views and the projects are never filtered (goal G2).
//
// Rule K: a record whose project the screen cannot read, or that names
// none, is kept under every filter: nothing is hidden for want of a project.
//
// Cut counts (the owner's decision D1-A): where the model sends the full
// list (failures.rows, ranges[]) the project's records are shown uncut, so
// no "N more" line is needed; a cut part whose unfiltered reading is not
// clean is copied as sent, so its errors and marks are drawn as today. Where
// the model sends a count with no split by project (ready's not-listed
// words, the views' counts), it is drawn as sent with the model's own
// projects_words.heading ("All repositories") as its label. No new words
// (D2-a).

import { labelledModel } from "./range-label.js";
import { cardsView, readRanges } from "./cards.js";
import { readFailures } from "./failures.js";
import { readReady } from "./ready.js";
import { readOneOff } from "./oneoff.js";
import { readPullRequests } from "./prs.js";
import { readRangeBand } from "./others.js";
import { pickedModel } from "./range-pick.js";
import { readProjects, projectsLines, sendsTotalWords } from "./projects.js";
import { readMerges } from "./merges.js";

/** No filter: every repository. */
export const FILTER_START = Object.freeze({ slug: null });

/** The All control's id. */
export const ALL_ID = "side-projects:all";

/** The prefix of a project control's id (followed by the row's index in model.projects). */
export const PROJECT_ID = "side-project:";

/** The All control's label when the model sends its heading as null. */
export const NULL_HEADING = "projects_words.heading: null";

function own(o, k) {
  return o !== null && typeof o === "object" && Object.prototype.hasOwnProperty.call(o, k);
}

function isPlainObject(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

function isSlug(v) {
  return typeof v === "string" && v !== "";
}

/** The slugs of the readable rows of model.projects. */
function readableSlugs(model) {
  const p = readProjects(model);
  return p.ok ? p.entries.filter((e) => !e.unreadable).map((e) => e.slug) : [];
}

/**
 * The filter after one event:
 *   {type: "project", slug}     a press of a project entry
 *   {type: "all"}               a press of "All repositories"
 *   {type: "settings_changed"}  back to FILTER_START
 *   {type: "read", model}       kept while model.projects holds the slug
 * Anything else leaves it as it is.
 * @returns {{slug: string|null}}
 */
export function filterReduce(state, event) {
  const s = isPlainObject(state) && (state.slug === null || isSlug(state.slug)) ? state : FILTER_START;
  const e = isPlainObject(event) ? event : {};
  if (e.type === "project") return isSlug(e.slug) ? { slug: e.slug } : s;
  if (e.type === "all" || e.type === "settings_changed") return FILTER_START;
  if (e.type === "read") {
    if (s.slug === null) return s;
    return readableSlugs(e.model).includes(s.slug) ? s : FILTER_START;
  }
  return s;
}

/**
 * A project control's id read back: `side-projects:all` or
 * `side-project:<n>`; null for any other id.
 * @returns {{kind: "all"} | {kind: "project", n: number} | null}
 */
export function projectAction(id) {
  if (typeof id !== "string") return null;
  if (id === ALL_ID) return { kind: "all" };
  const m = /^side-project:(0|[1-9][0-9]{0,5})$/.exec(id);
  return m ? { kind: "project", n: Number(m[1]) } : null;
}

/** The slug of readProjects' entry n, or null (no such entry, or unreadable). */
export function projectSlugAt(projects, n) {
  if (!projects || projects.ok !== true || !Number.isInteger(n)) return null;
  const e = projects.entries[n];
  return e && !e.unreadable && isSlug(e.slug) ? e.slug : null;
}

/** The slug the parts are filtered by, at every width: the filter's, or none. */
export function activeSlug(filter) {
  return isPlainObject(filter) && isSlug(filter.slug) ? filter.slug : null;
}

// Rule K for a record with one project (a slug field).
function keepOne(slug, field) {
  return (r) => {
    if (!isPlainObject(r) || !own(r, field) || !isSlug(r[field])) return true;
    return r[field] === slug;
  };
}

// Rule K for a record with a list of projects.
function keepMany(slug, field) {
  return (r) => {
    if (!isPlainObject(r) || !own(r, field)) return true;
    const v = r[field];
    if (!Array.isArray(v) || v.length === 0 || !v.every(isSlug)) return true;
    return v.includes(slug);
  };
}

// The list under key k of o, filtered, or o as it is.
function filterList(o, k, keep) {
  return isPlainObject(o) && Array.isArray(o[k]) ? { ...o, [k]: o[k].filter(keep) } : o;
}

// Whether a reading holds a record the reader flags as a mark or as
// unreadable. Only these flags count, never free text: a title or a reason
// that holds the words of a mark is an ordinary text (host check of PR 79).
// Marks a reader draws only as text are found from the model values that
// cause them (rangesClean, failuresClean).
function hasMark(v) {
  if (Array.isArray(v)) return v.some(hasMark);
  if (!isPlainObject(v)) return false;
  if (v.mark === true || v.unreadable === true) return true;
  return Object.keys(v).some((k) => hasMark(v[k]));
}

function isTextOrNull(v) {
  return v === null || isSlug(v);
}

// Whether the range band reads the (unfiltered) model with no error and no
// mark: the readers' part, selected and runs marks and their flagged
// records (unreadable Issues, marked lines and open-tasks lines), and every
// range's words as the model sends them (status, budget and open-tasks
// words, which the readers mark only in their text), and the fold's words.
// Only then may the filter cut it. With the answer's interface, the held
// rows' lines and marks the cards draw count too (Issue #265).
function rangesClean(m, iface) {
  const ranges = readRanges(m, iface);
  if (!ranges.ok || hasMark(ranges.rows) || hasMark(ranges.held ?? [])) return false;
  const newer = own(m, "others_words");
  // An absent total_words is marked only when the makiba sends it (others.js).
  const sendsTotal = sendsTotalWords(m);
  for (const g of m.ranges) {
    if (!isSlug(g.status_words)) return false;
    if (own(g, "budget_words") ? !isTextOrNull(g.budget_words) : newer) return false;
    if (own(g, "total_words") ? !isTextOrNull(g.total_words) : newer && sendsTotal) return false;
    if (own(g, "open_runs_words") ? !isTextOrNull(g.open_runs_words) : newer) return false;
  }
  const band = readRangeBand(m, ranges);
  if (!band.ok || band.partMarks.length > 0 || band.selectedMarks.length > 0 || band.runsMark !== null) return false;
  if (hasMark(band.selected) || hasMark(band.others)) return false;
  // An older makiba sends no fold words: its fold line is a mark.
  if (!newer) return !(Number.isInteger(m.others_more) && m.others_more > 0);
  const ow = m.others_words;
  return isPlainObject(ow) && own(ow, "more") && isTextOrNull(ow.more);
}

// One fold word of failures.words as the reader draws it without a mark:
// text while its count is above 0, null while it is 0.
function foldClean(w, k, count) {
  if (!own(w, k)) return false;
  return w[k] === null ? count === 0 : isSlug(w[k]) && count > 0;
}

// Whether one failure row is read with no mark: the reader's own marks
// (ref, title, words, who, age, unattended, reason, the controls' list) and
// each control with a key and words (the reader marks a control without
// words only in its label).
function failureRowClean(record, read) {
  if (read.marks.length > 0) return false;
  return record.controls.every((c) => isPlainObject(c) && isSlug(c.key) && isSlug(c.words));
}

// Whether the failures part reads with no mark: its heading and fold words
// as the model sent them, and every row, shown or not, with no mark. Only
// then may the filter cut it.
function failuresClean(f, read) {
  const w = f.words;
  if (!isPlainObject(w) || read.moreWords !== null) return false;
  if (!own(w, "heading") || !isTextOrNull(w.heading)) return false;
  if (!foldClean(w, "more", f.more) || !foldClean(w, "more_stuck", f.more_unattended)) return false;
  if (!read.rows.every((r, i) => failureRowClean(f.shown[i], r))) return false;
  const all = readFailures({ failures: { ...f, shown: f.rows, more: 0, more_unattended: 0 } }, () => null);
  return all.ok && !all.hidden && all.rows.every((r, i) => failureRowClean(f.rows[i], r));
}

/**
 * A copy of the model with the parts that carry a project filtered to slug
 * (slug null: the model itself). `unfiltered` names a cut part copied as
 * sent because its unfiltered reading is not clean ("failures", "ranges").
 * `iface`: the answer's interface, for the held rows' marks (#265).
 * @returns {{model: object, unfiltered: string[]}}
 */
export function filterModel(model, slug, iface) {
  if (!isSlug(slug) || !isPlainObject(model)) return { model, unfiltered: [] };
  const m = { ...model };
  const unfiltered = [];
  const one = keepOne(slug, "project");
  if (own(model, "answers")) m.answers = filterList(model.answers, "entries", one);
  if (own(model, "ranges")) {
    if (rangesClean(model, iface)) {
      m.ranges = model.ranges.filter(one);
      // Every range of the project is drawn: the selected one (if it is of
      // the project) above, the others as lines, none folded.
      m.others = m.ranges.filter((g) => g.selected !== true).map((g) => g.id);
      m.others_more = 0;
      if (own(model, "others_words")) m.others_words = { ...model.others_words, more: null };
    } else unfiltered.push("ranges");
  }
  if (own(model, "failures")) {
    const read = readFailures(model, () => null);
    if (read.ok && !read.hidden && !failuresClean(model.failures, read)) unfiltered.push("failures");
    else if (read.ok && !read.hidden) {
      const f = model.failures;
      const rows = f.rows.filter(one);
      const failures = { ...f, rows, shown: rows, more: 0, more_unattended: 0 };
      // Only keys the model sent are set to null: an absent key stays absent (and marked).
      if (isPlainObject(f.words)) {
        const w = { ...f.words };
        if (own(w, "more")) w.more = null;
        if (own(w, "more_stuck")) w.more_stuck = null;
        failures.words = w;
      }
      m.failures = failures;
    } else if (!read.ok) unfiltered.push("failures");
  }
  if (isPlainObject(model.ready)) {
    let r = model.ready;
    r = filterList(r, "rows", keepMany(slug, "projects"));
    r = filterList(r, "not_ready", keepMany(slug, "projects"));
    r = filterList(r, "unranked", keepMany(slug, "projects"));
    // Issue #265: the held rows go with the ranges, whose cards draw them:
    // filtered only when the ranges are.
    if (!unfiltered.includes("ranges")) r = filterList(r, "held", one);
    m.ready = r;
  }
  if (Array.isArray(model.pull_requests)) m.pull_requests = model.pull_requests.filter(keepMany(slug, "projects"));
  if (Array.isArray(model.one_off)) m.one_off = model.one_off.filter(one);
  // The pending merges (Issue #97): one project each, rule K.
  if (Array.isArray(model.merges)) m.merges = model.merges.filter(one);
  // The pull requests to merge by hand (Issue #129): the same.
  if (Array.isArray(model.hand_merges)) m.hand_merges = model.hand_merges.filter(one);
  return { model: m, unfiltered };
}

/**
 * The label of a count the model sends for the whole organization: the
 * model's projects_words.heading, or a mark naming that field.
 */
export function wholeOrgLabel(model) {
  const w = isPlainObject(model) ? model.projects_words : undefined;
  if (!isPlainObject(w) || !own(w, "heading")) return "not in the model: projects_words.heading";
  if (w.heading === null) return NULL_HEADING;
  return isSlug(w.heading) ? w.heading : "not readable: projects_words.heading";
}

/**
 * The parts the screen draws, and every press reads, for a filter and a
 * pick: the pick (#57) on the whole model first (range-pick.js needs the
 * model's own selected range), then the filter, then every reader on the
 * copy. Under a filter, ready's not-listed words carry the whole-org label.
 * `iface`: the answer's interface, for the range cards' held rows (#265).
 * @returns {{cards: object, ready: object, oneOff: object, prs: object, others: object,
 *   merges: object, unfiltered: string[], model: object, slug: string|null}}
 */
export function shownParts(model, { slug = null, pickId = null, pickPrev = null, iface } = {}) {
  // Issue #150: a range that ended with tasks still open is told apart on its label.
  const picked = pickedModel(labelledModel(model), pickId, pickPrev);
  const active = isSlug(slug) ? slug : null;
  const { model: shown, unfiltered } = filterModel(picked, active, iface);
  const cards = cardsView(shown, iface);
  let ready = readReady(shown);
  if (active !== null && ready.ok) {
    const label = wholeOrgLabel(model);
    ready = { ...ready, moreWords: ready.moreWords.map((w) => `${w} · ${label}`) };
  }
  return {
    cards,
    ready,
    oneOff: readOneOff(shown),
    prs: readPullRequests(shown),
    others: readRangeBand(shown, cards.ranges),
    merges: readMerges(shown),
    unfiltered,
    model: shown,
    slug: active,
  };
}

/**
 * The sidebar's project rows from readProjects' result: the All control
 * (always drawn), then one control per readable row (selected when it is
 * the filter's), an unreadable row and a proposal line as text. Each row's
 * spans are projectsLines' spans.
 * @returns {{kind: "control"|"text", id?: string, spans: {text: string, tone: string}[], selected?: boolean}[]}
 */
export function projectEntries(projects, filter) {
  const slug = isPlainObject(filter) && isSlug(filter.slug) ? filter.slug : null;
  if (!projects || projects.ok !== true) {
    const lines = projectsLines(projects);
    return [
      ...lines.map((spans) => ({ kind: "text", spans })),
      ...(slug === null ? [] : [{ kind: "control", id: ALL_ID, spans: lines[0], selected: false }]),
    ];
  }
  const all = projects.heading ? { ...projects.heading } : { text: NULL_HEADING, tone: "muted" };
  const rows = [{ kind: "control", id: ALL_ID, spans: [all], selected: slug === null }];
  for (const e of projects.entries) {
    const lines = projectsLines({ ok: true, heading: null, entries: [e] });
    if (e.unreadable) {
      rows.push({ kind: "text", spans: lines[0] });
      continue;
    }
    rows.push({ kind: "control", id: `${PROJECT_ID}${e.n}`, spans: lines[0], selected: e.slug === slug });
    for (const extra of lines.slice(1)) rows.push({ kind: "text", spans: extra });
  }
  return rows;
}

/**
 * The state line at the top of the centre while a filter is on: the
 * filtered project's own entry (slug · repository or heading words), or
 * null with no filter.
 */
export function filterStateText(projects, slug) {
  if (!isSlug(slug) || !projects || projects.ok !== true) return null;
  const e = projects.entries.find((x) => !x.unreadable && x.slug === slug);
  if (!e) return null;
  return [e.slug, ...(e.detail !== null ? [e.detail] : [])].join(" · ");
}
