// Issue #65 (widened, approved in pending 451 on the round 7 prototype):
// the screen in the reference's structure. Each state's colour is the
// screen's own, one set for the light appearance and one for the dark
// (look.js SCREEN_LIGHT, SCREEN_DARK), with one mark per state; each list
// entry may carry a three-layer `row` and each sidebar entry a `line`
// (fields proposed for makiba#1262), read by structure.js. An entry with
// no `row` is drawn as today; a `row` that cannot be read gives that entry
// in today's form plus a mark, never a dropped entry. Runs under
// `node --test` with no herdr-app.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import { STATE_LOOKS, SCREEN_LIGHT, SCREEN_DARK, screenTheme, groundColor, stateColor } from "../makiba-screen/look.js";
import {
  TAG_LOOKS,
  readRow,
  readLine,
  readHeading,
  readTiles,
  readUpdated,
  entryRows,
  headingCount,
} from "../makiba-screen/structure.js";
import { filterModel } from "../makiba-screen/project-filter.js";
import { scrub } from "../reference/makiba/scrub.js";

const here = dirname(fileURLToPath(import.meta.url));
const reference = () => JSON.parse(readFileSync(join(here, "..", "reference", "makiba", "model-en.json"), "utf8")).model;

// The approved colour of each state's mark, light and dark (round 7).
const APPROVED = {
  needs_you: { mark: "◆", light: "#4d7c0f", dark: "#bef264" },
  in_progress: { mark: "●", light: "#171717", dark: "#f5f5f5" },
  in_review: { mark: "○", light: "#171717", dark: "#f5f5f5" },
  failed: { mark: "✕", light: "#dc2626", dark: "#f87171" },
  unattended: { mark: "▲", light: "#dc2626", dark: "#f87171" },
  checks_failed: { mark: "✕", light: "#dc2626", dark: "#f87171" },
  checks_passed: { mark: "✓", light: "#171717", dark: "#f5f5f5" },
  merged: { mark: "■", light: "#171717", dark: "#f5f5f5" },
  ended: { mark: "○", light: "#8a8a8a", dark: "#8f8f8f" },
  not_started: { mark: "○", light: "#8a8a8a", dark: "#8f8f8f" },
  proposed: { mark: "◇", light: "#a3a3a3", dark: "#8a8a8a" },
  paused: { mark: "‖", light: "#a3a3a3", dark: "#8a8a8a" },
};

const LIGHT_THEME = { background: "#fafaf9", foreground: "#1c1917", accent: "#2563eb", working: "#a16207", card_only: "x" };
const DARK_THEME = { background: "#1e2230", foreground: "#e5e7eb", accent: "#60a5fa", working: "#ca8a04", card_only: "y" };

test("each state has its approved mark and its approved light and dark colour", () => {
  assert.deepEqual(Object.keys(STATE_LOOKS).sort(), Object.keys(APPROVED).sort());
  for (const [key, want] of Object.entries(APPROVED)) {
    assert.equal(STATE_LOOKS[key].mark, want.mark, key);
    assert.equal(stateColor(key, screenTheme(LIGHT_THEME)), want.light, `${key} light`);
    assert.equal(stateColor(key, screenTheme(DARK_THEME)), want.dark, `${key} dark`);
  }
});

test("the screen's own light and dark sets hold the approved values", () => {
  assert.deepEqual(SCREEN_LIGHT, {
    accent: "#4d7c0f",
    accent_ground: "#d4f36b",
    accent_foreground: "#0a0a0a",
    blocked: "#dc2626",
    working: "#171717",
    done: "#171717",
    idle: "#a3a3a3",
    muted: "#8a8a8a",
    detail: "#3a3a37",
    ground: "#dcdcda",
    background: "#ffffff",
    border: "#d0d0cd",
    hover: "#f0f0ee",
    selected: "#ebebe8",
    solid: "#171717",
    solid_foreground: "#fafafa",
  });
  assert.deepEqual(SCREEN_DARK, {
    accent: "#bef264",
    accent_ground: "#c5f04a",
    accent_foreground: "#0a0a0a",
    blocked: "#f87171",
    working: "#f5f5f5",
    done: "#f5f5f5",
    idle: "#8a8a8a",
    muted: "#8f8f8f",
    detail: "#d6d6d6",
    ground: "#0d0d0d",
    background: "#2a2a2a",
    border: "#454545",
    hover: "#363636",
    selected: "#3d3d3d",
    solid: "#f5f5f5",
    solid_foreground: "#0a0a0a",
  });
});

test("screenTheme lays the set chosen by the theme's own background over the theme", () => {
  const light = screenTheme(LIGHT_THEME);
  const dark = screenTheme(DARK_THEME);
  assert.equal(light.accent, SCREEN_LIGHT.accent);
  assert.equal(dark.accent, SCREEN_DARK.accent);
  assert.equal(light.foreground, LIGHT_THEME.foreground);
  assert.equal(dark.card_only, "y");
  assert.equal(groundColor(light), "#dcdcda");
  assert.equal(groundColor(dark), "#0d0d0d");
  // A background that is not #rrggbb is taken for light.
  assert.equal(screenTheme({ background: "white" }).ground, SCREEN_LIGHT.ground);
});

