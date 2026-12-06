// Issue #103: a pending merge approved from its card, pressed through the
// drawn controls' own click handlers, the way herdr-app delivers a press, at
// one column and at 1440 px. Only Send approval, after Approve exactly this,
// runs `makiba screen confirm`; only the line it gives, plus `--yes`, runs
// `makiba merge approve <id>`, once; then the model is read once and the
// outcome stands in the entry's card (or at the head of the merge cards when
// it is no longer drawn) and in the foot. One act at a time with the answer
// act (#95) and the range approval (#96). The models are the hand-built
// merges (tests/fixtures/model-merges-c51dc2f-en.json) spliced into the rows
// fixture of interface 2, and into the recorded range approval's model with
// the answer entry 307 for the exclusion; the stand-in is
// tests/merge-approve-click-stand-in/.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

register("./merge-approve-click-stand-in/loader.mjs", import.meta.url);
const host = await import("./merge-approve-click-stand-in/host.mjs");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");

const read = (name) => JSON.parse(readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8"));
const MERGES = read("model-merges-c51dc2f-en.json").model.merges;
const THEME = { foreground: "#000", muted: "#666", blocked: "#a00", border: "#ccc", background: "#fff", hover: "#eee" };
const PROGRAM = "/abs/stand-in-makiba";
const HEAD = "0000000000000000000000000000000000000000";
const C512 = '{"key":"range.approve","confirm":{"act":"merge_approve","id":"512"}}';
const ACT = [PROGRAM, "merge", "approve", "512", "--yes"];
const ENTRY_TEXT = "Merge pull request example-org/loom-3#1217\nTask: t3 (x)\nHead: 0\n";

// The rows fixture with the merges (changed by f).
function doc(f = (ms) => ms) {
  const d = read("model-interface-2-rows-en.json");
  d.model.merges = f(structuredClone(MERGES));
  return d;
}
const without512 = (d) => {
  const e = structuredClone(d);
  e.model.merges = e.model.merges.filter((x) => x.id !== 512);
  return JSON.stringify(e);
};

// The recorded range approval's model (proposed range 118), with the merges
// and the answer entry 307 (lines `makiba answer 307 yes|no`).
function threeActs() {
  const d = read("model-range-approve-eaa95bb-en.json");
  d.model.merges = structuredClone(MERGES);
  d.model.answers.entries = structuredClone(read("model-interface-2-answers-ranges.json").model.answers.entries);
  return d;
}

const flush = async () => {
  for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r));
};

async function readScreen(first, ...after) {
  host.setModels(JSON.stringify(first), ...after);
  host.setTheme(THEME);
  host.setApprove(() => ({ code: 0, stdout: `${ENTRY_TEXT}Merge approval mode: human (makibad's)\n{"ok":true}\n`, stderr: "" }));
  host.setRangeApprove(() => ({ code: 0, stdout: "", stderr: "" }));
  host.setAnswer(() => ({ code: 0, stdout: "answered\n", stderr: "" }));
  host.setConfirmWait(null);
  host.calls.length = 0;
  host.inputs.length = 0;
  host.keyboard.holder = null;
  globalThis.localStorage = { getItem: () => JSON.stringify({ program: PROGRAM, prefixText: "" }), setItem() {} };
  const timers = [];
  const cx = {
    notify() {},
    focus_handle: () => host.focusHandle(),
    timer: {
      every(_ms, f) {
        timers.push(f);
      },
    },
    bind_keys() {},
    stop_propagation() {},
    spawn(f) {
      f(cx);
    },
  };
  host.setCx(cx);
  const screen = new MakibaScreen();
  screen.init({}, cx);
  await flush();
  host.focusHandle().focus();
  const render = () => {
    host.drawn.byId.clear();
    host.drawn.keyDown.length = 0;
    host.drawn.actions.clear();
    return host.placedTexts(screen.render(cx));
  };
  const click = (id) => {
    const f = host.drawn.byId.get(`control-${id}`);
    assert.equal(typeof f, "function", `${id} is drawn with a click handler`);
    f({}, cx);
  };
  const tick = () => {
    for (const f of timers) f(cx);
  };
  // The ids' fields: the program, the prefix, the range's, then the merge's.
  return { screen, cx, render, click, tick, field: host.inputs[3], rangeField: host.inputs[2], programField: host.inputs[0] };
}

const verbs = () => host.calls.filter((c) => !(c.args[0] === "screen" && c.args[1] === "model")).map((c) => [c.program, ...c.args]);
const reads = () => host.calls.filter((c) => c.args[0] === "screen" && c.args[1] === "model").length;
const merges = () => verbs().filter((v) => v[1] === "merge");
const count = (texts, s) => texts.filter((x) => x === s).length;
const controls = () => [...host.drawn.byId.keys()];

