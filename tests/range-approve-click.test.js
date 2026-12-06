// Issue #96: a proposed range approved from the screen, pressed through the
// drawn controls' own click and key handlers, the way herdr-app delivers a
// press, at one column and at 1440 px, in the rows form and in today's form
// (no rows), for the range as the selected row and as another range's line.
// Only Send approval, after Approve exactly this, runs `makiba screen
// confirm`; only the line it gives, plus `--yes`, runs `makiba range
// approve`, once; then the model is read once and the outcome stands under
// the range's row (or on top of the ranges part when it is no longer drawn)
// and in the foot.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

register("./range-approve-click-stand-in/loader.mjs", import.meta.url);
const host = await import("./range-approve-click-stand-in/host.mjs");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");
const { TAB_NEXT } = await import("../makiba-screen/conversation.js");

const FIXTURE = JSON.parse(readFileSync(new URL("./fixtures/model-range-approve-eaa95bb-en.json", import.meta.url), "utf8"));
const THEME = { foreground: "#000", muted: "#666", blocked: "#a00", border: "#ccc", background: "#fff", hover: "#eee" };
const PROGRAM = "/abs/stand-in-makiba";
// The recorded proposed range (makiba 0.1.0): its id, read and mode.
const ID = 118;
const READ = 100629;
const MODE = "acceptance";
const ACT = [PROGRAM, "range", "approve", String(ID), "--read", String(READ), "--mode", MODE, "--yes"];
const ENDS = "Approving also ends the project's other active or paused ranges and its older proposals.";

// The model as recorded (the proposed range among the other ranges), or with it
// selected, or with no rows (today's form).
function model({ selected = false, rows = true } = {}) {
  const d = structuredClone(FIXTURE);
  const m = d.model;
  if (selected) {
    const was = m.ranges.find((g) => g.selected === true);
    if (was) was.selected = false;
    m.ranges.find((g) => g.id === ID).selected = true;
    m.others = [was.id, ...m.others.filter((id) => id !== ID)].slice(0, 3);
  }
  if (!rows) for (const g of m.ranges) delete g.row;
  return d;
}
// After the approval: the range is active (still drawn, in its place), or
// folded away (drawn nowhere in the ranges part).
function approved(d, { folded = false } = {}) {
  const e = structuredClone(d);
  const g = e.model.ranges.find((x) => x.id === ID);
  g.status = "active";
  g.approve = null;
  g.proposal = null;
  if (folded) {
    g.selected = false;
    const rest = e.model.ranges.filter((x) => x.id !== ID && x.selected !== true).map((x) => x.id);
    e.model.others = rest.slice(0, 3);
    e.model.others_more = e.model.ranges.length - 1 - e.model.others.length;
  }
  return JSON.stringify(e);
}

async function readScreen(first, after = null) {
  host.setModels(JSON.stringify(first), ...(after === null ? [] : [after]));
  host.setTheme(THEME);
  host.setApprove(() => ({ code: 0, stdout: `Range ${ID} of loom (proposed)\n{}\n`, stderr: "" }));
  host.calls.length = 0;
  host.inputs.length = 0;
  host.keyboard.holder = null;
  globalThis.localStorage = { getItem: () => JSON.stringify({ program: PROGRAM, prefixText: "" }), setItem() {} };
  const spawned = [];
  const cx = {
    notify() {},
    focus_handle: () => host.focusHandle(),
    timer: { every() {} },
    bind_keys() {},
    stop_propagation() {},
    spawn(f) {
      spawned.push(f(cx));
    },
  };
  host.setCx(cx);
  const screen = new MakibaScreen();
  screen.init({}, cx);
  // The first task spawned waits on herdr-app's next command forever (as in tests/acts-click.test.js).
  let done = 1;
  const settle = async () => {
    while (done < spawned.length) {
      const now = spawned.length;
      await Promise.all(spawned.slice(done, now));
      done = now;
    }
  };
  await settle();
  host.focusHandle().focus();
  let root = null;
  const render = () => {
    host.drawn.byId.clear();
    host.drawn.keyDown.length = 0;
    host.drawn.actions.clear();
    root = screen.render(cx);
    return host.placedTexts(root);
  };
  const click = (id) => {
    const f = host.drawn.byId.get(`control-${id}`);
    assert.equal(typeof f, "function", `${id} is drawn with a click handler`);
    f({}, cx);
  };
  // A key as herdr-app delivers it: to the root's on_key_down, whoever holds the keyboard.
  const key = (name) => {
    for (const f of host.drawn.keyDown) f({ key: name }, cx);
  };
  const tab = () => host.drawn.actions.get(TAB_NEXT)({}, cx);
  // The typed id's field: the InputState made after the program and prefix fields.
  const field = host.inputs[2];
  return { screen, cx, settle, render, click, key, tab, field, prefix: host.inputs[1] };
}

const verbs = () => host.calls.filter((c) => !(c.args[0] === "screen" && c.args[1] === "model")).map((c) => [c.program, ...c.args]);
const reads = () => host.calls.filter((c) => c.args[0] === "screen" && c.args[1] === "model").length;
const count = (texts, s) => texts.filter((x) => x === s).length;

