// Issue #274 (diff review): what the cost window and the line on a task's row
// do where makiba's answer has a gap: a task that did not start, a day
// without one of its parts, a total that cannot be read, no day at all.
// Through the real screen on tests/cost-stand-in/; made-up numbers only.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

register("./cost-stand-in/loader.mjs", import.meta.url);
const host = await import("./cost-stand-in/host.mjs");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");
const { COST_WORDS, dayTable, legendOf, readCostTasks, readDays } = await import("../makiba-screen/cost.js");
const { buttonPaint, pagerPaint, screenTheme } = await import("../makiba-screen/look.js");
const { CostWindow } = await import("../makiba-screen/cost-view.js");
const { SPACE, pressable } = await import("../makiba-screen/parts.js");
const { screenToken } = await import("../makiba-screen/settings.js");

const BASE = JSON.parse(readFileSync(new URL("../docs/screenshot/model.json", import.meta.url), "utf8"));
const GROUPS = ["worker", "reviews", "secretary", "curator", "makibad", "other"];
const sum = (n) => ({ cost: n, cost_words: `${n}`, cost_priced: n, cost_priced_words: null, left_out: { calls: 0, input: 0, output: 0, cache_write: 0, cache_read: 0, models: [], kinds: [] }, price_basis_words: "at API prices, not what was paid" });
const part = (group, n) => ({ group, words: { label: group.toUpperCase() }, calls: 1, ...sum(n) });
const day = (name, total, numbers) => ({ day: name, calls: 1, ...sum(total), parts: GROUPS.map((g, i) => part(g, numbers[i])) });
const FIRST = () => day("2031-03-01", 21, [1, 2, 3, 4, 5, 6]);
const SECOND = () => day("2031-03-02", 210, [10, 20, 30, 40, 50, 60]);

async function settle() {
  for (let i = 0; i < 40; i += 1) await new Promise((r) => setImmediate(r));
}

async function copyOf(props, width) {
  const view = new MakibaScreen();
  const cx = { notify() {}, focus_handle: () => host.focusHandle(), timer: { every() {} }, bind_keys() {}, stop_propagation() {}, spawn: (f) => void f(cx) };
  host.overlays.props = props;
  view.init({}, cx);
  host.overlays.props = null;
  await settle();
  const draw = () => host.nodes(view.render(cx));
  draw().find((n) => n.on?.on_size_change).on.on_size_change({ width, height: 900 }, cx);
  return { view, draw, words: () => draw().filter((n) => typeof n === "string"), press: (id) => draw().find((n) => n.id === id).on.on_click({}, cx) };
}

async function screenOf(edit, width = 640) {
  const doc = structuredClone(BASE);
  edit(doc.model);
  host.answer.model = JSON.stringify(doc);
  host.colours.theme = { background: "#ffffff", foreground: "#1c1917" };
  host.overlays.opened.length = 0;
  globalThis.localStorage = { getItem: () => JSON.stringify({ program: "/abs/stand-in-makiba", prefixText: "" }), setItem() {} };
  return copyOf(null, width);
}

async function windowOf(t, days, width = 1040) {
  const screen = await screenOf((m) => (m.usage = { period: null, days, tasks: [] }));
  t.after(() => screen.view.close());
  screen.press("side-cost");
  return copyOf({ ...host.overlays.opened[0].props, overlay: "overlay-1" }, width);
}

const pieces = (win, name) => host.under(win.draw().find((n) => n.id === `cost-day:${name}`)).filter((n) => typeof n !== "string" && n.style.w === 28 && n.style.bg !== undefined);

test("a task that did not start has no amount so far, in rows and without them", async () => {
  const one = (id, more) => ({ task_id: id, project: "loom", title: id, ref: null, words: "words", age_s: 1, kind: "code", kind_words: "code task", history: null, ...more });
  const row = (title) => ({ title, detail: null, state: "in_progress", state_words: "words", age_words: null, bar: null });
  for (const rows of [true, false]) {
    const screen = await screenOf((m) => {
      m.one_off = [
        one("one-failed", { status: "failed", state: "launch_failed" }),
        one("one-old-failed", { status: "failed" }),
        one("one-new-failed", { status: "failed", state: "constructor" }),
        one("one-running", { status: "running", state: "other" }),
        one("one-asks", { status: "running", state: "needs_you" }),
      ].map((e) => (rows ? { ...e, row: row(e.title) } : e));
      for (const e of [...m.ranges[0].active, ...m.ranges[0].items]) {
        if (e.task_id === "t42") e.did_not_start = true;
        if (!rows) delete e.row;
      }
      const amounts = { "one-failed": 1.11, "one-old-failed": 2.22, "one-new-failed": 7.77,"one-running": 3.33, "one-asks": 4.44, t41: 5.55, t42: 6.66 };
      m.usage = { period: null, days: [], tasks: Object.entries(amounts).map(([task_id, n]) => ({ task_id, ...sum(n) })) };
    });
    const said = screen.words().filter((x) => x.startsWith("So far")).map((x) => x.split(" ")[2]);
    assert.deepEqual(said.sort(), ["3.33", "4.44", "5.55"], `rows ${rows}`);
    screen.view.close();
  }
});

