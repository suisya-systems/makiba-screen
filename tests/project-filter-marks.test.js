// Tests that the project filter (Issue #69, makiba-screen/project-filter.js)
// never erases a mark: a failures or ranges part whose whole reading holds
// any mark is copied as sent (named in `unfiltered`), so the mark is drawn
// as without a filter. Placeholder names; runs under `node --test`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { filterModel } from "../makiba-screen/project-filter.js";
import { readFailures } from "../makiba-screen/failures.js";
import { readRanges } from "../makiba-screen/cards.js";
import { readRangeBand } from "../makiba-screen/others.js";

const row = (taskId, project, extra = {}) => ({
  task_id: taskId,
  project,
  ref: null,
  title: "Task",
  words: "failed",
  who_words: [],
  age_s: null,
  unattended: false,
  reason: null,
  controls: [],
  ...extra,
});

const failures = (words, rows = [row("a", "loom"), row("b", "kiln")]) => ({
  failures: { rows, shown: rows.slice(0, 1), more: rows.length - 1, more_unattended: 0, words },
});

const clean = { heading: "Failures", more: "1 more", more_stuck: null };

test("a clean failures part is cut to the project", () => {
  const f = filterModel(failures(clean), "loom");
  assert.deepEqual(f.unfiltered, []);
  assert.deepEqual(f.model.failures.shown.map((r) => r.task_id), ["a"]);
});

test("a failures part with any mark is copied as sent, so the mark stays", () => {
  const cases = {
    "an unreadable fold word": failures({ ...clean, more: 42 }),
    "an absent fold word": failures({ heading: "Failures", more_stuck: null }),
    "an unreadable heading": failures({ ...clean, heading: 7 }),
    "an older makiba (no words)": failures(undefined),
    "a marked row of another project": failures(clean, [row("a", "loom"), row("b", "kiln", { title: 9 })]),
    "a control without words": failures(clean, [row("a", "kiln", { controls: [{ key: "act.ask_look" }] }), row("b", "loom")]),
    "a malformed control": failures(clean, [row("a", "kiln", { controls: [7] }), row("b", "loom")]),
    "a shown row marked while its rows entry is clean": (() => {
      const m = failures(clean);
      m.failures.shown = [row("a", "loom", { title: 42 })];
      return m;
    })(),
  };
  for (const [name, m] of Object.entries(cases)) {
    const f = filterModel(m, "loom");
    assert.ok(f.unfiltered.includes("failures"), name);
    assert.equal(f.model.failures, m.failures, name);
    assert.deepEqual(readFailures(f.model, () => null), readFailures(m, () => null), name);
  }
});

const range = (id, project, selected, extra = {}) => ({
  id,
  heading: `Range ${id}`,
  status: "running",
  status_words: "running",
  budget_words: null,
  project,
  items: [],
  selected,
  open_runs_words: null,
  change: null,
  ...extra,
});

const ranges = (list, others) => ({ ranges: list, others, others_more: 0, others_words: { more: null } });

test("a clean range part is cut to the project", () => {
  const m = ranges([range(1, "kiln", true), range(2, "loom", false)], [2]);
  const f = filterModel(m, "loom");
  assert.deepEqual(f.unfiltered, []);
  assert.deepEqual(f.model.ranges.map((g) => g.id), [2]);
});

test("a range part with any mark is copied as sent, so the mark stays", () => {
  const cases = {
    "the selected range's open-tasks words unreadable": ranges([range(1, "kiln", true, { open_runs_words: 42 }), range(2, "loom", false)], [2]),
    "another range's open-tasks words unreadable": ranges([range(1, "loom", true), range(2, "kiln", false, { open_runs_words: 42 })], [2]),
    "an absent open-tasks words": ranges([range(1, "kiln", true), (() => { const g = range(2, "loom", false); delete g.open_runs_words; return g; })()], [2]),
    "an absent budget words": ranges([(() => { const g = range(1, "kiln", true); delete g.budget_words; return g; })(), range(2, "loom", false)], [2]),
    "status words not text": ranges([range(1, "kiln", true, { status_words: 3 }), range(2, "loom", false)], [2]),
    "an unreadable Issue of a range": ranges([range(1, "kiln", true, { items: [5] }), range(2, "loom", false)], [2]),
    "a folded range's open-tasks words unreadable": {
      ranges: [range(1, "loom", true), range(2, "loom", false), range(3, "kiln", false, { open_runs_words: 42 })],
      others: [2],
      others_more: 1,
      others_words: { more: "1 more" },
    },
    "an older makiba's fold with no words": { ranges: [range(1, "kiln", true), range(2, "loom", false)], others: [], others_more: 1 },
  };
  for (const [name, m] of Object.entries(cases)) {
    const f = filterModel(m, "loom");
    assert.ok(f.unfiltered.includes("ranges"), name);
    assert.equal(f.model.ranges, m.ranges, name);
    const before = readRanges(m);
    assert.deepEqual(readRangeBand(f.model, readRanges(f.model)), readRangeBand(m, before), name);
  }
});

test("main.js labels a failures or ranges part drawn as sent under a filter", () => {
  const main = readFileSync(new URL("../makiba-screen/main.js", import.meta.url), "utf8");
  assert.ok(main.includes('this.wholeOrg("failures",'));
  assert.ok(main.includes('this.wholeOrg("ranges",'));
});
