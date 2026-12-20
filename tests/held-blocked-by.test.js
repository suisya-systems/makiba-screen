// Issue #265: a range card item names what holds its held row. At interface
// 3 each row of ready.held carries range_id, issue and blocked_by (makiba
// #2386). Under the range card's item of the same range and issue, the card
// draws, with the not-ready list's words (Issue #264), one line per blocker
// still open, and "Blocking Issues: not read" for null; a closed blocker and
// an empty list draw nothing (the person's decision on pull request 272), in
// English or Japanese by the model's language. A held row with no item drawn
// for it is marked in red, with its lines under the mark, and never dropped.
// Drawn by main.js through the waiting ranges' stand-in of herdr-app (used as
// it is), at one column and at 1440 px, over fixtures cut from the
// interface-3 recordings in reference/makiba/ (makiba build fc6c8ff): range
// 243, four of its held rows and one Issue that is not held.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

register("./range-waiting-stand-in/loader.mjs", import.meta.url);
const host = await import("./range-waiting-stand-in/host.mjs");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");
const { screenTheme } = await import("../makiba-screen/look.js");

const THEME = { foreground: "#000000", muted: "#666666", blocked: "#aa0000", border: "#cccccc", background: "#ffffff", hover: "#eeeeee" };
const WIDTHS = [null, 1440];
const RED = screenTheme(THEME).blocked;
const GREY = screenTheme(THEME).muted;
const recorded = (lang) => JSON.parse(readFileSync(new URL(`./fixtures/model-held-blocked-by-fc6c8ff-${lang}.json`, import.meta.url), "utf8"));

