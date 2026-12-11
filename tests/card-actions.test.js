// Issue #126: the buttons of the cards by one rule. Filled for the act the
// screen recommends, at most one in a card; an ink outline for a card's
// other acts; a faint outline for what only changes the view; every one a
// rectangle with rounded corners. A card with one quiet action has it at the
// right end of the label's line, over the title; any other card has its
// actions in a row at its foot, at the right, and a confirmation under it.
//
// main.js's own render() runs under node over a stand-in of herdr-app's
// modules that keeps every element's kind, calls and children. How wide a
// button comes out, and where a line wraps, are host checks.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

// ---------------------------------------------------------------------------
// The stand-in.

const THEME = { background: "#fafaf9", foreground: "#1c1917", border: "#e7e5e4", muted: "#78716c", blocked: "#b91c1c", hover: "#eeeeee" };
const NODE = Symbol("node");
const host = { stdout: "" };

function element(kind, value = "") {
  const own = { kind, id: null, kids: [], calls: [], click: null };
  const el = new Proxy(function () {}, {
    get(_t, prop) {
      if (prop === Symbol.toPrimitive) return () => "";
      if (prop === "then") return undefined;
      if (prop === NODE) return own;
      if (prop === "value") return () => value;
      if (prop === "when") return (c, f, g) => (c ? f(el) : typeof g === "function" ? g(el) : el);
      if (prop === "when_some") return (v, f) => (v !== null && v !== undefined ? f(el, v) : el);
      if (prop === "id") return (id) => ((own.id = id), el);
      if (prop === "on_click") return (f) => ((own.click = f), el);
      if (prop === "child" || prop === "children")
        return (...args) => {
          for (const a of args.flat(Infinity)) if (a !== null && a !== undefined && a !== false) own.kids.push(a);
          return el;
        };
      return (...args) => (typeof prop === "string" && own.calls.push([prop, ...args]), el);
    },
    apply: () => el,
  });
  return el;
}

const anyStatic = new Proxy({}, { get: () => () => element("other") });
globalThis.cardActionsHost = {
  View: class {},
  div: () => element("div"),
  v_flex: () => element("v_flex"),
  h_flex: () => element("h_flex"),
  TextView: anyStatic,
  Input: anyStatic,
  ScrollHandle: anyStatic,
  Scrollbar: anyStatic,
  InputState: { new: (o) => element("other", o && typeof o.value === "string" ? o.value : "") },
  exec: async () => ({ code: 0, stdout: host.stdout, stderr: "" }),
  theme: () => THEME,
  machines: () => [],
  checking: () => false,
  run: () => {},
  terminals: () => [],
  panes: () => [],
  settings: () => ({}),
  nextCommand: () => new Promise(() => {}),
};
const asUrl = (code) => `data:text/javascript,${encodeURIComponent(code)}`;
const HOST = asUrl(Object.keys(globalThis.cardActionsHost).map((k) => `export const ${k} = globalThis.cardActionsHost.${k};`).join("\n"));
register(
  asUrl(`export async function resolve(spec, ctx, next) {
    if (spec === "gpui-kit" || spec === "gpui-base" || spec === "herdr") return { url: ${JSON.stringify(HOST)}, shortCircuit: true };
    return next(spec, ctx);
  }`),
);
const { default: MakibaScreen } = await import("../makiba-screen/main.js");
const { screenTheme } = await import("../makiba-screen/look.js");
const INK = screenTheme(THEME);

// ---------------------------------------------------------------------------
// The model: every card that has an action.

