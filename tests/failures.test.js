// Tests of the failures band (Issue #27): the task failures of
// `makiba screen model` (model.failures: {rows, shown, more,
// more_unattended}), each row's ref and title, its words and who_words with
// the age, the blocked colour only when unattended, its reason, and its
// controls (act.ask_look sends the band's fixed message; the others press
// nothing; act.abandon's line is never shown).
//
// No recorded answer has a failure row, so the rows are built from the
// recorded band row of tests/fixtures/model-interface-2-org-fault.json
// (model.band.shown[0]) with project, ref, title and task_id set, as the
// Issue gives the shape. Runs under `node --test` with no herdr-app: the view
// is drawn with stand-in builders.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { readAnswer } from "../makiba-screen/answer.js";
import { readBand } from "../makiba-screen/frame.js";
import { cardsView, controlAction } from "../makiba-screen/cards.js";
import { pressMessage } from "../makiba-screen/send.js";
import { FAILURES_PARTS, readFailures, failMessage } from "../makiba-screen/failures.js";
import { renderFailures } from "../makiba-screen/failures-view.js";

const here = dirname(fileURLToPath(import.meta.url));
const ORG_FAULT = readFileSync(join(here, "fixtures", "model-interface-2-org-fault.json"), "utf8");
const MAIN = readFileSync(new URL("../makiba-screen/main.js", import.meta.url), "utf8");

function recorded() {
  const a = readAnswer({ code: 0, stdout: ORG_FAULT, stderr: "" });
  assert.equal(a.ok, true);
  return a.model;
}

const ABANDON_LINE = "makiba abandon r3-56 --confirm r3-56";

const CONTROLS = [
  { key: "act.ask_look", words: "Ask the secretary to look", line: "makiba send secretary 'Please look at r3-56.'", confirm: null },
  { key: "act.show_question", words: "Show the question", line: null, confirm: null },
  { key: "act.history", words: "History", line: "makiba screen history r3-56", confirm: null },
  { key: "act.abandon", words: "Abandon", line: ABANDON_LINE, confirm: "r3-56" },
];

// A failure row: the recorded band row with a project, ref, title and task id.
function failureRow(base, fields) {
  return { ...structuredClone(base), controls: structuredClone(CONTROLS), ...fields };
}

// The recorded model with three task failures, two shown and one folded.
function withFailures() {
  const model = recorded();
  const base = model.band.shown[0];
  const first = failureRow(base, {
    kind: "launch_failed",
    project: "loom",
    ref: "loom#56",
    task_id: "r3-56",
    title: "Fold the weave",
    words: "did not start",
    reason: "the worktree could not be made",
    unattended: true,
    who: "no_sign",
    age_s: 1800,
  });
  const second = failureRow(base, {
    kind: "terminal_gone",
    project: "loom",
    ref: null,
    task_id: "r3-57",
    title: "Keep the thread",
    words: "its terminal is gone",
    reason: null,
    unattended: false,
    who: "secretary",
    who_words: ["The secretary is on it"],
    age_s: 90,
  });
  const third = failureRow(base, { project: "loom", ref: "loom#58", task_id: "r3-58", title: "Third", unattended: true });
  model.failures = { rows: [first, second, third], shown: [first, second], more: 1, more_unattended: 1 };
  return model;
}

// What the screen reads: cardsView's failures (readFailures with the band's ask message).
const read = (model) => cardsView(model).failures;

test("the failures leave the placeholder list and are drawn under the band", () => {
  assert.deepEqual([...FAILURES_PARTS], ["failures"]);
  assert.match(MAIN, /!FAILURES_PARTS\.includes\(p\.name\)/, "failures is not printed as not drawn yet");
  const band = MAIN.indexOf("this.renderBand(view.band");
  const fail = MAIN.indexOf(".child(renderFailures(this, s.cards.failures");
  const secretary = MAIN.indexOf(".child(this.renderSecretaryLine(");
  assert.ok(band > 0 && fail > band && secretary > fail, "drawn after the band, before the secretary's line");
});

