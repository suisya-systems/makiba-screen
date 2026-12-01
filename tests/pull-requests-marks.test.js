// Marks of the pull requests band (Issue #30) that the declared test
// (tests/pull-requests.test.js) does not hold: the merge order's other
// record values, an unreadable state or ci, and the line for an unreadable
// list. Over the recorded answer
// tests/fixtures/model-interface-2-answers-ranges.json; runs under node.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { NOT_IN, readPullRequests } from "../makiba-screen/prs.js";
import { renderPullRequests } from "../makiba-screen/prs-view.js";

const here = dirname(fileURLToPath(import.meta.url));
const raw = readFileSync(join(here, "fixtures", "model-interface-2-answers-ranges.json"), "utf8");
const fresh = () => JSON.parse(raw).model;

test("the recorded merge order's event_id is carried in its mark", () => {
  const order = readPullRequests(fresh()).rows[7].marks.filter((m) => m.startsWith(`${NOT_IN}merge_order`));
  assert.equal(order.length, 1);
  assert.ok(order[0].includes("event_id 53759"), order[0]);
});

test("an unreadable state or ci is a mark with its value, not an ordinary row", () => {
  const m = fresh();
  m.pull_requests[0] = { ...m.pull_requests[0], ci: { bad: true } };
  m.pull_requests[1] = { ...m.pull_requests[1], state: undefined };
  const rows = readPullRequests(m).rows;
  assert.ok(rows[0].marks.includes(`${NOT_IN}ci · {"bad":true}`), rows[0].marks.join(" | "));
  assert.ok(rows[1].marks.includes(`${NOT_IN}state · (absent)`), rows[1].marks.join(" | "));
  const recorded = readPullRequests(fresh()).rows;
  assert.ok(
    recorded.every((r) => !r.marks.some((mk) => mk.startsWith(`${NOT_IN}state`) || mk.startsWith(`${NOT_IN}ci`))),
    "no recorded row has an unreadable state or ci",
  );
});

test("merged_by is never lost: an unreadable state keeps it in a mark", () => {
  const m = fresh();
  m.pull_requests[3] = { ...m.pull_requests[3], state: null, merged_by: "alice" };
  const r = readPullRequests(m).rows[3];
  assert.ok(r.marks.includes(`${NOT_IN}merged_by · alice`), r.marks.join(" | "));
  assert.ok(r.marks.includes(`${NOT_IN}state · null`), r.marks.join(" | "));
  const recorded = readPullRequests(fresh()).rows;
  assert.ok(recorded.every((row) => !row.marks.some((mk) => mk.startsWith(`${NOT_IN}merged_by`))));
});

test("every unreadable field's mark carries its value", () => {
  const m = fresh();
  m.pull_requests[0] = {
    ...m.pull_requests[0],
    ref: 1173,
    title: { t: 1 },
    words: ["checks"],
    merge_state: { s: "ready" },
    merge_order: { after: "issue" },
    projects: "loom",
  };
  const marks = readPullRequests(m).rows[0].marks;
  for (const want of [
    "ref · 1173",
    'title · {"t":1}',
    'words · ["checks"]',
    'merge_state · {"s":"ready"}',
    'merge_order · {"after":"issue"}',
    "projects · loom",
  ]) {
    assert.ok(marks.includes(NOT_IN + want), `${want} in ${marks.join(" | ")}`);
  }
  m.pull_requests[1] = 7;
  assert.ok(readPullRequests(m).rows[1].marks.includes(`${NOT_IN}row · 7`));
});

test("an unreadable list is drawn as a mark", () => {
  const theme = { blocked: "blocked" };
  const screen = { line: (text, color) => ({ text, color }) };
  const got = renderPullRequests(screen, readPullRequests({}), { div: null, v_flex: null, h_flex: null, theme });
  assert.ok(got.text.startsWith(`${NOT_IN}pull_requests · `), got.text);
  assert.equal(got.color, "blocked");
});
