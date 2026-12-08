// Issue #87: a task's and a pull request's history bar. `row.bar` is drawn
// as before; `row.bar_more_words` (the model's words for the older entries it
// leaves out) is drawn just before the cells, and with those words at most
// the newest 16 cells are drawn. A bar with no such words keeps every cell.
// Drawn by main.js over a stand-in of herdr-app's modules, at one column and
// at 1440 px, in English and in Japanese. Runs under `node --test` with no
// herdr-app; how it looks in both themes is a host check.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

import { readRow } from "../makiba-screen/structure.js";
import { SCREEN_DARK, SCREEN_LIGHT } from "../makiba-screen/look.js";

// ---------------------------------------------------------------------------
// The stand-in: every element keeps its id, children, calls and click.

const NODE = Symbol("node");

function element(value = "") {
  const own = { kids: [], calls: [], id: null, click: null };
  const el = new Proxy(function () {}, {
    get(_t, prop) {
      if (prop === Symbol.toPrimitive) return () => "";
      if (prop === "then") return undefined;
      if (prop === NODE) return own;
      if (prop === "value") return () => value;
      if (prop === "when") return (c, f, g) => (c ? f(el) : typeof g === "function" ? g(el) : el);
      if (prop === "when_some") return (v, f) => (v !== null && v !== undefined ? f(el, v) : el);
      if (prop === "id") return (id) => ((own.id = id), el);
      if (prop === "on_click") return (f) => ((own.click = f), el);
      if (prop === "child" || prop === "children")
        return (...args) => {
          for (const a of args.flat(Infinity)) if (a !== null && a !== undefined && a !== false) own.kids.push(a);
          return el;
        };
      return (...args) => (typeof prop === "string" && own.calls.push([prop, ...args]), el);
    },
    apply: () => el,
  });
  return el;
}

const anyStatic = new Proxy({}, { get: () => () => element() });
const LIGHT = { background: "#fafaf9", foreground: "#1c1917", border: "#e7e5e4", muted: "#78716c", blocked: "#b91c1c", hover: "#eeeeee" };
const DARK = { ...LIGHT, background: "#1c1917", foreground: "#fafaf9" };
globalThis.historyBarHost = {
  View: class {},
  div: () => element(),
  v_flex: () => element(),
  h_flex: () => element(),
  TextView: anyStatic,
  Input: anyStatic,
  ScrollHandle: anyStatic,
  Scrollbar: anyStatic,
  InputState: { new: (o) => element(o && typeof o.value === "string" ? o.value : "") },
  exec: async () => ({ code: 0, stdout: host.stdout, stderr: "" }),
  theme: () => host.colours,
  machines: () => [],
  checking: () => false,
  run: () => {},
  terminals: () => [],
  panes: () => [],
  settings: () => ({}),
  nextCommand: () => new Promise(() => {}),
};
const host = globalThis.historyBarHost;
host.colours = LIGHT;

const asUrl = (text) => `data:text/javascript,${encodeURIComponent(text)}`;
const HOST = asUrl(
  Object.keys(host)
    .filter((k) => k !== "colours")
    .map((k) => `export const ${k} = globalThis.historyBarHost.${k};`)
    .join("\n"),
);
register(
  asUrl(`export async function resolve(spec, ctx, next) {
    if (spec === "gpui-kit" || spec === "gpui-base" || spec === "herdr") return { url: ${JSON.stringify(HOST)}, shortCircuit: true };
    return next(spec, ctx);
  }`),
);
const { default: MakibaScreen } = await import("../makiba-screen/main.js");

const nodeOf = (x) => (x !== null && (typeof x === "object" || typeof x === "function") ? x[NODE] : undefined);

function elements(x, out = []) {
  const own = nodeOf(x);
  if (own === undefined) return out;
  out.push({ el: x, own });
  for (const k of own.kids) elements(k, out);
  return out;
}

const arg = (own, name) => own.calls.filter((c) => c[0] === name).at(-1)?.[1];
// A cell of a bar is what the person sees: a box 4 wide and 16 high.
const isCell = (own) => own.kids.length === 0 && arg(own, "w") === 4 && arg(own, "h") === 16;

// What is seen, in drawn order: each text, and each cell as its colour.
function seen(x, out = []) {
  if (typeof x === "string") return out.push(x), out;
  const own = nodeOf(x);
  if (own === undefined) return out;
  if (isCell(own)) out.push({ cell: arg(own, "bg") });
  for (const k of own.kids) seen(k, out);
  return out;
}

async function open(doc, width) {
  host.stdout = JSON.stringify(doc);
  globalThis.localStorage = { getItem: () => JSON.stringify({ program: "/abs/stand-in", prefixText: "" }), setItem() {} };
  const spawned = [];
  const cx = {
    notify() {},
    focus_handle: () => ({ is_focused: () => true, focus() {} }),
    timer: { every() {} },
    bind_keys() {},
    stop_propagation() {},
    spawn: (f) => spawned.push(f(cx)),
  };
  const screen = new MakibaScreen();
  screen.init({}, cx);
  // The first task spawned waits on herdr-app's next command forever.
  await Promise.all(spawned.slice(1));
  assert.equal(screen.state.phase, "ok", screen.state.message);
  screen.screenWidth = width;
  const draw = () => screen.render(cx);
  const press = (id) => {
    const c = elements(draw()).find((e) => e.own.id === `control-${id}` && e.own.click !== null);
    assert.ok(c, `control ${id} is drawn`);
    c.own.click({}, cx);
  };
  return { screen, draw, press, seen: () => seen(draw()) };
}

