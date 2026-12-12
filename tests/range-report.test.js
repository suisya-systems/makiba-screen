// Issue #221: the selected range's card shows the range's report at its
// pause or end (ranges[].report, makiba#1970), after its Issues and before
// its footer: a muted heading by trigger with `at` as given, the reason when
// it is not null, then for each non-empty list (landed, unlanded, waiting) a
// muted sub-heading and its entries "#<issue> · <text>", "· PR #<pr>" when
// pr is a number, why and ask muted under their entries. Each "#<issue>" is
// #218's Issue control: it opens the Issue on GitHub when the project's
// repository is known, rebuilt from the model at the press. Null or absent:
// nothing, no heading. A part that cannot be read: a mark in the blocked
// colour in its place.
//
// Over the recording model-range-approve-eaa95bb-{en,ja}.json, with range
// 114 (ended) or range 117 (made paused) selected, drawn by main.js through
// the stand-in in the rows form and with every row removed, at one column
// (width null), two columns (1100) and three (1440). Runs under
// `node --test` with no herdr-app.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

register("./range-waiting-stand-in/loader.mjs", import.meta.url);
const host = await import("./range-waiting-stand-in/host.mjs");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");
const { screenTheme } = await import("../makiba-screen/look.js");
const { readReport } = await import("../makiba-screen/range-report.js");

const recorded = (lang) => JSON.parse(readFileSync(new URL(`./fixtures/model-range-approve-eaa95bb-${lang}.json`, import.meta.url), "utf8"));

// The report of makiba#1970's shape (the secretary's quote of its final
// head). Kept here, not under fixtures/: every JSON file there is a
// recording the reference test scrubs.
const sample = (trigger) => ({
  trigger,
  reason: "used_up",
  at: "2026-12-12T00:39:03.911Z",
  language: "en",
  landed: [
    { issue: 1957, pr: 1975, text: "A base-version test no longer fails on a slow runner." },
    { issue: 1962, pr: null, text: "The merge-state test no longer races the poller." },
  ],
  unlanded: [{ issue: 1598, text: "CI's cache step is measured and shortened.", why: "it was not started before the range stopped" }],
  waiting: [{ issue: 1945, text: "The door refuses an argument it does not know.", ask: "it waits for your answer" }],
});

const THEME = { foreground: "#000000", muted: "#666666", blocked: "#aa0000", border: "#cccccc", background: "#ffffff", hover: "#eeeeee" };
const DRAWN = screenTheme(THEME);
const PROGRAM = "/abs/stand-in-makiba";
const WORDS = {
  en: { ended: "Report at its end", paused: "Report at its pause", landed: "Landed", unlanded: "Not landed", waiting: "Waits on you" },
  ja: { ended: "終了時の報告", paused: "一時停止時の報告", landed: "取り込まれたもの", unlanded: "取り込まれなかったもの", waiting: "あなたを待っているもの" },
};
const URL_1957 = "https://github.com/example-org-2/loom-2/issues/1957";
const WIDTHS = [null, 1100, 1440];
// Range 114 ended as recorded; range 117 is made paused, and keeps its
// "Ask to change it" footer.
const RANGES = [
  { id: 114, trigger: "ended", status: "ended" },
  { id: 117, trigger: "paused", status: "paused" },
];

const rangeOf = (d, id) => d.model.ranges.find((g) => g.id === id);

// The recording with range `id` selected (as tests/range-card.test.js does),
// its status set, its report set when `report` is given (undefined: absent),
// and every row removed when `rows` is false.
function doc(lang, { id, status }, report, rows) {
  const d = recorded(lang);
  const m = d.model;
  for (const g of m.ranges) g.selected = g.id === id;
  m.others = m.ranges.map((g) => g.id).filter((x) => x !== id);
  const g = rangeOf(d, id);
  g.status = status;
  if (report !== undefined) g.report = report;
  if (!rows) {
    for (const r of m.ranges) {
      delete r.row;
      delete r.line;
      for (const e of [...r.items, ...r.active]) delete e.row;
    }
  }
  return d;
}