// The words of Issue #264, spelled here on their own.
const WORDS = {
  en: {
    waits: (b) => `Waits for ${b.repo}#${b.issue} · ${b.open ? "open" : "closed"}${b.alone ? " · only this holds it" : ""}`,
    notRead: "Blocking Issues: not read",
    none: "Blocking Issues: none",
    group: "not started · 4",
  },
  ja: {
    waits: (b) => `${b.repo}#${b.issue} 待ち · ${b.open ? "未完了" : "完了"}${b.alone ? " · 止めているのはこれだけ" : ""}`,
    notRead: "待ち先の Issue: 未読",
    none: "待ち先の Issue: なし",
    group: "未着手 · 4",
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

// The drawn texts after the last `title` drawn (the card's, as the wide
// layout also draws the range's heading on its row) up to `next`.
function under(all, title, next) {
  const i = all.findLastIndex((n) => n.text === title);
  assert.ok(i >= 0, `${title} is drawn`);
  const j = all.findIndex((n, k) => k > i && n.text === next);
  assert.ok(j > i, `${next} is drawn after ${title}`);
  return all.slice(i + 1, j);
}

for (const lang of ["en", "ja"]) {
  const W = WORDS[lang];
  // A line for each blocker still open, and "not read" for null; nothing else.
  const lines = (row) => (row.blocked_by === null ? [W.notRead] : row.blocked_by.filter((b) => b.open).map(W.waits));
  const blockerText = (x) => [W.none, W.notRead].includes(x.text) || x.text.includes("example-org/");

  for (const width of WIDTHS) {
    test(`${lang}, width ${width}: each range card item with a held row draws its open blockers under it`, async () => {
      const d = recorded(lang);
      const g = d.model.ranges[0];
      const held = d.model.ready.held;
      assert.ok(held.every((h) => h.range_id === g.id && g.items.some((it) => it.issue === h.issue)), "every held row has its item in the cut");
      assert.ok(held.some((h) => h.blocked_by.length === 2) && held.some((h) => h.blocked_by.length === 0), "the cut holds two blockers and none");
      assert.ok(held.every((h) => h.blocked_by.every((b) => !b.open)), "as recorded, every blocker is closed");
      const closed = held.flatMap((h) => h.blocked_by).map(W.waits);
      // loom#501: one of its two blockers open again, the only one that holds it; loom#1167: not read.
      Object.assign(held[1].blocked_by[1], { open: true, alone: true });
      held[3].blocked_by = null;
      // An item's line, as the card draws it: ref · title · words.
      const title = (n) => {
        const it = g.items.find((x) => x.issue === n);
        return `${it.ref} · ${it.title} · ${it.words}`;
      };

      const w = await open(d, width);
      // The open task 2453 is drawn with the card; its held row's [] draws nothing.
      const before = texts(w.render());
      assert.deepEqual(under(before, title(2453), W.group).filter(blockerText), [], "the open task's [] draws no line");
      // The folded group draws no item and so no held line.
      for (const n of [501, 2435, 1167]) assert.ok(!before.some((x) => x.text === title(n)), `${n} is folded`);

      w.press(W.group);
      const all = texts(w.render());
      // The group's Issues in the model's order: 501, 940, 1167, 2435.
      const order = g.groups.folded.find((x) => x.key === "place.not_started").issues;
      assert.deepEqual(order, [501, 940, 1167, 2435]);
      for (const [k, n] of order.entries()) {
        const next = k + 1 < order.length ? title(order[k + 1]) : g.change.words;
        const got = under(all, title(n), next);
        const row = held.find((h) => h.issue === n);
        const want = row === undefined ? [] : lines(row);
        const drawn = got.filter(blockerText);
        assert.deepEqual(drawn.map((x) => x.text), want, `loom#${n}: its held row's open blockers, in the model's order`);
        for (const x of drawn) {
          assert.equal(colour(x), GREY, `${x.text} is grey`);
          assert.equal(controlAt(x), null, `${x.text} is text, not a button`);
        }
      }
      const spelled = {
        en: ["Waits for example-org/loom#434 · open · only this holds it", "Blocking Issues: not read"],
        ja: ["example-org/loom#434 待ち · 未完了 · 止めているのはこれだけ", "待ち先の Issue: 未読"],
      }[lang];
      for (const s of spelled) assert.ok(all.some((x) => x.text === s), s);
      for (const s of [W.none, ...closed]) assert.ok(!all.some((x) => x.text === s), `${s} is not drawn`);
      assert.ok(!under(all, g.project, g.change.words).some((x) => colour(x) === RED), "nothing of the card is marked");
    });

    test(`${lang}, width ${width}: a held row with no item drawn for it is marked, with its lines, and never dropped`, async () => {
      const d = recorded(lang);
      const held = d.model.ready.held;
      const openOne = { ...held[2].blocked_by[0], open: true };
      // The same range, an Issue it does not list; a range not in the model; no range.
      held.push({ ...held[2], issue: 9001, ref: "loom#9001", blocked_by: [openOne] });
      held.push({ ...held[1], range_id: 999, issue: 9002, ref: "loom#9002" });
      held.push({ ...held[0], range_id: null, issue: 9003, ref: "loom#9003" });
      const w = await open(d, width);
      const all = texts(w.render());
      const marks = all.filter((x) => colour(x) === RED).map((x) => x.text);
      for (const ref of ["loom#9001", "loom#9002", "loom#9003"]) {
        const found = marks.filter((t) => t.includes(ref));
        assert.equal(found.length, 1, `${ref} is marked once in red: ${JSON.stringify(marks)}`);
      }
      assert.ok(marks.some((t) => t.includes("loom#9002") && t.includes("999")), "the mark names the range not in the model");
      assert.ok(marks.some((t) => t.includes("loom#9003") && t.includes("range_id null")), "the mark names a null range_id");
      // A mark has its row's open blockers under it; closed ones and [] draw nothing.
      const i = all.findIndex((x) => colour(x) === RED && x.text.includes("loom#9001"));
      assert.equal(all[i + 1].text, W.waits(openOne));
      assert.equal(colour(all[i + 1]), GREY);
      for (const s of [W.none, ...held[1].blocked_by.map(W.waits)]) assert.ok(!all.some((x) => x.text === s), `${s} is not drawn`);
    });
  }
}