// ---------------------------------------------------------------------------
// The models.

const read = (lang) => JSON.parse(readFileSync(new URL(`./fixtures/model-interface-2-rows-${lang}.json`, import.meta.url), "utf8"));
const WIDTHS = [null, 1440];
// What makiba would send: the screen draws it as it is.
const MORE = { en: "Zq +4 earlier", ja: "Zq ほか 4 件" };

const KEYS = ["in_progress", "needs_you", "failed", "not_started", null];
const keys = (n) => Array.from({ length: n }, (_, i) => KEYS[i % KEYS.length]);
const colour = (t, k) => ({ in_progress: t.working, needs_you: t.accent, failed: t.blocked, not_started: t.muted })[k] ?? t.border;
const cells = (list, t = SCREEN_LIGHT) => list.map((k) => ({ cell: colour(t, k) }));

const activeRange = (m) => m.ranges.find((x) => x.status === "active");

// Where a history is drawn: entry(m) carries the row; show(s) brings it into view.
const PLACES = [
  {
    name: "a pull request",
    entry: (m) => m.pull_requests[0],
    show: (s, width) => {
      if (width !== null) s.screen.centre = { kind: "view", key: "pull_requests" };
    },
  },
  {
    name: "an open task of a range",
    entry: (m) => activeRange(m).items.find((x) => x.issue === activeRange(m).active[0].issue),
  },
  {
    name: "a task of an opened group of a range",
    entry: (m) => activeRange(m).items.find((x) => x.issue === 75),
    show: (s, width, m) => s.press(`fold:${activeRange(m).id}:place.not_started`),
  },
];

async function shown(lang, place, over, width) {
  const d = read(lang);
  const entry = place.entry(d.model);
  entry.row = { ...entry.row, detail: "Zq detail", ...over };
  const s = await open(d, width);
  place.show?.(s, width, d.model);
  assert.equal(s.seen().filter((x) => x === "Zq detail").length, 1, `${place.name} is drawn once`);
  return s;
}

// The words are drawn once, with exactly `want` as the cells right after them.
function drawnBefore(list, words, want) {
  assert.equal(list.filter((x) => x === words).length, 1, `${words} is drawn once`);
  const after = list.slice(list.indexOf(words) + 1);
  const end = after.findIndex((x) => typeof x === "string");
  assert.deepEqual(end < 0 ? after : after.slice(0, end), want);
}

test("readRow keeps the words for more only when the model sends some", () => {
  const row = { title: "T", detail: null, state: null, age_words: null, bar: ["failed"] };
  assert.equal(readRow({ row: { ...row, bar_more_words: MORE.ja } }, "e").barMore, MORE.ja);
  for (const none of [null, undefined, ""]) {
    assert.equal(Object.hasOwn(readRow({ row: { ...row, bar_more_words: none } }, "e"), "barMore"), false);
  }
  const bad = readRow({ row: { ...row, bar_more_words: 4 } }, "e");
  assert.equal(bad.ok, false);
  assert.match(bad.mark, /e\.row\.bar_more_words/);
});

for (const lang of ["en", "ja"]) {
  for (const width of WIDTHS) {
    for (const place of PLACES) {
      const at = `${lang}, width ${width}, ${place.name}`;

      test(`${at}: the words for more stand before the cells, in the states' colours`, async () => {
        const s = await shown(lang, place, { bar: keys(16), bar_more_words: MORE[lang] }, width);
        drawnBefore(s.seen(), MORE[lang], cells(keys(16)));
      });

      test(`${at}: with the words, only the newest 16 cells are drawn`, async () => {
        const s = await shown(lang, place, { bar: keys(20), bar_more_words: MORE[lang] }, width);
        drawnBefore(s.seen(), MORE[lang], cells(keys(20).slice(4)));
      });

      test(`${at}: the words are drawn also with no cells`, async () => {
        const s = await shown(lang, place, { bar: null, bar_more_words: MORE[lang] }, width);
        drawnBefore(s.seen(), MORE[lang], []);
      });

      test(`${at}: with null words nothing is added`, async () => {
        const without = await shown(lang, place, { bar: keys(3) }, width);
        const s = await shown(lang, place, { bar: keys(3), bar_more_words: null }, width);
        assert.deepEqual(s.seen(), without.seen());
      });
    }

    test(`${lang}, width ${width}: a range's bar, which has no words for more, keeps all 17 cells`, async () => {
      const d = read(lang);
      activeRange(d.model).row.bar = Array.from({ length: 17 }, () => "paused");
      const s = await open(d, width);
      assert.equal(s.seen().filter((x) => x.cell === SCREEN_LIGHT.idle).length, 17);
    });
  }

  test(`${lang}: in a dark theme the cells keep their states' colours after the words`, async () => {
    host.colours = DARK;
    try {
      const s = await shown(lang, PLACES[0], { bar: keys(5), bar_more_words: MORE[lang] }, 1440);
      drawnBefore(s.seen(), MORE[lang], cells(keys(5), SCREEN_DARK));
    } finally {
      host.colours = LIGHT;
    }
  });
}
