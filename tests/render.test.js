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

// The rows fixtures, and the reference recording without the rows (drawn as today).
for (const name of ["./fixtures/model-interface-2-rows-en.json", "./fixtures/model-interface-2-rows-ja.json", "../reference/makiba/model-en.json"]) {
  for (const [look, theme] of Object.entries(THEMES)) {
    test(`${name}, ${look}: every render finishes and reads each part's rows a bounded number of times`, async () => {
      const { screen, cx } = await readScreen(fixture(name), theme);
      assert.equal(screen.state.phase, "ok", screen.state.message);
      const ready = JSON.parse(fixture(name)).model.ready.rows.length;
      assert.ok(ready > 50, "the fixture has many ready rows");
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
