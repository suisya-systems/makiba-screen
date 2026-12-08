// Rows drawn from the model keep today's words their detail lacks (Issue
// #89, follow-up of #65): under a row read from the model (structure.js),
// one muted line keeps each piece of today's line of that entry that the
// row does not already say (its title, a " · " piece of its detail, or its
// state words ignoring case), in today's order, joined with " · ".
//
// The render tests run main.js's render() under node through #88's stand-in
// of herdr-app (tests/render-stand-in/), over the rows fixture changed in
// memory: each entry gets a title and dropped words of its own, so a test
// can tell that each entry keeps exactly its own words under its own row
// (the stand-in's counts.texts is in draw order; the extras of a row are
// built just before row3 draws its title, and the other ranges' lines are
// drawn after their row). Runs under `node --test` with no herdr-app.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

register("./render-stand-in/loader.mjs", import.meta.url);
const host = await import("./render-stand-in/host.mjs");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");
const { unsaid, ROW_PIECES } = await import("../makiba-screen/row-words.js");

const FIXTURE = readFileSync(new URL("./fixtures/model-interface-2-rows-en.json", import.meta.url), "utf8");
const THEME = { background: "#fafaf9", foreground: "#1c1917", border: "#e7e5e4", muted: "#78716c" };
const WIDTHS = [null, 1440, 900];

