// Issue #134: the pull request list uses the height there is. Every row is
// drawn with no box of its own between it and the area that scrolls (the
// centre column, or the one column's body), and that area has a bar. The one
// column's bar stays in view; the centre's shows while it is scrolled or
// hovered (Issue #229), and tests/centre-more-below.test.js pins the cue
// that says there is more. main.js's render() runs
// over a stand-in of herdr-app's modules (tests/pr-list-height-stand-in/);
// pixels and the scrolling itself are host checks. Runs under `node --test`
// with no herdr-app.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";
import { readPullRequests } from "../makiba-screen/prs.js";

register("./pr-list-height-stand-in/loader.mjs", import.meta.url);
const { TREE, setAnswer } = await import("./pr-list-height-stand-in/host.mjs");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");

async function drawnAt(stdout, width) {
  setAnswer(stdout);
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
  assert.equal(screen.state.phase, "ok", screen.state.message);
  screen.centre = { kind: "view", key: "pull_requests" };
  screen.screenWidth = width;
  return screen.render(cx);
}

const record = (x) => (x && (typeof x === "function" || typeof x === "object") ? x[TREE] : undefined);

// Every element and string under `root`, each with its ancestors' records.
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

const called = (rec, name) => rec.calls.some((c) => c[0] === name);
// A height of its own, or a scroll of its own.
const BOX = /^(h|h_\w+|max_h|max_h_\w+|size|size_\w+|overflow_\w+)$/;

const FIXTURES = [
  ["12 rows of the model", "model-interface-2-rows-en.json", 12, (m) => m.pull_requests.map((p) => p.row.title)],
  ["53 pull requests without rows", "model-interface-2-answers-ranges.json", 53, (m) => readPullRequests(m).rows.map((r) => r.left)],
];

for (const [name, file, count, titlesOf] of FIXTURES) {
  for (const [layout, width, areaId, barMode] of [
    ["three columns", 1440, "centre-scroll", "hover"],
    ["two columns", 1100, "centre-scroll", "hover"],
    ["one column", 900, "body-scroll", "always"],
  ]) {
    const stdout = readFileSync(new URL(`./fixtures/${file}`, import.meta.url), "utf8");

    test(`${name}, ${layout}: every row is drawn, with no box between it and the area that scrolls`, async () => {
      const titles = titlesOf(JSON.parse(stdout).model);
      assert.equal(titles.length, count);
      const all = nodes(await drawnAt(stdout, width));
      for (const title of titles) {
        const places = all.filter((n) => n.x === title && n.above.some((a) => a.id === areaId));
        assert.ok(places.length >= titles.filter((x) => x === title).length, `drawn in ${areaId}: ${title}`);
        for (const { above } of places) {
          const between = above.slice(above.findIndex((a) => a.id === areaId) + 1);
          const boxed = between.flatMap((a) => a.calls.filter((c) => BOX.test(c[0])).map((c) => `${a.id ?? "-"}.${c.join(" ")}`));
          assert.deepEqual(boxed, [], title);
        }
      }
    });

    test(`${name}, ${layout}: the area scrolls and has a bar (mode ${barMode})`, async () => {
      const all = nodes(await drawnAt(stdout, width));
      const areas = all.filter((n) => n.rec && n.rec.id === areaId);
      assert.equal(areas.length, 1, areaId);
      const [area] = areas;
      assert.ok(called(area.rec, "overflow_y_scroll"), "scrolls in the plain form a Scrollbar can drive");
      assert.ok(!called(area.rec, "overflow_y_scrollbar"), "that form shares nothing with a Scrollbar");
      assert.ok(called(area.rec, "track_scroll"));
      const beside = area.above.at(-1);
      const bars = beside.kids.map(record).filter((r) => r && r.bar !== null && r.bar.id === areaId);
      assert.equal(bars.length, 1, "one bar of the area's id beside it");
      assert.equal(bars[0].bar.axis, "vertical");
      assert.deepEqual(bars[0].calls.filter((c) => c[0] === "mode"), [["mode", barMode]]);
    });
  }
}
