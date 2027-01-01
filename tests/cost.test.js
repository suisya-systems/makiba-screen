// Tests of the cost window (Issue #274): the button in the left column, the
// amount so far on a running task's row, and the window by day and by task,
// all through the real screen (main.js under node, on a stand-in of
// herdr-app's modules). Every number, name and date here is made up.
//
// A context is as strict as herdr-app: spawn() refuses another view's owner,
// and the window is a second copy of the mod, so each view does its own work.
import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

register("./cost-stand-in/loader.mjs", import.meta.url);
const host = await import("./cost-stand-in/host.mjs");
const { REREAD_MS } = await import("../makiba-screen/reread.js");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");

const LIGHT = { background: "#ffffff", foreground: "#1c1917" };
const DARK = { background: "#1c1917", foreground: "#f5f5f4" };
const BASIS = "at API prices, not what was paid";
const JA_BASIS = "API 価格での換算。実際に払った額ではありません";

// ---- A made-up `usage`, in the shape of makiba's docs/screen-model-fields.md.

/** A sum: `n` the priced amount or null, `out` calls left out, `calls` 0 for no call. */
function sum(n, out = 0, calls = 1) {
  const known = calls > 0 && out === 0;
  return {
    cost: known ? n : null,
    cost_words: calls === 0 ? "no calls recorded" : known ? `${n} at API prices` : "the cost is not known",
    cost_priced: calls === 0 ? null : n,
    cost_priced_words: calls > 0 && !known && n !== null ? `${n} at API prices` : null,
    left_out: { calls: out, input: 0, output: 0, cache_write: 0, cache_read: 0, models: out > 0 ? ["sample-model-x"] : [], kinds: [] },
    price_basis_words: BASIS,
    newest_at: null,
  };
}
const GROUPS = ["worker", "reviews", "secretary", "curator", "makibad", "other"];
const LABELS = { worker: "Workers", reviews: "Reviewers", secretary: "Secretary's own", curator: "Curator", makibad: "Makibad's own", other: "Everyone else" };
/** A day: its total, and [amount, calls left out] or 0 (no call) for each group in makiba's order. */
function day(name, total, parts) {
  const cells = parts === 0 ? GROUPS.map(() => 0) : parts;
  return {
    day: name,
    calls: parts === 0 ? 0 : 9,
    ...(parts === 0 ? sum(null, 0, 0) : sum(...total)),
    parts: cells.map((c, i) => ({ group: GROUPS[i], words: { label: LABELS[GROUPS[i]] }, calls: c === 0 ? 0 : 3, ...(c === 0 ? sum(null, 0, 0) : sum(...c)) })),
  };
}
const date = (n) => `2031-03-${String(n).padStart(2, "0")}`;
/** 20 days: 1 to 14 March are plain, then the special ones; the last is undated. */
function days() {
  const plain = Array.from({ length: 14 }, (_, i) => day(date(i + 1), [100 + i], [[40.25 + i], [21.25], [31.25], [4.25], [2], [1]]));
  return [
    ...plain,
    day(date(15), [1000], [[400], [200], [300], [50], [30], [20]]),
    day(date(16), null, 0),
    day(date(17), [70.5, 3], [[50.25, 3], [20.25], 0, 0, 0, 0]),
    day(date(18), [null, 4], [[null, 4], 0, 0, 0, 0, 0]),
    day(date(19), [0.004], [[0.004], 0, 0, 0, 0, 0]),
    day(null, [7.77], [[7.77], 0, 0, 0, 0, 0]),
  ];
}
const round = (mode, n, verdict, worker, reviews) => ({ mode, round: n, verdict, running: false, worker: worker === null ? null : sum(...worker), reviews: reviews === null ? null : sum(...reviews) });
const task = (id, total, newest, more = {}) => ({ task_id: id, ...sum(...total), newest_at: newest, roles: { worker: sum(...total), reviews: null, other: null }, rounds: [], since_last_round: sum(...total), ...more });
/** t41 and t42 are open tasks of docs/screenshot/model.json, t44 an ended one there, one-1 the one-off task below. */
function tasks() {
  return [
    ...Array.from({ length: 21 }, (_, i) => task(`old-${String(i).padStart(2, "0")}`, [200 + i], `2031-02-${String(i + 1).padStart(2, "0")}T00:00:00.000Z`)),
    task("no-time", [3.21], null),
    task("one-1", [6.54], "2031-03-19T01:00:00.000Z"),
    task("t41", [1234.5], "2031-03-19T03:00:00.000Z", {
      roles: { worker: sum(1156.5), reviews: sum(78), other: null },
      rounds: [
        round("design", 1, "passed", [11.11], [12.12]),
        round("diff", 1, "not-established", [13.13], [14.14]),
        round("diff", 2, "unavailable", null, [15.15]),
        round("diff", null, null, [16.16], [17.17]),
        round("diff", 3, "constructor", [18.18], [19.19]),
        // makiba gives a round under way no sum of its review: 0.23 of the task's reviews is its.
        { mode: "diff", round: 4, verdict: null, running: true, worker: sum(1076.71), reviews: null },
      ],
      since_last_round: sum(21.21),
    }),
    task("t42", [8.88, 2], "2031-03-19T02:00:00.000Z"),
    task("t44", [55.55], "2031-03-01T00:00:00.000Z"),
  ];
}

