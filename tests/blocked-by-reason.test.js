// Issue #270: on the not-ready list, the blocker lines of #264 replace the
// model's reason that says the same, and a blocker of the entry's own
// organization is named in the short form of the entry's title line.
// The reason of a row whose kind is "blocked" is makiba's
// "held by <open refs> still open" and nothing else (makiba fc6c8ff,
// src/daemon/triage.rs and src/work_discovery/mod.rs excluded_note), so it
// is not drawn when the row's blocked_by is a non-empty list that is read
// whole and names an open Issue. Any other row keeps its reason: another
// kind or none, blocked_by null, [], not a list, absent or with an
// unreadable element, every blocker closed. A blocker whose repo has the
// owner of the entry's own repo is "NAME#N"; another owner, or an entry
// without a readable repo, keeps "OWNER/NAME#N". Marks are unchanged.
// Drawn by main.js through the waiting ranges' stand-in of herdr-app (used
// as it is), at one column and at 1440 px, in English and Japanese, over
// fixtures cut from the interface-3 recordings in reference/makiba/
// (makiba build fc6c8ff), with kind and repo kept.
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
const recorded = (lang) => JSON.parse(readFileSync(new URL(`./fixtures/model-blocked-by-kind-fc6c8ff-${lang}.json`, import.meta.url), "utf8"));

