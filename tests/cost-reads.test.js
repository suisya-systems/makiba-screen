// Issue #279: one draw of the cost window reads no more of a large model than
// of a small one. Work is counted, not timed: every model the screen parses
// has counters on what makiba gave. Every number and name here is made up.
//
//   sums    reads of a sum (a day, a part, a task, a role, a round's amount)
//   rounds  reads of a round, by the task and its place among the task's rounds
//   ids     reads of a task's id: a look at every task
//
// A task's card reads one sum of its first round, whose mark it keeps and
// whose amount Issue #280 shows, so the bounds leave room for that sum and
// that round on each task drawn.
import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

register("./cost-stand-in/loader.mjs", import.meta.url);
const host = await import("./cost-stand-in/host.mjs");
const { REREAD_MS } = await import("../makiba-screen/reread.js");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");

const BASE = JSON.parse(readFileSync(new URL("../docs/screenshot/model.json", import.meta.url), "utf8"));

const count = { sums: 0, rounds: [], ids: 0 };
const reset = () => Object.assign(count, { sums: 0, rounds: [], ids: 0 });

function watch(object, key, seen) {
  const value = object[key];
  Object.defineProperty(object, key, { enumerable: true, configurable: true, get: () => (seen(), value) });
}
const watchSum = (s) => s && watch(s, "left_out", () => (count.sums += 1));
function instrument(usage) {
  for (const d of usage.days) for (const s of [d, ...d.parts]) watchSum(s);
  usage.tasks.forEach((t, i) => {
    for (const s of [t, t.roles.worker, t.roles.reviews, t.since_last_round]) watchSum(s);
    t.rounds.forEach((r, k) => {
      watchSum(r.worker);
      watchSum(r.reviews);
      watch(t.rounds, k, () => count.rounds.push({ task: i, k }));
    });
    watch(t, "task_id", () => (count.ids += 1));
  });
}
const parse = JSON.parse;
JSON.parse = (...args) => {
  const out = parse(...args);
  if (Array.isArray(out?.model?.usage?.tasks)) instrument(out.model.usage);
  return out;
};

const sum = (n) => ({ cost: n, cost_priced: n, left_out: { calls: 0, models: [] }, price_basis_words: "at API prices, not what was paid" });
const PARTS = ["worker", "reviews", "secretary", "curator", "makibad", "other"];
const round = (n) => ({ mode: "diff", round: n, verdict: "passed", running: false, worker: sum(n), reviews: sum(n) });
/** `days` days and `tasks` tasks of `rounds` rounds each; the task t0 is the latest. */
function answerOf({ days, tasks, rounds }, amount = 1000) {
  const doc = structuredClone(BASE);
  doc.model.usage = {
    period: null,
    days: Array.from({ length: days }, (_, i) => ({
      day: new Date(Date.UTC(2031, 0, 1 + i)).toISOString().slice(0, 10),
      calls: 6,
      ...sum(6),
      parts: PARTS.map((group) => ({ group, calls: 1, ...sum(1) })),
    })),
    tasks: Array.from({ length: tasks }, (_, i) => ({
      task_id: `t${i}`,
      ...sum(i === 0 ? amount : 10 + i),
      newest_at: new Date(Date.UTC(2031, 0, 1) - i * 60000).toISOString(),
      roles: { worker: sum(1), reviews: sum(2), other: null },
      rounds: Array.from({ length: rounds }, (_, k) => round(k + 1)),
      since_last_round: sum(3),
    })),
  };
  return JSON.stringify(doc);
}
const SMALL = { days: 20, tasks: 45, rounds: 2 };
const LARGE = { days: 200, tasks: 900, rounds: 12 };

const open = [];
afterEach(() => {
  for (const v of open.splice(0)) v.close();
});

async function settle() {
  for (let i = 0; i < 40; i += 1) await new Promise((r) => setImmediate(r));
}

/** The screen with its cost window, as tests/cost.test.js opens them. */
async function openWindow(model) {
  host.answer.model = model;
  host.colours.theme = { background: "#ffffff", foreground: "#1c1917" };
  host.overlays.opened.length = 0;
  globalThis.localStorage = { getItem: () => JSON.stringify({ program: "/abs/stand-in-makiba", prefixText: "" }), setItem() {} };
  const make = async (props) => {
    const view = new MakibaScreen();
    const timers = new Map();
    const cx = {
      notify() {},
      focus_handle: () => host.focusHandle(),
      timer: { every: (ms, f) => timers.set(ms, f) },
      bind_keys() {},
      stop_propagation() {},
      spawn: (f) => void f(cx),
    };
    const call = async (f) => {
      f();
      await settle();
    };
    const draw = () => host.nodes(view.render(cx));
    host.overlays.props = props;
    await call(() => view.init({}, cx));
    host.overlays.props = null;
    return {
      view,
      draw,
      words: () => draw().filter((n) => typeof n === "string"),
      press: (id) => {
        const n = draw().find((x) => x.id === id);
        assert.ok(n, `${id} is drawn`);
        return call(() => n.on.on_click({}, cx));
      },
      tick: () => call(() => timers.get(REREAD_MS)(cx)),
    };
  };
  const screen = await make(null);
  open.push(screen.view);
  await screen.press("side-cost");
  const win = await make({ ...host.overlays.opened[0].props, overlay: "overlay-1" });
  return { screen, win };
}