const BASE = JSON.parse(readFileSync(new URL("../docs/screenshot/model.json", import.meta.url), "utf8"));
const oneOff = (row) => ({
  task_id: "one-1", project: "loom", title: "A made-up one-off", ref: null, words: "working", age_s: 60, status: "running", state: "other",
  kind: "code", kind_words: "code task", history: null,
  ...(row ? { row: { title: "A made-up one-off", detail: "code task", state: "in_progress", state_words: "being worked on", age_words: null, bar: null } } : {}),
});
/** The answer of `makiba screen model`; `usage` undefined: a makiba without it. rows false: the older form, with no `row` on any entry. */
function answerOf(usage, { rows = true, edit = null } = {}) {
  const doc = structuredClone(BASE);
  doc.model.one_off = [oneOff(true)];
  doc.model.views.one_off.count = 1;
  // The merged item of the first range is an ended task that has a cost too.
  for (const r of doc.model.ranges) for (const it of r.items ?? []) if (it.issue === 44) it.task_id = "t44";
  if (usage !== undefined) doc.model.usage = usage;
  if (edit !== null) edit(doc.model);
  if (!rows) {
    const strip = (v) => {
      if (Array.isArray(v)) v.forEach(strip);
      else if (v !== null && typeof v === "object") {
        delete v.row;
        Object.values(v).forEach(strip);
      }
    };
    strip(doc.model);
  }
  return JSON.stringify(doc);
}
const USAGE = () => ({ period: null, days: days(), tasks: tasks() });

// ---- The screen and its window.

const open = [];
afterEach(() => {
  for (const v of open.splice(0)) v.close();
});

async function settle() {
  for (let i = 0; i < 40; i += 1) await new Promise((r) => setImmediate(r));
}

async function openScreen(model, { width = 1440, theme = LIGHT } = {}) {
  host.answer.model = model;
  host.colours.theme = theme;
  host.calls.length = 0;
  host.overlays.opened.length = 0;
  host.overlays.closed.length = 0;
  globalThis.localStorage = { getItem: () => JSON.stringify({ program: "/abs/stand-in-makiba", prefixText: "" }), setItem() {} };
  let running = null;
  const make = async (props) => {
    const view = new MakibaScreen();
    const timers = new Map();
    const errors = [];
    const copy = { view, redraws: 0, stopped: 0 };
    const cx = {
      notify: () => (copy.redraws += 1),
      focus_handle: () => host.focusHandle(),
      timer: { every: (ms, f) => timers.set(ms, f) },
      bind_keys() {},
      stop_propagation: () => (copy.stopped += 1),
      spawn(f, opts) {
        if (opts?.owner && opts.owner !== running) throw new TypeError("opts.owner must be the view that is running, or null");
        f(cx).catch((e) => errors.push(e));
      },
    };
    const call = async (f) => {
      running = view;
      f();
      running = null;
      await settle();
      assert.deepEqual(errors, []);
    };
    Object.assign(copy, {
      cx,
      call,
      draw: () => host.nodes(view.render(cx)),
      words: () => copy.draw().filter((n) => typeof n === "string"),
      at: (id) => copy.draw().find((n) => n.id === id),
      press: async (id) => {
        const n = copy.at(id);
        assert.ok(n, `${id} is drawn (${copy.draw().map((x) => x.id).filter(Boolean).join(", ")})`);
        await call(() => n.on.on_click({}, cx));
      },
      size: async (w) => {
        const n = copy.draw().find((x) => x.on?.on_size_change);
        await call(() => n.on.on_size_change({ width: w, height: 900 }, cx));
      },
      key: async (key) => {
        const n = copy.draw().find((x) => x.on?.on_key_down);
        await call(() => n.on.on_key_down({ key }, cx));
      },
      tick: () => call(() => timers.get(REREAD_MS)(cx)),
    });
    host.overlays.props = props;
    await call(() => view.init({}, cx));
    host.overlays.props = null;
    return copy;
  };
  const screen = await make(null);
  open.push(screen.view);
  await screen.size(width);
  return { screen, make };
}

