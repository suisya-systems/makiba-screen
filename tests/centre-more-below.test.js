// Issue #229: the centre pane's bar shows only while it is scrolled or
// hovered, so the centre says by other means that more lies below: a short
// marker under the centre's scroll area, drawn only while the centre holds
// more than fits and its end is not in view (the person's decision on #229).
// Whether the end is in view is read from the area's ScrollHandle
// (gpui-kit.d.ts, ScrollPosition: offset, content_size, viewport_size). The
// handle's values are the last layout's, and scrolling does not render the
// screen by itself, so a timer tick asks for a render when what is drawn no
// longer matches the handle. main.js's render() runs over a stand-in of
// herdr-app's modules (tests/pr-list-height-stand-in/); pixels and the
// scrolling itself are host checks. Runs under `node --test` with no herdr-app.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";
import { moreBelow, MORE_BELOW_ID, MORE_BELOW_WORDS } from "../makiba-screen/more-below.js";

register("./pr-list-height-stand-in/loader.mjs", import.meta.url);
const { TREE, setAnswer } = await import("./pr-list-height-stand-in/host.mjs");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");

// A ScrollHandle as herdr-app reports it after a layout.
function handle(offsetY, viewportH, contentH) {
  return {
    offset: () => ({ x: 0, y: offsetY }),
    viewport_size: () => ({ width: 600, height: viewportH }),
    content_size: () => ({ width: 600, height: contentH }),
    scroll_to_item() {},
    release: () => true,
  };
}

const MORE = handle(0, 400, 1200);
const MIDDLE = handle(300, 400, 1200);
const AT_END = handle(800, 400, 1200);
const NEAR_END = handle(799.5, 400, 1200);
const FITS = handle(0, 400, 400);
const BEFORE_LAYOUT = handle(0, 0, 0);

test("moreBelow: more than fits and the end not in view", () => {
  assert.equal(moreBelow(MORE), true);
  assert.equal(moreBelow(MIDDLE), true);
});

test("moreBelow: the end in view, as the d.ts defines it (within 1px)", () => {
  assert.equal(moreBelow(AT_END), false);
  assert.equal(moreBelow(NEAR_END), false);
});

test("moreBelow: everything fits, or no layout yet, or no readable handle", () => {
  assert.equal(moreBelow(FITS), false);
  assert.equal(moreBelow(BEFORE_LAYOUT), false);
  assert.equal(moreBelow(null), false);
  assert.equal(moreBelow(undefined), false);
  assert.equal(moreBelow({}), false);
  assert.equal(moreBelow({ offset: () => ({}), viewport_size: () => ({}), content_size: () => ({}) }), false);
});

const STDOUT = readFileSync(new URL("./fixtures/model-interface-2-answers-ranges.json", import.meta.url), "utf8");

function cxOf(counter = { notified: 0 }) {
  const spawned = [];
  const cx = {
    notify() {
      counter.notified += 1;
    },
    focus_handle: () => ({ is_focused: () => false, focus() {} }),
    timer: { every() {} },
    bind_keys() {},
    spawn(f) {
      spawned.push(f(cx));
    },
  };
  return { cx, spawned, counter };
}

async function screenAt(width) {
  setAnswer(STDOUT);
  globalThis.localStorage = { getItem: () => JSON.stringify({ program: "/abs/makiba", prefixText: "" }), setItem() {} };
  const { cx, spawned } = cxOf();
  const screen = new MakibaScreen();
  screen.init({}, cx);
  // The first spawn is the command loop, which never ends; the rest are reads.
  await Promise.all(spawned.slice(1));
  assert.equal(screen.state.phase, "ok", screen.state.message);
  screen.centre = { kind: "view", key: "pull_requests" };
  screen.screenWidth = width;
  return screen;
}

const record = (x) => (x && (typeof x === "function" || typeof x === "object") ? x[TREE] : undefined);

function nodes(root) {
  const out = [];
  const walk = (x, above) => {
    out.push({ x, rec: record(x), above });
    const rec = record(x);
    if (rec) for (const k of rec.kids) walk(k, [...above, rec]);
  };
  walk(root, []);
  return out;
}

const cues = (all) => all.filter((n) => n.rec && n.rec.id === MORE_BELOW_ID);
const words = (all) => all.filter((n) => n.x === MORE_BELOW_WORDS);

for (const [layout, width] of [
  ["three columns", 1440],
  ["two columns", 1100],
]) {
  test(`${layout}: the cue is drawn while the centre holds more below, outside the area that scrolls`, async () => {
    for (const h of [MORE, MIDDLE]) {
      const screen = await screenAt(width);
      screen.bodyScroll = h;
      const all = nodes(screen.render(cxOf().cx));
      const found = cues(all);
      assert.equal(found.length, 1, "one cue");
      assert.ok(!found[0].above.some((a) => a.id === "centre-scroll"), "not inside the area that scrolls");
      assert.equal(words(all).length, 1, "its words drawn once");
      assert.ok(words(all)[0].above.some((a) => a.id === MORE_BELOW_ID), "the words stand in the cue");
    }
  });

  test(`${layout}: no cue when the end is in view, all fits, or before the first layout`, async () => {
    for (const h of [AT_END, NEAR_END, FITS, BEFORE_LAYOUT]) {
      const screen = await screenAt(width);
      screen.bodyScroll = h;
      const all = nodes(screen.render(cxOf().cx));
      assert.equal(cues(all).length, 0);
      assert.equal(words(all).length, 0);
    }
  });

  test(`${layout}: the centre's bar hides at rest (mode "hover"); the cue follows the handle on the timer`, async () => {
    const screen = await screenAt(width);
    let h = MORE;
    screen.bodyScroll = { offset: () => h.offset(), viewport_size: () => h.viewport_size(), content_size: () => h.content_size(), scroll_to_item() {} };
    const all = nodes(screen.render(cxOf().cx));
    const area = all.find((n) => n.rec && n.rec.id === "centre-scroll");
    const bars = area.above.at(-1).kids.map(record).filter((r) => r && r.bar !== null && r.bar.id === "centre-scroll");
    assert.equal(bars.length, 1);
    assert.deepEqual(bars[0].calls.filter((c) => c[0] === "mode"), [["mode", "hover"]]);

    // Drawn with more below: a tick that finds the same asks for nothing.
    const { cx, counter } = cxOf();
    screen.followCentreEnd(cx);
    assert.equal(counter.notified, 0, "nothing changed");
    // The person scrolls to the end: the next tick asks for one render.
    h = AT_END;
    screen.followCentreEnd(cx);
    assert.equal(counter.notified, 1, "the end came into view");
    assert.equal(cues(nodes(screen.render(cx))).length, 0);
    screen.followCentreEnd(cx);
    assert.equal(counter.notified, 1, "drawn as it is");
    // Back up: one render again, with the cue.
    h = MIDDLE;
    screen.followCentreEnd(cx);
    assert.equal(counter.notified, 2, "more below again");
    assert.equal(cues(nodes(screen.render(cx))).length, 1);
  });
}

test("one column: the body keeps its bar always in view and draws no cue", async () => {
  const screen = await screenAt(900);
  screen.bodyScroll = MORE;
  const all = nodes(screen.render(cxOf().cx));
  assert.equal(cues(all).length, 0);
  const { cx, counter } = cxOf();
  screen.followCentreEnd(cx);
  assert.equal(counter.notified, 0, "the timer asks nothing in one column");
});
