// Tests of the pull requests band (Issue #30), over a recorded answer of
// `makiba screen model` at interface 2
// (tests/fixtures/model-interface-2-answers-ranges.json, scrubbed: values
// only). Rows the recording does not hold (an open row whose checks failed,
// a row closed outside makiba, a null title, an empty list) are built from a
// recorded row by changing one field.
// Runs under `node --test` with no herdr-app; main.js imports herdr-app's
// modules, so its wiring is checked from its text.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { readAnswer } from "../makiba-screen/answer.js";
import { PR_PARTS, readPullRequests } from "../makiba-screen/prs.js";
import { renderPullRequests } from "../makiba-screen/prs-view.js";

const here = dirname(fileURLToPath(import.meta.url));
const NOT_IN = "not in the model: ";
const raw = readFileSync(join(here, "fixtures", "model-interface-2-answers-ranges.json"), "utf8");
const fresh = () => {
  const a = readAnswer({ code: 0, stdout: raw, stderr: "" });
  assert.equal(a.ok, true, "the fixture is a readable answer");
  return a.model;
};

test("every recorded row is drawn in the model's order, with the model's words", () => {
  const m = fresh();
  const p = readPullRequests(m);
  assert.equal(p.ok, true);
  assert.deepEqual([...PR_PARTS], ["pull_requests"]);
  assert.equal(p.count, 53);
  assert.equal(p.rows.length, m.pull_requests.length);
  assert.equal(p.empty, null);
  m.pull_requests.forEach((row, i) => {
    const got = p.rows[i];
    assert.equal(got.left, `${row.ref} · ${row.title}`, `row ${i}: ref · title as written`);
    assert.ok(got.words.startsWith(row.words), `row ${i}: the words are the model's`);
    assert.ok(
      got.marks.includes(`${NOT_IN}shared.also · ${row.projects.join(", ")}`),
      `row ${i}: its projects are a marked gap, not dropped`,
    );
  });
});

test("the heading carries the count and marks its missing words", () => {
  const p = readPullRequests(fresh());
  assert.ok(p.heading.includes(`${NOT_IN}tab.prs`));
  assert.ok(p.heading.includes("53"));
});

test("an open pull request whose checks passed: its words and its merge state, marked", () => {
  const r = readPullRequests(fresh()).rows[0];
  assert.equal(r.left, "loom#1173 · Stand-in title 8.");
  assert.equal(r.words, "checks passed");
  assert.equal(r.blocked, false);
  assert.ok(r.marks.includes(`${NOT_IN}merge_state words · ready`));
});

test("a merged row shows merged_by as written after its words", () => {
  const p = readPullRequests(fresh());
  assert.equal(p.rows[3].left, "loom#1083 · Stand-in title 11.");
  assert.equal(p.rows[3].words, "merged · a-person");
  assert.equal(p.rows[3].blocked, false);
  assert.equal(p.rows[41].words, "through the gate · a-person");
});

test("a row merged by hand with a merge order: the order's record values are a marked gap", () => {
  const p = readPullRequests(fresh());
  const r = p.rows[7];
  assert.equal(r.left, "loom#985 · Stand-in title 16.");
  assert.equal(r.words, "by hand, outside the gate · a-person");
  assert.equal(r.blocked, false, "failed checks on a merged row are not the blocked colour");
  const order = r.marks.filter((mk) => mk.startsWith(`${NOT_IN}merge_order`));
  assert.equal(order.length, 1);
  for (const part of ["issue", "994", "secretary", "false", "Stand-in reason 15."]) {
    assert.ok(order[0].includes(part), `the merge order mark carries ${part}`);
  }
});

test("failed checks on an open pull request are the blocked colour", () => {
  const m = fresh();
  m.pull_requests[0] = { ...m.pull_requests[0], ci: "failed", words: "checks failed" };
  const r = readPullRequests(m).rows[0];
  assert.equal(r.blocked, true);
  assert.equal(r.words, "checks failed");
});

test("a row closed outside makiba keeps its words and is muted", () => {
  const m = fresh();
  m.pull_requests[1] = {
    ...m.pull_requests[1],
    state: "closed",
    merge_state: null,
    merged_by: null,
    words: "closed outside makiba",
  };
  const r = readPullRequests(m).rows[1];
  assert.equal(r.words, "closed outside makiba");
  assert.equal(r.blocked, false);
});