/** The screen with its cost window open, at a width of the window. */
async function openWindow(model, { width = 1040, theme = LIGHT } = {}) {
  const { screen, make } = await openScreen(model, { theme });
  assert.ok(screen.at("side-cost"), "the cost button is drawn");
  await screen.press("side-cost");
  assert.equal(host.overlays.opened.length, 1, "one overlay is opened");
  const win = await make({ ...host.overlays.opened[0].props, overlay: "overlay-1" });
  await win.size(width);
  return { screen, win };
}

const count = (list, x) => list.filter((y) => y === x).length;
const holds = (list, x) => assert.ok(list.some((y) => y.includes(x)), `${JSON.stringify(x)} is drawn in ${JSON.stringify(list)}`);
const lacks = (list, x) => assert.ok(!list.some((y) => y.includes(x)), `${JSON.stringify(x)} is not drawn in ${JSON.stringify(list)}`);
/** The words of a day's column. */
const column = (win, key) => host.wordsOf(win.at(`cost-day:${key}`));
/** The filled pieces of a day's bar from the top down, [colour, height], and whether an empty box stands there. */
function bar(win, key) {
  const all = host.under(win.at(`cost-day:${key}`)).filter((n) => typeof n !== "string" && n.style.w === 28);
  return { pieces: all.filter((n) => n.style.bg !== undefined).map((n) => [n.style.bg, n.style.h]), box: all.some((n) => n.style.bg === undefined && n.style.border === 1) };
}
/** The words of the smallest box that holds all of `parts`. */
function boxWith(copy, ...parts) {
  const all = copy.draw().filter((n) => typeof n !== "string" && parts.every((p) => host.wordsOf(n).some((x) => x.includes(p))));
  assert.ok(all.length > 0, `a box holds ${JSON.stringify(parts)}`);
  return host.wordsOf(all[all.length - 1]);
}

// ---- 1. The button.

test("the button opens one overlay of this mod in one, two and three columns; it runs nothing", async () => {
  for (const width of [640, 1100, 1440]) {
    const { screen } = await openScreen(answerOf(USAGE()), { width });
    assert.deepEqual(host.wordsOf(screen.at("side-cost") ?? { kids: [] }), ["Cost"], `the button at ${width}`);
    assert.equal(screen.draw().filter((n) => n.id === "side-cost").length, 1);
    const calls = host.calls.length;
    await screen.press("side-cost");
    assert.equal(host.overlays.opened.length, 1);
    const spec = host.overlays.opened[0];
    assert.equal(spec.mod, "makiba-screen");
    assert.equal(typeof spec.props.cost, "string");
    // Either of the two kinds the design allows.
    assert.ok((spec.kind === "window" && typeof spec.key === "string") || (spec.kind === "dialog" && spec.modal === true), JSON.stringify(spec));
    assert.equal(host.calls.length, calls, "nothing is run");
  }
});

test("with a makiba that has no usage the screen gains the button only", async () => {
  for (const width of [640, 1440]) {
    const { screen } = await openScreen(answerOf(undefined), { width });
    const words = screen.words();
    assert.equal(count(words, "Cost"), 1);
    lacks(words, "So far");
    lacks(words, BASIS);
    lacks(words, "usage");
  }
});