for (const width of [null, 1440]) {
  for (const rows of [true, false]) {
    for (const selected of [false, true]) {
      const name = `width ${width}, ${rows ? "rows" : "today's form"}, the range ${selected ? "selected" : "among the others"}`;
      test(`${name}: Approve, a wrong id, then the right id: one check each, one approval, one read, the outcome under the row`, async () => {
        const first = model({ selected, rows });
        const { screen, cx, settle, render, click, field } = await readScreen(first, approved(first));
        screen.screenWidth = width;
        let texts = render();
        assert.equal(count(texts, "Approve exactly this"), 1, "the button is drawn once");
        click(`range-approve:${ID}`);
        texts = render();
        assert.deepEqual(verbs(), [], "Approve opens the confirmation only");
        assert.equal(count(texts, "Approve exactly this"), 0, "the button goes while the confirmation is open");
        const o = first.model.ranges.find((g) => g.id === ID).proposal;
        for (const line of [
          `Approve range ${ID}`,
          `Read ${READ} · ${o.read_at}`,
          `Merge approval mode: ${MODE}`,
          "Would start:",
          ...o.would_start.map((w) => [w.ref, w.title, w.detail].filter((x) => typeof x === "string" && x !== "").join(" · ")),
          `Not now: ${o.not_now.length}`,
          ...(o.replaces === null ? [] : [`Replaces range ${o.replaces}`]),
          ENDS,
          first.model.ranges.find((g) => g.id === ID).approve.confirm.type_words,
          "Cancel",
          "Send approval",
        ]) {
          assert.equal(count(texts, line), 1, `${line} is drawn once`);
        }
        assert.equal(host.keyboard.holder, field, "the id field holds the keyboard");
        assert.deepEqual(field.calls.slice(0, 2), [["set_value", ""], ["focus"]]);
        field.type("1");
        click("range-send");
        await settle();
        texts = render();
        assert.equal(verbs().length, 1, "a wrong id runs only the check");
        assert.deepEqual(verbs()[0].slice(0, 4), [PROGRAM, "screen", "confirm", "--control"]);
        assert.deepEqual(verbs()[0].slice(5), ["--typed", "1"]);
        assert.equal(count(texts, `The id typed is not ${ID}: nothing was run.`), 1);
        assert.equal(field.value(), "1", "the field keeps its text");
        assert.equal(host.keyboard.holder, field, "and the keyboard");
        const readsBefore = reads();
        field.type(String(ID));
        click("range-send");
        await settle();
        texts = render();
        assert.deepEqual(verbs().slice(1), [verbs()[1], ACT]);
        assert.deepEqual(verbs()[1].slice(5), ["--typed", String(ID)]);
        assert.equal(reads(), readsBefore + 1, "one model read after the approval");
        assert.equal(count(texts, `Approved range ${ID}.`), 2, "under the range's row and in the foot");
        assert.equal(count(texts, "Approve exactly this"), 0, "an approved range offers no button");
        // Nothing more runs: a second render, a Refresh, the timer.
        render();
        screen.refresh(cx);
        await settle();
        assert.deepEqual(verbs().slice(3), [], "nothing runs again");
      });
    }
  }
}

for (const width of [null, 1440]) {
  test(`width ${width}: when the approved range is no longer drawn, the outcome stands once on top of the ranges part`, async () => {
    const first = model();
    const { screen, settle, render, click, field } = await readScreen(first, approved(first, { folded: true }));
    screen.screenWidth = width;
    render();
    click(`range-approve:${ID}`);
    render();
    field.type(String(ID));
    click("range-send");
    await settle();
    const texts = render();
    assert.equal(count(texts, `Approved range ${ID}.`), 2, "on top of the ranges part and in the foot");
    assert.equal(verbs().filter((v) => v[1] === "range").length, 1);
  });
}

test("a refusal shows makiba's first line under the row; nothing runs again", async () => {
  const first = model();
  const { screen, settle, render, click, field } = await readScreen(first);
  host.setApprove(() => ({ code: 5, stdout: `Range ${ID} of loom (proposed)\n`, stderr: `makiba: stale: range ${ID} was read again (read ${READ + 1}) since the read shown (${READ})\n` }));
  screen.screenWidth = 1440;
  render();
  click(`range-approve:${ID}`);
  render();
  field.type(String(ID));
  click("range-send");
  await settle();
  const texts = render();
  const line = `Approval failed: makiba: stale: range ${ID} was read again (read ${READ + 1}) since the read shown (${READ})`;
  assert.equal(count(texts, line), 2, "under the row and in the foot");
  assert.ok(!texts.some((x) => x.includes(`Range ${ID} of loom`)), "stdout's draft is never shown");
  assert.equal(count(texts, "Approve exactly this"), 1, "the button is back");
  assert.equal(verbs().filter((v) => v[1] === "range").length, 1);
});