test("rows, shown, more and more_unattended: the shown rows are drawn, then the band's fold line", () => {
  const model = withFailures();
  const f = read(model);
  assert.equal(f.ok, true);
  assert.equal(f.hidden, false);
  assert.equal(f.rows.length, 2);
  assert.equal(f.more, 1);
  assert.equal(f.moreUnattended, 1);
  // The same "and N more" the band draws for the same counts.
  const band = readBand({
    band: { heading_words: "h", rows: [model.band.shown[0], model.band.shown[0]], shown: [model.band.shown[0]], more: 1, more_unattended: 1 },
  });
  assert.equal(band.ok, true);
  assert.equal(f.moreWords, band.moreWords);
  assert.equal(f.moreWords, "and 1 more, 1 unattended");
});

test("the heading the model does not send is a visible mark", () => {
  const f = read(withFailures());
  assert.equal(f.heading, "not in the model: fail.title");
});

test("a row with ref: ref · title, then words · who_words · age, blocked, reason under it", () => {
  const model = withFailures();
  const r = read(model).rows[0];
  assert.equal(r.head, "loom#56 · Fold the weave");
  assert.equal(r.text, `did not start · ${model.band.shown[0].who_words[0]} · 30 min`);
  assert.equal(r.blocked, true);
  assert.equal(r.reason, "the worktree could not be made");
  assert.deepEqual(r.marks, []);
});

test("a row without ref: title alone; not blocked when attended; no reason line", () => {
  const r = read(withFailures()).rows[1];
  assert.equal(r.head, "Keep the thread");
  assert.equal(r.text, "its terminal is gone · The secretary is on it · 1 min");
  assert.equal(r.blocked, false);
  assert.equal(r.reason, null);
  assert.deepEqual(r.marks, []);
});

test("controls: act.ask_look presses with its words; the others press nothing; no line is in the view", () => {
  const model = withFailures();
  const f = read(model);
  const c = f.rows[0].controls;
  assert.deepEqual(
    c.map((x) => [x.key, x.label, x.press]),
    [
      ["act.ask_look", "Ask the secretary to look", "fail:0"],
      ["act.show_question", "Show the question", null],
      ["act.history", "History", null],
      ["act.abandon", "Abandon", null],
    ],
  );
  assert.equal(f.rows[1].controls[0].press, "fail:1");
  const text = JSON.stringify(f);
  assert.ok(!text.includes(ABANDON_LINE), "act.abandon's line is never shown");
  assert.ok(!text.includes("makiba screen history"), "no control's line is in the view");
});

test("a press of a failure's act.ask_look sends the band's fixed message, and only that", () => {
  const model = withFailures();
  const cards = cardsView(model);
  assert.deepEqual(controlAction("fail:0"), { kind: "fail", n: 0 });
  assert.equal(pressMessage({ cards, ready: null }, controlAction("fail:0")), "Please look at r3-56.");
  assert.equal(pressMessage({ cards, ready: null }, controlAction("fail:1")), "Please look at r3-57.");
  assert.equal(pressMessage({ cards, ready: null }, controlAction("fail:2")), null, "a folded row is not drawn");
  assert.equal(failMessage(cards.failures, 0), "Please look at r3-56.");
  const noAsk = readFailures(model, () => null);
  assert.equal(noAsk.rows[0].controls[0].press, null, "no message, no press");
  assert.equal(failMessage(noAsk, 0), null);
});

test("an ask_look on a row with no valid task id is drawn and presses nothing", () => {
  const model = withFailures();
  model.failures.shown[0].task_id = "not a task id";
  model.failures.rows[0] = model.failures.shown[0];
  const f = read(model);
  assert.equal(f.rows[0].controls[0].label, "Ask the secretary to look");
  assert.equal(f.rows[0].controls[0].press, null);
  assert.equal(pressMessage({ cards: cardsView(model), ready: null }, controlAction("fail:0")), null);
});

test("a field the frame cannot read is a mark on that row; the other rows are still drawn", () => {
  const model = withFailures();
  delete model.failures.shown[0].words;
  model.failures.shown[0].who_words = "nobody";
  delete model.failures.shown[0].controls[1].words;
  model.failures.shown[1].title = 7;
  const f = read(model);
  assert.equal(f.ok, true);
  assert.equal(f.rows.length, 2);
  assert.deepEqual(f.rows[0].marks, ["not in the model: words", "unreadable: who_words"]);
  assert.equal(f.rows[0].text, "30 min");
  assert.equal(f.rows[0].controls[1].label, "not in the model: act.show_question");
  assert.equal(f.rows[1].head, null);
  assert.deepEqual(f.rows[1].marks, ["unreadable: title"]);
  assert.equal(f.rows[1].text, "its terminal is gone · The secretary is on it · 1 min");
});