test("usage adds no footnote of an undrawn part to the screen", async () => {
  const { screen } = await openScreen(answerOf(USAGE()), { width: 640 });
  assert.equal(count(screen.words(), "Cost"), 1);
  lacks(screen.words(), "usage");
});

// ---- 2. The amount so far on a running task's row.

test("each running task's row says its amount so far and what it is, once, in every layout and row form", async () => {
  for (const rows of [true, false])
    for (const width of [640, 1100, 1440]) {
      const where = `rows ${rows}, ${width}`;
      const { screen } = await openScreen(answerOf(USAGE(), { rows }), { width });
      const words = screen.words();
      assert.equal(count(words, `So far 1,234.50 · ${BASIS}`), 1, `t41, ${where}`);
      assert.equal(count(words, `So far 8.88 + not known · ${BASIS}`), 1, `t42 leaves calls out, ${where}`);
      lacks(words, "55.55");
      // In columns the one-off tasks have a view of their own.
      const one = width === 640;
      assert.equal(words.filter((x) => x.startsWith("So far")).length, one ? 3 : 2, `no other row, ${where}`);
      if (!one) await screen.press("control-side-view:one_off");
      assert.equal(count(screen.words(), `So far 6.54 · ${BASIS}`), 1, `the one-off task, ${where}`);
    }
});

test("a task's amount that cannot be read is marked on its row, never guessed", async () => {
  const usage = USAGE();
  usage.tasks.find((t) => t.task_id === "t41").cost = "12";
  const { screen } = await openScreen(answerOf(usage), { width: 640 });
  const words = screen.words();
  assert.equal(words.filter((x) => x.startsWith("not readable: usage.tasks[") && x.endsWith("].cost")).length, 1);
  assert.equal(words.filter((x) => x.startsWith("So far")).length, 2);
});

// ---- 3. By day.

test("the window opens by day: the newest 14 days, each with its total on top, and what the amounts are", async () => {
  const { win } = await openWindow(answerOf(USAGE()));
  const words = win.words();
  assert.equal(count(words, BASIS), 1);
  const ids = win.draw().map((n) => n.id).filter((id) => typeof id === "string" && id.startsWith("cost-day:"));
  assert.deepEqual(ids, [...Array.from({ length: 13 }, (_, i) => `cost-day:${date(i + 7)}`), "cost-day:undated"]);
  holds(column(win, date(15)), "1,000.00");
  holds(column(win, date(14)), "113.00");
  holds(column(win, "undated"), "no date");
  holds(column(win, "undated"), "7.77");
});

test("a bar has its parts in one order and colour each, in proportion, and the rest as three touching pieces", async () => {
  for (const theme of [LIGHT, DARK]) {
    const { win } = await openWindow(answerOf(USAGE()), { theme });
    const { pieces, box } = bar(win, date(15));
    assert.equal(box, false);
    assert.equal(pieces.length, 6);
    // From the top down: other, makibad, curator (the rest), reviews, secretary, workers.
    const [other, makibad, curator, reviews, secretary, worker] = pieces;
    assert.equal(other[0], makibad[0]);
    assert.equal(makibad[0], curator[0]);
    assert.equal(new Set([curator[0], reviews[0], secretary[0], worker[0]]).size, 4, "four colours");
    const per = worker[1] / 400;
    for (const [piece, n] of [[other, 20], [makibad, 30], [curator, 50], [reviews, 200], [secretary, 300]]) assert.ok(Math.abs(piece[1] - n * per) <= 1, `${n}: ${piece[1]}`);
    // The three of the rest stand in one box that sets no gap; the others apart.
    const boxes = host.under(win.at(`cost-day:${date(15)}`)).filter((n) => typeof n !== "string" && n.kids.length > 0 && n.kids.every((k) => host.nodes(k)[0]?.style?.w === 28));
    assert.deepEqual(boxes.map((b) => [b.kids.length, b.style.gap]), [[3, undefined], [1, undefined], [1, undefined], [1, undefined]]);
    // The same colours name themselves in the legend, with makiba's own labels.
    const named = (words) => {
      const list = win.draw();
      const at = list.findIndex((n) => typeof n === "string" && n === words);
      assert.ok(at >= 0, `${words} is in the legend`);
      return list.slice(0, at).filter((n) => typeof n !== "string" && n.style.w === 10).at(-1).style.bg;
    };
    assert.equal(named("Workers"), worker[0]);
    assert.equal(named("Secretary's own"), secretary[0]);
    assert.equal(named("Reviewers"), reviews[0]);
    assert.equal(named("The rest (Curator, Makibad's own, Everyone else)"), other[0]);
    // Another day is drawn to the same scale.
    assert.ok(Math.abs(bar(win, date(14)).pieces.at(-1)[1] - 53.25 * per) <= 1);
  }
});

