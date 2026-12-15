// Issue #207: "Show its history" on a row is a control. A press, by pointer
// or by the keys, reads that task's history with the read verb and shows it:
// in columns in the Task history view, in one column under the row. It sends
// nothing. main.js's render() runs under node through the stand-in of
// herdr-app (tests/render-stand-in/). Runs under `node --test` with no
// herdr-app.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

register("./render-stand-in/loader.mjs", import.meta.url);
const host = await import("./render-stand-in/host.mjs");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");

const read = (name) => JSON.parse(readFileSync(new URL(`./fixtures/${name}.json`, import.meta.url), "utf8"));
const THEME = { background: "#fafaf9", foreground: "#1c1917", border: "#e7e5e4", muted: "#78716c" };
const WORDS = "Show its history";

// The rows fixture, its one-off tasks' rows kept or taken out (both drawings
// of the part), and one failure that carries the same words.
function document(rows) {
  const d = read("model-interface-2-rows-en");
  const f = d.model.failures;
  const control = { key: "act.history", words: WORDS, line: null, confirm: null };
  f.shown[0].controls = [...f.shown[0].controls, control];
  f.rows[0] = f.shown[0];
  if (!rows) for (const list of [d.model.one_off, f.shown, f.rows]) for (const e of list) delete e.row;
  return d;
}

async function open(rows, width) {
  const doc = document(rows);
  host.setAnswer(JSON.stringify(doc));
  host.setTheme(THEME);
  globalThis.localStorage = { getItem: () => JSON.stringify({ program: "/abs/makiba", prefixText: "" }), setItem() {} };
  const spawned = [];
  const cx = {
    notify() {},
    stop_propagation() {},
    // The screen holds the keyboard, so Enter acts on the keys' cursor.
    focus_handle: () => ({ is_focused: () => true, focus() {} }),
    timer: { every() {} },
    bind_keys() {},
    spawn(f) {
      spawned.push(f(cx));
    },
  };
  const screen = new MakibaScreen();
  screen.init({}, cx);
  await Promise.all(spawned.slice(1));
  assert.equal(screen.state.phase, "ok", screen.state.message);
  screen.screenWidth = width;
  const draw = () => {
    host.counts.texts.length = 0;
    screen.render(cx);
    return { texts: [...host.counts.texts], ids: screen.lineControls.map((c) => c.id) };
  };
  // What the verb prints for `task`; the read is let end.
  const press = async (act, task) => {
    const history = read("history-en");
    host.setAnswer(JSON.stringify({ ...history, task }));
    const before = spawned.length;
    act();
    await Promise.all(spawned.slice(before));
    return spawned.length - before;
  };
  // The one-off view holds the one-off tasks in columns.
  if (width !== null) screen.pressControl("side-view:one_off", cx);
  return { screen, cx, draw, press, doc };
}

const EVENT = read("history-en").history[0].words;
const count = (texts, text) => texts.filter((x) => x === text).length;

for (const rows of [true, false]) {
  for (const width of [null, 1100, 1440]) {
    test(`${rows ? "rows" : "no rows"}, width ${width}: a press by pointer on a one-off task shows its history`, async () => {
      const { screen, cx, draw, press, doc } = await open(rows, width);
      const task = doc.model.one_off[0].task_id;
      const id = `history:one:${task}`;
      const first = draw();
      assert.equal(first.ids.filter((x) => x === id).length, 1, "the words are one control");
      assert.equal(count(first.texts, EVENT), 0);
      assert.equal(await press(() => screen.pressControl(id, cx), task), 1, "one read");
      const after = draw();
      assert.equal(screen.history.task, task);
      assert.equal(screen.history.phase, "read", screen.history.message);
      assert.ok(count(after.texts, EVENT) > 0, "the history's events are drawn");
      assert.equal(screen.sendState.out.length, 0, "nothing is sent");
    });
  }

  for (const width of [null, 1440]) {
    test(`${rows ? "rows" : "no rows"}, width ${width}: the keys reach the control and press it`, async () => {
      const { screen, cx, draw, press, doc } = await open(rows, width);
      const task = doc.model.one_off[0].task_id;
      screen.keyCursor = draw().ids.indexOf(`history:one:${task}`);
      screen.cursorAim = null;
      draw();
      assert.equal(await press(() => screen.rootKey({ key: "enter" }, cx), task), 1);
      const after = draw();
      assert.equal(screen.history.task, task);
      assert.ok(count(after.texts, EVENT) > 0);
    });

    test(`${rows ? "rows" : "no rows"}, width ${width}: the same words on a failure do the same`, async () => {
      const { screen, cx, draw, press, doc } = await open(rows, width);
      const task = doc.model.failures.shown[0].task_id;
      const id = `history:fail:${task}`;
      assert.equal(draw().ids.filter((x) => x === id).length, 1);
      assert.equal(await press(() => screen.pressControl(id, cx), task), 1);
      assert.ok(count(draw().texts, EVENT) > 0);
      assert.equal(screen.sendState.out.length, 0);
    });
  }
}

test("one column: a second press folds the history and reads nothing; Refresh reads it again", async () => {
  const { screen, cx, draw, press, doc } = await open(true, null);
  const task = doc.model.one_off[0].task_id;
  const id = `history:one:${task}`;
  draw();
  await press(() => screen.pressControl(id, cx), task);
  draw();
  assert.equal(await press(() => screen.pressControl(id, cx), task), 0);
  assert.equal(count(draw().texts, EVENT), 0);
  await press(() => screen.pressControl(id, cx), task);
  draw();
  const seq = screen.history.seq;
  host.setAnswer(JSON.stringify(doc));
  screen.refresh(cx);
  assert.equal(screen.history.task, task);
  assert.ok(screen.history.seq > seq, "a new read of the shown task");
});

test("columns: the press shows the Task history view with the task chosen and brings it into view", async () => {
  const { screen, cx, draw, press, doc } = await open(true, 1440);
  const task = doc.model.one_off[0].task_id;
  draw();
  await press(() => screen.pressControl(`history:one:${task}`, cx), task);
  const scrolls = host.counts.calls.scroll_to_item ?? 0;
  const after = draw();
  assert.deepEqual(screen.centre, { kind: "history" });
  assert.equal(after.ids[screen.keyCursor], `hist:${task}`, "the keys' cursor is on the chosen task");
  assert.equal(host.counts.calls.scroll_to_item, scrolls + 1);
});