test("counts that disagree make the part unreadable, never hidden", () => {
  for (const change of [
    (f) => (f.more = 0),
    (f) => (f.more_unattended = 2),
    (f) => (f.shown = []),
    (f) => (f.rows = []),
    (f) => delete f.more,
  ]) {
    const model = withFailures();
    change(model.failures);
    assert.equal(read(model).ok, false, String(change));
  }
  const empty = recorded();
  assert.deepEqual(read(empty), { ok: true, hidden: true }, "the recorded empty failures draw nothing");
  empty.failures = { rows: [], shown: [], more: 1, more_unattended: 0 };
  assert.equal(read(empty).ok, false, "empty rows with a count that disagrees are unreadable");
});

// Stand-in element builders: each element records its children, colour,
// whether it has a click, and its texts.
function standIn() {
  const make = () => {
    const el = { kids: [], color: null, click: false, text: [] };
    const proxy = new Proxy(el, {
      get(target, name) {
        if (name in target) return target[name];
        if (name === "child") return (c) => (typeof c === "string" ? target.text.push(c) : target.kids.push(c), proxy);
        if (name === "children") return (cs) => (cs.forEach((c) => target.kids.push(c)), proxy);
        if (name === "when") return (cond, f) => (cond ? f(proxy) : proxy);
        if (name === "text_color") return (c) => ((target.color = c), proxy);
        if (name === "on_click") return () => ((target.click = true), proxy);
        return () => proxy;
      },
    });
    return proxy;
  };
  const controls = [];
  const screen = {
    control: (id, label) => {
      controls.push({ id, label });
      return { kids: [], color: "control", click: true, text: [label], control: id };
    },
    line: (text, color) => ({ kids: [], color, click: false, text: [String(text)] }),
  };
  const theme = { blocked: "blocked", muted: "muted", border: "border", foreground: "foreground" };
  return { ui: { div: make, v_flex: make, h_flex: make, theme }, screen, controls };
}

function flat(el, out = []) {
  out.push(el);
  for (const k of el.kids) flat(k, out);
  return out;
}

test("the view draws heading, rows, marks, reason, controls and fold; only act.ask_look is a pressable control", () => {
  const model = withFailures();
  delete model.failures.shown[1].words;
  const { ui, screen, controls } = standIn();
  const all = flat(renderFailures(screen, read(model), ui));
  const lines = all.flatMap((e) => e.text.map((t) => [t, e.color, e.click]));
  const find = (t) => lines.find(([x]) => x === t);
  assert.deepEqual(find("not in the model: fail.title").slice(0, 2), ["not in the model: fail.title", "blocked"]);
  assert.equal(find("loom#56 · Fold the weave")[1], "blocked");
  assert.equal(find("Keep the thread")[1], "foreground", "an attended row is not in the blocked colour");
  assert.equal(find("the worktree could not be made")[1], "muted");
  assert.equal(find("not in the model: words")[1], "blocked", "the mark is drawn on the row");
  assert.ok(find("The secretary is on it · 1 min"), "the rest of that row is still drawn");
  assert.ok(find("and 1 more, 1 unattended"));
  assert.deepEqual(controls, [
    { id: "fail:0", label: "Ask the secretary to look" },
    { id: "fail:1", label: "Ask the secretary to look" },
  ]);
  for (const words of ["Show the question", "History", "Abandon"]) {
    const got = lines.filter(([x]) => x === words);
    assert.equal(got.length, 2, `${words} is drawn on both rows`);
    assert.ok(got.every(([, , click]) => click === false), `${words} presses nothing`);
  }
  assert.ok(!lines.some(([x]) => x.includes("makiba ")), "no control's line is drawn");
});

test("the view shows an unreadable part and draws nothing for no failure", () => {
  const { ui, screen } = standIn();
  const bad = renderFailures(screen, { ok: false, error: "x" }, ui);
  assert.deepEqual(bad.text, ["Failures unreadable: x"]);
  assert.equal(bad.color, "blocked");
  const none = flat(renderFailures(screen, { ok: true, hidden: true }, ui));
  assert.deepEqual(none.flatMap((e) => e.text), []);
});
