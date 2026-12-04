// The projects band (Issues #32 and #46): one entry per project of
// model.projects, its repository and who shares it, its range and its state.
//
// Plain JavaScript with no herdr-app import, so it runs under node (see
// tests/projects.test.js and tests/projects-words.test.js). projects-view.js
// draws what projectsLines() gives.
//
// The slug and the repository are shown as written; the sharing is the
// model's heading_words, drawn in place of the repository. Every other word
// comes from the model (makiba#1192): projects_words.heading, each row's
// no_repo_words, range_words, status_words, budget_words, total_words
// (makiba#1216, Issue #73), proposal and
// state_words. A field that is null draws nothing. A field that is absent
// or unreadable is a visible mark, never dropped: when the whole
// projects_words is absent (a makiba before #1192) the band is drawn as
// before, with its one mark for what the model did not send. The lines
// drawn here have no control; in the column layouts the sidebar draws the
// same rows as the project filter's controls (Issue #69, project-filter.js).

/** The model part this module draws. */
export const PROJECT_PARTS = Object.freeze(["projects"]);

/** The one mark for what the model does not send for the list (screen.md section 2, round 3). */
export const PROJECTS_GAP =
  'not in the model: projects heading words ("All repositories"), each project\'s range, budget and state line';

/** The mark of a project with no repository recorded (screen.md 3.5). */
export const NO_REPO_MARK = "not in the model: words for a project with no repository recorded (repo null)";

/** The mark of a shared repository whose heading words are missing. */
export const NO_HEADING_MARK = "not in the model: heading_words for a shared repository";

/** The fields makiba#1192 added to each row, in the order a mark names them. */
export const ROW_WORD_KEYS = Object.freeze([
  "no_repo_words",
  "range_id",
  "range_words",
  "status_words",
  "budget_words",
  "proposal",
  "state_words",
]);

const PROPOSAL_KEYS = Object.freeze(["range_id", "range_words", "status_words"]);

/**
 * Whether the answer's makiba sends total_words (makiba#1216, Issue #73): a
 * record of ranges[] or of projects[] carries the key. A makiba before #1216
 * sends others_words and projects_words but no total_words, and the screen
 * draws nothing for it; only when this holds is an absent total_words of one
 * record marked (#59). A makiba that left the key out of every record of
 * both lists cannot be told from an older one, and draws nothing.
 */
export function sendsTotalWords(model) {
  if (!isPlainObject(model)) return false;
  const carries = (list) => Array.isArray(list) && list.some((x) => isPlainObject(x) && has(x, "total_words"));
  return carries(model.ranges) || carries(model.projects);
}

function has(o, k) {
  return Object.prototype.hasOwnProperty.call(o, k);
}

