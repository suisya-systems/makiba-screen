// Tests of the project filter (Issue #69, makiba-screen/project-filter.js):
// the sidebar's project entries filter the screen to one repository. The
// model below is drawn for the test with placeholder names (projects
// "harbor", "loom" and "kiln", owner "example-org"); it holds only the
// shape the readers need. Runs under `node --test` with no herdr-app.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  FILTER_START,
  filterReduce,
  projectAction,
  projectSlugAt,
  activeSlug,
  filterModel,
  shownParts,
  projectEntries,
  filterStateText,
  wholeOrgLabel,
} from "../makiba-screen/project-filter.js";
import { readProjects } from "../makiba-screen/projects.js";
import { readFailures } from "../makiba-screen/failures.js";
import { readRanges } from "../makiba-screen/cards.js";
import { readRangeBand } from "../makiba-screen/others.js";
import { pressMessage } from "../makiba-screen/send.js";

const range = (id, project, selected) => ({
  id,
  heading: `Range ${id}`,
  status: "running",
  status_words: "running",
  budget_words: "1 of 3 tasks started",
  project,
  items: [],
  selected,
  open_runs_words: null,
  change: null,
});

const failure = (taskId, project) => ({
  task_id: taskId,
  project,
  ref: null,
  title: `Task ${taskId}`,
  words: "failed",
  who_words: [],
  age_s: null,
  unattended: false,
  reason: null,
  controls: [{ key: "act.ask_look", words: "Ask the secretary to look" }],
});

const readyRow = (project, issue) => ({
  ref: `${project}#${issue}`,
  title: `Issue ${issue}`,
  repo: `example-org/${project}`,
  issue,
  projects: [project],
  lines: [{ line: "x", project, words: "Ask to start" }],
  why: null,
});

const model = () => ({
  top: { organization: "org" },
  band: { heading_words: "Whole organization", more: 0, more_unattended: 0, rows: [], shown: [] },
  conv: null,
  answers: {
    entries: [
      { id: 1, heading: "Q kiln", question: "?", project: "kiln", task_id: "r1-1" },
      { id: 2, heading: "Q loom", question: "?", project: "loom", task_id: "r1-2" },
      { id: 3, heading: "Q none", question: "?", project: null, task_id: "r1-3" },
    ],
  },
  ranges: [range(10, "kiln", true), range(11, "loom", false), range(12, "loom", false), range(13, "kiln", false)],
  others: [11, 12],
  others_more: 1,
  others_words: { more: "1 more" },
  failures: {
    rows: [failure("r9-1", "kiln"), failure("r9-2", "loom"), failure("r9-3", "loom"), failure("r9-4", null)],
    shown: [failure("r9-1", "kiln"), failure("r9-2", "loom")],
    more: 2,
    more_unattended: 0,
    words: { heading: "Failures", more: "2 more", more_stuck: null },
  },
  ready: {
    words: "Issues to start",
    rows: [readyRow("kiln", 5), readyRow("loom", 7), { ...readyRow("loom", 8), projects: "loom" }],
    not_ready: [{ projects: ["kiln"] }, { projects: ["loom"] }],
    unranked: [{ projects: ["harbor"] }, { projects: [] }],
    held: [{ project: "kiln" }, { project: "loom" }],
    not_listed: 68,
    not_listed_words: "68 more entries not listed",
    left_out_not_listed: 0,
    left_out_not_listed_words: null,
  },
  pull_requests: [{ pr: 1, projects: ["kiln"] }, { pr: 2, projects: ["loom", "kiln"] }, { pr: 3 }],
  one_off: [{ task_id: "a", project: "kiln" }, { task_id: "b", project: "loom" }, { task_id: "c" }],
  projects: [
    { slug: "harbor", repo: null, heading_words: null, shared_with: [] },
    { slug: "loom", repo: "example-org/loom", heading_words: null, shared_with: [] },
    { slug: "kiln", repo: "example-org/kiln", heading_words: null, shared_with: [] },
    { repo: "example-org/nameless", shared_with: [] },
  ],
  projects_words: { heading: "All repositories" },
  views: { failures: { count: 4 } },
});

