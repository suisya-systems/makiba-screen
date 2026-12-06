// The selected range's card below its open-tasks line (Issue #106): the
// range's open tasks from ranges[].active, then the model's groups of the
// other Issues, each one folded control "<words> · <count>" that opens its
// Issues in place; no "N more" label; every count drawn is the model's.
//
// Over the recorded range 114 (tests/fixtures/model-range-approve-eaa95bb-
// {en,ja}.json): the ended range the person read, 2 open, 28 merged,
// 4 closed, 5 not started, 2 skipped. The recording is changed in memory
// only: range 114 is the selected range, as when the person reads its card,
// and each of its Issues gets a title of its own ("r114-<issue>", in its
// record and its row) so a test can tell which are drawn. main.js's render()
// runs under node through the render stand-in (tests/render-stand-in/), at
// one column (width null) and at 1440 px, and once more with every row
// removed (the card as drawn when the model sends no rows). Runs under
// `node --test` with no herdr-app.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

register("./render-stand-in/loader.mjs", import.meta.url);
const host = await import("./render-stand-in/host.mjs");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");

const RECORDED = {
  en: readFileSync(new URL("./fixtures/model-range-approve-eaa95bb-en.json", import.meta.url), "utf8"),
  ja: readFileSync(new URL("./fixtures/model-range-approve-eaa95bb-ja.json", import.meta.url), "utf8"),
};
const THEME = { background: "#fafaf9", foreground: "#1c1917", border: "#e7e5e4", muted: "#78716c" };
const ID = 114;

// The recording with range 114 selected and its Issues titled apart.
function doc(lang, { rows = true } = {}) {
  const d = JSON.parse(RECORDED[lang]);
  const m = d.model;
  for (const g of m.ranges) g.selected = g.id === ID;
  m.others = m.ranges.map((g) => g.id).filter((id) => id !== ID);
  const g = m.ranges.find((x) => x.id === ID);
  for (const e of [...g.items, ...g.active]) {
    e.title = `r114-${e.issue}`;
    if (e.row) e.row.title = e.title;
  }
  if (!rows) {
    for (const r of m.ranges) {
      delete r.row;
      delete r.line;
      for (const e of [...r.items, ...r.active]) delete e.row;
    }
  }
  return d;
}

async function readScreen(d) {
  host.setAnswer(JSON.stringify(d));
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

// The Issues of range 114 named in a stretch of drawn texts, by their titles.
const named = (list) => list.flatMap((x) => [...x.matchAll(/r114-(\d+)(?!\d)/g)].map((m) => Number(m[1])));

const CASES = [
  ...["en", "ja"].flatMap((lang) => [null, 1440].map((width) => ({ lang, width, rows: true }))),
  ...["en", "ja"].map((lang) => ({ lang, width: null, rows: false })),
];

for (const { lang, width, rows } of CASES) {
  const where = `${lang}, width ${width}${rows ? "" : ", no rows"}`;

  test(`range 114's card: open tasks under the open-tasks line, the groups folded with the model's counts (${where})`, async () => {
    const d = doc(lang, { rows });
    const g = d.model.ranges.find((x) => x.id === ID);
    const folded = g.groups.folded;
    assert.deepEqual(
      folded.map((x) => x.count),
      [28, 4, 5, 2],
      "the recording is the Issue's range: 28 merged, 4 closed, 5 not started, 2 skipped",
    );
    assert.equal(g.active.length, 2, "and 2 open tasks");
    const { screen, cx } = await readScreen(d);
    const all = texts(screen, cx, width);

    // The fold controls: one per group with Issues, in the model's order,
    // each with the model's words and count.
    const folds = screen.lineControls.filter((c) => c.id.startsWith(`fold:${ID}:`));
    assert.deepEqual(
      folds.map((c) => c.label),
      folded.map((x) => `${x.words} · ${x.count}`),
      `${where}: the groups are controls with the model's words and counts`,
    );
    assert.deepEqual(
      folds.map((c) => c.id),
      folded.map((x) => `fold:${ID}:${x.key}`),
    );
    for (const c of folds) assert.equal(all.filter((x) => x === c.label).length, 1, `${where}: "${c.label}" is drawn once, as its control`);

    // Under the open-tasks line, up to the first group: the open tasks, and
    // no other Issue of the range.
    const openAt = all.lastIndexOf(g.open_runs_words);
    assert.ok(openAt >= 0, `${where}: the open-tasks line "${g.open_runs_words}" is drawn`);
    const firstFold = all.indexOf(folds[0].label, openAt);
    assert.ok(firstFold > openAt, `${where}: the groups stand under the open-tasks line`);
    assert.deepEqual(
      [...new Set(named(all.slice(openAt, firstFold)))],
      g.active.map((e) => e.issue),
      `${where}: under the open-tasks line, the open tasks from ranges[].active`,
    );
    // Folded: no Issue of a group is drawn anywhere.
    const inGroups = folded.flatMap((x) => x.issues);
    assert.deepEqual(
      named(all).filter((n) => inGroups.includes(n)),
      [],
      `${where}: no merged, closed, not started or skipped Issue is drawn while folded`,
    );

    // No "N more" label, and no mark: the model's counts agree.
    assert.deepEqual(
      all.filter((x) => /^\d+ more$/.test(x)),
      [],
      `${where}: no "N more" label`,
    );
    assert.deepEqual(
      all.filter((x) => x.startsWith(`range ${ID} · `)),
      [],
      `${where}: no mark on the card`,
    );
  });

  test(`range 114's card: a group opens its Issues in place and folds them again (${where})`, async () => {
    const d = doc(lang, { rows });
    const g = d.model.ranges.find((x) => x.id === ID);
    const [merged, closed] = g.groups.folded;
    const { screen, cx } = await readScreen(d);
    texts(screen, cx, width);
    const id = `fold:${ID}:${merged.key}`;
    assert.ok(
      screen.lineControls.some((c) => c.id === id),
      `${where}: the merged group is a control`,
    );

    screen.pressControl(id, cx);
    let all = texts(screen, cx, width);
    const at = all.indexOf(`${merged.words} · ${merged.count}`);
    const next = all.indexOf(`${closed.words} · ${closed.count}`, at);
    assert.ok(at >= 0 && next > at, `${where}: both groups are still drawn`);
    const shown = named(all.slice(at, next));
    assert.deepEqual([...new Set(shown)], merged.issues, `${where}: the 28 merged Issues, in place under their group`);
    assert.equal(new Set(shown).size, 28);
    for (const n of merged.issues) assert.equal(named(all).filter((x) => x === n).length, shown.filter((x) => x === n).length, `${where}: r114-${n} only there`);
    const others = g.groups.folded.slice(1).flatMap((x) => x.issues);
    assert.deepEqual(
      named(all).filter((n) => others.includes(n)),
      [],
      `${where}: the other groups stay folded`,
    );

    screen.pressControl(id, cx);
    all = texts(screen, cx, width);
    assert.deepEqual(
      named(all).filter((n) => merged.issues.includes(n)),
      [],
      `${where}: pressed again, the group folds`,
    );
  });
}