test("a null title is a visible mark and the row is still drawn", () => {
  const m = fresh();
  m.pull_requests[2] = { ...m.pull_requests[2], title: null };
  const p = readPullRequests(m);
  assert.equal(p.rows.length, 53);
  assert.equal(p.rows[2].left, `loom#1082 · ${NOT_IN}title`);
  assert.equal(p.rows[2].words, "merged · a-person");
});

test("an empty list is said in a line, never left blank; an unreadable list is an error", () => {
  const m = fresh();
  m.pull_requests = [];
  const p = readPullRequests(m);
  assert.equal(p.ok, true);
  assert.equal(p.count, 0);
  assert.deepEqual(p.rows, []);
  assert.equal(typeof p.empty, "string");
  assert.ok(p.empty.length > 0);
  assert.ok(p.heading.includes("0"));
  for (const bad of [null, {}, "loom#1"]) {
    const n = fresh();
    n.pull_requests = bad;
    assert.equal(readPullRequests(n).ok, false, JSON.stringify(bad));
  }
  const gone = fresh();
  delete gone.pull_requests;
  assert.equal(readPullRequests(gone).ok, false);
});

// Stand-in element builders: each records its text, colour and children.
function standIns() {
  const el = () => {
    const e = { color: null, kids: [], name: null };
    const self = new Proxy(e, {
      get(target, key) {
        if (key in target) return target[key];
        if (key === "child") return (c) => (target.kids.push(c), self);
        if (key === "children") return (cs) => (target.kids.push(...cs), self);
        if (key === "text_color") return (c) => ((target.color = c), self);
        if (key === "id") return (v) => ((target.name = v), self);
        if (key === "when") return (cond, f) => (cond ? f(self) : self);
        return () => self;
      },
    });
    return self;
  };
  const theme = { foreground: "fg", muted: "muted", blocked: "blocked", border: "border" };
  const screen = { line: (text, color) => ({ text: String(text), color }) };
  return { screen, ui: { div: el, v_flex: el, h_flex: el, theme } };
}

function lines(node, out = []) {
  if (node && typeof node.text === "string") out.push(node);
  else if (node && Array.isArray(node.kids)) node.kids.forEach((k) => lines(k, out));
  return out;
}

test("the view draws each row's words blocked only for failed checks on an open row, and draws the marks", () => {
  const m = fresh();
  m.pull_requests[0] = { ...m.pull_requests[0], ci: "failed", words: "checks failed" };
  const { screen, ui } = standIns();
  const drawn = lines(renderPullRequests(screen, readPullRequests(m), ui));
  const byText = (t) => drawn.find((l) => l.text === t);
  assert.equal(byText("checks failed").color, "blocked");
  assert.equal(byText("checks passed").color, "muted");
  assert.equal(byText("merged · a-person").color, "muted");
  assert.equal(byText("loom#1173 · Stand-in title 8.").color, "fg");
  assert.ok(drawn.some((l) => l.text === `${NOT_IN}merge_state words · ready`));
  assert.ok(drawn.some((l) => l.text.startsWith(`${NOT_IN}merge_order`) && l.text.includes("994")));

  m.pull_requests = [];
  const empty = lines(renderPullRequests(screen, readPullRequests(m), ui));
  assert.ok(empty.some((l) => l.text === readPullRequests(m).empty), "the empty line is drawn");
  const bad = lines(renderPullRequests(screen, readPullRequests({}), ui));
  assert.equal(bad.length, 1);
  assert.equal(bad[0].color, "blocked");
});

test("pull_requests leaves the placeholder list: main.js reads, registers and draws it after ready", () => {
  const main = readFileSync(join(here, "..", "makiba-screen", "main.js"), "utf8");
  assert.match(main, /import \{[^}]*\bPR_PARTS\b[^}]*\breadPullRequests\b[^}]*\} from "\.\/prs\.js";/);
  assert.match(main, /import \{ renderPullRequests \} from "\.\/prs-view\.js";/);
  assert.match(main, /prs: readPullRequests\(out\.answer\.model\)/);
  assert.match(main, /\.filter\(\(p\) => [^\n]*!PR_PARTS\.includes\(p\.name\)/);
  const ready = main.indexOf(".child(this.renderReady(s.ready))");
  const prs = main.indexOf(".child(renderPullRequests(this, s.prs,");
  assert.ok(ready > 0 && prs > ready, "the pull requests are drawn after the ready part");
});