test("a state tag reads the same table: the same colour and mark; only needs you is filled", () => {
  assert.deepEqual(Object.keys(TAG_LOOKS).sort(), Object.keys(STATE_LOOKS).sort());
  for (const [key, look] of Object.entries(TAG_LOOKS)) {
    assert.equal(look.color, STATE_LOOKS[key].color, key);
    assert.equal(look.mark, STATE_LOOKS[key].mark, key);
    assert.equal(look.strong, key === "needs_you", key);
  }
});

const ROW = {
  title: "Title 1",
  detail: "loom#1 · Text 1",
  state: "checks_failed",
  state_words: "Checks failed",
  age_words: "6 min",
  bar: ["failed", null, "merged"],
};

test("readRow gives the three layers of a row, and null for an entry with no row", () => {
  assert.equal(readRow({ title: "x" }, "e"), null);
  assert.equal(readRow(null, "e"), null);
  assert.deepEqual(readRow({ row: ROW }, "e"), {
    ok: true,
    title: "Title 1",
    detail: "loom#1 · Text 1",
    state: "checks_failed",
    stateWords: "Checks failed",
    age: "6 min",
    bar: ["failed", null, "merged"],
  });
  assert.deepEqual(readRow({ row: { title: "T", detail: null, state: null, age_words: null, bar: null } }, "e"), {
    ok: true,
    title: "T",
    detail: null,
    state: null,
    stateWords: null,
    age: null,
    bar: null,
  });
});

test("a row with a field that cannot be read is a mark naming the field, not a row", () => {
  const cases = [
    [{ ...ROW, title: "" }, "e.row.title"],
    [{ ...ROW, title: undefined }, "e.row.title"],
    [{ ...ROW, state: "green" }, "e.row.state"],
    [{ ...ROW, state_words: null }, "e.row.state_words"],
    [{ ...ROW, detail: 3 }, "e.row.detail"],
    [{ ...ROW, age_words: 60 }, "e.row.age_words"],
    [{ ...ROW, bar: "failed" }, "e.row.bar"],
    [{ ...ROW, bar: ["failed", "green"] }, "e.row.bar"],
    [[], "e.row"],
    ["Title", "e.row"],
  ];
  for (const [row, field] of cases) {
    const got = readRow({ row }, "e");
    assert.equal(got.ok, false, JSON.stringify(row));
    assert.ok(got.mark.includes(field), `${got.mark} names ${field}`);
  }
});

test("readLine reads a left-column line, and marks one that cannot be read", () => {
  assert.equal(readLine({ slug: "loom" }, "p"), null);
  assert.deepEqual(readLine({ line: { name: "loom", count: 1, state: "needs_you", state_words: "Needs you" } }, "p"), {
    ok: true,
    name: "loom",
    count: 1,
    state: "needs_you",
    stateWords: "Needs you",
  });
  assert.deepEqual(readLine({ line: { name: "loom", count: null, state: null } }, "p"), {
    ok: true,
    name: "loom",
    count: null,
    state: null,
    stateWords: null,
  });
  for (const [line, field] of [
    [{ name: "", count: 1, state: null }, "p.line.name"],
    [{ name: "loom", count: -1, state: null }, "p.line.count"],
    [{ name: "loom", count: 1, state: "green", state_words: "x" }, "p.line.state"],
    [{ name: "loom", count: 1, state: "failed" }, "p.line.state_words"],
    ["loom", "p.line"],
  ]) {
    const got = readLine({ line }, "p");
    assert.equal(got.ok, false, JSON.stringify(line));
    assert.ok(got.mark.includes(field), `${got.mark} names ${field}`);
  }
});

test("a heading is the model's words; tiles keep every entry, an unreadable one marked", () => {
  const model = {
    headings: { ranges: { words: "Ranges" }, answers: { words: "" } },
    top: {
      tiles: [
        { key: "needs_you", count: 1, words: "Needs you" },
        { key: "merged", count: "7", words: "Merged today" },
        { key: null, count: 3, words: "Other" },
      ],
      updated_words: "updated 4 s ago",
    },
  };
  assert.equal(readHeading(model, "ranges"), "Ranges");
  assert.equal(readHeading(model, "answers"), null);
  assert.equal(readHeading(model, "ready"), null);
  assert.equal(readHeading({ headings: Object.create({ ready: { words: "x" } }) }, "ready"), null);
  const tiles = readTiles(model);
  assert.equal(tiles.length, 3);
  assert.deepEqual(tiles[0], { ok: true, key: "needs_you", count: 1, words: "Needs you" });
  assert.equal(tiles[1].ok, false);
  assert.ok(tiles[1].mark.includes("top.tiles[1].count"));
  assert.deepEqual(tiles[2], { ok: true, key: null, count: 3, words: "Other" });
  assert.equal(readTiles({ top: {} }), null);
  assert.equal(readUpdated(model), "updated 4 s ago");
  assert.equal(readUpdated({ top: {} }), null);
});