for (const width of [null, 1440]) {
  test(`width ${width}: Approve, a wrong id, then the right id: one check each, one approval, one read, the outcome in the card and the foot`, async () => {
    const first = doc();
    const { screen, cx, render, click, tick, field } = await readScreen(first);
    screen.screenWidth = width;
    let texts = render();
    assert.equal(count(texts, "Approve exactly this"), 2, "512 and 513 draw the button");
    const mine = controls().filter((id) => id.startsWith("control-merge-"));
    assert.deepEqual(mine.sort(), ["control-merge-approve:512", "control-merge-approve:513"]);
    // Built once per render: each a single keyboard stop.
    for (const id of ["merge-approve:512", "merge-approve:513"]) assert.equal(screen.lineControls.filter((c) => c.id === id).length, 1, id);
    assert.deepEqual(verbs(), [], "drawing runs nothing");
    click("merge-approve:512");
    texts = render();
    assert.deepEqual(verbs(), [], "Approve opens the confirmation only");
    for (const line of ["Approve merge entry 512", "Pull request", "Head", HEAD, "Method", "Gate's verdict", "warn", "Warnings", "Type 512 to confirm", "Cancel", "Send approval"]) {
      assert.equal(count(texts, line), 1, `${line} is drawn once`);
    }
    // In the card and again in the confirmation.
    for (const line of ["Gate: Text 21", "Text 22", "Text 23"]) assert.equal(count(texts, line), 2, line);
    assert.equal(count(texts, "Approve exactly this"), 1, "512's button goes; 513's stays");
    assert.equal(host.keyboard.holder, field, "the id field holds the keyboard");
    assert.deepEqual(field.calls.slice(0, 2), [["set_value", ""], ["focus"]]);
    assert.equal(screen.lineControls[screen.keyCursor].id, "merge-cancel", "the keys' cursor waits on Cancel");
    assert.equal(screen.lineControls.filter((c) => c.id === "merge-cancel").length, 1);
    field.type("51");
    click("merge-send");
    await flush();
    texts = render();
    assert.deepEqual(verbs(), [[PROGRAM, "screen", "confirm", "--control", C512, "--typed", "51"]], "a wrong id runs only the check");
    assert.equal(count(texts, "The id typed is not 512: nothing was run."), 1);
    assert.equal(count(texts, "Approve merge entry 512"), 1, "the confirmation stays");
    assert.equal(field.value(), "51", "the field keeps its text");
    assert.equal(host.keyboard.holder, field, "and the keyboard");
    const readsBefore = reads();
    field.type("512");
    click("merge-send");
    await flush();
    texts = render();
    assert.deepEqual(verbs().slice(1), [[PROGRAM, "screen", "confirm", "--control", C512, "--typed", "512"], ACT]);
    assert.equal(reads(), readsBefore + 1, "one model read after the approval");
    assert.equal(count(texts, "Approved merge entry 512."), 2, "in the card and in the foot");
    assert.equal(count(texts, "Approve merge entry 512"), 0, "the confirmation is closed");
    assert.ok(!texts.some((x) => typeof x === "string" && x.includes("Merge pull request")), "makiba's stdout is never drawn");
    // Nothing more runs: renders, a Refresh, the timer.
    render();
    render();
    screen.refresh(cx);
    await flush();
    tick();
    await flush();
    render();
    assert.deepEqual(merges(), [ACT], "merge approve ran once");
    assert.equal(verbs().length, 3);
  });

  test(`width ${width}: when the approved entry leaves the model, the outcome stands once at the head of the merge cards`, async () => {
    const first = doc();
    const { screen, render, click, field } = await readScreen(first, without512(first));
    screen.screenWidth = width;
    render();
    click("merge-approve:512");
    render();
    field.type("512");
    click("merge-send");
    await flush();
    const texts = render();
    assert.deepEqual(merges(), [ACT]);
    assert.equal(count(texts, "example-org/loom-3#1217"), 0, "512's card is gone");
    assert.equal(count(texts, "Approved merge entry 512."), 2, "at the head of the merge cards and in the foot");
    const at = texts.map((x, i) => (x === "Approved merge entry 512." ? i : -1)).filter((i) => i >= 0);
    const next = texts.indexOf("example-org/loom-2#1219");
    const question = texts.indexOf("Text 7");
    assert.ok(question >= 0 && next >= 0, "the answer card and 513's card are drawn");
    assert.equal(at.filter((i) => i > question && i < next).length, 1, "once after the answer card, before the first merge card left");
  });

  test(`width ${width}: 513's confirmation shows "none" and the approval to sign; Cancel closes it and runs nothing`, async () => {
    const { screen, render, click, field } = await readScreen(doc());
    screen.screenWidth = width;
    render();
    click("merge-approve:513");
    let texts = render();
    assert.equal(count(texts, "Approve merge entry 513"), 1);
    assert.equal(count(texts, "none"), 1);
    assert.equal(count(texts, "Approval to sign: Text 25"), 1);
    assert.equal(count(texts, "Type 513 to confirm"), 1);
    assert.equal(host.keyboard.holder, field);
    click("merge-cancel");
    texts = render();
    assert.equal(count(texts, "Approve merge entry 513"), 0);
    assert.equal(host.keyboard.holder, "root", "the keyboard goes back to the root");
    assert.deepEqual(verbs(), []);
  });

  test(`width ${width}: a refused approval shows stderr's first line, never stdout; nothing runs again`, async () => {
    const { screen, cx, render, click, field } = await readScreen(doc());
    screen.screenWidth = width;
    host.setApprove(() => ({ code: 5, stdout: ENTRY_TEXT, stderr: "makiba: no pending entry 512 in state.db\n" }));
    render();
    click("merge-approve:512");
    render();
    field.type("512");
    click("merge-send");
    await flush();
    let texts = render();
    assert.equal(count(texts, "Approve failed: makiba: no pending entry 512 in state.db"), 2, "in the card and in the foot");
    assert.ok(!texts.some((x) => typeof x === "string" && x.includes("Merge pull request")));
    screen.refresh(cx);
    await flush();
    texts = render();
    assert.deepEqual(merges(), [ACT], "not retried");
  });
}