test("the parts keep their order whatever order makiba sends them in", async () => {
  const usage = USAGE();
  const want = await openWindow(answerOf(usage)).then(({ win }) => bar(win, date(15)).pieces);
  usage.days[14].parts.reverse();
  const { win } = await openWindow(answerOf(usage));
  assert.deepEqual(bar(win, date(15)).pieces, want);
});

test("a quiet day is drawn as none; one that leaves calls out is marked and never zero; a tiny one is not zero", async () => {
  const { win } = await openWindow(answerOf(USAGE()));
  assert.deepEqual(column(win, date(16)), ["none", "3/16"]);
  assert.deepEqual(bar(win, date(16)), { pieces: [], box: false });

  assert.deepEqual(column(win, date(17)), ["70.50", "+ not known", "3/17"]);
  assert.equal(bar(win, date(17)).box, true);
  assert.equal(bar(win, date(17)).pieces.length, 2);

  assert.deepEqual(column(win, date(18)), ["not known", "3/18"]);
  assert.deepEqual(bar(win, date(18)), { pieces: [], box: true });
  holds(win.words(), "calls are left out, so the amount is not complete");

  assert.deepEqual(column(win, date(19)), ["under 0.01", "3/19"]);
  assert.equal(bar(win, date(19)).pieces.length, 1);
  assert.ok(bar(win, date(19)).pieces[0][1] >= 1);
});

test("a real zero with calls is 0.00, not none", async () => {
  const usage = USAGE();
  usage.days[18] = day(date(19), [0], [[0], 0, 0, 0, 0, 0]);
  const { win } = await openWindow(answerOf(usage));
  assert.deepEqual(column(win, date(19)), ["0.00", "3/19"]);
});

test("a pressed day shows its six parts, and what is left out; pressed again it closes", async () => {
  const { win } = await openWindow(answerOf(USAGE()));
  const before = win.words();
  lacks(before, "3 calls are not in the amount");
  await win.press(`cost-day:${date(17)}`);
  const words = boxWith(win, date(17), "3 calls are not in the amount", "Everyone else");
  for (const g of GROUPS) assert.equal(count(words, LABELS[g]), 1, g);
  holds(words, "50.25 + not known");
  assert.equal(count(words, "20.25"), 1);
  assert.equal(count(words, "none"), 4);
  holds(words, "no price known for: sample-model-x");
  await win.press(`cost-day:${date(17)}`);
  assert.deepEqual(win.words(), before);
});

test("the table reads the same numbers, all six parts by name, wide and narrow", async () => {
  for (const width of [1040, 640]) {
    const { win } = await openWindow(answerOf(USAGE()), { width });
    lacks(win.words(), "400.00");
    await win.press("cost-table");
    const words = win.words();
    for (const x of ["400.00", "200.00", "300.00", "50.00", "30.00", "20.00"]) assert.equal(count(words, x), 1, `${x} at ${width}`);
    // Every day of the page has its row: its date stands once more than without the table.
    for (const d of [date(15), date(16), date(17), date(18), date(19), "no date"]) holds(words, d);
    for (const g of GROUPS) holds(words, LABELS[g]);
  }
});

test("older days are reached by a press and newer ones again; a narrow window shows 7", async () => {
  const { win } = await openWindow(answerOf(USAGE()));
  const shown = () => win.draw().map((n) => n.id).filter((id) => typeof id === "string" && id.startsWith("cost-day:")).map((id) => id.slice(9));
  assert.equal(win.at("cost-newer"), undefined);
  await win.press("cost-older");
  assert.deepEqual(shown(), [1, 2, 3, 4, 5, 6].map(date));
  assert.equal(win.at("cost-older"), undefined);
  await win.press("cost-newer");
  assert.equal(shown().length, 14);
  await win.size(640);
  assert.deepEqual(shown(), [...[14, 15, 16, 17, 18, 19].map(date), "undated"]);
});

