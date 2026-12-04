// Tests that the project filter (Issue #69, makiba-screen/project-filter.js)
// reads a part as marked only from the readers' mark fields and the model's
// word values, never from free text: an Issue title or a failure's text
// that holds the words of a mark ("unreadable", "not readable", "not in the
// model") is an ordinary text, and the part is still cut to the project
// (the host check of PR 79: an Issue title "... holding_unreadable ..." kept
// every range on screen). Drawn placeholders; runs under `node --test`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { filterModel } from "../makiba-screen/project-filter.js";

const item = (issue, title) => ({
  issue,
  ref: `kiln#${issue}`,
  title,
  words: "in review",
  age_s: 60,
  detail: null,
  did_not_start: false,
  place: "review",
  pr: null,
  pr_title: null,
  task_id: `r7-${issue}`,
});

const range = (id, project, selected, items = []) => ({
  id,
  heading: `Range ${id}`,
  status: "running",
  status_words: "running",
  budget_words: "1 of 3 tasks started",
  project,
  items,
  selected,
  open_runs_words: null,
  change: null,
});

const failure = (taskId, project, title, reason) => ({
  task_id: taskId,
  project,
  ref: null,
  title,
  words: "failed",
  who_words: ["not readable by the worker"],
  age_s: 120,
  unattended: false,
  reason,
  controls: [{ key: "act.ask_look", words: "Ask the secretary to look" }],
});

const model = () => ({
  ranges: [
    range(1, "loom", false),
    range(2, "kiln", true, [item(5, "Words for the holding_unreadable anomaly"), item(6, "Say what is not in the model"), item(7, "A not readable field")]),
    range(3, "loom", false),
    range(4, "kiln", false),
  ],
  others: [1, 3],
  others_more: 1,
  others_words: { more: "1 more" },
  failures: {
    rows: [
      failure("r7-5", "kiln", "Words for the holding_unreadable anomaly", "not in the model: a word"),
      failure("r7-8", "loom", "Fix the unreadable log", null),
      failure("r7-9", "loom", "Plain", "not readable"),
    ],
    shown: [failure("r7-5", "kiln", "Words for the holding_unreadable anomaly", "not in the model: a word")],
    more: 2,
    more_unattended: 0,
    words: { heading: "Failures", more: "2 more", more_stuck: null },
  },
});

test("a title that holds a mark's words does not keep the ranges from being cut", () => {
  const f = filterModel(model(), "loom");
  assert.ok(!f.unfiltered.includes("ranges"), `unfiltered: ${f.unfiltered}`);
  assert.deepEqual(f.model.ranges.map((g) => g.id), [1, 3]);
  const k = filterModel(model(), "kiln");
  assert.ok(!k.unfiltered.includes("ranges"));
  assert.deepEqual(k.model.ranges.map((g) => g.id), [2, 4]);
});

test("a failure's title, reason or who words that hold a mark's words do not keep failures from being cut", () => {
  const f = filterModel(model(), "loom");
  assert.ok(!f.unfiltered.includes("failures"), `unfiltered: ${f.unfiltered}`);
  assert.deepEqual(f.model.failures.shown.map((r) => r.task_id), ["r7-8", "r7-9"]);
  assert.deepEqual(f.unfiltered, []);
});