function isPlainObject(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

function isTextOrNull(v) {
  return v === null || typeof v === "string";
}

function isIdOrNull(v) {
  return v === null || Number.isInteger(v);
}

function unreadable(n, slug, what) {
  return { n, slug, text: `project row ${n + 1} unreadable: ${what}`, unreadable: true };
}

/** The heading line's span, or null for no heading line. */
function readHeading(model) {
  if (!has(model, "projects_words")) return { text: PROJECTS_GAP, tone: "muted" };
  const w = model.projects_words;
  if (!isPlainObject(w)) return { text: "not readable: projects_words", tone: "blocked" };
  if (!has(w, "heading")) return { text: "not in the model: projects_words.heading", tone: "muted" };
  if (w.heading === null) return null;
  if (typeof w.heading !== "string" || w.heading === "") {
    return { text: "not readable: projects_words.heading", tone: "blocked" };
  }
  return { text: w.heading, tone: "foreground" };
}

/**
 * The range spans of a record (a row or its proposal): range_words,
 * status_words and (for a row) budget_words and total_words, each drawn when text, nothing
 * when null; range_id is said in a mark whenever range_words cannot be drawn.
 * Absent keys go to `absent`, wrong-typed ones are blocked marks.
 */
function rangeSpans(o, keys, prefix, absent) {
  const spans = [];
  const bad = (k) => spans.push({ text: `not readable: ${prefix}${k}`, tone: "blocked" });
  let id = null;
  if (!has(o, "range_id")) absent.push(`${prefix}range_id`);
  else if (!isIdOrNull(o.range_id)) bad("range_id");
  else id = o.range_id;
  let wordsDrawn = false;
  for (const k of keys) {
    if (!has(o, k)) {
      absent.push(`${prefix}${k}`);
      continue;
    }
    const v = o[k];
    if (!isTextOrNull(v)) {
      bad(k);
      continue;
    }
    if (v === null) continue;
    spans.push({ text: v, tone: "muted" });
    if (k === "range_words") wordsDrawn = true;
  }
  if (id !== null && !wordsDrawn) {
    spans.unshift({ text: `not in the model: ${prefix}range_words (range #${id})`, tone: "muted" });
  }
  return spans;
}

function readRow(r, n, older, sendsTotal) {
  if (!isPlainObject(r)) return unreadable(n, null, "not an object");
  const slug = typeof r.slug === "string" && r.slug !== "" ? r.slug : null;
  if (slug === null) return unreadable(n, null, "no slug");
  if (!isTextOrNull(r.repo ?? null)) return unreadable(n, slug, "repo is not text or null");
  if (!isTextOrNull(r.heading_words ?? null)) return unreadable(n, slug, "heading_words is not text or null");
  if (!Array.isArray(r.shared_with) || !r.shared_with.every((s) => typeof s === "string")) {
    return unreadable(n, slug, "shared_with is not a list of slugs");
  }
  const repo = r.repo ?? null;
  const heading = r.heading_words ?? null;
  const absent = [];
  const spans = [];
  let detail = null;
  let detailKind = null;
  let mark = null;
  if (heading !== null) {
    detail = heading;
    detailKind = "heading";
  } else if (repo !== null) {
    detail = repo;
    detailKind = "repo";
    if (r.shared_with.length > 0) mark = NO_HEADING_MARK;
  }
  if (!has(r, "no_repo_words")) {
    if (older) {
      if (detail === null) mark = NO_REPO_MARK;
    } else absent.push("no_repo_words");
  } else if (!isTextOrNull(r.no_repo_words)) {
    spans.push({ text: "not readable: no_repo_words", tone: "blocked" });
  } else if (r.no_repo_words !== null) {
    if (detail === null) {
      detail = r.no_repo_words;
      detailKind = "no_repo";
    } else spans.push({ text: r.no_repo_words, tone: "muted" });
  }
  spans.push(...rangeSpans(r, ["range_words", "status_words", "budget_words", "total_words"], "", absent));
  if (!has(r, "state_words")) absent.push("state_words");
  else if (!isTextOrNull(r.state_words)) spans.push({ text: "not readable: state_words", tone: "blocked" });
  else if (r.state_words !== null) spans.push({ text: r.state_words, tone: "accent" });
  let proposal = null;
  if (!has(r, "proposal")) absent.push("proposal");
  else if (isPlainObject(r.proposal)) {
    const pAbsent = [];
    proposal = rangeSpans(r.proposal, ["range_words", "status_words"], "proposal.", pAbsent);
    if (pAbsent.length > 0) proposal.push({ text: `not in the model: ${pAbsent.join(", ")}`, tone: "muted" });
  } else if (r.proposal !== null) spans.push({ text: "not readable: proposal", tone: "blocked" });
  // An older makiba sends none of the row's words: PROJECTS_GAP names them.
  // heading_words is older than #1192, but a makiba that sends projects_words
  // sends it on every row (#59): one absent there is named with the others.
  if (!older && !has(r, "heading_words")) absent.push("heading_words");
  // total_words (makiba#1216, Issue #73) is named only when the answer's
  // makiba sends it (sendsTotalWords).
  const named = ["heading_words", ...ROW_WORD_KEYS, ...(sendsTotal ? ["total_words"] : [])];
  const missing = older ? [] : named.filter((k) => absent.includes(k));
  if (missing.length > 0) spans.push({ text: `not in the model: ${missing.join(", ")}`, tone: "muted" });
  return { n, slug, detail, detailKind, mark, spans, proposal, unreadable: false };
}

/**
 * The projects part (model.projects, with model.projects_words): the
 * heading span (null when the model's heading is null) and one entry per
 * row, in the model's order (no sort, no cut). A row the frame cannot read
 * is an unreadable entry at its place; the other rows are still read.
 * @returns {{ok: true, gap: {text: string, tone: string}|null, entries: ({n: number, slug: string,
 *   detail: string|null, detailKind: "heading"|"repo"|"no_repo"|null, mark: string|null,
 *   spans: {text: string, tone: string}[], proposal: {text: string, tone: string}[]|null, unreadable: false}
 *   | {n: number, slug: string|null, text: string, unreadable: true})[]}
 *   | {ok: false, error: string}}
 */
export function readProjects(model) {
  if (!isPlainObject(model) || !has(model, "projects")) {
    return { ok: false, error: "the projects part is absent from the answer" };
  }
  const p = model.projects;
  if (!Array.isArray(p)) return { ok: false, error: "the projects part is not a list" };
  const older = !has(model, "projects_words");
  const sendsTotal = sendsTotalWords(model);
  const heading = readHeading(model);
  return {
    ok: true,
    gap: heading === null ? null : heading.text,
    heading,
    entries: p.map((r, n) => readRow(r, n, older, sendsTotal)),
  };
}

/**
 * What projects-view.js draws, line by line: each line a list of spans,
 * each span its text and its theme color's name (foreground, muted,
 * blocked, accent). A proposal is a line of its own under its project.
 * @returns {{text: string, tone: "foreground"|"muted"|"blocked"|"accent"}[][]}
 */
export function projectsLines(projects) {
  if (!projects || projects.ok !== true) {
    const error = projects && typeof projects.error === "string" ? projects.error : "no projects part";
    return [[{ text: `Projects unreadable: ${error}`, tone: "blocked" }]];
  }
  const lines = projects.heading ? [[{ ...projects.heading }]] : [];
  for (const e of projects.entries) {
    if (e.unreadable) {
      lines.push([{ text: e.text, tone: "blocked" }]);
      continue;
    }
    const spans = [{ text: e.slug, tone: "foreground" }];
    if (e.detail !== null) spans.push({ text: e.detail, tone: "muted" });
    if (e.mark !== null) spans.push({ text: e.mark, tone: "blocked" });
    spans.push(...e.spans);
    lines.push(spans);
    if (e.proposal !== null) lines.push([{ text: "↳", tone: "muted" }, ...e.proposal]);
  }
  return lines;
}