// The reference model with a row on every entry of every part and a line
// on every project and range (placeholder words only).
function withRows(model) {
  const row = (n) => ({ title: `Title ${n}`, detail: `Text ${n}`, state: "in_progress", state_words: "In progress", age_words: null, bar: null });
  let n = 0;
  for (const e of model.answers.entries) e.row = row(++n);
  for (const g of model.ranges) {
    g.row = row(++n);
    g.line = { name: `Text ${n}`, count: g.items.length, state: null, state_words: null };
    for (const i of g.items) i.row = row(++n);
  }
  for (const r of model.ready.rows) r.row = row(++n);
  for (const p of model.pull_requests) p.row = row(++n);
  for (const p of model.projects) p.line = { name: p.slug, count: 0, state: null, state_words: null };
  model.conv.row = row(++n);
  model.failures.rows = [{ project: "loom", row: row(++n) }, { project: "loom-3", row: row(++n) }];
  model.failures.shown = model.failures.rows.slice(0, 1);
  model.failures.more = 1;
  model.one_off = [{ project: "loom", row: row(++n) }, { project: "loom-3" }];
  return model;
}

test("entryRows reads every entry of a part in the model's order, keeping entries with no row", () => {
  const m = withRows(reference());
  for (const part of ["answers", "ranges", "ready", "pull_requests"]) {
    const rows = entryRows(m, part);
    assert.ok(rows.length > 0, part);
    assert.ok(rows.every((e) => e.row !== null && e.row.ok && e.mark === null), part);
  }
  assert.equal(entryRows(m, "failures").length, 1, "failures: the shown rows");
  const mixed = entryRows(m, "one_off");
  assert.equal(mixed.length, 2);
  assert.equal(mixed[0].row.title, m.one_off[0].row.title);
  assert.deepEqual(mixed[1], { row: null, mark: null });
  m.pull_requests[2].row = { ...m.pull_requests[2].row, state: "green" };
  const prs = entryRows(m, "pull_requests");
  assert.equal(prs.length, m.pull_requests.length);
  assert.equal(prs[2].row, null);
  assert.ok(prs[2].mark.includes("pull_requests[2].row.state"));
  assert.equal(entryRows({}, "pull_requests"), null);
  assert.equal(entryRows(m, "nothing"), null);
});

test("a heading's count is the number of entries the part draws, after the project filter", () => {
  const m = withRows(reference());
  assert.equal(headingCount(m, "answers"), m.answers.entries.length);
  assert.equal(headingCount(m, "ranges"), 8);
  assert.equal(headingCount(m, "ready"), m.ready.rows.length);
  assert.equal(headingCount(m, "pull_requests"), 29);
  assert.equal(headingCount(m, "one_off"), 2);
  assert.equal(headingCount(m, "failures"), 2, "shown plus more");
  const loom = filterModel(m, "loom").model;
  assert.equal(headingCount(loom, "ranges"), 2);
  assert.equal(headingCount(loom, "pull_requests"), 16);
  assert.equal(headingCount(loom, "one_off"), 1);
  assert.ok(headingCount(loom, "ready") <= headingCount(m, "ready"));
  assert.equal(headingCount({}, "ranges"), null);
});

test("scrub.js: a row's title, detail and a line's name are replaced; keys, bars and words are kept", () => {
  const out = scrub({
    model: {
      top: { tiles: [{ key: "needs_you", count: 1, words: "Needs you" }], updated_words: "updated 4 s ago" },
      headings: { ranges: { words: "Ranges" } },
      pull_requests: [{ row: { title: "Fix the harbor", detail: "harbor#3 · blocked", state: "checks_failed", state_words: "Checks failed", age_words: "6 min", bar: ["failed", null] } }],
      projects: [{ slug: "harbor", line: { name: "harbor", count: 1, state: "needs_you", state_words: "Needs you" } }],
    },
  });
  const m = out.model;
  assert.deepEqual(m.top, { tiles: [{ key: "needs_you", count: 1, words: "Needs you" }], updated_words: "updated 4 s ago" });
  assert.deepEqual(m.headings, { ranges: { words: "Ranges" } });
  const r = m.pull_requests[0].row;
  assert.equal(r.title, "Title 1");
  assert.match(r.detail, /^Text \d+$/);
  assert.equal(r.state, "checks_failed");
  assert.equal(r.state_words, "Checks failed");
  assert.equal(r.age_words, "6 min");
  assert.deepEqual(r.bar, ["failed", null]);
  assert.match(m.projects[0].line.name, /^Text \d+$/);
  assert.equal(m.projects[0].line.state, "needs_you");
});

test("main.js takes theme() through the screen's own colours", () => {
  const main = readFileSync(join(here, "..", "makiba-screen", "main.js"), "utf8");
  assert.ok(main.includes("screenTheme(hostTheme())"));
});
