// Tests of the boxes that scroll past their cap (Issue #74): the full range
// list, the pull request rows, a card's question and the send line in the
// centre's foot. A scroll area capped only by max_h never scrolls on the
// host (Issue #66), so each long content stands in a box of fixed height
// that scrolls, and a short one stands with no box (boxes.js). Runs under
// `node --test` with no herdr-app: boxes.js and prs-view.js run here with
// stand-in builders; main.js imports herdr-app's modules, so its wiring is
// checked from its text.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import {
  RANGE_LIST_BOX_LINES,
  PR_BOX_ROWS,
  QUESTION_BOX_CHARS,
  SEND_BOX_CHARS,
  rangeListBoxed,
  prRowsBoxed,
  questionBoxed,
  sendBoxed,
  rangeListReveal,
} from "../makiba-screen/boxes.js";
import { readAnswer } from "../makiba-screen/answer.js";
import { readPullRequests } from "../makiba-screen/prs.js";
import { renderPullRequests } from "../makiba-screen/prs-view.js";

const here = dirname(fileURLToPath(import.meta.url));
const src = (name) => readFileSync(join(here, "..", "makiba-screen", name), "utf8");
const lines = (n) => Array.from({ length: n }, (_, i) => ({ id: i + 1, text: `range ${i + 1}` }));

test("the thresholds are the approved ones", () => {
  assert.equal(RANGE_LIST_BOX_LINES, 6);
  assert.equal(PR_BOX_ROWS, 4);
  assert.equal(QUESTION_BOX_CHARS, 160);
  assert.equal(SEND_BOX_CHARS, 120);
});

test("the full range list stands in its box above six lines", () => {
  assert.equal(rangeListBoxed(lines(6)), false);
  assert.equal(rangeListBoxed(lines(7)), true);
  assert.equal(rangeListBoxed([]), false);
  assert.equal(rangeListBoxed(null), false);
  assert.equal(rangeListBoxed("1234567"), false, "not a list");
});

test("the pull request rows stand in their box above four rows", () => {
  const prs = (n) => ({ ok: true, rows: lines(n) });
  assert.equal(prRowsBoxed(prs(4)), false);
  assert.equal(prRowsBoxed(prs(5)), true);
  assert.equal(prRowsBoxed({ ok: false, rows: lines(9) }), false, "an unreadable part");
  assert.equal(prRowsBoxed({ ok: true }), false);
  assert.equal(prRowsBoxed(null), false);
});

test("a question stands in its box above 160 characters, counted as code points", () => {
  assert.equal(questionBoxed("a".repeat(160)), false);
  assert.equal(questionBoxed("a".repeat(161)), true);
  assert.equal(questionBoxed("😀".repeat(160)), false, "160 code points, 320 UTF-16 units");
  assert.equal(questionBoxed("😀".repeat(161)), true);
  assert.equal(questionBoxed(null), false);
});

test("the send foot stands in its box above 120 characters together, or with any line break", () => {
  assert.equal(sendBoxed(["a".repeat(60), "b".repeat(60)]), false);
  assert.equal(sendBoxed(["a".repeat(60), "b".repeat(61)]), true, "the texts are summed");
  assert.equal(sendBoxed(["a".repeat(120), null]), false, "a null detail is nothing");
  assert.equal(sendBoxed(["a".repeat(121), null]), true);
  assert.equal(sendBoxed(["😀".repeat(120), null]), false, "code points");
  for (const br of ["\n", "\r", "\u000b", "\u000c", "\u0085", "\u2028", "\u2029"]) {
    assert.equal(sendBoxed([`Sent${br}x`, null]), true, `shown line with ${JSON.stringify(br)}`);
    assert.equal(sendBoxed(["Sent", `exit${br}1`]), true, `detail with ${JSON.stringify(br)}`);
  }
  assert.equal(sendBoxed([null, null]), false);
  assert.equal(sendBoxed(null), false);
});

test("a range line is revealed in the box only while the list stands in it", () => {
  assert.equal(rangeListReveal(lines(7), 0), 0);
  assert.equal(rangeListReveal(lines(7), 6), 6);
  assert.equal(rangeListReveal(lines(7), 7), null, "past the list");
  assert.equal(rangeListReveal(lines(7), null), null, "the cursor is not on a line");
  assert.equal(rangeListReveal(lines(7), -1), null);
  assert.equal(rangeListReveal(lines(6), 2), null, "no box to ask");
});

// Stand-in element builders that record each builder call by name.
function standIns() {
  const el = () => {
    const e = { kids: [], name: null, calls: [] };
    const self = new Proxy(e, {
      get(target, key) {
        if (key in target) return target[key];
        if (key === "child") return (c) => (target.kids.push(c), self);
        if (key === "children") return (cs) => (target.kids.push(...cs), self);
        if (key === "id") return (v) => ((target.name = v), self);
        if (key === "when") return (cond, f) => (cond ? f(self) : self);
        return (...args) => (target.calls.push([key, ...args]), self);
      },
    });
    return self;
  };
  const theme = { foreground: "fg", muted: "muted", blocked: "blocked", border: "border" };
  const screen = { line: (text, color) => ({ text: String(text), color }) };
  return { screen, ui: { div: el, v_flex: el, h_flex: el, theme } };
}

function walk(node, out = { named: [], texts: [] }) {
  if (node && typeof node.text === "string") out.texts.push(node.text);
  else if (node && Array.isArray(node.kids)) {
    if (node.name !== null) out.named.push(node);
    node.kids.forEach((k) => walk(k, out));
  }
  return out;
}

const model = (name) => {
  const a = readAnswer({ code: 0, stdout: readFileSync(join(here, "fixtures", name), "utf8"), stderr: "" });
  assert.equal(a.ok, true, `${name} is a readable answer`);
  return a.model;
};

test("53 pull requests stand in a box of fixed height that scrolls, never one capped by max_h", () => {
  const prs = readPullRequests(model("model-interface-2-answers-ranges.json"));
  assert.equal(prs.rows.length, 53);
  const { screen, ui } = standIns();
  const box = walk(renderPullRequests(screen, prs, ui)).named.find((n) => n.name === "pr-rows");
  assert.ok(box, "the rows stand in their box");
  const names = box.calls.map((c) => c[0]);
  assert.deepEqual(box.calls.find((c) => c[0] === "h"), ["h", 320]);
  assert.ok(names.includes("overflow_y_scrollbar"));
  assert.ok(!names.includes("max_h"), "a box capped by max_h alone never scrolls on the host");
  assert.equal(box.kids.length, 53);
});

test("four pull requests stand with no box, every row drawn", () => {
  const prs = readPullRequests(model("model-pull-requests-words-en.json"));
  assert.equal(prs.rows.length, 4);
  const { screen, ui } = standIns();
  const drawn = walk(renderPullRequests(screen, prs, ui));
  assert.equal(drawn.named.find((n) => n.name === "pr-rows"), undefined);
  for (const r of prs.rows) assert.ok(drawn.texts.includes(r.left), r.left);
});

test("main.js draws the range list, the question and the send foot from boxes.js, at fixed heights", () => {
  const main = src("main.js");
  assert.match(main, /from "\.\/boxes\.js"/);
  for (const token of ["rangeListBoxed(", "rangeListReveal(", "questionBoxed(", "sendBoxed(", ".h(240)", ".h(96)"]) {
    assert.ok(main.includes(token), token);
  }
  assert.ok(!main.includes("max_h("), "no box in main.js is capped by max_h alone");
  assert.ok(!src("prs-view.js").includes("max_h("), "nor in prs-view.js");
});