async function readScreen(doc) {
  host.setAnswer(JSON.stringify(doc));
  host.setTheme(THEME);
  globalThis.localStorage = { getItem: () => JSON.stringify({ program: "/abs/makiba", prefixText: "" }), setItem() {} };
  const spawned = [];
  const cx = {
    notify() {},
    focus_handle: () => ({ is_focused: () => false, focus() {} }),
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
  return { screen, cx };
}

function texts(screen, cx, width) {
  screen.screenWidth = width;
  host.counts.texts.length = 0;
  screen.render(cx);
  return [...host.counts.texts];
}

// An entry's title, the same in its record and its row, so the title is said.
function title(e, t) {
  e.title = t;
  e.row.title = t;
}

// Each expected line is drawn exactly once, and stands by its own row: the
// nearest of the part's row titles after it (side "before": the line is an
// extra of row3) or before it (side "after") is its own row's title.
function assertOwnLines(all, expected, titles, side, where) {
  for (const { line, own } of expected) {
    const at = all.map((x, i) => (x === line ? i : -1)).filter((i) => i >= 0);
    assert.equal(at.length, 1, `${where}: "${line}" drawn once (drawn ${at.length} times)`);
    const i = at[0];
    let near = null;
    if (side === "before") {
      for (let k = i + 1; k < all.length && near === null; k++) if (titles.includes(all[k])) near = all[k];
    } else {
      for (let k = i - 1; k >= 0 && near === null; k--) if (titles.includes(all[k])) near = all[k];
    }
    assert.equal(near, own, `${where}: "${line}" stands by its own row ${own}`);
  }
}

// In columns the centre shows one selection (Issue #63): a part reached
// through a view (pull requests, one-off) is drawn there once its view is
// picked (sidebar.js VIEW_PARTS), as the person's press of the view does.
async function checkPart(prepare, where, side = "before", view = null) {
  const doc = JSON.parse(FIXTURE);
  const { expected, titles } = prepare(doc.model);
  assert.ok(expected.length > 0, `${where}: the fixture has entries`);
  const { screen, cx } = await readScreen(doc);
  if (view !== null) screen.centre = { kind: "view", key: view };
  // Issue #186: the ready part draws ten rows until its control is pressed.
  if (where === "ready") screen.pressControl("ready-all", cx);
  for (const width of WIDTHS) assertOwnLines(texts(screen, cx, width), expected, titles, side, `${where}, width ${width}`);
}

test("failures: a row keeps the failure's words and its who words", () =>
  checkPart((m) => {
    const expected = m.failures.shown.map((e, i) => {
      title(e, `row-failure-${i}`);
      e.words = `kept-failure-words-${i}`;
      e.who_words = [`kept-failure-who-${i}`];
      return { line: `kept-failure-words-${i} · kept-failure-who-${i}`, own: `row-failure-${i}` };
    });
    return { expected, titles: expected.map((x) => x.own) };
  }, "failures"));

test("ready: a row keeps its also words", () =>
  checkPart((m) => {
    const expected = m.ready.rows.map((e, i) => {
      title(e, `row-ready-${i}`);
      e.also_words = `kept-ready-also-${i}`;
      return { line: `kept-ready-also-${i}`, own: `row-ready-${i}` };
    });
    return { expected, titles: expected.map((x) => x.own) };
  }, "ready"));

test("pull requests: a row keeps its words, and who merged a merged one", () =>
  checkPart((m) => {
    const expected = m.pull_requests.map((e, i) => {
      title(e, `row-pr-${i}`);
      e.words = `kept-pr-words-${i}`;
      if (e.state === "merged") e.merged_by = `kept-pr-merged-${i}`;
      return { line: [`kept-pr-words-${i}`, ...(e.state === "merged" ? [`kept-pr-merged-${i}`] : [])].join(" · "), own: `row-pr-${i}` };
    });
    assert.ok(m.pull_requests.some((e) => e.state === "merged"), "a merged pull request is in the fixture");
    return { expected, titles: expected.map((x) => x.own) };
  }, "pull requests", "before", "pull_requests"));

test("one-off: a row keeps its task id and its words", () =>
  checkPart((m) => {
    const expected = m.one_off.map((e, i) => {
      title(e, `row-oneoff-${i}`);
      e.task_id = `kept-oneoff-task-${i}`;
      e.words = `kept-oneoff-words-${i}`;
      return { line: `kept-oneoff-task-${i} · kept-oneoff-words-${i}`, own: `row-oneoff-${i}` };
    });
    return { expected, titles: expected.map((x) => x.own) };
  }, "one-off", "before", "one_off"));

test("answers: a row keeps the entry's heading", () =>
  checkPart((m) => {
    const expected = m.answers.entries.map((e, i) => {
      e.row.title = `row-answer-${i}`;
      e.heading = `kept-answer-heading-${i}`;
      return { line: `kept-answer-heading-${i}`, own: `row-answer-${i}` };
    });
    return { expected, titles: expected.map((x) => x.own) };
  }, "answers"));

// The ranges' words, each range by its own id; reordered so a lookup by
// position in the drawn list would put one range's words under another.
function rangeWords(m) {
  for (const g of m.ranges) {
    title(g, `row-range-${g.id}`);
    g.heading = `kept-range-heading-${g.id}`;
    g.status_words = `kept-range-status-${g.id}`;
    g.budget_words = `kept-range-budget-${g.id}`;
  }
  const line = (id) => `kept-range-heading-${id} · kept-range-status-${id} · kept-range-budget-${id}`;
  return { line, titles: m.ranges.map((g) => `row-range-${g.id}`) };
}

test("the selected range: its row keeps the range's heading, status and budget words", () =>
  checkPart((m) => {
    const sel = m.ranges.findIndex((g) => g.selected === true);
    assert.ok(sel >= 0, "a selected range is in the fixture");
    // The selected range away from where it was, and first of the others' order reversed.
    const [g] = m.ranges.splice(sel, 1);
    m.ranges.splice(1, 0, g);
    const { line, titles } = rangeWords(m);
    return { expected: [{ line: line(g.id), own: `row-range-${g.id}` }], titles };
  }, "selected range"));

test("the other ranges: each row keeps its own range's words, looked up by id", () =>
  checkPart((m) => {
    const { line, titles } = rangeWords(m);
    const ids = [...m.others].reverse();
    m.ranges.reverse();
    // An id that names no range is drawn as its mark, with no kept line.
    m.others = [...ids, 999];
    return { expected: ids.map((id) => ({ line: line(id), own: `row-range-${id}` })), titles };
  }, "other ranges", "after"));

// Issue #106: the card draws the range's open tasks and folds the other
// Issues by group; loom#75 (not started) is drawn once its group is opened.
test("a range's Issues: each row keeps its words", async () => {
  const doc = JSON.parse(FIXTURE);
  const g = doc.model.ranges.find((x) => x.selected === true);
  const expected = g.items.map((e, j) => {
    title(e, `row-item-${j}`);
    e.words = `kept-item-words-${j}`;
    return { line: `kept-item-words-${j}`, own: `row-item-${j}` };
  });
  const titles = expected.map((x) => x.own);
  assert.ok(expected.length > 0, "range Issues: the fixture has entries");
  const { screen, cx } = await readScreen(doc);
  screen.pressControl(`fold:${g.id}:place.not_started`, cx);
  for (const width of WIDTHS) assertOwnLines(texts(screen, cx, width), expected, titles, "before", `range Issues, width ${width}`);
});

test("the secretary: its row keeps the label, the state and the place", () =>
  checkPart((m) => {
    m.conv.words.secretary = "kept-secretary-label";
    m.conv.words.state = "kept-secretary-state";
    m.conv.words.where = "kept-secretary-where";
    return { expected: [{ line: "kept-secretary-label · kept-secretary-state · kept-secretary-where", own: m.conv.row.title }], titles: [m.conv.row.title] };
  }, "secretary"));

// A word the row already says is not drawn again.
test("a word the row's detail or state words already say is not drawn again", async () => {
  const doc = JSON.parse(FIXTURE);
  const m = doc.model;
  const size = m.ready.rows[0].size_words;
  assert.ok(m.ready.rows[0].row.detail.includes(size));
  const g = m.ranges.find((x) => x.selected === true);
  const item = g.items[0];
  item.words = item.row.state_words.toLowerCase();
  assert.notEqual(item.words, item.row.state_words);
  const { screen, cx } = await readScreen(doc);
  for (const width of WIDTHS) {
    const all = texts(screen, cx, width);
    assert.ok(!all.includes(size), `width ${width}: the size words stand only in the detail`);
    assert.ok(!all.includes(item.words), `width ${width}: the Issue's words, said by its tag, are not drawn again`);
  }
});

test("unsaid keeps the pieces the row does not say, in order, joined with ' · '", () => {
  const row = { title: "T", detail: "loom#5 · size M", stateWords: "In review" };
  assert.equal(unsaid(row, ["loom#5", "T", "size M", "in review", "kept a", null, undefined, "", 7, "kept b"]), "kept a · kept b");
  assert.equal(unsaid(row, ["loom#5", "T"]), null, "nothing left: no line");
  assert.equal(unsaid(row, ["not in the model: words", "unreadable: who_words", "kept"]), "kept", "diagnostics stay marks, not kept words");
  assert.equal(unsaid({ title: "T", detail: null, stateWords: null }, ["size M", "T"]), "size M");
  assert.equal(unsaid(row, ["loom"]), "loom", "a part of a detail piece is not a piece");
});

test("ROW_PIECES gives each part's pieces in today's order", () => {
  assert.deepEqual(ROW_PIECES.failures({ ref: "r", title: "t", words: "w", who_words: ["a", "b"] }), ["r", "t", "w", "a", "b"]);
  assert.deepEqual(ROW_PIECES.ready({ ref: "r", title: "t", size_words: "s", also_words: "x" }), ["r", "t", "s", "x"]);
  assert.deepEqual(ROW_PIECES.pull_requests({ ref: "r", title: "t", words: "w", state: "merged", merged_by: "m" }), ["r", "t", "w", "m"]);
  assert.deepEqual(ROW_PIECES.pull_requests({ ref: "r", title: "t", words: "w", state: "open", merged_by: "m" }), ["r", "t", "w"]);
  assert.deepEqual(ROW_PIECES.one_off({ ref: "r", title: "t", task_id: "k", words: "w" }), ["r", "t", "k", "w"]);
  assert.deepEqual(ROW_PIECES.answers({ heading: "h" }), ["h"]);
  assert.deepEqual(ROW_PIECES.range({ heading: "h", project: "p", status_words: "s", budget_words: "b" }), ["h", "s", "b"]);
  assert.deepEqual(ROW_PIECES.other_range({ heading: "h", project: "p", status_words: "s", budget_words: "b" }), ["h", "p", "s", "b"]);
  assert.deepEqual(ROW_PIECES.range_item({ ref: "r", title: "t", words: "w" }), ["r", "t", "w"]);
  assert.deepEqual(ROW_PIECES.secretary({ words: { secretary: "S", state: "st", where: "wh", with_secretary: null } }), ["S", "st", "wh", null]);
  assert.deepEqual(ROW_PIECES.failures(null), [], "a record that is not an object has no pieces");
});