const fixture = (name) => JSON.parse(readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8"));
const PR = "example-org/loom-3#1227";
const TASK = `task:90:69:pr-open:${PR}`;
const BY_HAND = "hand-merge-open:example-org/loom#1205";

function document(rows) {
  const doc = fixture("model-interface-2-rows-en.json");
  const m = doc.model;
  for (const e of m.answers.entries) e.lines = { yes: `makiba answer ${e.id} yes`, no: `makiba answer ${e.id} no` };
  m.band = fixture("model-interface-2-org-fault.json").model.band;
  for (const list of [m.band.rows, m.band.shown]) list[0].task_id = "t56";
  // The second failure has one label that presses nothing beside its control.
  for (const list of [m.failures.rows, m.failures.shown]) list[1].controls.push({ confirm: null, key: "act.other", line: null, words: "Not from here" });
  m.merges = fixture("model-merges-c51dc2f-en.json").model.merges.slice(0, 2);
  m.hand_merges = [
    {
      row: { title: "Row title", detail: "loom", state: "needs_you", state_words: "Needs you", age_words: "12 min", bar: null },
      id: 701, task_id: "t3", project: "loom", repo: "example-org/loom", pr: 1205, head: "0".repeat(40), age_s: 720,
      title: "By hand", link: "https://github.com/example-org/loom/pull/1205", cause: "tests_edited", reason: "It edits tests.",
    },
  ];
  // A range that waits for approval, and an open task with a pull request.
  m.ranges.push(fixture("model-range-approve-eaa95bb-en.json").model.ranges.find((g) => g.id === 118));
  m.others = [118, 91, 87];
  m.others_more = 2;
  const selected = m.ranges.find((g) => g.id === 90);
  selected.active[0].task_id = "t2";
  selected.items[0].task_id = "t2";
  m.ready.rows = m.ready.rows.slice(0, 2);
  m.pull_requests = m.pull_requests.slice(0, 2);
  if (!rows) {
    const strip = (x) => {
      if (x === null || typeof x !== "object") return;
      if (!Array.isArray(x)) delete x.row;
      for (const v of Object.values(x)) strip(v);
    };
    strip(m);
  }
  return doc;
}

async function open({ rows = true, width = null, centre = null } = {}) {
  host.stdout = JSON.stringify(document(rows));
  globalThis.localStorage = { getItem: () => JSON.stringify({ program: "/abs/stand-in", prefixText: "" }), setItem() {} };
  const spawned = [];
  const cx = {
    notify() {},
    focus_handle: () => ({ is_focused: () => false, focus() {} }),
    timer: { every() {} },
    bind_keys() {},
    stop_propagation() {},
    spawn: (f) => spawned.push(f(cx)),
  };
  const screen = new MakibaScreen();
  screen.init({}, cx);
  // The first task spawned waits on herdr-app's next command forever.
  await Promise.all(spawned.slice(1));
  assert.equal(screen.state.phase, "ok", screen.state.message);
  screen.screenWidth = width;
  if (centre !== null) screen.centre = centre;
  const draw = () => nodes(screen.render(cx));
  const press = (id) => {
    const b = button(draw(), id);
    b.own.click({}, cx);
    return draw();
  };
  return { screen, draw, press };
}

// Every placed element in drawn order, with its ancestors, outermost first.
function nodes(root) {
  const out = [];
  const walk = (x, up) => {
    const own = x && (typeof x === "function" || typeof x === "object") ? x[NODE] : undefined;
    out.push({ own: own ?? null, text: own ? null : String(x), up });
    if (own) for (const k of own.kids) walk(k, [...up, own]);
  };
  walk(root, []);
  return out;
}

const called = (own, name) => own.calls.filter((c) => c[0] === name).map((c) => c.slice(1));
const last = (own, name) => called(own, name).at(-1)?.[0];
const kidsOf = (own) => own.kids.map((k) => k?.[NODE] ?? k);
function texts(x) {
  if (x === null || typeof x !== "object") return [String(x)];
  return kidsOf(x).flatMap(texts);
}
const pressed = (all) => all.filter((n) => n.own !== null && n.own.click !== null);
const idOf = (n) => n.own.id.replace(/^control-/, "");
function button(all, id) {
  const got = pressed(all).filter((n) => idOf(n) === id);
  assert.equal(got.length, 1, `${id} is drawn once`);
  return got[0];
}

// The form of a button, from what it is painted with.
function form(own) {
  if (last(own, "bg") === INK.solid) return "filled";
  return last(own, "border_color") === INK.solid ? "outlined" : last(own, "border_color") === INK.border ? "faint" : "other";
}

// The controls that only change what the screen shows.
const VIEW_ONLY = /^(refresh$|machine-|half$|whole$|close$|pick:|side-|fold:|ranges-more$|project:|history)/;
const isAction = (id) => /^(start|ask|fail|discuss|change|answer-yes|answer-no|pr-open|merge-approve|range-end|range-approve|hand-merge-open|task):|^(act|merge|range|restart)-(yes|send|cancel)$|^restart$/.test(id);
const actionIds = (all) => pressed(all).map(idOf).filter(isAction);

// ---------------------------------------------------------------------------
// The two places.

// The one action at the right end of the label's line, over the title.
function onLabelLine(all, id, label, title) {
  const b = button(all, id);
  const [col, row, end] = b.up.slice(-3);
  assert.ok(called(end, "ml_auto").length > 0, `${id}: pushed to the right end`);
  assert.equal(end.kids.length, 1, `${id}: alone at the right end`);
  assert.equal(row.kind, "h_flex", id);
  assert.ok(called(row, "flex_wrap").length > 0, `${id}: the line wraps`);
  const kids = kidsOf(row);
  assert.equal(kids.at(-1), end, `${id}: last in the line`);
  assert.ok(kids.slice(0, -1).flatMap(texts).some((x) => x.includes(label)), `${id}: the line has the label ${label}`);
  assert.ok(!texts(row).includes(title), `${id}: the title is not in the line`);
  assert.equal(col.kind, "v_flex", id);
  const below = kidsOf(col).slice(kidsOf(col).indexOf(row) + 1);
  assert.ok(below.length > 0 && texts(below[0]).some((x) => x.includes(title)), `${id}: the title follows, at the full width`);
  assert.equal(below[0].kind === "h_flex", false, `${id}: the title shares its line with nothing`);
}

// The actions in a row of their own at the right; returns {row, col}.
function inFooter(all, ids, extra = []) {
  const b = button(all, ids[0]);
  const [col, row] = b.up.slice(-2);
  assert.equal(row.kind, "h_flex", ids[0]);
  assert.ok(called(row, "justify_end").length > 0, `${ids[0]}: at the right`);
  assert.ok(called(row, "w_full").length > 0, `${ids[0]}: the row is as wide as the card`);
  assert.ok(called(row, "flex_wrap").length > 0, `${ids[0]}: the row wraps`);
  const kids = kidsOf(row);
  assert.deepEqual(kids.filter((k) => k.click !== null).map((k) => k.id.replace(/^control-/, "")), ids, "the row's actions");
  assert.deepEqual(kids.filter((k) => k.click === null).flatMap(texts), extra, `${ids[0]}: nothing else in the row`);
  assert.ok(kids.filter((k) => k.click !== null && form(k) === "filled").length <= 1, `${ids[0]}: at most one filled`);
  assert.equal(col.kind, "v_flex", ids[0]);
  return { row, col };
}

// A text's first place in the drawing, and an action's.
const at = (all, text) => all.findIndex((n) => n.text !== null && n.text.includes(text));
const placeOf = (all, id) => all.indexOf(button(all, id));

// ---------------------------------------------------------------------------
// With the model's rows.

const RANGE = { kind: "range", id: 90 };
const PULLS = { kind: "view", key: "pull_requests" };
const BAND = ["ask:0", "restart"];
const FAILURES = ["fail:0", "fail:1"];
const QUESTION = ["discuss:402", "answer-yes:402", "answer-no:402"];
const APPROVALS = [BY_HAND, "merge-approve:512", "merge-approve:513", "range-end:118", "range-approve:118"];
const RANGES = [TASK, "change:90", "change:118", "change:91"];
const READY = ["start:0", "start:1"];
const PRS = [`pr-open:${PR}`, "pr-open:example-org/loom-3#1218"];
const ALL = [...BAND, ...FAILURES, ...QUESTION, ...APPROVALS, ...RANGES, ...READY, ...PRS];

const LAYOUTS = [
  ["one column", { width: null }],
  ["two columns, a range", { width: 1100, centre: RANGE }],
  ["two columns, the pull requests", { width: 1100, centre: PULLS }],
  ["three columns, a range", { width: 1440, centre: RANGE }],
  ["three columns, the pull requests", { width: 1440, centre: PULLS }],
];

const expectedIds = (o) =>
  o.width === null ? ALL : o.centre === PULLS ? ALL.filter((id) => !RANGES.includes(id)) : ALL.filter((id) => !PRS.includes(id));

for (const rows of [true, false]) {
  for (const [name, o] of LAYOUTS) {
    test(`${rows ? "rows" : "no rows"}, ${name}: the same actions, each in its form`, async () => {
      const all = (await open({ ...o, rows })).draw();
      const ids = actionIds(all);
      assert.deepEqual([...ids].sort(), [...expectedIds({ ...o })].sort(), "the actions drawn");
      for (const n of pressed(all)) {
        const id = idOf(n);
        if (!isAction(id)) {
          assert.ok(VIEW_ONLY.test(id), `${id} is a control the rule names`);
          assert.equal(form(n.own), "faint", id);
          continue;
        }
        // Which of a question's answers is filled is another Issue's (#99).
        if (/^answer-/.test(id)) assert.ok(["filled", "outlined"].includes(form(n.own)), id);
        else assert.equal(form(n.own), /^(merge-approve|range-approve|hand-merge-open):/.test(id) ? "filled" : "outlined", id);
      }
    });

    test(`${rows ? "rows" : "no rows"}, ${name}: one size, and a rectangle for all that can be pressed`, async () => {
      const all = (await open({ ...o, rows })).draw();
      const size = (own) => JSON.stringify(["px", "py", "line_height", "rounded", "border"].map((k) => [k, called(own, k)]));
      const actions = pressed(all).filter((n) => isAction(idOf(n)));
      assert.ok(actions.length > 0);
      for (const n of actions) {
        assert.equal(size(n.own), size(actions[0].own), `${idOf(n)} is as large as ${idOf(actions[0])}`);
        assert.ok(!n.own.calls.some(([k]) => /^text_(xs|sm|base|lg|xl|size)$/.test(k)), `${idOf(n)}: the body's text size`);
        assert.ok(last(n.own, "py") <= 2, `${idOf(n)}: small padding`);
      }
      for (const n of pressed(all)) {
        assert.deepEqual(called(n.own, "rounded"), [[6]], idOf(n));
        assert.equal(called(n.own, "rounded_full").length, 0, idOf(n));
      }
    });
  }
}

for (const [name, o] of LAYOUTS) {
  test(`rows, ${name}: one quiet action ends the label's line, the title under it`, async () => {
    const all = (await open(o)).draw();
    const ids = expectedIds(o);
    const m = document(true).model;
    const item = m.ranges.find((g) => g.id === 90).items[0];
    const rowsAt = [
      ["start:0", m.ready.rows[0].row],
      ["start:1", m.ready.rows[1].row],
      [PRS[0], m.pull_requests[0].row],
      [PRS[1], m.pull_requests[1].row],
      ["fail:0", m.failures.shown[0].row],
      [TASK, item.row],
    ];
    for (const [id, row] of rowsAt) if (ids.includes(id)) onLabelLine(all, id, row.state_words, row.title);
  });

  test(`rows, ${name}: every other card has its actions in its foot`, async () => {
    const all = (await open(o)).draw();
    const ids = expectedIds(o);
    const m = document(true).model;
    const under = (id, title) => {
      assert.ok(at(all, title) >= 0 && at(all, title) < placeOf(all, id), `${id} stands under ${title}`);
    };
    inFooter(all, ["ask:0"]);
    inFooter(all, ["restart"]);
    inFooter(all, ["fail:1"], ["Not from here"]);
    // Discuss stands with the answers; their order is the model's, not the fill's.
    inFooter(all, QUESTION);
    under("discuss:402", m.answers.entries[0].question);
    inFooter(all, [BY_HAND]);
    under(BY_HAND, "It edits tests.");
    for (const [k, id] of [[0, "merge-approve:512"], [1, "merge-approve:513"]]) {
      inFooter(all, [id]);
      under(id, m.merges[k].reason);
    }
    inFooter(all, ["range-end:118", "range-approve:118"]);
    under("range-approve:118", "#118 · ");
    if (ids.includes("change:90")) {
      const { row, col } = inFooter(all, ["change:90"]);
      // After the selected range's tasks and folded groups.
      const folds = pressed(all).filter((n) => idOf(n).startsWith("fold:90:"));
      assert.ok(folds.length > 0);
      for (const n of folds) assert.ok(n.up.includes(col) && all.indexOf(n) < all.findIndex((x) => x.own === row), "the foot follows the groups");
      assert.ok(placeOf(all, TASK) < placeOf(all, "change:90"), "the foot follows the tasks");
      for (const id of ["change:118", "change:91"]) {
        inFooter(all, [id]);
        assert.ok(placeOf(all, id.replace("change", "pick")) < placeOf(all, id), `${id} stands under its range`);
      }
    }
  });
}

test("rows: the label, at the top of a card, has the title under it", async () => {
  const all = (await open()).draw();
  // The hand merge's card: label line, then the title at the full width.
  const b = button(all, BY_HAND);
  const col = b.up.at(-2);
  const kids = kidsOf(col);
  assert.ok(texts(kids[0]).includes("Needs you"), "the label's line is first");
  assert.ok(!texts(kids[0]).some((x) => x.includes("1205")), "with no title in it");
  assert.ok(texts(kids[1]).some((x) => x.includes("1205")), "then the title");
  assert.equal(kids.at(-1), b.up.at(-1), "and the foot is last");
});

// ---------------------------------------------------------------------------
// The confirmations: under the foot, the confirming button last and filled.

const CONFIRMATIONS = [
  ["answer-yes:402", ["act-cancel", "act-yes"], "discuss:402"],
  ["merge-approve:512", ["merge-cancel", "merge-send"], null],
  ["range-approve:118", ["range-cancel", "range-send"], null],
  ["restart", ["restart-cancel", "restart-yes"], "ask:0"],
];

for (const [name, o] of LAYOUTS) {
  for (const [first, pair, foot] of CONFIRMATIONS) {
    test(`rows, ${name}: the confirmation of ${first}`, async () => {
      const all = (await open(o)).press(first);
      inFooter(all, pair);
      assert.equal(form(button(all, pair[0]).own), "outlined", pair[0]);
      assert.equal(form(button(all, pair[1]).own), "filled", pair[1]);
      if (foot !== null) assert.ok(placeOf(all, foot) < placeOf(all, pair[0]), `under ${foot}`);
      // At most one filled button in the card.
      const b = button(all, pair[1]);
      const card = [...b.up].reverse().find((x) => last(x, "bg") === INK.background);
      assert.ok(card, "the confirmation stands in a card");
      const filled = all.filter((n) => n.own !== null && n.own.click !== null && n.up.includes(card) && form(n.own) === "filled");
      assert.deepEqual(filled.map(idOf), [pair[1]]);
    });
  }
}

// ---------------------------------------------------------------------------
// Without the model's rows.

for (const [name, o] of LAYOUTS) {
  test(`no rows, ${name}: the same places, with today's lines`, async () => {
    const all = (await open({ ...o, rows: false })).draw();
    const ids = expectedIds(o);
    const m = document(false).model;
    inFooter(all, ["ask:0"]);
    inFooter(all, ["restart"]);
    inFooter(all, ["fail:0"]);
    inFooter(all, ["fail:1"], ["Not from here"]);
    inFooter(all, QUESTION);
    inFooter(all, [BY_HAND]);
    for (const id of ["merge-approve:512", "merge-approve:513", ...READY]) inFooter(all, [id]);
    inFooter(all, ["range-end:118", "range-approve:118"]);
    for (const [k, id] of READY.entries()) {
      const { row, col } = inFooter(all, [id]);
      assert.equal(kidsOf(col).at(-1), row, `${id} ends its entry`);
      assert.ok(texts(col).some((x) => x.includes(m.ready.rows[k].title)), id);
    }
    for (const id of RANGES) if (ids.includes(id)) inFooter(all, [id]);
    for (const [k, id] of PRS.entries()) {
      if (ids.includes(id)) onLabelLine(all, id, m.pull_requests[k].words, m.pull_requests[k].title);
    }
  });
}

// The keys meet the controls in the order they are drawn.
for (const rows of [true, false]) {
  test(`${rows ? "rows" : "no rows"}, one column: the keys' order is the drawn order`, async () => {
    const { screen, draw } = await open({ rows });
    const drawn = pressed(draw()).map(idOf).filter(isAction);
    assert.deepEqual(screen.lineControls.map((c) => c.id).filter(isAction), drawn);
  });
}
