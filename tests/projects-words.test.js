// Tests of the projects band's words (Issue #46): the heading, the
// no-repository words, each project's range, status and budget, a waiting
// proposal and the state line come from the model (makiba#1192), in place of
// the marks of #32. Read from recorded `makiba screen model` answers (en and
// ja) of a makiba after 3e1262d, names replaced by placeholders:
// tests/fixtures/model-3e1262d-projects-{en,ja}.json. The recordings hold no
// proposal and no state line, so those are added in the Issue's shape.
// Runs under `node --test` with no herdr-app.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { readAnswer } from "../makiba-screen/answer.js";
import { readProjects, projectsLines, PROJECTS_GAP } from "../makiba-screen/projects.js";

const here = dirname(fileURLToPath(import.meta.url));
const recorded = (lang) => {
  const raw = readFileSync(join(here, "fixtures", `model-3e1262d-projects-${lang}.json`), "utf8");
  const a = readAnswer({ code: 0, stdout: raw, stderr: "" });
  assert.equal(a.ok, true, "the fixture is a readable answer");
  return a.model;
};
const texts = (line) => line.map((s) => s.text);
const lineOf = (lines, slug) => lines.find((l) => l[0].text === slug);
const LANGS = ["en", "ja"];

for (const lang of LANGS) {
  test(`${lang}: the heading and every project line are the model's words, with no mark left`, () => {
    const m = recorded(lang);
    const lines = projectsLines(readProjects(m));
    assert.deepEqual(texts(lines[0]), [m.projects_words.heading]);
    assert.equal(lines.length, 1 + m.projects.length);
    for (const line of lines) {
      for (const s of line) assert.ok(!s.text.startsWith("not in the model"), `no mark: ${s.text}`);
    }
    for (const r of m.projects) {
      const want = [r.slug];
      if (r.repo !== null) want.push(r.repo);
      else want.push(r.no_repo_words);
      for (const k of ["range_words", "status_words", "budget_words"]) if (r[k] !== null) want.push(r[k]);
      assert.deepEqual(texts(lineOf(lines, r.slug)), want);
    }
    const noRepo = m.projects.find((r) => r.repo === null);
    assert.equal(typeof noRepo.no_repo_words, "string");
    const ranged = m.projects.find((r) => r.range_id !== null);
    assert.ok(texts(lineOf(lines, ranged.slug)).includes(ranged.range_words));
  });

  test(`${lang}: a waiting proposal is a line under its project, the state line is drawn on it`, () => {
    const m = recorded(lang);
    const row = m.projects.find((r) => r.range_id !== null);
    const other = m.projects.find((r) => r.range_id !== null && r !== row);
    row.proposal = { range_id: 99, range_words: `${other.range_words}9`, status_words: other.status_words };
    row.state_words = "2 need you · 1 failed";
    const lines = projectsLines(readProjects(m));
    const at = lines.findIndex((l) => l[0].text === row.slug);
    assert.ok(lines[at].some((s) => s.text === "2 need you · 1 failed" && s.tone === "accent"));
    const under = texts(lines[at + 1]);
    assert.ok(under.includes(row.proposal.range_words));
    assert.ok(under.includes(row.proposal.status_words));
    assert.ok(!under.includes(row.slug));
  });

  test(`${lang}: a null field draws nothing; an absent or unreadable one keeps a visible mark`, () => {
    const m = recorded(lang);
    m.projects_words.heading = null;
    let lines = projectsLines(readProjects(m));
    assert.equal(lines.length, m.projects.length, "a null heading draws no line");

    const n = recorded(lang);
    delete n.projects_words.heading;
    lines = projectsLines(readProjects(n));
    assert.ok(lines[0][0].text.startsWith("not in the model:") && lines[0][0].text.includes("heading"));

    const o = recorded(lang);
    delete o.projects_words;
    lines = projectsLines(readProjects(o));
    assert.deepEqual(texts(lines[0]), [PROJECTS_GAP], "an older makiba keeps today's mark");

    const p = recorded(lang);
    const row = p.projects.find((r) => r.range_id !== null);
    delete row.state_words;
    row.budget_words = 7;
    row.range_words = null;
    lines = projectsLines(readProjects(p));
    const line = texts(lineOf(lines, row.slug));
    assert.ok(line.some((t) => t.startsWith("not in the model:") && t.includes("state_words")));
    assert.ok(line.some((t) => t.includes("budget_words") && !t.includes(row.slug)), "unreadable budget is marked");
    assert.ok(line.some((t) => t.includes(`#${row.range_id}`)), "the range id is not dropped");
    assert.ok(line.includes(row.status_words), "the row's other words are still drawn");
    assert.ok(line.includes(row.repo));

    const q = recorded(lang);
    const prow = q.projects.find((r) => r.range_id !== null);
    prow.proposal = { range_id: 99, status_words: prow.status_words };
    lines = projectsLines(readProjects(q));
    const at = lines.findIndex((l) => l[0].text === prow.slug);
    const under = texts(lines[at + 1]);
    assert.ok(under.some((t) => t.startsWith("not in the model:") && t.includes("range_words")));
    assert.ok(under.some((t) => t.includes("#99")), "the proposal's range id is not dropped");
  });
}