/** What one draw of the window reads. */
function drawn(win) {
  reset();
  win.draw();
  return { sums: count.sums, rounds: [...count.rounds], ids: count.ids };
}
/** Beyond the one sum of its first round: the task, its two roles and the work since. */
const CARD = 4 + 1;
const STEP = 20;

/** No round but the first of a task, save those of the task `openTask`. */
function onlyOpen(got, openTask, where) {
  assert.deepEqual(got.rounds.filter((r) => r.k > 0 && r.task !== openTask), [], `${where}: rounds of a closed task`);
}

test("by task, a draw reads the amounts of the tasks drawn and the rounds of the open one alone", async () => {
  for (const size of [SMALL, LARGE]) {
    const where = `${size.tasks} tasks`;
    const { win } = await openWindow(answerOf(size));
    win.draw();
    await win.press("cost-by-task");
    // The draw after the press is the first that reads the tasks.
    const first = drawn(win);
    assert.ok(first.sums <= STEP * CARD, `${where}: ${first.sums} sums to open`);
    assert.ok(first.rounds.length <= STEP, `${where}: ${first.rounds.length} rounds to open`);
    onlyOpen(first, null, where);
    assert.deepEqual(drawn(win), { sums: 0, rounds: [], ids: 0 }, `${where}: a draw again reads nothing`);

    await win.press("cost-more");
    const more = drawn(win);
    assert.ok(more.sums <= STEP * CARD, `${where}: ${more.sums} sums for ${STEP} more`);
    assert.ok(more.rounds.every((r) => r.task >= STEP && r.task < 2 * STEP), `${where}: none shown before is read again`);
    onlyOpen(more, null, where);
    assert.equal(more.ids, 0, `${where}: every task is looked at once`);

    await win.press("cost-task:t3");
    const opened = drawn(win);
    // Each round of the open task has two amounts; its card is read already.
    assert.ok(opened.sums <= 2 * size.rounds, `${where}: ${opened.sums} sums to open a task`);
    assert.equal(new Set(opened.rounds.map((r) => r.k)).size, size.rounds, `${where}: every round of the open task`);
    assert.ok(opened.rounds.every((r) => r.task === 3), `${where}: of the open task alone`);
    assert.equal(opened.ids, 0);
    assert.deepEqual(drawn(win), { sums: 0, rounds: [], ids: 0 }, `${where}: nor with a task open`);
  }
});

test("by day, what a model had done is not done again", async () => {
  for (const size of [SMALL, LARGE]) {
    const where = `${size.days} days`;
    const { win } = await openWindow(answerOf(size));
    win.draw();
    assert.equal(drawn(win).sums, 0, `${where}: a draw again`);
    await win.press("cost-older");
    assert.equal(drawn(win).sums, 0, `${where}: another page`);
    await win.press("cost-by-task");
    win.draw();
    await win.press("cost-by-day");
    assert.equal(drawn(win).sums, 0, `${where}: back from the tasks`);
  }
});

test("a new model is drawn anew, by task and by day", async () => {
  const { screen, win } = await openWindow(answerOf(SMALL));
  await win.press("cost-by-task");
  assert.ok(win.words().includes("1,000.00"));
  host.answer.model = answerOf(SMALL, 2000);
  await screen.tick();
  assert.ok(win.words().includes("2,000.00"));
  assert.ok(!win.words().includes("1,000.00"));

  await win.press("cost-by-day");
  assert.ok(win.words().includes("6.00"));
  const next = parse(answerOf(SMALL));
  for (const d of next.model.usage.days) Object.assign(d, sum(77));
  host.answer.model = JSON.stringify(next);
  await screen.tick();
  assert.ok(win.words().includes("77.00"));
  assert.ok(!win.words().includes("6.00"));
});

test("of the marks inside its rounds, a closed card keeps that of the first round's work alone", async () => {
  const doc = parse(answerOf(SMALL));
  const [first, second] = doc.model.usage.tasks[0].rounds;
  first.worker = [];
  first.reviews = [];
  second.worker = [];
  const { win } = await openWindow(JSON.stringify(doc));
  await win.press("cost-by-task");
  const marks = ["rounds[0].worker", "rounds[0].reviews", "rounds[1].worker"].map((at) => `not readable: usage.tasks[0].${at}`);
  const shown = () => win.words().filter((x) => marks.includes(x));
  assert.deepEqual(shown(), [marks[0]]);
  await win.press("cost-task:t0");
  assert.deepEqual(shown(), marks, "each once, in the rounds' order");
  await win.press("cost-task:t0");
  assert.deepEqual(shown(), [marks[0]]);
});
