// Issue #264: a not-ready Issue names what holds it. At interface 3 each row
// of ready.not_ready carries blocked_by: [{repo, issue, open, alone}] (null
// when the scan did not read the row's blockers, makiba#2386). Under each
// entry's reason the open list draws one line per element, in the model's
// order, uncut, in the screen's own words in English or Japanese
// (modelLanguage); null and [] each draw one line; what cannot be read is
// marked in red. At interface 2 the list is drawn as before, byte for byte.
// Drawn by main.js through the waiting ranges' stand-in of herdr-app (used
// as it is), at one column and at 1440 px, over fixtures cut from the
// interface-3 recordings in reference/makiba/ (makiba build fc6c8ff).
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

register("./range-waiting-stand-in/loader.mjs", import.meta.url);
const host = await import("./range-waiting-stand-in/host.mjs");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");
const { readIssueList } = await import("../makiba-screen/issue-lists.js");
const { screenTheme } = await import("../makiba-screen/look.js");

const THEME = { foreground: "#000000", muted: "#666666", blocked: "#aa0000", border: "#cccccc", background: "#ffffff", hover: "#eeeeee" };
const WIDTHS = [null, 1440];
const RED = screenTheme(THEME).blocked;
const GREY = screenTheme(THEME).muted;
const recorded = (lang) => JSON.parse(readFileSync(new URL(`./fixtures/model-blocked-by-fc6c8ff-${lang}.json`, import.meta.url), "utf8"));

// The words of the Issue, spelled here on their own.
const WORDS = {
  en: {
    waits: (b) => `Waits for ${b.repo}#${b.issue} · ${b.open ? "open" : "closed"}${b.alone ? " · only this holds it" : ""}`,
    notRead: "Blocking Issues: not read",
    none: "Blocking Issues: none",
  },
  ja: {
    waits: (b) => `${b.repo}#${b.issue} 待ち · ${b.open ? "未完了" : "完了"}${b.alone ? " · 止めているのはこれだけ" : ""}`,
    notRead: "待ち先の Issue: 未読",
    none: "待ち先の Issue: なし",
  },
};

async function open(d, width) {
  host.setModels(JSON.stringify(d));
  host.setTheme(THEME);
  host.calls.length = 0;
  host.inputs.length = 0;
  host.keyboard.holder = null;
  globalThis.localStorage = { getItem: () => JSON.stringify({ program: "/abs/stand-in-makiba", prefixText: "" }), setItem() {} };
  const spawned = [];
  const cx = {
    notify() {},
    focus_handle: () => host.focusHandle(),
    timer: { every() {} },
    bind_keys() {},
    stop_propagation() {},
    open_url() {},
    spawn(f) {
      spawned.push(f(cx));
    },
  };
  host.setCx(cx);
  const screen = new MakibaScreen();
  screen.init({}, cx);
  let done = 1;
  while (done < spawned.length) {
    const now = spawned.length;
    await Promise.all(spawned.slice(done, now));
    done = now;
  }
  screen.screenWidth = width;
  host.focusHandle().focus();
  const render = () => {
    host.drawn.byId.clear();
    host.drawn.keyDown.length = 0;
    host.drawn.actions.clear();
    return screen.render(cx);
  };
  const press = (words) => {
    const b = controlAt(the(render(), words));
    assert.notEqual(b, null, `"${words}" is a button`);
    host.drawn.byId.get(b.id)({}, cx);
  };
  return { screen, render, press };
}

// Every placed text in drawn order, with its ancestors, outermost first.
function texts(root) {
  const out = [];
  const walk = (x, up) => {
    if (typeof x === "string") out.push({ text: x, up });
    else if (x && (typeof x === "function" || typeof x === "object") && x[host.TREE]) for (const k of x[host.TREE].kids) walk(k, [...up, x[host.TREE]]);
  };
  walk(root, []);
  return out;
}