// The words of #264, spelled here on their own, with the name the line is given.
const WORDS = {
  en: {
    waits: (name, b) => `Waits for ${name} · ${b.open ? "open" : "closed"}${b.alone ? " · only this holds it" : ""}`,
    notRead: "Blocking Issues: not read",
    none: "Blocking Issues: none",
  },
  ja: {
    waits: (name, b) => `${name} 待ち · ${b.open ? "未完了" : "完了"}${b.alone ? " · 止めているのはこれだけ" : ""}`,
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
  return { render, press };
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

function assertList(root, d, want) {
  const got = listTexts(root, d);
  assert.deepEqual(got.map((n) => n.text), want.map(([t]) => t), "the list, in the model's order");
  for (const [k, n] of got.entries()) {
    assert.equal(controlAt(n), null, `${n.text} is text, not a button`);
    if (want[k][1] !== "line") assert.equal(colour(n), want[k][1], `${n.text}: ${want[k][1] === RED ? "red" : "grey"}`);
  }
}

// The fixture's rows as the Issue reads them: every blocker is of the entry's organization.
const SHORT = (b) => `${b.repo.split("/")[1]}#${b.issue}`;
const LONG = (b) => `${b.repo}#${b.issue}`;

for (const lang of ["en", "ja"]) {
  const W = WORDS[lang];

  for (const width of WIDTHS) {
    test(`${lang}, width ${width}: a held entry draws its blocker lines in the short form and no reason; the others keep theirs`, async () => {
      const d = recorded(lang);
      const rows = d.model.ready.not_ready;
      const held = rows.filter((e) => e.kind === "blocked");
      // The recordings: every row with blockers is "blocked", all of one organization; null and [] are other kinds.
      assert.equal(held.length, 23);
      assert.ok(held.every((e) => e.blocked_by.length > 0 && e.blocked_by.some((b) => b.open) && e.blocked_by.every((b) => b.repo.split("/")[0] === e.repo.split("/")[0])));
      assert.deepEqual(rows.filter((e) => e.kind !== "blocked").map((e) => [e.kind, e.blocked_by]), [["dependency_unreadable", null], ["goal_clause_unreadable", []]]);

      const w = await open(d, width);
      w.press(d.model.views.issues.not_ready_words);
      const root = w.render();
      const want = rows.flatMap((e) => {
        const line = [`${e.ref} · ${e.title} · ${e.words}`, "line"];
        if (e.kind === "blocked") return [line, ...e.blocked_by.map((b) => [W.waits(SHORT(b), b), GREY])];
        return [line, [e.reason, GREY], [e.blocked_by === null ? W.notRead : W.none, GREY]];
      });
      assertList(root, d, want);

      // The words, spelled out once.
      const named = listTexts(root, d).map((n) => n.text);
      const spelled = {
        en: ["Waits for loom-2#105 · open · only this holds it", "Waits for loom-2#86 · closed", "Waits for loom-2#90 · open", "Waits for loom#2161 · open · only this holds it", "Waits for loom-8#176 · open · only this holds it"],
        ja: ["loom-2#105 待ち · 未完了 · 止めているのはこれだけ", "loom-2#86 待ち · 完了", "loom-2#90 待ち · 未完了", "loom#2161 待ち · 未完了 · 止めているのはこれだけ", "loom-8#176 待ち · 未完了 · 止めているのはこれだけ"],
      }[lang];
      for (const s of spelled) assert.ok(named.includes(s), s);
      assert.ok(!named.some((t) => t.includes("example-org/")), "no blocker line in the long form");

      // Each held entry's reason is drawn nowhere on the screen; the two others' once.
      const all = texts(root).map((n) => n.text);
      for (const e of held) assert.equal(all.filter((t) => t === e.reason).length, 0, `${e.ref}: its reason "${e.reason}" is not drawn`);
      for (const e of rows.filter((x) => x.kind !== "blocked")) assert.equal(all.filter((t) => t === e.reason).length, 1, `${e.ref}: its reason is drawn once`);
      assert.ok(listTexts(root, d).every((n) => colour(n) !== RED), "nothing of the list is marked");

      // The unchecked list keeps its reasons.
      w.press(d.model.views.issues.unchecked_words);
      const after = texts(w.render()).map((n) => n.text);
      for (const u of d.model.ready.unranked) assert.equal(after.filter((t) => t === u.reason).length, 1, `${u.projects}: its reason is drawn`);
    });

    test(`${lang}, width ${width}: another organization keeps the long form; a reason that says something else, or blockers not read whole, keep the reason; marks unchanged`, async () => {
      const d = recorded(lang);
      const rows = d.model.ready.not_ready;
      rows[0].blocked_by[0].repo = "other-org/loom-9"; // another organization
      rows[1].blocked_by[1].repo = "other-org/loom-2"; // one of two
      rows[2].blocked_by[1].open = false; // every blocker closed
      rows[3].blocked_by[0].issue = "93"; // an unreadable element
      rows[4].blocked_by = "loom-2#93"; // not a list
      rows[5].kind = "dependency_unreadable"; // another kind
      delete rows[6].kind; // no kind
      delete rows[7].repo; // the entry's own repo not read
      rows[8].repo = "example-org"; // the entry's repo not OWNER/NAME
      rows[9].blocked_by[0].repo = "Example-Org/loom-2"; // another owner by its spelling
      delete rows[10].reason; // no reason
      delete rows[11].blocked_by; // no blocked_by
      rows[12].blocked_by[1] = 90; // an element not an object
      const line = (e) => [`${e.ref} · ${e.title} · ${e.words}`, "line"];
      const reason = (e) => [e.reason, GREY];
      const waits = (name, b) => [W.waits(name, b), GREY];
      const want = [
        [line(rows[0]), waits("other-org/loom-9#105", rows[0].blocked_by[0])],
        [line(rows[1]), waits("loom-2#86", rows[1].blocked_by[0]), waits("other-org/loom-2#123", rows[1].blocked_by[1])],
        [line(rows[2]), reason(rows[2]), waits("loom-2#86", rows[2].blocked_by[0]), waits("loom-2#90", rows[2].blocked_by[1])],
        [line(rows[3]), reason(rows[3]), ['item 1 of blocked_by · unreadable: issue "93"', RED]],
        [line(rows[4]), reason(rows[4]), ['blocked_by · unreadable: "loom-2#93"', RED]],
        [line(rows[5]), reason(rows[5]), waits("loom-2#94", rows[5].blocked_by[0])],
        [line(rows[6]), reason(rows[6]), waits("loom-2#93", rows[6].blocked_by[0])],
        [line(rows[7]), waits("example-org/loom-2#90", rows[7].blocked_by[0]), waits("example-org/loom-2#100", rows[7].blocked_by[1])],
        [line(rows[8]), ...rows[8].blocked_by.map((b) => waits(LONG(b), b))],
        [line(rows[9]), waits("Example-Org/loom-2#104", rows[9].blocked_by[0])],
        [line(rows[10]), ["loom-2#107 · unreadable: no reason", RED], waits("loom-2#105", rows[10].blocked_by[0])],
        [line(rows[11]), reason(rows[11]), ["loom-2#108 · unreadable: no blocked_by", RED]],
        [line(rows[12]), reason(rows[12]), waits("loom-2#90", rows[12].blocked_by[0]), ["item 2 of blocked_by · unreadable: 90", RED]],
        ...rows.slice(13).map((e) => [line(e), ...(e.kind === "blocked" ? [] : [reason(e)]), ...(Array.isArray(e.blocked_by) && e.blocked_by.length > 0 ? e.blocked_by.map((b) => waits(SHORT(b), b)) : [[e.blocked_by === null ? W.notRead : W.none, GREY]])]),
      ].flat();
      const w = await open(d, width);
      w.press(d.model.views.issues.not_ready_words);
      assertList(w.render(), d, want);
    });
  }
}

test("readIssueList: at an interface that is not 3 every entry keeps its reason and its mark, as before", () => {
  const { model } = recorded("en");
  for (const iface of [undefined, 2, 4, "3"]) {
    const list = readIssueList(model, "not_ready", iface);
    for (const [k, e] of list.entries.entries()) {
      const row = model.ready.not_ready[k];
      assert.deepEqual(e.why, { text: row.reason, unreadable: false }, `${row.ref}: its reason`);
      assert.deepEqual(e.blockers, [{ text: `${row.ref} · unreadable: interface ${JSON.stringify(iface) ?? "absent"}, blocked_by not read`, unreadable: true }]);
    }
  }
  const at3 = readIssueList(model, "unchecked", 3);
  assert.deepEqual(at3.entries.map((e) => e.why), model.ready.unranked.map((u) => ({ text: u.reason, unreadable: false })), "the unchecked list keeps its reasons");
});