test("each amount of the table stands under its own part's name, also where a day lacks one", async (t) => {
  const w = COST_WORDS.en;
  const order = ["WORKER", "SECRETARY", "REVIEWS", "CURATOR", "MAKIBAD", "OTHER"];
  const whole = { FIRST: ["1.00", "3.00", "2.00", "4.00", "5.00", "6.00"], SECOND: ["10.00", "30.00", "20.00", "40.00", "50.00", "60.00"] };
  for (const [short, at] of [["FIRST", 0], ["SECOND", 1]]) {
    const days = [FIRST(), SECOND()];
    days[at].parts.shift(); // the workers
    const read = readDays({ days }, w);
    assert.deepEqual(read.marks, [`not in the model: usage.days[${at}].parts worker`]);
    const table = dayTable(read.days, w);
    assert.deepEqual(table.heads, order);
    const want = structuredClone(whole);
    want[short][0] = "not known";
    assert.deepEqual(table.rows.map((r) => r.parts.map((p) => p.text)), [want.SECOND, want.FIRST]);
    assert.deepEqual(legendOf(read.days, w).map((x) => x.color), ["worker", "secretary", "reviews", "rest"], "every colour keeps its name");

    const win = await windowOf(t, days);
    win.press("cost-table");
    const words = win.words();
    const drawn = words.slice(words.lastIndexOf("Total") + 1);
    assert.deepEqual(drawn, [...order, "2031-03-02", "210.00", ...want.SECOND, "2031-03-01", "21.00", ...want.FIRST]);
  }
});

test("a part listed twice is marked, not added and not drawn twice", () => {
  const d = FIRST();
  d.parts.push(part("worker", 9));
  const read = readDays({ days: [d] }, COST_WORDS.en);
  assert.deepEqual(read.marks, ["not readable: usage.days[0].parts[6]"]);
  assert.deepEqual(read.days[0].parts.map((p) => p.text), ["1.00", "3.00", "2.00", "4.00", "5.00", "6.00"]);
});

test("a day whose total cannot be read has no filled piece: the scale does not hold it", async (t) => {
  const bad = SECOND();
  bad.cost = "210";
  const win = await windowOf(t, [FIRST(), bad]);
  assert.equal(pieces(win, "2031-03-02").length, 0);
  assert.equal(pieces(win, "2031-03-01").length, 6);
  assert.ok(win.words().includes("not readable: usage.days[1].cost"));
});

test("a day with a known total and a part missing or unreadable has the empty box on its bar", async (t) => {
  const box = (win, name) => host.under(win.draw().find((n) => n.id === `cost-day:${name}`)).filter((n) => typeof n !== "string" && n.style.w === 28 && n.style.border === 1).length;
  const edits = [
    [(d) => d.parts.pop(), 5],
    [(d) => (d.parts[0].cost = "10"), 5],
    [(d) => (d.parts = []), 0],
    [(d) => delete d.parts, 0],
  ];
  for (const [edit, left] of edits) {
    const bad = SECOND();
    edit(bad);
    const win = await windowOf(t, [FIRST(), bad]);
    assert.equal(box(win, "2031-03-02"), 1, String(edit));
    assert.equal(pieces(win, "2031-03-02").length, left, String(edit));
    assert.equal(box(win, "2031-03-01"), 0);
    // The box is explained, and not as calls left out: the total is complete.
    assert.ok(win.words().includes(COST_WORDS.en.gapMeans));
    assert.ok(!win.words().includes(COST_WORDS.en.markMeans));
  }
});

test("a part without a readable count of calls is not known, not none", async (t) => {
  for (const [calls, mark] of [[undefined, "not in the model"], ["0", "not readable"]]) {
    const d = SECOND();
    Object.assign(d.parts[1], sum(null), { calls, cost_priced: null });
    if (calls === undefined) delete d.parts[1].calls;
    const read = readDays({ days: [d] }, COST_WORDS.en);
    assert.deepEqual(read.marks, [`${mark}: usage.days[0].parts[1].calls`]);
    assert.equal(read.days[0].parts.find((p) => p.group === "reviews").text, "not known");
    assert.equal(read.days[0].gap, true);
  }
});