test("filterReduce: a project press, All, a settings change and a read", () => {
  const loom = filterReduce(FILTER_START, { type: "project", slug: "loom" });
  assert.deepEqual(loom, { slug: "loom" });
  assert.deepEqual(filterReduce(loom, { type: "project", slug: "" }), loom);
  assert.deepEqual(filterReduce(loom, { type: "all" }), FILTER_START);
  assert.deepEqual(filterReduce(loom, { type: "settings_changed" }), FILTER_START);
  assert.deepEqual(filterReduce(loom, { type: "read", model: model() }), loom);
  const gone = { ...model(), projects: model().projects.filter((p) => p.slug !== "loom") };
  assert.deepEqual(filterReduce(loom, { type: "read", model: gone }), FILTER_START);
  assert.deepEqual(filterReduce(loom, { type: "read", model: { projects: "not a list" } }), FILTER_START);
});

test("projectAction reads only its own ids", () => {
  assert.deepEqual(projectAction("side-projects:all"), { kind: "all" });
  assert.deepEqual(projectAction("side-project:0"), { kind: "project", n: 0 });
  assert.deepEqual(projectAction("side-project:12"), { kind: "project", n: 12 });
  for (const id of ["side-project:01", "side-project:constructor", "side-project:", "side-view:failures", "side-range:3", null]) {
    assert.equal(projectAction(id), null, String(id));
  }
  const projects = readProjects(model());
  assert.equal(projectSlugAt(projects, 1), "loom");
  assert.equal(projectSlugAt(projects, 3), null, "an unreadable row filters nothing");
  assert.equal(projectSlugAt(projects, 9), null);
});

test("activeSlug: filtered in columns, everything in the one column (wide, narrow, wide)", () => {
  const f = { slug: "loom" };
  assert.deepEqual(["three", "one", "two"].map((m) => activeSlug(f, m)), ["loom", null, "loom"]);
  assert.equal(activeSlug(FILTER_START, "three"), null);
});

test("filterModel keeps the project's records and every record with no readable project (rule K)", () => {
  const m = model();
  assert.equal(filterModel(m, null).model, m, "no filter: the model itself");
  const { model: f, unfiltered } = filterModel(m, "loom");
  assert.deepEqual(unfiltered, []);
  assert.deepEqual(f.answers.entries.map((e) => e.id), [2, 3]);
  assert.deepEqual(f.ranges.map((g) => g.id), [11, 12]);
  assert.deepEqual(f.ready.rows.map((r) => r.issue), [7, 8]);
  assert.deepEqual(f.ready.not_ready, [{ projects: ["loom"] }]);
  assert.deepEqual(f.ready.unranked, [{ projects: [] }]);
  assert.deepEqual(f.ready.held, [{ project: "loom" }]);
  assert.deepEqual(f.pull_requests.map((p) => p.pr), [2, 3]);
  assert.deepEqual(f.one_off.map((o) => o.task_id), ["b", "c"]);
  // Never filtered (G2).
  assert.equal(f.band, m.band);
  assert.equal(f.top, m.top);
  assert.equal(f.views, m.views);
  assert.equal(f.projects, m.projects);
});

test("failures under a filter: all of the project's rows, uncut, with counts that agree", () => {
  const { model: f } = filterModel(model(), "loom");
  assert.deepEqual(f.failures.shown.map((r) => r.task_id), ["r9-2", "r9-3", "r9-4"]);
  assert.equal(f.failures.more, 0);
  assert.equal(f.failures.more_unattended, 0);
  assert.equal(f.failures.words.more, null);
  assert.equal(f.failures.words.more_stuck, null);
  const read = readFailures(f, () => null);
  assert.equal(read.ok, true);
  assert.deepEqual(read.fold, []);
});

test("ranges under a filter: every range of the project as a line, no fold, no mark", () => {
  const { model: f } = filterModel(model(), "loom");
  const band = readRangeBand(f, readRanges(f));
  assert.equal(band.ok, true);
  assert.deepEqual(band.partMarks, []);
  assert.deepEqual(band.selected, [], "the selected kiln range is not drawn");
  assert.deepEqual(band.others.map((o) => [o.id, o.mark]), [[11, false], [12, false]]);
  assert.equal(band.more, null);
});

