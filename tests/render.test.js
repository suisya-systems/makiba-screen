// main.js's render() run under node over the rows fixtures (Issue #65): a
// stand-in of herdr-app's modules (tests/render-stand-in/) lets the real
// screen read a fixture through its refresher and draw it at the opening
// width (no width yet: one column), in three columns and in one, in a light
// and a dark theme. Each render must finish without an exception, and its
// work must stay linear in the model: herdr-app interrupts a re-render that
// runs too long ("This view could not be re-rendered … interrupted"), which
// a render reading the ready rows once per ready row did (PR #88 at 8cb8eba:
// 9245 row reads for 96 ready rows). Runs under `node --test` with no herdr-app.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

register("./render-stand-in/loader.mjs", import.meta.url);
const host = await import("./render-stand-in/host.mjs");
const { reads } = await import("./render-stand-in/structure-count.mjs");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");

const fixture = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const THEMES = {
  light: { background: "#fafaf9", foreground: "#1c1917", border: "#e7e5e4", muted: "#78716c" },
  dark: { background: "#1e2230", foreground: "#e5e7eb", border: "#374151", muted: "#9ca3af" },
};

// A screen whose first read of `answer` has arrived (as after Refresh).
async function readScreen(answer, theme) {
  host.setAnswer(answer);
  host.setTheme(theme);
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
  // The first spawn is the command loop, which never ends; the rest are reads.
  await Promise.all(spawned.slice(1));
  return { screen, cx };
}

// The reference recording with every row and line object removed (Issue #117:
// the recording now carries them).
function withoutRows(text) {
  return JSON.stringify(JSON.parse(text, (k, v) => ((k === "row" || k === "line") && v !== null && typeof v === "object" ? undefined : v)));
}

// The rows fixtures, and the reference recording without the rows (drawn as today).
for (const name of ["./fixtures/model-interface-2-rows-en.json", "./fixtures/model-interface-2-rows-ja.json", "../reference/makiba/model-en.json"]) {
  for (const [look, theme] of Object.entries(THEMES)) {
    test(`${name}, ${look}: every render finishes and reads each part's rows a bounded number of times`, async () => {
      const text = name.startsWith("../reference/") ? withoutRows(fixture(name)) : fixture(name);
      const { screen, cx } = await readScreen(text, theme);
      assert.equal(screen.state.phase, "ok", screen.state.message);
      const ready = JSON.parse(fixture(name)).model.ready.rows.length;
      assert.ok(ready > (name.startsWith("../reference/") ? 5 : 50), "the fixture has many ready rows");
      for (const width of [null, 1440, 900]) {
        screen.screenWidth = width;
        reads.entryRows = 0;
        reads.itemRows = 0;
        assert.doesNotThrow(() => screen.render(cx), `width ${width}`);
        // Each part's rows are read at most once per render: never once per
        // row (the parts are answers, failures, ranges, ready, one-off, pull
        // requests).
        assert.ok(reads.entryRows <= 6, `width ${width}: ${reads.entryRows} reads of a part's rows`);
        assert.ok(reads.itemRows <= 10, `width ${width}: ${reads.itemRows} reads of a range's Issues`);
      }
    });
  }
}

// A range's total of tasks (Issues #73, #83) stays drawn when the range is
// drawn from the model's row, whose detail carries the budget but not the
// total: on the selected range and on each other range, at every width.
test("a range's total_words is drawn beside a range row drawn from the model", async () => {
  const doc = JSON.parse(fixture("./fixtures/model-interface-2-rows-en.json"));
  const ranges = doc.model.ranges;
  assert.ok(ranges.length > 1 && ranges.every((g) => g.row && typeof g.row.detail === "string"));
  ranges.forEach((g) => {
    g.total_words = `total ${g.id}: 12 tasks`;
  });
  const shown = [...new Set([...ranges.filter((g) => g.selected === true).map((g) => g.id), ...doc.model.others])];
  assert.ok(shown.length > 1, "a selected range and other ranges are drawn");
  const { screen, cx } = await readScreen(JSON.stringify(doc), THEMES.light);
  assert.equal(screen.state.phase, "ok", screen.state.message);
  for (const width of [null, 1440, 900]) {
    screen.screenWidth = width;
    host.counts.texts.length = 0;
    screen.render(cx);
    for (const id of shown) assert.ok(host.counts.texts.includes(`total ${id}: 12 tasks`), `width ${width}: range ${id}'s total`);
  }
});

// In one column (below 1024 px, and before the width is known) each part
// stands on the ground as a card of its own, as in columns (Issue #65,
// round 3; docs/host-checks/rows-colours.md check 1), not all in one card:
// the settings, the failures, the ranges, ready, one-off, pull requests,
// views and projects each one card (main.js card(), drawn with shadow_sm),
// and the secretary's line in one card with the send and panel lines (the
// centre's foot in columns), beside the answers' own cards and the top's
// tiles; none wrapped twice.
test("in one column each part is a card of its own", async () => {
  const doc = JSON.parse(fixture("./fixtures/model-interface-2-rows-en.json"));
  const answers = doc.model.answers.entries.length;
  const tiles = doc.model.top.tiles.length;
  const { screen, cx } = await readScreen(JSON.stringify(doc), THEMES.light);
  for (const width of [null, 900]) {
    screen.screenWidth = width;
    host.counts.calls = {};
    screen.render(cx);
    const cards = host.counts.calls.shadow_sm ?? 0;
    assert.equal(cards, tiles + answers + 9, `width ${width}: cards for ${tiles} tiles, ${answers} answers, 8 parts and the foot`);
  }
});

// The failures drawn from the model's rows keep the part's own card, as
// today's drawer gives it a box (failures-view.js), in columns too, where
// columnBox leaves the failures unwrapped.
test("the failures drawn from rows stand in a card of their own", async () => {
  const doc = JSON.parse(fixture("./fixtures/model-interface-2-rows-en.json"));
  const { screen } = await readScreen(JSON.stringify(doc), THEMES.light);
  host.counts.calls = {};
  const got = screen.structuredPart("failures");
  assert.ok(got !== null && got.el, "the failures are drawn from rows");
  assert.equal(host.counts.calls.shadow_sm ?? 0, 1, "one card around the part, none per row");
});