// ---- 4. By task.

test("by task: the latest 20 first, by name or by task id, with the work's and the reviews' part", async () => {
  const { win } = await openWindow(answerOf(USAGE()));
  await win.press("cost-by-task");
  const shown = () => win.draw().map((n) => n.id).filter((id) => typeof id === "string" && id.startsWith("cost-task:")).map((id) => id.slice(10));
  assert.deepEqual(shown().slice(0, 5), ["t41", "t42", "one-1", "t44", "old-20"]);
  assert.equal(shown().length, 20);
  assert.equal(count(win.words(), BASIS), 1);
  holds(win.words(), "20 of 26 tasks");
  const t41 = boxWith(win, "Export the report page as CSV", "Work after that");
  assert.equal(count(t41, "1,234.50"), 1);
  assert.equal(count(t41, "78.00"), 1);
  holds(t41, "loom#41 · t41");
  assert.deepEqual(host.wordsOf(win.at("cost-task:old-20")).slice(1), ["old-20", "220.00"]);
  assert.deepEqual(host.wordsOf(win.at("cost-task:one-1")).slice(1), ["A made-up one-off", "6.54"]);
  // A role with no recorded call is none, not zero and not unknown.
  assert.deepEqual(boxWith(win, "old-20", "Reviews").slice(-3), ["No review yet (so far 220.00)", "Reviews", "none"]);

  await win.press("cost-more");
  assert.equal(shown().length, 26);
  assert.equal(shown().at(-1), "no-time", "one with no time stands last");
  assert.equal(win.at("cost-more"), undefined);
});

test("a pressed task shows each round, the work before it and the review; a running one what it cost so far", async () => {
  const { win } = await openWindow(answerOf(USAGE()));
  await win.press("cost-by-task");
  lacks(win.words(), "13.13");
  await win.press("cost-task:t41");
  const line = (...parts) => boxWith(win, ...parts);
  assert.deepEqual(line("Work up to the first review", "11.11"), ["Work up to the first review", "11.11"]);
  assert.deepEqual(line("Design review, round 1", "12.12"), ["Design review, round 1", "review done", "The review", "12.12"]);
  assert.deepEqual(line("Code review, round 1", "13.13"), ["Code review, round 1", "review not completed", "Building, after the design review", "13.13", "The review", "14.14"]);
  assert.deepEqual(line("Code review, round 2", "15.15"), ["Code review, round 2", "reviewer not reached", "Work since the review before", "none", "The review", "15.15"]);
  assert.deepEqual(line("no result recorded", "16.16"), ["Code review", "no result recorded", "Work since the review before", "16.16", "The review", "17.17"]);
  // A verdict the screen has no words for stands as sent, also one named as a built-in.
  assert.deepEqual(line("constructor", "18.18"), ["Code review, round 3", "constructor", "Work since the review before", "18.18", "The review", "19.19"]);
  assert.deepEqual(line("Code review, round 4", "0.23"), ["Code review, round 4", "● still running", "Work since the review before", "1,076.71", "The review so far", "0.23"]);
  assert.deepEqual(line("Work since the last round", "21.21"), ["Work since the last round", "Work", "21.21"]);
});

// ---- 5. The screen works out two amounts and no more.

test("every amount drawn is one makiba gave, but the work after the first review and the running review so far", async () => {
  const usage = USAGE();
  const given = new Set();
  const walk = (v) => {
    if (typeof v === "number") given.add(v.toFixed(2));
    else if (v !== null && typeof v === "object") Object.values(v).forEach(walk);
  };
  walk(usage);
  const { win } = await openWindow(answerOf(usage));
  const seen = [];
  const look = () => seen.push(...win.words().flatMap((x) => (x === "under 0.01" ? [] : x.replaceAll(",", "").match(/\d+\.\d+/g) ?? [])));
  await win.press("cost-table");
  await win.press(`cost-day:${date(15)}`);
  look();
  await win.press("cost-older");
  look();
  await win.press("cost-by-task");
  assert.deepEqual(boxWith(win, "Work up to the first review", "Reviews", "78.00"), ["Work up to the first review", "11.11", "Work after that", "1,145.39", "Reviews", "78.00"]);
  look();
  await win.press("cost-task:t41");
  await win.press("cost-more");
  look();
  assert.ok(seen.length > 100, `${seen.length} amounts`);
  assert.deepEqual(seen.filter((x) => !given.has(x)), ["1145.39", "0.23"]);
});