const colour = (n) => [...n.up].reverse().find((a) => a.color !== null)?.color ?? null;
const controlAt = (n) => [...n.up].reverse().find((a) => typeof a.id === "string" && a.id.startsWith("control-")) ?? null;

function the(root, text) {
  const found = texts(root).filter((n) => n.text === text);
  assert.equal(found.length, 1, `"${text}" is drawn once`);
  return found[0];
}

// The texts drawn from the not-ready line's button to the unchecked line's.
function listTexts(root, d) {
  const all = texts(root);
  const { not_ready_words: from, unchecked_words: to } = d.model.views.issues;
  const i = all.findIndex((n) => n.text === from);
  const j = all.findIndex((n) => n.text === to);
  assert.ok(i >= 0 && j > i, "both lines are drawn, not-ready first");
  return all.slice(i + 1, j);
}

// What the open not-ready list draws for each row: its line, its reason, then its blocker lines.
function wanted(rows, blockers) {
  return rows.flatMap((e, k) => [[`${e.ref} · ${e.title} · ${e.words}`, "line"], [e.reason, GREY], ...blockers(e, k)]);
}

function assertList(root, d, want) {
  const got = listTexts(root, d);
  assert.deepEqual(got.map((n) => n.text), want.map(([t]) => t), "the list, in the model's order");
  for (const [k, n] of got.entries()) {
    assert.equal(controlAt(n), null, `${n.text} is text, not a button`);
    if (want[k][1] !== "line") assert.equal(colour(n), want[k][1], `${n.text}: ${want[k][1] === RED ? "red" : "grey"}`);
  }
}

for (const lang of ["en", "ja"]) {
  const W = WORDS[lang];
  const lines = (e) => {
    if (e.blocked_by === null) return [[W.notRead, GREY]];
    if (e.blocked_by.length === 0) return [[W.none, GREY]];
    return e.blocked_by.map((b) => [W.waits(b), GREY]);
  };

  for (const width of WIDTHS) {
    test(`${lang}, width ${width}: each not-ready entry draws one line per blocker under its reason, uncut`, async () => {
      const d = recorded(lang);
      const rows = d.model.ready.not_ready;
      // The recordings hold every case: open and closed, alone or not, null and [].
      const all = rows.flatMap((e) => e.blocked_by ?? []);
      for (const [open, alone] of [[true, true], [true, false], [false, false]]) assert.ok(all.some((b) => b.open === open && b.alone === alone), `a blocker open ${open}, alone ${alone}`);
      assert.ok(rows.some((e) => e.blocked_by === null) && rows.some((e) => Array.isArray(e.blocked_by) && e.blocked_by.length === 0));
      assert.ok(rows.some((e) => Array.isArray(e.blocked_by) && e.blocked_by.length === 9), "a row held by nine");

      const w = await open(d, width);
      assert.deepEqual(listTexts(w.render(), d), [], "folded: nothing of the list");
      w.press(d.model.views.issues.not_ready_words);
      const root = w.render();
      assertList(root, d, wanted(rows, lines));
      // The words of the Issue, spelled out once.
      const named = listTexts(root, d).map((n) => n.text);
      const spelled = {
        en: ["Waits for example-org/loom-2#105 · open · only this holds it", "Waits for example-org/loom-2#86 · closed", "Waits for example-org/loom-2#90 · open"],
        ja: ["example-org/loom-2#105 待ち · 未完了 · 止めているのはこれだけ", "example-org/loom-2#86 待ち · 完了", "example-org/loom-2#90 待ち · 未完了"],
      }[lang];
      for (const s of [...spelled, W.notRead, W.none]) assert.ok(named.includes(s), s);
      assert.ok(listTexts(root, d).every((n) => colour(n) !== RED), "nothing of the list is marked");
      // The unchecked list draws no blocker line though its rows carry blocked_by: null.
      w.press(d.model.views.issues.unchecked_words);
      const after = texts(w.render()).map((n) => n.text);
      assert.equal(after.filter((t) => t === W.notRead).length, 1, "only the not-ready row with null draws the not-read line");
    });

    test(`${lang}, width ${width}: what cannot be read is marked in red and keeps the entry's line and reason`, async () => {
      const d = recorded(lang);
      const rows = d.model.ready.not_ready;
      rows[0].blocked_by = "loom-2#105";
      rows[1].blocked_by = { repo: "example-org/loom-2", issue: 86 };
      rows[2].blocked_by[0].open = "yes";
      rows[2].blocked_by[1] = 90;
      delete rows[3].blocked_by;
      rows[4].blocked_by[0].issue = "93";
      delete rows[6].blocked_by[0].repo;
      const marks = {
        0: [['blocked_by · unreadable: "loom-2#105"', RED]],
        1: [['blocked_by · unreadable: {"repo":"example-org/loom-2","issue":86}', RED]],
        2: [['item 1 of blocked_by · unreadable: open "yes"', RED], ["item 2 of blocked_by · unreadable: 90", RED]],
        3: [["loom-2#100 · unreadable: no blocked_by", RED]],
        4: [['item 1 of blocked_by · unreadable: issue "93"', RED]],
        6: [["item 1 of blocked_by · unreadable: repo absent", RED]],
      };
      const w = await open(d, width);
      w.press(d.model.views.issues.not_ready_words);
      assertList(w.render(), d, wanted(rows, (e, k) => marks[k] ?? lines(e)));
    });
  }
}