test("a cheaper day never stands taller than a dearer one, however many parts it has", async (t) => {
  const height = (win, name) => pieces(win, name).reduce((n, p) => n + p.style.h, 0);
  const only = (name, n) => day(name, n, [n, 0, 0, 0, 0, 0]);
  const spread = (name, n) => day(name, n, [n / 6, n / 6, n / 6, n / 6, n / 6, n / 6]);
  const win = await windowOf(t, [only("2031-03-01", 1000), spread("2031-03-02", 6), only("2031-03-03", 12), spread("2031-03-04", 40), only("2031-03-05", 45), spread("2031-03-06", 0.3)]);
  const at = (n) => height(win, `2031-03-0${n}`);
  assert.deepEqual([at(1), at(2), at(3), at(4), at(5), at(6)], [180, 1, 2, 7, 8, 1]);
  // Nothing between the colours adds to that height: the boxes over the pieces set no gap.
  const column = host.under(win.draw().find((n) => n.id === "cost-day:2031-03-04")).filter((n) => typeof n !== "string");
  const stacks = column.filter((n) => n.kids.length > 0 && host.wordsOf(n).length === 0 && host.under(n).some((x) => x.style?.w === 28));
  assert.ok(stacks.length > 0);
  assert.deepEqual(stacks.filter((n) => n.style.gap !== undefined), []);
});

test("a day with a part missing keeps the height of its whole amount: the box holds what is missing", async (t) => {
  const bad = SECOND(); // 210, of which 60 is the part taken out
  bad.parts.pop();
  const win = await windowOf(t, [day("2031-03-01", 180, [30, 30, 30, 30, 30, 30]), bad]);
  const stack = (name) => host.under(win.draw().find((n) => n.id === `cost-day:${name}`)).filter((n) => typeof n !== "string" && n.style.w === 28);
  const height = (name) => stack(name).reduce((n, p) => n + p.style.h, 0);
  assert.equal(height("2031-03-02"), 180);
  assert.equal(height("2031-03-01"), Math.round((180 / 210) * 180));
  assert.equal(stack("2031-03-02").find((n) => n.style.border === 1).style.h, Math.round((60 / 210) * 180), "to the same scale");
});

test("only calls that makiba left out are said to be left out", async (t) => {
  const bad = SECOND();
  bad.cost = "210";
  const unreadable = (await windowOf(t, [FIRST(), bad])).words();
  assert.ok(!unreadable.includes(COST_WORDS.en.markMeans));
  assert.ok(unreadable.includes("not readable: usage.days[1].cost"));
  const out = SECOND();
  Object.assign(out, { cost: null, left_out: { ...out.left_out, calls: 2 } });
  assert.ok((await windowOf(t, [FIRST(), out])).words().includes(COST_WORDS.en.markMeans));
});

test("a day or a task listed twice is marked, and a press opens the one pressed", async (t) => {
  const again = day("2031-03-02", 63, [13, 12, 11, 10, 9, 8]);
  const win = await windowOf(t, [SECOND(), again, day(null, 1, [1, 0, 0, 0, 0, 0]), day(null, 2, [2, 0, 0, 0, 0, 0])]);
  for (const i of [1, 3]) assert.ok(win.words().includes(`listed twice: usage.days[${i}].day`));
  const ids = win.draw().map((n) => n.id).filter((id) => typeof id === "string" && id.startsWith("cost-day:"));
  assert.equal(new Set(ids).size, 4);
  win.press(ids[1]);
  assert.ok(win.words().includes("13.00"));
  assert.ok(!win.words().includes("60.00"), "not the parts of the first one");

  // Also where another task's id looks like a key made for a second one.
  for (const ids of [["t", "t", "t:1"], ["t:1", "t", "t"], ["t", "t:2", "t", "t:2:3", "t:2"]]) {
    const read = readCostTasks({ tasks: ids.map((id, i) => ({ task_id: id, ...sum(i + 1), roles: null, rounds: [] })) }, {}, COST_WORDS.en);
    assert.equal(new Set(read.tasks.map((x) => x.key)).size, ids.length, ids.join(", "));
    assert.deepEqual(read.tasks.map((x) => x.id), ids);
    assert.deepEqual(read.tasks.map((x) => x.marks.length), ids.map((id, i) => (ids.indexOf(id) < i ? 1 : 0)));
  }
});

