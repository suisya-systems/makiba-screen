// The projects band (Issue #32): one entry per project of model.projects,
// its repository and who shares it.
//
// Plain JavaScript with no herdr-app import, so it runs under node (see
// tests/projects.test.js). projects-view.js draws what projectsLines() gives.
//
// The slug and the repository are shown as written; the sharing is the
// model's heading_words, drawn in place of the repository. What the model
// does not send (the list's heading words, a project's range, budget and
// state line, words for a project with no repository) is a visible mark,
// never dropped. The entries are not filters: they have no control.

/** The model part this module draws. */
export const PROJECT_PARTS = Object.freeze(["projects"]);

/** The one mark for what the model does not send for the list (screen.md section 2, round 3). */
export const PROJECTS_GAP =
  'not in the model: projects heading words ("All repositories"), each project\'s range, budget and state line';

/** The mark of a project with no repository recorded (screen.md 3.5). */
export const NO_REPO_MARK = "not in the model: words for a project with no repository recorded (repo null)";

/** The mark of a shared repository whose heading words are missing. */
export const NO_HEADING_MARK = "not in the model: heading_words for a shared repository";

function isPlainObject(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

function isTextOrNull(v) {
  return v === null || typeof v === "string";
}

function unreadable(n, slug, what) {
  return { n, slug, text: `project row ${n + 1} unreadable: ${what}`, unreadable: true };
}

function readRow(r, n) {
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
  } else {
    mark = NO_REPO_MARK;
  }
  return { n, slug, detail, detailKind, mark, unreadable: false };
}

/**
 * The projects part (model.projects): one entry per row, in the model's
 * order (no sort, no cut). A row the frame cannot read is an unreadable
 * entry at its place; the other rows are still read.
 * @returns {{ok: true, gap: string, entries: ({n: number, slug: string, detail: string|null,
 *   detailKind: "heading"|"repo"|null, mark: string|null, unreadable: false}
 *   | {n: number, slug: string|null, text: string, unreadable: true})[]}
 *   | {ok: false, error: string}}
 */
export function readProjects(model) {
  if (!isPlainObject(model) || !Object.prototype.hasOwnProperty.call(model, "projects")) {
    return { ok: false, error: "the projects part is absent from the answer" };
  }
  const p = model.projects;
  if (!Array.isArray(p)) return { ok: false, error: "the projects part is not a list" };
  return { ok: true, gap: PROJECTS_GAP, entries: p.map((r, n) => readRow(r, n)) };
}

/**
 * What projects-view.js draws, line by line: each line a list of spans,
 * each span its text and its theme color's name (foreground, muted, blocked).
 * @returns {{text: string, tone: "foreground"|"muted"|"blocked"}[][]}
 */
export function projectsLines(projects) {
  if (!projects || projects.ok !== true) {
    const error = projects && typeof projects.error === "string" ? projects.error : "no projects part";
    return [[{ text: `Projects unreadable: ${error}`, tone: "blocked" }]];
  }
  const lines = [[{ text: projects.gap, tone: "muted" }]];
  for (const e of projects.entries) {
    if (e.unreadable) {
      lines.push([{ text: e.text, tone: "blocked" }]);
      continue;
    }
    const spans = [{ text: e.slug, tone: "foreground" }];
    if (e.detail !== null) spans.push({ text: e.detail, tone: "muted" });
    if (e.mark !== null) spans.push({ text: e.mark, tone: "blocked" });
    lines.push(spans);
  }
  return lines;
}