test("one act at a time: a merge confirmation closes an answer or a range one, and the reverse", async () => {
  const { render, click, screen } = await readScreen(threeActs());
  render();
  click("answer-yes:307");
  render();
  assert.equal(screen.actState.phase, "confirming");
  click("merge-approve:512");
  let texts = render();
  assert.equal(screen.actState.phase, "idle", "the answer confirmation closed");
  assert.equal(count(texts, "Approve merge entry 512"), 1);
  click("range-approve:118");
  texts = render();
  assert.equal(count(texts, "Approve merge entry 512"), 0, "the range press closed the merge confirmation");
  assert.equal(screen.rangeState.phase, "confirming");
  click("merge-approve:512");
  texts = render();
  assert.equal(screen.rangeState.phase, "idle", "the merge press closed the range confirmation");
  assert.equal(count(texts, "Approve merge entry 512"), 1);
  click("answer-yes:307");
  texts = render();
  assert.equal(count(texts, "Approve merge entry 512"), 0, "the answer press closed the merge confirmation");
  assert.deepEqual(verbs(), []);
});

test("one act at a time: while a merge check or approval is out, no answer or range approval runs or is offered", async () => {
  const { screen, cx, render, click, field } = await readScreen(threeActs());
  let release;
  host.setApprove(() => new Promise((r) => (release = () => r({ code: 0, stdout: "", stderr: "" }))));
  let free;
  host.setConfirmWait(() => new Promise((r) => (free = r)));
  render();
  click("merge-approve:512");
  render();
  field.type("512");
  click("merge-send");
  await flush();
  // The check is out.
  let ids = (render(), controls());
  for (const id of ["control-answer-yes:307", "control-answer-no:307", "control-range-approve:118", "control-merge-approve:513"]) assert.ok(!ids.includes(id), `${id} is not drawn while the check is out`);
  screen.pressControl("answer-yes:307", cx);
  screen.pressControl("range-approve:118", cx);
  assert.equal(screen.actState.phase, "idle");
  assert.equal(screen.rangeState.phase, "idle");
  host.setConfirmWait(null);
  free();
  await flush();
  // The approval is out.
  assert.equal(screen.mergeState.phase, "running");
  ids = (render(), controls());
  for (const id of ["control-answer-yes:307", "control-range-approve:118", "control-merge-approve:513"]) assert.ok(!ids.includes(id), `${id} is not drawn while the approval is out`);
  screen.pressControl("answer-yes:307", cx);
  screen.pressControl("act-yes", cx);
  screen.pressControl("range-approve:118", cx);
  screen.pressControl("range-send", cx);
  assert.deepEqual(verbs().map((v) => v[1]), ["screen", "merge"], "nothing but the merge's check and approval ran");
  release();
  await flush();
  ids = (render(), controls());
  assert.ok(ids.includes("control-answer-yes:307") && ids.includes("control-range-approve:118"), "the other acts come back after it");
});