test("a round shows its amounts, and its review's as what it cost so far until makiba says that it has ended", () => {
  const w = COST_WORDS.en;
  const round = (more) => ({ mode: "diff", round: 1, verdict: "passed", worker: sum(1), reviews: sum(2), ...more });
  const read = readCostTasks({ tasks: [{ task_id: "t", ...sum(3), roles: null, rounds: [round({ running: false }), round({ running: true, reviews: null }), round({ running: "no" }), round({})] }] }, {}, w);
  const [task] = read.tasks;
  // With no roles, what the running round's review cost so far cannot be worked out.
  assert.deepEqual(task.rounds.map((r) => [r.state, r.before?.text, r.reviewed, r.review?.text]), [
    ["review done", "1.00", w.review, "2.00"],
    ["still running", "1.00", w.reviewSoFar, "not known"],
    ["not known", "1.00", w.reviewSoFar, "2.00"],
    ["not known", "1.00", w.reviewSoFar, "2.00"],
  ]);
  assert.deepEqual(task.marks, ["not readable: usage.tasks[0].rounds[2].running", "not in the model: usage.tasks[0].rounds[3].running"]);
});

// The two buttons that move the period: the box that holds both, and what it holds.
function pager(win, [older, newer]) {
  const all = win.draw().filter((n) => typeof n !== "string");
  const at = all.findLastIndex((n) => host.wordsOf(n).join("|") === `${older}|${newer}`);
  assert.ok(at >= 0, `${older} and ${newer} stand side by side`);
  const buttons = host.under(all[at]).filter((n) => typeof n !== "string");
  assert.deepEqual(buttons.map((n) => host.wordsOf(n)), [[older], [newer]]);
  return { buttons };
}
/** The controls with the keys' border in one drawing of the window. */
const bordered = (win) => win.draw().filter((n) => typeof n !== "string" && n.style.border === 2).map((n) => n.id);
const keyIn = (win, name) => win.draw().find((n) => n.on?.on_key_down).on.on_key_down({ key: name }, { notify() {}, stop_propagation() {} });
const live = (n) => typeof n.on.on_click === "function";
const DAYS_30 = () => Array.from({ length: 30 }, (_, i) => day(`2031-04-${String(i + 1).padStart(2, "0")}`, 21, [1, 2, 3, 4, 5, 6]));

test("both buttons that move the period are drawn side by side on every page; the one with no further days is faint and has no press", async (t) => {
  for (const [lang, labels] of [["en", ["‹ Previous", "Next ›"]], ["ja", ["‹ 前へ", "次へ ›"]]])
    for (const [width, presses] of [[1040, 2], [640, 4]]) {
      const screen = await screenOf((m) => {
        // The model's language is read from makiba's own words.
        if (lang === "ja") m.top.words.needs_you = "あなた待ち";
        m.usage = { period: null, days: DAYS_30(), tasks: [] };
      });
      t.after(() => screen.view.close());
      screen.press("side-cost");
      const win = await copyOf({ ...host.overlays.opened[0].props, overlay: "overlay-1" }, width);
      for (let i = 0; i <= presses; i += 1) {
        const where = `${lang}, ${width}, page ${i}`;
        const { buttons } = pager(win, labels);
        const [older, newer] = buttons;
        assert.deepEqual([live(older), live(newer)], [i < presses, i > 0], where);
        assert.deepEqual([older.id, newer.id], [i < presses ? "cost-older" : null, i > 0 ? "cost-newer" : null], where);
        // Faint: grey words, where the one that can be pressed has the theme's ink.
        for (const n of buttons) assert.equal(n.style.text_color, live(n) ? "#1c1917" : "#8a8a8a", where);
        if (i < presses) win.press("cost-older");
      }
    }
});

test("with one page of days both buttons stand there faint", async (t) => {
  const win = await windowOf(t, [FIRST(), SECOND()]);
  const { buttons } = pager(win, ["‹ Previous", "Next ›"]);
  assert.deepEqual(buttons.map(live), [false, false]);
  assert.deepEqual(buttons.map((n) => n.id), [null, null]);
  assert.deepEqual(buttons.map((n) => n.style.text_color), ["#8a8a8a", "#8a8a8a"]);
  // The keys go round every control there is, and never stand on either.
  const reached = [];
  for (let i = 0; i < 8; i += 1) {
    reached.push(...bordered(win));
    keyIn(win, "right");
  }
  assert.deepEqual(reached.slice(0, 6), ["cost-close", "cost-by-day", "cost-by-task", "cost-day:2031-03-01", "cost-day:2031-03-02", "cost-table"]);
  assert.ok(reached.every((id) => id !== null && id !== "cost-older" && id !== "cost-newer"), reached.join(", "));
});