for (const width of WIDTHS) {
  test(`width ${width}: an interface-2 answer draws today's list, byte for byte`, async () => {
    // The en cut at interface 2, with no blocked_by, as makiba sent it before #2386.
    const d = recorded("en");
    d.interface = 2;
    for (const e of [...d.model.ready.not_ready, ...d.model.ready.unranked]) delete e.blocked_by;
    const w = await open(d, width);
    const folded = texts(w.render()).map((n) => n.text);
    w.press(d.model.views.issues.not_ready_words);
    const opened = texts(w.render()).map((n) => n.text);
    const at = folded.indexOf(d.model.views.issues.not_ready_words) + 1;
    const today = d.model.ready.not_ready.flatMap((e) => [`${e.ref} · ${e.title} · ${e.words}`, e.reason]);
    assert.deepEqual(opened, [...folded.slice(0, at), ...today, ...folded.slice(at)], "the open list adds only each entry's line and reason");
  });

  test(`width ${width}: an interface-2 answer whose rows carry blocked_by still draws no blocker line`, async () => {
    const d = recorded("ja");
    d.interface = 2;
    const w = await open(d, width);
    w.press(d.model.views.issues.not_ready_words);
    const want = d.model.ready.not_ready.flatMap((e) => [`${e.ref} · ${e.title} · ${e.words}`, e.reason]);
    assert.deepEqual(listTexts(w.render(), d).map((n) => n.text), want);
  });
}

test("readIssueList: an interface that is not 2 or 3 draws no blocker line and marks each not-ready entry", () => {
  const { model } = recorded("en");
  for (const iface of [undefined, 1, 4, "3"]) {
    const list = readIssueList(model, "not_ready", iface);
    assert.equal(list.entries.length, model.ready.not_ready.length);
    for (const [k, e] of list.entries.entries()) {
      const row = model.ready.not_ready[k];
      assert.equal(e.text, `${row.ref} · ${row.title} · ${row.words}`);
      assert.deepEqual(e.why, { text: row.reason, unreadable: false });
      assert.equal(e.blockers.length, 1, `${row.ref}: one mark, no blocker line`);
      assert.equal(e.blockers[0].unreadable, true);
      assert.ok(e.blockers[0].text.startsWith(`${row.ref} · unreadable: interface `), e.blockers[0].text);
      assert.ok(e.blockers[0].text.includes("blocked_by"), e.blockers[0].text);
    }
    assert.ok(readIssueList(model, "unchecked", iface).entries.every((e) => e.blockers.length === 0), "the unchecked list is unmarked");
  }
});