test("keys: Enter on Approve opens it with the id field holding the keyboard; a second Enter does nothing; Tab, Tab, Enter sends", async () => {
  const { screen, settle, render, key, tab, field } = await readScreen(model());
  render();
  screen.keyCursor = screen.lineControls.findIndex((c) => c.id === `range-approve:${ID}`);
  render();
  key("enter");
  render();
  assert.equal(host.keyboard.holder, field);
  assert.equal(screen.focus.is_focused(), false, "the root does not hold the keyboard");
  key("enter");
  render();
  assert.deepEqual(verbs(), [], "a second Enter runs nothing");
  assert.ok(screen.lineControls.some((c) => c.id === "range-send"), "and the confirmation stays open");
  field.type(String(ID));
  tab();
  render();
  assert.equal(host.keyboard.holder, "root");
  assert.equal(screen.lineControls[screen.keyCursor].id, "range-cancel", "Tab from the field puts the root on Cancel");
  tab();
  render();
  assert.equal(screen.lineControls[screen.keyCursor].id, "range-send");
  key("enter");
  await settle();
  render();
  assert.deepEqual(verbs()[1], ACT);
  assert.equal(verbs().length, 2);
});

test("Cancel closes it and gives the root the keyboard; nothing ran", async () => {
  const { render, click } = await readScreen(model());
  render();
  click(`range-approve:${ID}`);
  render();
  click("range-cancel");
  const texts = render();
  assert.equal(host.keyboard.holder, "root");
  assert.equal(count(texts, "Approve exactly this"), 1);
  assert.deepEqual(verbs(), []);
});

test("a settings change while the check is out runs nothing when it ends", async () => {
  const { screen, cx, settle, render, click, field } = await readScreen(model());
  render();
  click(`range-approve:${ID}`);
  render();
  field.type(String(ID));
  click("range-send");
  screen.pickMachine("other", cx);
  await settle();
  render();
  assert.equal(verbs().filter((v) => v[1] === "range").length, 0);
});

test("one act at a time: no Answer button while the range's check is out, and Approve closes an answer's confirmation", async () => {
  // The recording holds no pending entry: one is taken from the rows
  // fixture, its lines set to the commands #95 offers, so its Answer
  // buttons are drawn.
  const d = model();
  const rows = JSON.parse(readFileSync(new URL("./fixtures/model-interface-2-rows-en.json", import.meta.url), "utf8"));
  d.model.answers.entries = [rows.model.answers.entries[0]];
  const e = d.model.answers.entries[0];
  e.lines = { ...e.lines, yes: `makiba answer ${e.id} yes`, no: `makiba answer ${e.id} no` };
  const { screen, render, click } = await readScreen(d);
  render();
  const answerIds = screen.lineControls.filter((c) => /^answer-(yes|no):/.test(c.id)).map((c) => c.id);
  assert.deepEqual(answerIds, [`answer-yes:${e.id}`, `answer-no:${e.id}`]);
  click(answerIds[0]);
  render();
  assert.equal(screen.actState.phase, "confirming");
  click(`range-approve:${ID}`);
  render();
  assert.equal(screen.actState.phase, "idle", "the answer's confirmation closed");
  assert.equal(screen.rangeState.phase, "confirming");
  // And the other way: Answer closes the range's confirmation.
  click(answerIds[0]);
  render();
  assert.equal(screen.rangeState.phase, "idle", "the range's confirmation closed");
  click(`range-approve:${ID}`);
  render();
  screen.rangeInput.type(String(ID));
  click("range-send");
  render();
  assert.equal(screen.rangeState.phase, "checking");
  assert.ok(!screen.lineControls.some((c) => /^answer-/.test(c.id)), "no Answer button while the check is out");
  assert.ok(!screen.lineControls.some((c) => /^range-approve:/.test(c.id)));
});

test("a click on Send approval gives the root the keyboard back, while the check is out and after", async () => {
  const { settle, render, click, field } = await readScreen(model());
  render();
  click(`range-approve:${ID}`);
  render();
  assert.equal(host.keyboard.holder, field);
  field.type(String(ID));
  click("range-send");
  assert.equal(host.keyboard.holder, "root", "the id field is no longer drawn: the root holds the keyboard");
  await settle();
  render();
  assert.equal(host.keyboard.holder, "root");
});

test("a wrong id sent by click gives the id field the keyboard again", async () => {
  const { settle, render, click, field } = await readScreen(model());
  render();
  click(`range-approve:${ID}`);
  render();
  field.type("1");
  click("range-send");
  await settle();
  render();
  assert.equal(host.keyboard.holder, field);
});

for (const at of ["confirming", "checking"]) {
  test(`typing in the prefix field while ${at} keeps the keyboard there; nothing is approved`, async () => {
    const { screen, settle, render, click, field, prefix } = await readScreen(model());
    render();
    click(`range-approve:${ID}`);
    render();
    field.type(String(ID));
    if (at === "checking") click("range-send");
    prefix.focus();
    prefix.edit(" ");
    render();
    assert.equal(screen.rangeState.phase, "idle", "the settings change closed it");
    assert.equal(host.keyboard.holder, prefix, "the prefix field keeps the keyboard");
    prefix.edit("");
    render();
    assert.equal(host.keyboard.holder, prefix, "and keeps it for the next character");
    await settle();
    render();
    assert.equal(verbs().filter((v) => v[1] === "range").length, 0);
  });
}