// ---- 6. What makiba does not give, or gives in another form.

test("the window says so when makiba gives no cost, no days, no tasks or no rounds", async () => {
  const none = (await openWindow(answerOf(undefined))).win.words();
  holds(none, "makiba gives no cost here");
  lacks(none, "0.00");

  const noDays = (await openWindow(answerOf({ period: null, tasks: tasks() }))).win;
  holds(noDays.words(), "This makiba does not give the cost by day.");
  await noDays.press("cost-by-task");
  holds(noDays.words(), "1,234.50");

  const noTasks = (await openWindow(answerOf({ period: null, days: days() }))).win;
  holds(noTasks.words(), "1,000.00");
  await noTasks.press("cost-by-task");
  holds(noTasks.words(), "This makiba does not give the cost by task.");

  const old = tasks();
  for (const t of old) for (const k of ["roles", "rounds", "since_last_round"]) delete t[k];
  const noRounds = (await openWindow(answerOf({ period: null, days: days(), tasks: old }))).win;
  await noRounds.press("cost-by-task");
  await noRounds.press("cost-task:t41");
  holds(noRounds.words(), "1,234.50");
  holds(noRounds.words(), "This makiba does not give the review rounds.");
});

test("a value of another form is marked and named, and the rest is drawn", async () => {
  const usage = USAGE();
  usage.days[14].cost = "1000";
  usage.days[13].parts[0].left_out = null;
  usage.days[12] = 5;
  delete usage.days[11].parts;
  usage.tasks.find((t) => t.task_id === "t41").rounds[0].worker = [];
  usage.tasks.push(7);
  const { win } = await openWindow(answerOf(usage));
  const words = win.words();
  for (const x of ["not readable: usage.days[14].cost", "not readable: usage.days[13].parts[0].left_out", "not readable: usage.days[12]", "not in the model: usage.days[11].parts"]) assert.equal(count(words, x), 1, x);
  assert.deepEqual(column(win, date(15)), ["not known", "3/15"]);
  holds(column(win, date(17)), "70.50");
  await win.press("cost-by-task");
  holds(win.words(), "].rounds[0].worker");
  holds(win.words(), "not readable: usage.tasks[26]");
  holds(win.words(), "1,234.50");
  for (const bad of [{ days: 4, tasks: "x" }, [], 3]) {
    const other = (await openWindow(answerOf(bad))).win;
    assert.ok(other.words().length > 0);
    lacks(other.words(), "undefined");
    lacks(other.words(), "NaN");
  }
});

// ---- 7. The window follows the screen, and closes.

test("a read redraws an open window and keeps what is open in it", async () => {
  const { screen, win } = await openWindow(answerOf(USAGE()));
  await win.press(`cost-day:${date(15)}`);
  const usage = USAGE();
  usage.days[14] = day(date(15), [1111.11], [[511.11], [200], [300], [50], [30], [20]]);
  host.answer.model = answerOf(usage);
  const redraws = win.redraws;
  await screen.tick();
  assert.ok(win.redraws > redraws, "the window is redrawn");
  holds(column(win, date(15)), "1,111.11");
  holds(win.words(), "511.11");
  assert.equal(host.calls.filter((c) => c[1] !== "model").length, 0, "nothing but the model is read");
});

test("what other settings read is not shown on: the amounts go when the settings change or Refresh is pressed", async () => {
  const changed = await openWindow(answerOf(USAGE()));
  holds(changed.win.words(), "1,000.00");
  let redraws = changed.win.redraws;
  await changed.screen.call(() => changed.screen.view.connectionTyped("program", "/abs/another-makiba", changed.screen.cx));
  assert.ok(changed.win.redraws > redraws, "redrawn at a change of the program");
  lacks(changed.win.words(), "1,000.00");
  holds(changed.win.words(), "makiba's state is not read now.");

  const { screen, win } = await openWindow(answerOf(USAGE()));
  redraws = win.redraws;
  let during = null;
  host.answer.model = () => {
    during = win.words();
    return answerOf(USAGE());
  };
  await screen.press("refresh");
  lacks(during, "1,000.00");
  assert.ok(win.redraws > redraws);
  holds(win.words(), "1,000.00");
});