test("one act at a time: while an answer or a range approval runs, no merge approval runs or is offered", async () => {
  const { screen, cx, render, click, rangeField } = await readScreen(threeActs());
  let release;
  host.setAnswer(() => new Promise((r) => (release = () => r({ code: 0, stdout: "answered\n", stderr: "" }))));
  render();
  click("answer-yes:307");
  render();
  click("act-yes");
  await flush();
  assert.equal(screen.actState.phase, "running");
  let ids = (render(), controls());
  assert.ok(!ids.some((id) => id.startsWith("control-merge-approve:")), "no merge button while the answer runs");
  screen.pressControl("merge-approve:512", cx);
  screen.pressControl("merge-send", cx);
  assert.equal(screen.mergeState.phase, "idle");
  release();
  await flush();
  assert.deepEqual(merges(), []);
  // A range approval out.
  let done;
  host.setRangeApprove(() => new Promise((r) => (done = () => r({ code: 0, stdout: "", stderr: "" }))));
  render();
  click("range-approve:118");
  render();
  rangeField.type("118");
  click("range-send");
  await flush();
  assert.equal(screen.rangeState.phase, "running");
  ids = (render(), controls());
  assert.ok(!ids.some((id) => id.startsWith("control-merge-approve:")), "no merge button while the range approval runs");
  screen.pressControl("merge-approve:512", cx);
  screen.pressControl("merge-send", cx);
  assert.equal(screen.mergeState.phase, "idle");
  done();
  await flush();
  assert.deepEqual(merges(), []);
  assert.ok(!verbs().some((v) => v[1] === "screen" && v[3] === "--control" && v[4].includes("merge_approve")), "no merge check either");
});

test("a settings change while the check is out: its end runs nothing; while the approval is out: its end shows and reads nothing", async () => {
  let s = await readScreen(doc());
  let free;
  host.setConfirmWait(() => new Promise((r) => (free = r)));
  s.render();
  s.click("merge-approve:512");
  s.render();
  s.field.type("512");
  s.click("merge-send");
  await flush();
  s.programField.edit("/abs/other-makiba");
  host.setConfirmWait(null);
  free();
  await flush();
  assert.deepEqual(merges(), [], "the check's end runs nothing");

  s = await readScreen(doc());
  let release;
  host.setApprove(() => new Promise((r) => (release = () => r({ code: 0, stdout: "", stderr: "" }))));
  s.render();
  s.click("merge-approve:512");
  s.render();
  s.field.type("512");
  s.click("merge-send");
  await flush();
  assert.deepEqual(merges(), [ACT]);
  s.programField.edit("/abs/other-makiba");
  const readsBefore = reads();
  release();
  await flush();
  assert.equal(reads(), readsBefore, "no read after it");
  assert.equal(s.screen.mergeState.shown, null, "no outcome");
});

test("the re-read timer (#101) reads nothing while a merge confirmation is open, its check or its approval is out; it reads again after", async () => {
  const { render, click, tick, field } = await readScreen(doc());
  render();
  let before = reads();
  tick();
  await flush();
  assert.equal(reads(), before + 1, "with no act open a tick reads");
  render();
  click("merge-approve:512");
  render();
  before = reads();
  tick();
  await flush();
  assert.equal(reads(), before, "not while the confirmation is open");
  let free;
  host.setConfirmWait(() => new Promise((r) => (free = r)));
  field.type("512");
  click("merge-send");
  await flush();
  tick();
  await flush();
  assert.equal(reads(), before, "not while the check is out");
  let release;
  host.setApprove(() => new Promise((r) => (release = () => r({ code: 0, stdout: "", stderr: "" }))));
  host.setConfirmWait(null);
  free();
  await flush();
  tick();
  await flush();
  assert.equal(reads(), before, "not while the approval is out");
  release();
  await flush();
  assert.equal(reads(), before + 1, "the one read the approval owes");
  render();
  tick();
  await flush();
  assert.equal(reads(), before + 2, "and the timer reads again after");
});

test("an id repeated in the list: no card offers it, each is marked, and its press runs nothing", async () => {
  const twice = doc((ms) => [ms[0], ms[1], { ...structuredClone(ms[0]), head: "1".repeat(40) }]);
  for (const width of [null, 1440]) {
    const { screen, cx, render } = await readScreen(twice);
    screen.screenWidth = width;
    const texts = render();
    assert.ok(!controls().includes("control-merge-approve:512"));
    assert.ok(controls().includes("control-merge-approve:513"));
    assert.equal(count(texts, "not readable: merges[0].id"), 1);
    assert.equal(count(texts, "not readable: merges[2].id"), 1);
    screen.pressControl("merge-approve:512", cx);
    assert.equal(screen.mergeState.phase, "idle");
    assert.deepEqual(verbs(), []);
  }
});
