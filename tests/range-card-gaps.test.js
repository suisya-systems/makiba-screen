// The range card never hides an Issue it can read (Issue #106, diff review
// round 1): when a group cannot be read, or the model sends no groups, the
// Issues in no readable group are drawn one line each under the groups,
// with a mark naming them. Over the recorded range 114
// (tests/fixtures/model-range-approve-eaa95bb-en.json), changed in memory.
// Runs under `node --test` with no herdr-app.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

import { readRangeCard } from "../makiba-screen/range-card.js";

register("./render-stand-in/loader.mjs", import.meta.url);
const host = await import("./render-stand-in/host.mjs");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");

const RECORDED = readFileSync(new URL("./fixtures/model-range-approve-eaa95bb-en.json", import.meta.url), "utf8");
const ID = 114;

function doc(change) {
  const d = JSON.parse(RECORDED);
  const m = d.model;
  for (const g of m.ranges) g.selected = g.id === ID;
  m.others = m.ranges.map((g) => g.id).filter((id) => id !== ID);
  const g = m.ranges.find((x) => x.id === ID);
  for (const e of [...g.items, ...g.active]) {
    e.title = `r114-${e.issue}`;
    if (e.row) e.row.title = e.title;
  }
  change(g);
  return d;
}

const range = (d) => d.model.ranges.find((x) => x.id === ID);

test("the recorded range reads with nothing loose and no mark", () => {
  const card = readRangeCard(range(doc(() => {})));
  assert.deepEqual(card.loose, []);
  assert.deepEqual(card.marks, []);
  assert.equal(card.groups.length, 4);
});

test("an unreadable group: its Issues are drawn loose, each readable, with marks", () => {
  const d = doc((g) => (g.groups.folded[0].words = null));
  const g = range(d);
  const merged = g.groups.folded[0].issues;
  const card = readRangeCard(g);
  assert.deepEqual(
    card.groups.map((x) => x.key),
    ["place.closed", "place.not_started", "place.skipped"],
  );
  assert.deepEqual(
    card.loose.map((it) => it.issue),
    merged,
  );
  assert.ok(card.loose.every((it) => it.unreadable === false && it.title === `r114-${it.issue}`));
  assert.ok(card.marks.includes(`range ${ID} · groups.folded[0] unreadable: words`));
  assert.ok(card.marks.some((x) => x.startsWith(`range ${ID} · in no group: `)));
});

test("no groups in the model: every Issue that is not an open task is drawn loose", () => {
  const d = doc((g) => delete g.groups);
  const g = range(d);
  const card = readRangeCard(g);
  assert.deepEqual(card.groups, []);
  const open = g.active.map((e) => e.issue);
  assert.deepEqual(
    card.loose.map((it) => it.issue),
    g.items.map((e) => e.issue).filter((n) => !open.includes(n)),
  );
  assert.ok(card.marks.includes(`range ${ID} · not in the model: groups`));
});

// Diff review round 2: an open task's own entry in items is read too.
const breakActiveCopy = (g) => {
  const k = g.items.findIndex((e) => e.issue === g.active[0].issue);
  g.items[k].words = null;
};

test("an open task whose entry in items is unreadable keeps that entry's mark", () => {
  const g = range(doc(breakActiveCopy));
  const card = readRangeCard(g);
  assert.deepEqual(
    card.active.map((it) => it.issue),
    g.active.map((e) => e.issue),
  );
  assert.deepEqual(card.marks, [`range ${ID} · items: loom-2#${g.active[0].issue} · unreadable: no words`]);
});

test("an Issue listed twice in items: its second entry is drawn loose", () => {
  const g = range(
    doc((x) => {
      const copy = { ...x.items[0], title: "r114-copy" };
      x.items.push(copy);
    }),
  );
  const card = readRangeCard(g);
  assert.deepEqual(
    card.loose.map((it) => [it.title, it.itemIndex]),
    [["r114-copy", g.items.length - 1]],
  );
});

async function screenOf(d) {
  host.setAnswer(JSON.stringify(d));
  host.setTheme({ background: "#fafaf9", foreground: "#1c1917", border: "#e7e5e4", muted: "#78716c" });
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
  const at = (width) => {
    screen.screenWidth = width;
    host.counts.texts.length = 0;
    screen.render(cx);
    return [...host.counts.texts];
  };
  return at;
}

test("the screen draws the loose Issues of an unreadable group, at one column and at 1440", async () => {
  const d = doc((g) => (g.groups.folded[0].words = null));
  const merged = range(d).groups.folded[0].issues;
  const at = await screenOf(d);
  for (const width of [null, 1440]) {
    const all = at(width);
    for (const n of merged) assert.ok(all.some((x) => new RegExp(`r114-${n}(?!\\d)`).test(x)), `width ${width}: r114-${n} is drawn`);
    assert.ok(all.includes(`range ${ID} · groups.folded[0] unreadable: words`), `width ${width}: the mark is drawn`);
  }
});

test("the screen draws the mark of an open task's unreadable entry in items, at one column and at 1440", async () => {
  const d = doc(breakActiveCopy);
  const g = range(d);
  const at = await screenOf(d);
  for (const width of [null, 1440]) {
    const all = at(width);
    assert.ok(all.includes(`range ${ID} · items: loom-2#${g.active[0].issue} · unreadable: no words`), `width ${width}: the mark is drawn`);
  }
});