async function open(d, width) {
  host.setModels(JSON.stringify(d));
  host.setTheme(THEME);
  host.calls.length = 0;
  host.inputs.length = 0;
  host.keyboard.holder = null;
  globalThis.localStorage = { getItem: () => JSON.stringify({ program: PROGRAM, prefixText: "" }), setItem() {} };
  const spawned = [];
  const opened = [];
  const cx = {
    notify() {},
    focus_handle: () => host.focusHandle(),
    timer: { every() {} },
    bind_keys() {},
    stop_propagation() {},
    open_url(url) {
      opened.push(url);
    },
    spawn(f) {
      spawned.push(f(cx));
    },
  };
  host.setCx(cx);
  const screen = new MakibaScreen();
  screen.init({}, cx);
  let done = 1;
  const settle = async () => {
    while (done < spawned.length) {
      const now = spawned.length;
      await Promise.all(spawned.slice(done, now));
      done = now;
    }
  };
  await settle();
  assert.equal(screen.state.phase, "ok", screen.state.message);
  screen.screenWidth = width;
  const render = () => {
    host.drawn.byId.clear();
    host.drawn.keyDown.length = 0;
    host.drawn.actions.clear();
    return screen.render(cx);
  };
  return { screen, cx, settle, render, opened };
}

// Every placed text in drawn order, with its colour and the ids above it.
function texts(root) {
  const out = [];
  const walk = (x, color, ids) => {
    if (typeof x === "string") out.push({ text: x, color, ids });
    else if (x && (typeof x === "function" || typeof x === "object") && x[host.TREE]) {
      const own = x[host.TREE];
      for (const k of own.kids) walk(k, own.color ?? color, own.id === null ? ids : [...ids, own.id]);
    }
  };
  walk(root, null, []);
  return out;
}

// Where `line` is read: one text, or two in a row (the Issue's control, then the rest).
function readsAt(list, line) {
  const out = [];
  for (let i = 0; i < list.length; i++) {
    if (list[i].text === line) out.push({ at: i, end: i });
    else if (i + 1 < list.length && list[i].text + list[i + 1].text === line) out.push({ at: i, end: i + 1 });
  }
  return out;
}

function readOnce(list, line, what) {
  const at = readsAt(list, line);
  assert.equal(at.length, 1, `${what}: "${line}" is read once`);
  return at[0];
}

const verbs = () => host.calls.filter((c) => !(c.args[0] === "screen" && c.args[1] === "model"));
const reportIds = (list) => list.flatMap((x) => x.ids).filter((id) => id.startsWith("control-issue-open:"));