test("after a press, by mouse or by key, the first drawing has the keys' border on one control alone", async (t) => {
  const win = await windowOf(t, DAYS_30());
  assert.deepEqual(bordered(win), ["cost-close"]);
  win.press("cost-older");
  assert.deepEqual(bordered(win), ["cost-older"], "to a page between the ends");
  win.press("cost-older");
  assert.deepEqual(bordered(win), ["cost-newer"], "to the oldest page");
  keyIn(win, "enter");
  assert.deepEqual(bordered(win), ["cost-newer"], "back to the page between");
  win.press("cost-day:2031-04-10");
  assert.deepEqual(bordered(win), ["cost-day:2031-04-10"]);
  win.press("cost-by-task");
  assert.deepEqual(bordered(win), ["cost-by-task"]);
});

test("the drawn size of the period's buttons and of every button above them never changes as the keys and the pages move", async (t) => {
  // The window on the preview's stand-in, which keeps every style call: the
  // last one of a name counts, as in herdr-app.
  const kit = await import("../tools/preview/host.js");
  const screen = await screenOf((m) => (m.usage = { period: null, days: DAYS_30(), tasks: [] }));
  t.after(() => screen.view.close());
  const theme = screenTheme({ background: "#ffffff", foreground: "#1c1917" });
  const view = {
    // main.js button(), as the window calls it: its border and its own padding.
    button(id, label, _press, selected, cursor) {
      const paint = buttonPaint(theme, null, selected, cursor);
      return pressable(kit.div().id(id), paint).px(paint.px).py(SPACE.rows).child(label);
    },
    line: (words) => kit.div().child(words),
  };
  const cx = { focus_handle: () => ({ is_focused: () => true, focus() {} }), spawn() {}, notify() {}, stop_propagation() {} };
  const ui = { ...kit, theme: () => theme, scrollWithBar: (_id, area) => area, zoom: () => 1, props: () => null, closeOverlay() {} };
  const win = new CostWindow(view, { cost: screenToken(screen.view), overlay: "overlay-1" }, ui, cx);
  t.after(() => win.close());
  const LABELS = ["Close", "By day", "By task", "‹ Previous", "Next ›"];
  const sizes = () => {
    const out = {};
    const walk = (x) => {
      const own = kit.recordOf(x);
      if (own === null) return;
      if (own.kids.length === 1 && LABELS.includes(own.kids[0])) {
        const last = (name) => own.calls.findLast(([k]) => k === name)?.[1][0];
        out[own.kids[0]] = [last("border") + last("px"), last("border") + last("py")];
      }
      own.kids.forEach(walk);
    };
    walk(win.render());
    return out;
  };
  const want = Object.fromEntries(LABELS.map((x) => [x, [9, 5]]));
  const stood = new Set();
  for (const page of ["newest", "between", "oldest"]) {
    for (let i = 0; i < 20; i += 1) {
      assert.deepEqual(sizes(), want, `${page}, the keys on ${win.controls[win.cursor].id}`);
      stood.add(win.controls[win.cursor].id);
      win.tab(false, cx);
    }
    win.press("cost-older", cx);
  }
  for (const id of ["cost-close", "cost-by-day", "cost-by-task", "cost-older", "cost-newer"]) assert.ok(stood.has(id), `the keys stood on ${id}`);
});

test("the buttons that move the period have one size, with the keys' border or without it, faint or not", () => {
  const t = screenTheme({ background: "#ffffff", foreground: "#1c1917" });
  const paints = [pagerPaint(t, true, false), pagerPaint(t, true, true), pagerPaint(t, false, false), pagerPaint(t, false, true)];
  assert.deepEqual(paints.map((p) => [p.px + p.border, p.py + p.border]), paints.map(() => [9, 5]));
  assert.deepEqual(paints.map((p) => p.border), [1, 2, 1, 1], "the keys' border is never on the faint one");
});

test("a press by key that reaches an end leaves the keys on the other button", async (t) => {
  const win = await windowOf(t, DAYS_30().slice(0, 20));
  for (let i = 0; i < 20 && bordered(win)[0] !== "cost-older"; i += 1) keyIn(win, "right");
  assert.deepEqual(bordered(win), ["cost-older"]);
  keyIn(win, "enter");
  assert.deepEqual(bordered(win), ["cost-newer"]);
  keyIn(win, "enter");
  assert.deepEqual(bordered(win), ["cost-older"]);
});

test("an empty list of days says none, not nothing", async (t) => {
  const win = await windowOf(t, []);
  assert.equal(win.words().at(-1), "none");
});
