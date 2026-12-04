// Tests that a range's total_words (makiba#1216, Issue #73) is drawn beside
// its budget line, on the range card (cards.js readRanges' row text) and on
// the project entry (projects.js spans, and the sidebar's project control),
// that null or absent draws nothing, and that an absent one is marked (#59)
// only where the band's words object is present and the answer's makiba
// sends the key. Placeholder names in the recordings' shape; #1216's English
// words. Runs under `node --test`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readRanges } from "../makiba-screen/cards.js";
import { readRangeBand } from "../makiba-screen/others.js";
import { readProjects, projectsLines } from "../makiba-screen/projects.js";
import { filterModel, projectEntries } from "../makiba-screen/project-filter.js";

const BUDGET = "budget: 3 of 3 used";
const TOTAL = "5 tasks in all";
const MARK = "not in the model: total_words";

const range = (id, project, selected, extra = {}) => ({
  id,
  heading: `Range ${id}`,
  status: "running",
  status_words: "in progress",
  budget_words: BUDGET,
  total_words: TOTAL,
  project,
  items: [],
  selected,
  open_runs_words: null,
  change: null,
  ...extra,
});

const without = (o, k) => {
  const c = { ...o };
  delete c[k];
  return c;
};

const rangeModel = (list, extra = {}) => ({
  ranges: list,
  others: list.filter((g) => !g.selected).map((g) => g.id),
  others_more: 0,
  others_words: { more: null },
  ...extra,
});

const card = (m, id) => readRanges(m).rows.find((r) => r.id === id).text;

test("the range card draws total_words right after its budget words", () => {
  const m = rangeModel([range(1, "loom", true), range(2, "loom", false)]);
  assert.equal(card(m, 1), `Range 1 · in progress · ${BUDGET} · ${TOTAL}`);
});

test("the range card draws nothing for a null or absent total_words", () => {
  const nul = rangeModel([range(1, "loom", true, { total_words: null })]);
  assert.equal(card(nul, 1), `Range 1 · in progress · ${BUDGET}`);
  const absent = rangeModel([without(range(1, "loom", true), "total_words")]);
  assert.equal(card(absent, 1), `Range 1 · in progress · ${BUDGET}`);
});

test("a total_words that is not text is a mark on the card, and no range is dropped", () => {
  const m = rangeModel([range(1, "loom", true, { total_words: 5 }), range(2, "loom", false)]);
  const r = readRanges(m);
  assert.equal(r.ok, true);
  assert.deepEqual(r.rows.map((x) => x.id), [1, 2]);
  assert.ok(card(m, 1).includes("unreadable: total_words = 5"), card(m, 1));
});

test("an absent total_words is marked on the selected card when the makiba sends the key", () => {
  // Another range carries it.
  const m = rangeModel([without(range(1, "loom", true), "total_words"), range(2, "loom", false)]);
  assert.ok(readRangeBand(m, readRanges(m)).selectedMarks.includes(`range 1 · ${MARK}`));
  // Only a project row carries it.
  const p = rangeModel([without(range(1, "loom", true), "total_words")], { projects: [{ slug: "loom", total_words: TOTAL }] });
  assert.ok(readRangeBand(p, readRanges(p)).selectedMarks.includes(`range 1 · ${MARK}`));
});

test("no mark for total_words from a makiba that does not send it, or with no others_words", () => {
  const before = rangeModel([without(range(1, "loom", true), "total_words"), without(range(2, "loom", false), "total_words")]);
  assert.ok(!readRangeBand(before, readRanges(before)).selectedMarks.some((w) => w.includes("total_words")));
  const older = without(rangeModel([without(range(1, "loom", true), "total_words"), range(2, "loom", false)]), "others_words");
  assert.ok(!readRangeBand(older, readRanges(older)).selectedMarks.some((w) => w.includes("total_words")));
});

const row = (slug, extra = {}) => ({
  slug,
  repo: `example-org/${slug}`,
  heading_words: null,
  shared_with: [],
  no_repo_words: null,
  range_id: 3,
  range_words: "Approved work #3",
  status_words: "in progress",
  budget_words: BUDGET,
  total_words: TOTAL,
  proposal: null,
  state_words: null,
  ...extra,
});