for (const lang of ["en", "ja"]) {
  const W = WORDS[lang];
  for (const range of RANGES) {
    const ID = range.id;
    for (const rows of [true, false]) {
      for (const width of WIDTHS) {
        const where = `${lang}, range ${ID} ${range.status}, ${rows ? "rows" : "no rows"}, width ${width}`;

        test(`${where}: the report stands after the card's Issues and before its footer, in order`, async () => {
          const d = doc(lang, range, sample(range.trigger), rows);
          const g = rangeOf(d, ID);
          const { render } = await open(d, width);
          const all = texts(render());
          const r = g.report;
          const heading = readOnce(all, `${W[range.trigger]} · ${r.at}`, where);
          const order = [
            [heading, DRAWN.muted],
            [readOnce(all, r.reason, where), DRAWN.foreground],
            [readOnce(all, W.landed, where), DRAWN.muted],
            [readOnce(all, `#1957 · ${r.landed[0].text} · PR #1975`, where), DRAWN.foreground],
            [readOnce(all, `#1962 · ${r.landed[1].text}`, where), DRAWN.foreground],
            [readOnce(all, W.unlanded, where), DRAWN.muted],
            [readOnce(all, `#1598 · ${r.unlanded[0].text}`, where), DRAWN.foreground],
            [readOnce(all, r.unlanded[0].why, where), DRAWN.muted],
            [readOnce(all, W.waiting, where), DRAWN.muted],
            [readOnce(all, `#1945 · ${r.waiting[0].text}`, where), DRAWN.foreground],
            [readOnce(all, r.waiting[0].ask, where), DRAWN.muted],
          ];
          for (let k = 1; k < order.length; k++) assert.ok(order[k][0].at > order[k - 1][0].end, `${where}: line ${k} follows line ${k - 1}`);
          order.forEach(([p, colour], k) => assert.equal(all[p.end].color, colour, `${where}: line ${k}'s colour`));
          // After the card's Issues: its open tasks and its groups' controls
          // all stand above the heading.
          const issues = all
            .map((x, i) => ({ x, i }))
            .filter(({ x }) => x.ids.some((id) => id.startsWith(`control-fold:${ID}:`)) || g.active.some((e) => typeof e.title === "string" && x.text.includes(e.title)))
            .map(({ i }) => i);
          assert.ok(issues.length > 0, `${where}: the card's Issues are drawn`);
          assert.ok(Math.max(...issues) < heading.at, `${where}: the report stands under the card's Issues`);
          // Before its footer: the range's "Ask to change it", when it has one.
          if (g.change !== null && typeof g.change === "object") {
            const change = all.findIndex((x) => x.ids.includes(`control-change:${ID}`));
            assert.ok(change > order[order.length - 1][0].end, `${where}: the footer stands under the report`);
          }
        });

        test(`${where}: no report, or a null one, draws nothing`, async () => {
          const { render: plain } = await open(doc(lang, range, undefined, rows), width);
          const before = texts(plain()).map((x) => x.text);
          const { render } = await open(doc(lang, range, null, rows), width);
          const now = texts(render()).map((x) => x.text);
          assert.ok(!now.includes(W.ended) && !now.some((x) => x.startsWith(`${W[range.trigger]} · `)), `${where}: no heading`);
          assert.deepEqual(now, before, `${where}: the screen reads as before`);
        });
      }
    }
  }

  test(`${lang}: an empty list draws no sub-heading; a null reason no line`, async () => {
    const report = { ...sample("ended"), reason: null, unlanded: [], waiting: [] };
    for (const rows of [true, false]) {
      const { render } = await open(doc(lang, RANGES[0], report, rows), null);
      const all = texts(render()).map((x) => x.text);
      assert.ok(all.includes(W.landed), "the non-empty list keeps its sub-heading");
      assert.ok(!all.includes(W.unlanded) && !all.includes(W.waiting), "no sub-heading for an empty list");
      assert.ok(!all.includes("used_up"), "no reason line");
    }
  });

  test(`${lang}: a part that cannot be read is a mark in its place, the rest stays`, async () => {
    const at = "ranges[id 114].report";
    const good = sample("ended");
    const cases = [
      ["a string", "a report", [`not readable: ${at}`]],
      ["trigger", { ...good, trigger: "stopped" }, [`not readable: ${at}.trigger`]],
      ["at absent", (() => { const r = { ...good }; delete r.at; return r; })(), [`not in the model: ${at}.at`]],
      ["reason", { ...good, reason: 5 }, [`not readable: ${at}.reason`]],
      ["landed", { ...good, landed: "x" }, [`not readable: ${at}.landed`]],
      ["an entry", { ...good, landed: [{ ...good.landed[0], text: 5 }, good.landed[1]] }, [`not readable: ${at}.landed[0]`]],
      ["pr", { ...good, landed: [{ ...good.landed[0], pr: "1975" }, good.landed[1]] }, [`not readable: ${at}.landed[0].pr`]],
      ["why absent", { ...good, unlanded: [{ issue: 1598, text: good.unlanded[0].text }] }, [`not in the model: ${at}.unlanded[0].why`]],
      ["ask null", { ...good, waiting: [{ ...good.waiting[0], ask: null }] }, [`not readable: ${at}.waiting[0].ask`]],
    ];
    for (const rows of [true, false]) {
      for (const [what, report, marks] of cases) {
        const { render } = await open(doc(lang, RANGES[0], report, rows), null);
        const all = texts(render());
        for (const m of marks) {
          const p = readOnce(all, m, what);
          assert.equal(all[p.at].color, DRAWN.blocked, `${what}: in the blocked colour`);
        }
        if (what !== "a string" && what !== "landed") {
          // The rest of the report stays: the second landed entry is still read.
          readOnce(all, `#1962 · ${good.landed[1].text}`, `${what}: the rest`);
        }
      }
    }
    // Each mark in its place: pr's under its entry, before the next entry.
    const { render } = await open(doc(lang, RANGES[0], { ...good, landed: [{ ...good.landed[0], pr: "1975" }, good.landed[1]] }, true), null);
    const all = texts(render());
    const entry = readOnce(all, `#1957 · ${good.landed[0].text}`, "the entry without its pr");
    const mark = readOnce(all, `not readable: ${at}.landed[0].pr`, "pr's mark");
    const next = readOnce(all, `#1962 · ${good.landed[1].text}`, "the next entry");
    assert.ok(entry.end < mark.at && mark.at < next.at, "pr's mark stands under its entry");
  });

  test(`${lang}: an Issue's number opens the Issue on GitHub, and only while the report lists it`, async () => {
    for (const width of WIDTHS) {
      const { screen, cx, settle, render, opened } = await open(doc(lang, RANGES[0], sample("ended"), true), width);
      render();
      const press = host.drawn.byId.get("control-issue-open:114:1957");
      assert.equal(typeof press, "function", `width ${width}: #1957 is a control`);
      for (const n of [1962, 1598, 1945]) assert.equal(typeof host.drawn.byId.get(`control-issue-open:114:${n}`), "function", `#${n} is a control`);
      press({}, cx);
      assert.deepEqual(opened, [URL_1957], "the Issue's page is opened once");
      assert.deepEqual(verbs(), [], "nothing is sent to makiba");
      // A read whose report no longer lists 1957: the kept control opens nothing.
      const gone = sample("ended");
      gone.landed = [gone.landed[1]];
      host.setModels(JSON.stringify(doc(lang, RANGES[0], gone, true)));
      screen.refresh(cx);
      await settle();
      render();
      press({}, cx);
      // A read with no report at all.
      host.setModels(JSON.stringify(doc(lang, RANGES[0], null, true)));
      screen.refresh(cx);
      await settle();
      render();
      press({}, cx);
      assert.deepEqual(opened, [URL_1957], "nothing more is opened");
      assert.deepEqual(verbs(), [], "nothing is sent to makiba");
    }
  });

  test(`${lang}: with no repository known, the numbers are plain text`, async () => {
    const d = doc(lang, RANGES[0], sample("ended"), true);
    d.model.projects.find((p) => p.slug === rangeOf(d, 114).project).repo = null;
    const { render } = await open(d, null);
    const all = texts(render());
    readOnce(all, `#1962 · ${sample("ended").landed[1].text}`, "the line");
    assert.deepEqual(reportIds(all), [], "no Issue control");
  });

  test(`${lang}: every control drawn has an id of its own, an Issue listed twice included`, async () => {
    const r = sample("ended");
    r.waiting = [...r.waiting, { issue: 1957, text: "Listed again.", ask: "again" }];
    for (const width of WIDTHS) {
      const { screen, render } = await open(doc(lang, RANGES[0], r, true), width);
      const all = texts(render());
      const ids = screen.lineControls.map((c) => c.id);
      assert.deepEqual(ids, [...new Set(ids)], `width ${width}: no id twice`);
      assert.equal(ids.filter((id) => id === "issue-open:114:1957").length, 1, "#1957 is one control");
      readOnce(all, "#1957 · Listed again.", "the second line of #1957");
    }
  });
}

test("only the report's own keys are read", () => {
  const g = { id: 114, status: "ended", report: Object.create(sample("ended")) };
  assert.deepEqual(
    readReport(g, "en", null).map((l) => l.text),
    [`not in the model: ranges[id 114].report.trigger`, `not in the model: ranges[id 114].report.at`, `not in the model: ranges[id 114].report.reason`, `not in the model: ranges[id 114].report.landed`, `not in the model: ranges[id 114].report.unlanded`, `not in the model: ranges[id 114].report.waiting`],
  );
  const entry = Object.create({ text: "inherited" });
  Object.assign(entry, { issue: 1957, pr: null });
  const r = { ...sample("ended"), reason: null, landed: [entry], unlanded: [], waiting: [] };
  assert.deepEqual(
    readReport({ id: 114, status: "ended", report: r }, "en", null).map((l) => l.text),
    [`${WORDS.en.ended} · ${r.at}`, WORDS.en.landed, `not readable: ranges[id 114].report.landed[0]`],
  );
  // A trigger that names a prototype member is not a heading.
  assert.equal(readReport({ id: 114, status: "ended", report: { ...r, trigger: "constructor" } }, "en", null)[0].text, `not readable: ranges[id 114].report.trigger`);
});
