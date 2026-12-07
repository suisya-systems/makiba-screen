// Issue #139: cards, round labels and spacing are drawn by parts held in one
// module. A card, a round label or a spacing number drawn by hand anywhere
// else fails here: by the text of the mod's modules, and by what main.js's
// own render() draws over a stand-in of herdr-app's modules that keeps every
// element's calls and children.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync, readdirSync } from "node:fs";

// ---------------------------------------------------------------------------
// The text of the modules.

const MOD = new URL("../makiba-screen/", import.meta.url);
// A module's code without its comments, so that a comment may name a call.
const code = (name) => readFileSync(new URL(name, MOD), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "$1");
const MODULES = readdirSync(MOD).filter((n) => n.endsWith(".js"));
const holding = (re) => MODULES.filter((n) => re.test(code(n)));

// What draws a box: its corners, its shadow, its whole border.
const BOX = { "rounded corners": /\.rounded(_\w+)?\(/, "a shadow": /\.shadow(_\w+)?\(/, "a border": /\.border(_[0-9]\w*)?\(/ };
for (const [what, re] of Object.entries(BOX)) {
  test(`the parts' module alone draws ${what}`, () => {
    assert.deepEqual(holding(re), holding(BOX["rounded corners"]));
    assert.equal(holding(re).length, 1, `drawn in: ${holding(re).join(", ")}`);
  });
}

test("a spacing number is written in the parts' module only", () => {
  const parts = holding(BOX["rounded corners"]);
  const NUMBER = /\.(gap(_[xy])?|[pm][xytblr]?)(\(\s*[0-9]|_[0-9])/;
  const by = MODULES.filter((n) => !parts.includes(n)).flatMap((n) => (code(n).match(new RegExp(NUMBER, "g")) ?? []).map((x) => `${n}: ${x}`));
  assert.equal(parts.length, 1, parts.join(", "));
  assert.deepEqual(by, []);
});

// ---------------------------------------------------------------------------
// The stand-in.

const THEMES = {
  paper: { background: "#fafaf9", foreground: "#1c1917", border: "#e7e5e4", muted: "#78716c", blocked: "#b91c1c", hover: "#eeeeee" },
  ink: { background: "#1c1917", foreground: "#fafaf9", border: "#44403c", muted: "#a8a29e", blocked: "#f87171", hover: "#292524" },
};
const NODE = Symbol("node");
const host = { stdout: "", theme: THEMES.paper };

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
globalThis.sharedPartsHost = {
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
  theme: () => host.theme,
  machines: () => [],
  checking: () => false,
  run: () => {},
  terminals: () => [],
  panes: () => [],
  settings: () => ({}),
  nextCommand: () => new Promise(() => {}),
};
const asUrl = (text) => `data:text/javascript,${encodeURIComponent(text)}`;
const HOST = asUrl(Object.keys(globalThis.sharedPartsHost).map((k) => `export const ${k} = globalThis.sharedPartsHost.${k};`).join("\n"));
register(
  asUrl(`export async function resolve(spec, ctx, next) {
    if (spec === "gpui-kit" || spec === "gpui-base" || spec === "herdr") return { url: ${JSON.stringify(HOST)}, shortCircuit: true };
    return next(spec, ctx);
  }`),
);
const { default: MakibaScreen } = await import("../makiba-screen/main.js");

// ---------------------------------------------------------------------------
// The model: every card and every round label; `rows` false: without the
// rows, headings and lines, so every part is drawn in its older form.

const fixture = (name) => JSON.parse(readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8"));

function document(rows) {
  const doc = fixture("model-interface-2-rows-en.json");
  const m = doc.model;
  m.band = fixture("model-interface-2-org-fault.json").model.band;
  m.merges = fixture("model-merges-c51dc2f-en.json").model.merges.slice(0, 2);
  m.ranges.push(fixture("model-range-approve-eaa95bb-en.json").model.ranges.find((g) => g.id === 118));
  m.others = [118, 91, 87];
  m.others_more = 2;
  m.ready.rows = m.ready.rows.slice(0, 3);
  if (!rows) {
    const strip = (x) => {
      if (x === null || typeof x !== "object") return;
      // A `line` that is an object is a sidebar line; any other is an act's command.
      const sidebar = (k) => k !== "line" || (x[k] !== null && typeof x[k] === "object" && !Array.isArray(x[k]));
      if (!Array.isArray(x)) for (const k of ["row", "line", "tiles"]) if (sidebar(k)) delete x[k];
      for (const v of Object.values(x)) strip(v);
    };
    strip(m);
    delete m.headings;
  }
  return doc;
}

// The screen over a model; all(): every element it draws, each once.
async function open({ rows = true, width, theme = "paper", doc = document(rows) }) {
  host.stdout = JSON.stringify(doc);
  host.theme = THEMES[theme];
  globalThis.localStorage = { getItem: () => JSON.stringify({ program: "/abs/stand-in", prefixText: "" }), setItem() {} };
  const spawned = [];
  const cx = {
    notify() {},
    focus_handle: () => ({ is_focused: () => false, focus() {} }),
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
  return { screen, cx, all: () => elements(screen.render(cx)) };
}

function elements(root) {
  const all = new Set();
  const walk = (el) => {
    const own = el === null || (typeof el !== "object" && typeof el !== "function") ? undefined : el[NODE];
    if (own === undefined || all.has(own)) return;
    all.add(own);
    own.kids.forEach(walk);
  };
  walk(root);
  return [...all];
}

const has = (own, name) => own.calls.some((c) => c[0] === name);
// The last call of a name wins, as in gpui.
const last = (own, name) => JSON.stringify(own.calls.filter((c) => c[0] === name).at(-1)?.slice(1) ?? null);
const looks = (list, names) => [...new Set(list.map((own) => names.map((n) => `${n} ${last(own, n)}`).join(", ")))];

for (const rows of [true, false]) {
  for (const [place, width] of [["three columns", 1440], ["one column", 700]]) {
    for (const theme of Object.keys(THEMES)) {
      test(`${rows ? "rows" : "the older form"}, ${place}, ${theme}: one look of a card, one shape of a round label`, async () => {
        const all = (await open({ rows, width, theme })).all();
        const cards = all.filter((own) => has(own, "shadow_sm") || has(own, "rounded_lg"));
        const labels = all.filter((own) => has(own, "rounded_full"));
        assert.ok(cards.length > 5, `${cards.length} cards`);
        assert.ok(labels.length > 0, `${labels.length} round labels`);
        assert.equal(looks(cards, ["p", "rounded_lg", "border", "shadow_sm", "bg"]).length, 1, looks(cards, ["p", "rounded_lg", "border", "shadow_sm", "bg"]).join(" | "));
        assert.deepEqual(looks(cards, ["p"]), ["p [12]"]);
        assert.deepEqual(looks(labels, ["px", "py"]), ["px [10], py [2]"]);
        assert.equal(looks(labels, ["px", "py", "rounded_full", "text_xs"]).length, 1, looks(labels, ["px", "py", "rounded_full", "text_xs"]).join(" | "));
        // A box that is neither, and cannot be pressed, is drawn by hand.
        const stray = all.filter((own) => has(own, "border") && own.click === null && !cards.includes(own) && !labels.includes(own));
        assert.deepEqual(stray.map((own) => own.calls), []);
        // Cards beside or under one another stand the same way apart.
        const isCard = (k) => typeof k === "function" && cards.includes(k[NODE]);
        const stacks = all.filter((own) => own.kids.filter(isCard).length > 1);
        assert.ok(stacks.length > 1, `${stacks.length} stacks of cards`);
        assert.deepEqual(looks(stacks, ["gap"]), ["gap [16]"]);
      });
    }
  }
}

// A field opened in a card stands 12 px under the line over it, whatever the
// gap between the card's lines is.
const FIELDS = { "a range's approval": "range-approve:118", "Ask to change the selected range": "change:90", "Ask to change another range": "change:91", "Discuss it first": "discuss:" };
for (const rows of [true, false]) {
  for (const [place, width] of [["three columns", 1440], ["one column", 700]]) {
    for (const [what, id] of Object.entries(FIELDS)) {
      test(`${rows ? "rows" : "the older form"}, ${place}: ${what} opens with 12 px over its rule`, async () => {
        const s = await open({ rows, width });
        const button = s.all().find((own) => typeof own.id === "string" && (id.endsWith(":") ? own.id.startsWith(`control-${id}`) : own.id === `control-${id}`));
        assert.ok(button, `${id} is drawn`);
        button.click({}, s.cx);
        const all = s.all();
        const rules = all.filter((own) => has(own, "border_t"));
        assert.equal(rules.length, 1, "the field is open");
        // The nearest stack over it that leaves a gap.
        const above = (own) => all.find((x) => x.kids.some((k) => typeof k === "function" && k[NODE] === own));
        let parent = above(rules[0]);
        while (!has(parent, "gap")) parent = above(parent);
        const gap = JSON.parse(last(parent, "gap"))[0];
        assert.equal(gap + JSON.parse(last(rules[0], "mt"))[0], 12);
        if (rows && id === "change:90") assert.equal(gap, 12, "the selected range's lines");
      });
    }
  }
}