test("shownParts: the pick before the filter, and presses name the drawn rows", () => {
  const parts = shownParts(model(), { slug: "loom", pickId: 12, pickPrev: 10 });
  assert.deepEqual(parts.others.selected.map((r) => r.id), [12]);
  assert.deepEqual(parts.others.others.map((o) => o.id), [11]);
  assert.equal(pressMessage(parts, { kind: "start", n: 0 }), "Please take up example-org/loom#7.");
  assert.equal(pressMessage(parts, { kind: "fail", n: 0 }), "Please look at r9-2.");
  assert.equal(pressMessage(parts, { kind: "discuss", n: 2 }), "Question 2:");
  assert.equal(pressMessage(parts, { kind: "discuss", n: 1 }), null, "a kiln card is not drawn");
  const all = shownParts(model(), { slug: null });
  assert.equal(pressMessage(all, { kind: "start", n: 0 }), "Please take up example-org/kiln#5.");
});

test("a part whose unfiltered reading is not clean is copied as sent, with its error", () => {
  const bad = { ...model(), failures: { rows: [], shown: [], more: 2, more_unattended: 0 } };
  const f = filterModel(bad, "loom");
  assert.ok(f.unfiltered.includes("failures"));
  assert.deepEqual(readFailures(f.model, () => null), readFailures(bad, () => null));
  const stray = { ...model(), others: [11, 99] };
  const g = filterModel(stray, "loom");
  assert.ok(g.unfiltered.includes("ranges"));
  assert.equal(g.model.ranges, stray.ranges);
  assert.equal(g.model.others, stray.others);
});

test("ready's not-listed words carry the whole-organization label under a filter only", () => {
  assert.deepEqual(shownParts(model(), { slug: "loom" }).ready.moreWords, ["68 more entries not listed · All repositories"]);
  assert.deepEqual(shownParts(model(), { slug: null }).ready.moreWords, ["68 more entries not listed"]);
  assert.equal(wholeOrgLabel({ projects_words: { heading: null } }), "projects_words.heading: null");
  assert.equal(wholeOrgLabel({}), "not in the model: projects_words.heading");
});

test("projectEntries: All, one control per readable project, the filtered one selected", () => {
  const rows = projectEntries(readProjects(model()), { slug: "loom" });
  assert.deepEqual(
    rows.map((r) => [r.kind, r.id ?? null, r.selected ?? null]),
    [
      ["control", "side-projects:all", false],
      ["control", "side-project:0", false],
      ["control", "side-project:1", true],
      ["control", "side-project:2", false],
      ["text", null, null],
    ],
  );
  assert.equal(rows[0].spans[0].text, "All repositories");
  assert.equal(rows[2].spans[0].text, "loom");
  assert.equal(projectEntries(readProjects(model()), FILTER_START)[0].selected, true);
  assert.equal(filterStateText(readProjects(model()), "loom"), "loom · example-org/loom");
  assert.equal(filterStateText(readProjects(model()), null), null);
});

test("the All control is drawn with a null or an absent heading", () => {
  const nullHeading = projectEntries(readProjects({ ...model(), projects_words: { heading: null } }), { slug: "loom" });
  assert.equal(nullHeading[0].id, "side-projects:all");
  assert.equal(nullHeading[0].spans[0].text, "projects_words.heading: null");
  const absent = projectEntries(readProjects({ ...model(), projects_words: {} }), { slug: "loom" });
  assert.equal(absent[0].id, "side-projects:all");
  assert.equal(absent[0].spans[0].text, "not in the model: projects_words.heading");
});

test("main.js registers the project controls", () => {
  const main = readFileSync(new URL("../makiba-screen/main.js", import.meta.url), "utf8");
  assert.ok(main.includes("projectAction("), "main.js routes side-project ids");
  assert.ok(main.includes("projectEntries("), "main.js draws the sidebar's project entries");
  assert.ok(main.includes("shownParts("), "main.js draws and presses from shownParts");
});