const projectModel = (rows, extra = {}) => ({ projects_words: { heading: "All repositories" }, projects: rows, ...extra });

const lineOf = (m, slug) => {
  const p = readProjects(m);
  const e = p.entries.find((x) => x.slug === slug);
  return projectsLines({ ok: true, heading: null, entries: [e] })[0];
};

test("the project entry draws total_words as a muted span right after its budget words", () => {
  const spans = lineOf(projectModel([row("loom")]), "loom");
  const i = spans.findIndex((s) => s.text === BUDGET);
  assert.ok(i >= 0);
  assert.deepEqual(spans[i + 1], { text: TOTAL, tone: "muted" });
});

test("the sidebar's project control carries the total_words span", () => {
  const entries = projectEntries(readProjects(projectModel([row("loom")])), null);
  const c = entries.find((e) => e.kind === "control" && e.spans.some((s) => s.text === "loom"));
  assert.ok(c.spans.some((s) => s.text === TOTAL));
});

test("the project entry draws nothing for a null total_words", () => {
  const spans = lineOf(projectModel([row("loom", { total_words: null }), row("kiln")]), "loom");
  assert.ok(!spans.some((s) => s.text === TOTAL || s.text.includes("total_words")));
});

test("an absent total_words of a project row is named when the makiba sends the key", () => {
  const m = projectModel([without(row("loom"), "total_words"), row("kiln")]);
  assert.ok(lineOf(m, "loom").some((s) => s.text.startsWith("not in the model:") && s.text.includes("total_words")));
  const r = projectModel([without(row("loom"), "total_words")], { ranges: [range(1, "loom", true)] });
  assert.ok(lineOf(r, "loom").some((s) => s.text.startsWith("not in the model:") && s.text.includes("total_words")));
});

test("no mark for a project row's total_words from a makiba that does not send it, or with no projects_words", () => {
  const before = projectModel([without(row("loom"), "total_words"), without(row("kiln"), "total_words")]);
  assert.ok(!lineOf(before, "loom").some((s) => s.text.includes("total_words")));
  const older = without(projectModel([without(row("loom"), "total_words"), row("kiln")]), "projects_words");
  assert.ok(!lineOf(older, "loom").some((s) => s.text.includes("total_words")));
});

test("a project row's total_words that is not text is a blocked mark", () => {
  assert.ok(lineOf(projectModel([row("loom", { total_words: 5 })]), "loom").some((s) => s.text === "not readable: total_words" && s.tone === "blocked"));
});

test("the filter cuts ranges whose total_words is drawn without a mark", () => {
  const cases = {
    "text on every range": [range(1, "kiln", true), range(2, "loom", false)],
    "null": [range(1, "kiln", true, { total_words: null }), range(2, "loom", false)],
    "absent everywhere (a makiba before #1216)": [without(range(1, "kiln", true), "total_words"), without(range(2, "loom", false), "total_words")],
  };
  for (const [name, list] of Object.entries(cases)) {
    const f = filterModel(rangeModel(list), "loom");
    assert.deepEqual(f.unfiltered, [], name);
    assert.deepEqual(f.model.ranges.map((g) => g.id), [2], name);
  }
  const older = without(rangeModel([without(range(1, "kiln", true), "total_words"), range(2, "loom", false)]), "others_words");
  assert.deepEqual(filterModel(older, "loom").model.ranges.map((g) => g.id), [2], "absent with no others_words");
});

test("the filter keeps ranges as sent when a total_words is marked", () => {
  const cases = {
    "not text on another project's range": [range(1, "loom", true), range(2, "kiln", false, { total_words: 5 })],
    "absent on an unselected range of another project while others carry it": [range(1, "loom", true), without(range(2, "kiln", false), "total_words")],
    "absent on the selected range while others carry it": [without(range(1, "kiln", true), "total_words"), range(2, "loom", false)],
  };
  for (const [name, list] of Object.entries(cases)) {
    const m = rangeModel(list);
    const f = filterModel(m, "loom");
    assert.ok(f.unfiltered.includes("ranges"), name);
    assert.deepEqual(f.model.ranges, m.ranges, name);
  }
});