test("a kept model is marked as stale in the window, until the next good read", async () => {
  const { screen, win } = await openWindow(answerOf(USAGE()));
  lacks(win.words(), "Could not refresh since");
  host.answer.model = () => {
    throw new Error("timed out after 60000 ms");
  };
  let redraws = win.redraws;
  await screen.tick();
  assert.ok(win.redraws > redraws);
  holds(win.words(), "Could not refresh since");
  holds(win.words(), "1,000.00");
  host.answer.model = answerOf(USAGE());
  redraws = win.redraws;
  await screen.tick();
  assert.ok(win.redraws > redraws);
  lacks(win.words(), "Could not refresh since");
});

test("Close, Escape and the screen's own close close the window", async () => {
  const a = await openWindow(answerOf(USAGE()));
  await a.win.press("cost-close");
  assert.deepEqual(host.overlays.closed, ["overlay-1"]);
  const b = await openWindow(answerOf(USAGE()));
  await b.win.key("escape");
  assert.deepEqual(host.overlays.closed, ["overlay-1"]);
  const c = await openWindow(answerOf(USAGE()));
  c.screen.view.close();
  assert.deepEqual(host.overlays.closed, ["overlay-1"]);
  // One that closed first is not closed again, nor redrawn.
  const d = await openWindow(answerOf(USAGE()));
  d.win.view.close();
  const redraws = d.win.redraws;
  host.answer.model = answerOf(undefined);
  await d.screen.tick();
  assert.equal(d.win.redraws, redraws);
  d.screen.view.close();
  assert.deepEqual(host.overlays.closed, []);
});

test("a press on the body or a button does not drag the window; one on its title does", async () => {
  const { win } = await openWindow(answerOf(USAGE()));
  const all = win.draw();
  const inHeld = (match) => all.some((n) => typeof n !== "string" && n.held && host.under(n).some(match));
  for (const id of ["cost-close", "cost-by-task", "cost-table", `cost-day:${date(15)}`]) assert.ok(inHeld((n) => n.id === id), id);
  assert.ok(!inHeld((n) => n === "What the work costs"));
});

test("Tab, the arrows and Enter reach the window's controls", async () => {
  const { win } = await openWindow(answerOf(USAGE()));
  // Close, By day, By task: the third control.
  const tab = win.draw().find((n) => n.on?.["makiba_screen::TabNext"]);
  await win.call(() => tab.on["makiba_screen::TabNext"]({}, win.cx));
  await win.key("right");
  await win.key("enter");
  holds(win.words(), "20 of 26 tasks");
});

test("in Japanese the screen's own words are Japanese and makiba's words stand as given", async () => {
  const ja = JSON.parse(readFileSync(new URL("./fixtures/model-interface-2-rows-ja.json", import.meta.url), "utf8"));
  const usage = USAGE();
  for (const s of [...usage.days, ...usage.tasks]) s.price_basis_words = JA_BASIS;
  ja.interface = BASE.interface;
  ja.model.usage = usage;
  const { screen, win } = await openWindow(JSON.stringify(ja));
  assert.deepEqual(host.wordsOf(screen.at("side-cost")), ["費用"]);
  const words = win.words();
  for (const x of ["作業の費用", "日ごと", "タスクごと", "閉じる", JA_BASIS]) assert.equal(count(words, x), 1, x);
  assert.deepEqual(column(win, date(16)), ["なし", "3/16"]);
  assert.deepEqual(column(win, date(17)), ["70.50", "＋不明分", "3/17"]);
  assert.deepEqual(column(win, date(18)), ["不明", "3/18"]);
  assert.deepEqual(column(win, date(19)), ["0.01 未満", "3/19"]);
  await win.press("cost-by-task");
  await win.press("cost-task:t41");
  for (const x of ["設計レビュー 1 回目", "レビュー済み", "レビュー不成立", "レビュー担当につながらず", "結果の記録なし", "● 進行中", "最後のレビューのあとの作業"]) holds(win.words(), x);
});
