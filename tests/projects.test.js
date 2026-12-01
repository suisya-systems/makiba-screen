// Tests of the projects band (Issue #32), over a recorded answer of
// `makiba screen model` at interface 2
// (tests/fixtures/model-interface-2-answers-ranges.json, model.projects),
// plus a shared row built from the Issue's shape (no recording has one).
// Runs under `node --test` with no herdr-app.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { readAnswer } from "../makiba-screen/answer.js";
import { PROJECT_PARTS, readProjects, projectsLines } from "../makiba-screen/projects.js";

const here = dirname(fileURLToPath(import.meta.url));
const raw = readFileSync(join(here, "fixtures", "model-interface-2-answers-ranges.json"), "utf8");
const fresh = () => {
  const a = readAnswer({ code: 0, stdout: raw, stderr: "" });
  assert.equal(a.ok, true, "the fixture is a readable answer");
  return a.model;
};
const mainSource = readFileSync(join(here, "..", "makiba-screen", "main.js"), "utf8");
const viewSource = readFileSync(join(here, "..", "makiba-screen", "projects-view.js"), "utf8");

test("one entry per recorded project, in the model's order, slug and repo as written", () => {
  const m = fresh();
  const p = readProjects(m);
  assert.equal(p.ok, true);
  assert.equal(p.entries.length, m.projects.length);
  assert.deepEqual(
    p.entries.map((e) => e.slug),
    m.projects.map((r) => r.slug),
  );
  const loom = p.entries.find((e) => e.slug === "loom");
  assert.equal(loom.unreadable, false);
  assert.equal(loom.detail, "example-org/loom");
  assert.equal(loom.detailKind, "repo");
  assert.equal(loom.mark, null);
});

test("a project whose repo is null is said as a visible mark, never an empty space", () => {
  const p = readProjects(fresh());
  const notes = p.entries.find((e) => e.slug === "notes");
  assert.equal(notes.unreadable, false);
  assert.equal(notes.detail, null);
  assert.equal(typeof notes.mark, "string");
  assert.ok(notes.mark.startsWith("not in the model:"));
  const line = projectsLines(p)[1 + notes.n];
  assert.deepEqual(line[0], { text: "notes", tone: "foreground" });
  assert.ok(line.some((s) => s.text === notes.mark), "the mark is drawn on the entry");
});

test("the list's heading and the per-project state are one visible not-in-the-model mark", () => {
  const p = readProjects(fresh());
  assert.ok(p.gap.startsWith("not in the model:"));
  assert.ok(p.gap.includes("All repositories"));
  assert.ok(p.gap.includes("range"));
  const lines = projectsLines(p);
  assert.deepEqual(lines[0], [{ text: p.gap, tone: "muted" }]);
  assert.equal(lines.length, 1 + p.entries.length);
});

test("a shared row draws the model's heading_words in place of its repo", () => {
  const m = fresh();
  m.projects.push({
    slug: "harbor-site",
    repo: "example-org/harbor",
    shared_with: ["harbor"],
    heading_words: "example-org/harbor, shared with harbor",
  });
  const p = readProjects(m);
  const e = p.entries[p.entries.length - 1];
  assert.equal(e.slug, "harbor-site");
  assert.equal(e.detail, "example-org/harbor, shared with harbor");
  assert.equal(e.detailKind, "heading");
  assert.equal(e.mark, null);
  assert.deepEqual(projectsLines(p)[p.entries.length], [
    { text: "harbor-site", tone: "foreground" },
    { text: "example-org/harbor, shared with harbor", tone: "muted" },
  ]);
});

test("a row the frame cannot read is a visible mark at its place; the other rows are still drawn", () => {
  const m = fresh();
  m.projects.splice(1, 0, { slug: 7, repo: "example-org/x", shared_with: [], heading_words: null });
  const p = readProjects(m);
  assert.equal(p.ok, true);
  assert.equal(p.entries.length, m.projects.length);
  assert.equal(p.entries[1].unreadable, true);
  const lines = projectsLines(p);
  assert.equal(lines[2].length, 1);
  assert.equal(lines[2][0].tone, "blocked");
  assert.ok(lines[2][0].text.includes("unreadable"));
  assert.equal(p.entries[0].slug, "notes");
  assert.equal(p.entries[2].slug, "loom");
  assert.equal(p.entries[2].detail, "example-org/loom");
});

test("projects leaves the not-drawn-yet list and is drawn by the screen", () => {
  assert.deepEqual([...PROJECT_PARTS], ["projects"]);
  assert.ok(mainSource.includes("!PROJECT_PARTS.includes(p.name)"), "projects is not a placeholder");
  assert.ok(mainSource.includes("projects: readProjects(out.answer.model)"), "the model's projects are read");
  assert.ok(mainSource.includes(".child(projectsElement(s.projects))"), "the projects band is drawn");
  assert.ok(viewSource.includes("projectsLines(projects)"), "the view draws projectsLines");
});
