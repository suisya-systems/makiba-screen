// Issue #167: an entry whose title makiba put in the person's words carries
// `summary` and `original` (makiba#1532). Its card or row has a small
// button, closed at first, at the end of its detail line; pressing it shows
// the two, pressing again hides them. An entry without `original` is drawn as
// before. A press runs no verb. Drawn by main.js through a stand-in of
// herdr-app's modules, at one column and at 1440 px, in English and in
// Japanese.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";
import { scrub } from "../reference/makiba/scrub.js";

// ---------------------------------------------------------------------------
// The stand-in: every element keeps its children, id, click, calls and
// whether it lays its children side by side.

const NODE = Symbol("node");
const host = { stdout: "", runs: 0 };

function element(value = "", row = false) {
  const own = { kids: [], calls: [], id: null, click: null, row };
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
      if (prop === "flex_row") return () => ((own.row = true), el);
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
globalThis.summaryFoldHost = {
  View: class {},
  div: () => element(),
  v_flex: () => element(),
  h_flex: () => element("", true),
  TextView: anyStatic,
  Input: anyStatic,
  ScrollHandle: anyStatic,
  Scrollbar: anyStatic,
  InputState: { new: (o) => element(o && typeof o.value === "string" ? o.value : "") },
  exec: async () => ((host.runs += 1), { code: 0, stdout: host.stdout, stderr: "" }),
  theme: () => ({ background: "#fafaf9", foreground: "#1c1917", border: "#e7e5e4", muted: "#78716c", blocked: "#b91c1c", hover: "#eeeeee" }),
  machines: () => [],
  checking: () => false,
  run: () => {},
  terminals: () => [],
  panes: () => [],
  settings: () => ({}),
  nextCommand: () => new Promise(() => {}),
};
const asUrl = (text) => `data:text/javascript,${encodeURIComponent(text)}`;
const HOST = asUrl(Object.keys(globalThis.summaryFoldHost).map((k) => `export const ${k} = globalThis.summaryFoldHost.${k};`).join("\n"));
register(
  asUrl(`export async function resolve(spec, ctx, next) {
    if (spec === "gpui-kit" || spec === "gpui-base" || spec === "herdr") return { url: ${JSON.stringify(HOST)}, shortCircuit: true };
    return next(spec, ctx);
  }`),
);
const { default: MakibaScreen } = await import("../makiba-screen/main.js");

const nodeOf = (x) => (x !== null && (typeof x === "object" || typeof x === "function") ? x[NODE] : undefined);

function textsOf(x) {
  if (typeof x === "string") return [x];
  const own = nodeOf(x);
  return own === undefined ? [] : own.kids.flatMap(textsOf);
}

// Every element under `x`, in drawn order.
function elements(x, out = []) {
  const own = nodeOf(x);
  if (own === undefined) return out;
  out.push({ el: x, own });
  for (const k of own.kids) elements(k, out);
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
  const draw = () => screen.render(cx);
  const texts = () => textsOf(draw());
  const controls = () => elements(draw()).filter((e) => e.own.id?.startsWith?.("control-") && e.own.click !== null);
  const press = (id) => {
    const c = controls().find((e) => e.own.id === `control-${id}`);
    assert.ok(c, `control ${id} is drawn`);
    c.own.click({}, cx);
  };
  const folds = (label) => controls().filter((e) => textsOf(e.el).join("") === label);
  const toggle = (label, k = 0) => {
    const f = folds(label)[k];
    assert.ok(f, `a button reading ${label}`);
    f.own.click({}, cx);
  };
  // Reread with another model (the person's Refresh).
  const refresh = async (d) => {
    host.stdout = JSON.stringify(d);
    screen.refresh(cx);
    await settle();
  };
  return { screen, cx, draw, texts, controls, press, folds, toggle, refresh };
}

// ---------------------------------------------------------------------------
// The models.

const read = (name) => JSON.parse(readFileSync(new URL(`./fixtures/${name}.json`, import.meta.url), "utf8"));
const WIDTHS = [null, 1440];
const WORD = { en: "Summary", ja: "概要" };
const SUMMARY = { en: "Zq summary of what the Issue asks", ja: "Zq この Issue がすることの概要" };
const ORIGINAL = "Zq the title as written on GitHub";

// An older form: every part without its rows.
function strip(x) {
  if (x === null || typeof x !== "object") return;
  if (!Array.isArray(x)) delete x.row;
  for (const v of Object.values(x)) strip(v);
}

function base(lang, fixture = "model-interface-2-rows") {
  const d = read(`${fixture}-${lang}`);
  d.model.summary_words = { open: WORD[lang] };
  return d;
}

const withDetail = (o, detail) => {
  o.row = { ...(o.row ?? { title: "Row title", state: "needs_you", state_words: "Tag", age_words: null, bar: null }), detail };
};

// The range the screen shows first (the first that is active), and its first
// open task's entry in items.
function openTask(m) {
  const g = m.ranges.find((x) => x.status === "active");
  return { g, entry: g.items.find((x) => x.issue === g.active[0].issue) };
}

const mergeEntry = (m) => {
  const e = structuredClone(read("model-merges-c51dc2f-en").model.merges[0]);
  e.project = m.answers.entries[0].project;
  e.card = { title: "Zq weave", ask_words: "Merge #1217?", gate_words: "Gate words", warnings_words: "2 warnings", reason_words: "The gate's full text" };
  return e;
};

const handEntry = () => ({
  row: { title: "Row title", detail: "loom", state: "needs_you", state_words: "Tag", age_words: null, bar: null },
  id: 701, task_id: "t3", project: "loom", repo: "example-org/loom", pr: 1205, head: "0".repeat(40), age_s: 720,
  title: "Title 3", link: "https://github.com/example-org/loom/pull/1205", cause: "told", reason: "Zq why",
});

/**
 * Every place the screen draws an entry that can carry the two keys.
 * entry(m): the object that carries them; detail: the row's detail line the
 * button ends, where the card or row has one; show(screen): presses that
 * bring the entry into view.
 */
const PLACES = [
  { name: "an answer card", entry: (m) => m.answers.entries[0], detail: true },
  { name: "a merge card", setup: (m) => (m.merges = [mergeEntry(m)]), entry: (m) => m.merges[0].card, row: (m) => m.merges[0], detail: true },
  { name: "a hand-merge card", setup: (m) => (m.hand_merges = [handEntry()]), entry: (m) => m.hand_merges[0] },
  { name: "a failure", entry: (m) => m.failures.shown[0], detail: true },
  { name: "an open task of a range", entry: (m) => openTask(m).entry, detail: true },
  { name: "a ready row", entry: (m) => m.ready.rows[0], detail: true },
  { name: "an Issue that is not ready", entry: (m) => m.ready.not_ready[0], show: (s) => s.press("side-list:not_ready") },
  { name: "a one-off task", entry: (m) => m.one_off[0], detail: true, view: true },
  { name: "a pull request", entry: (m) => m.pull_requests[0], detail: true, view: true },
];

// In columns the centre shows one view at a time: choose the one that holds
// the word `needle`.
function select(screen, needle) {
  if (screen.texts().some((x) => x.includes(needle))) return;
  for (const c of screen.controls().filter((e) => e.own.id.startsWith("control-side-view:"))) {
    screen.press(c.own.id.slice("control-".length));
    if (screen.texts().some((x) => x.includes(needle))) return;
  }
}

// The model of one place; `keys` null: without the two keys.
function placed(lang, place, keys, rows = true) {
  const d = base(lang);
  const m = d.model;
  place.setup?.(m);
  const needle = "Zq detail line";
  if (place.detail) withDetail((place.row ?? place.entry)(m), needle);
  // A title of its own finds the view of a row drawn without rows.
  if (place.view) place.entry(m).title = "Zq entry title";
  if (!rows) strip(m);
  if (keys !== null) Object.assign(place.entry(m), keys);
  return d;
}

async function shown(lang, place, keys, width, rows = true) {
  const screen = await open(placed(lang, place, keys, rows), width);
  // With rows the entry is found by its detail line, else by its title.
  if (place.view && width !== null) select(screen, rows ? "Zq detail line" : "Zq entry title");
  place.show?.(screen);
  return screen;
}

const count = (texts, part) => texts.filter((x) => x.includes(part)).length;

// The smallest element that draws both texts.
function holding(screen, a, b) {
  const has = (e, t) => textsOf(e.el).some((x) => x.includes(t));
  return elements(screen.draw()).filter((e) => has(e, a) && has(e, b)).at(-1);
}

// The ids of the controls drawn before the button, as drawn and as the keys walk them.
function before(screen, label) {
  const drawn = screen.controls().map((e) => e.own.id.slice("control-".length));
  const keys = screen.screen.lineControls.map((c) => c.id);
  const id = screen.folds(label)[0].own.id.slice("control-".length);
  return [drawn.slice(0, drawn.indexOf(id)).sort(), keys.slice(0, keys.indexOf(id)).sort()];
}

for (const lang of ["en", "ja"]) {
  const label = `${WORD[lang]} ▾`;
  const keys = { summary: SUMMARY[lang], original: ORIGINAL };
  for (const width of WIDTHS) {
    for (const rows of [true, false]) {
      for (const place of PLACES) {
        const at = `${lang}, width ${width}, ${rows ? "rows" : "no rows"}, ${place.name}`;
        test(`${at}: closed at first, a press shows the summary and the original, another hides them`, async () => {
          const plain = await shown(lang, place, null, width, rows);
          const today = plain.texts();
          assert.equal(count(today, label), 0);
          const screen = await shown(lang, place, keys, width, rows);
          const closed = screen.texts();
          assert.equal(screen.folds(label).length, 1);
          // A closed card adds the button's words and nothing else.
          assert.deepEqual(closed.filter((x) => x !== label), today);
          const [drawn, walked] = before(screen, label);
          assert.deepEqual(walked, drawn);
          const runs = host.runs;
          screen.toggle(label);
          const opened = screen.texts();
          assert.equal(count(opened, SUMMARY[lang]), 1);
          assert.equal(count(opened, ORIGINAL), 1);
          assert.ok(opened.indexOf(label) < opened.indexOf(SUMMARY[lang]));
          assert.ok(opened.indexOf(SUMMARY[lang]) < opened.indexOf(ORIGINAL));
          screen.toggle(label);
          assert.deepEqual(screen.texts(), closed);
          assert.equal(host.runs, runs, "no verb is run");
        });
      }
    }

    for (const place of PLACES.filter((p) => p.detail)) {
      test(`${lang}, width ${width}, ${place.name}: the button ends the detail line, beside it`, async () => {
        const screen = await shown(lang, place, keys, width);
        const texts = screen.texts();
        assert.equal(texts.indexOf(label), texts.findIndex((x) => x.includes("Zq detail line")) + 1);
        assert.equal(holding(screen, "Zq detail line", label).own.row, true);
      });
    }

    test(`${lang}, width ${width}: an Issue of an opened group of a range has the button too`, async () => {
      const d = base(lang);
      const { g } = openTask(d.model);
      const group = g.groups.folded.find((x) => x.issues.length > 0) ?? g.groups.open.find((x) => x.issues.length > 0 && !g.active.some((a) => x.issues.includes(a.issue)));
      assert.ok(group, "a group of Issues that are not open tasks");
      Object.assign(g.items.find((x) => x.issue === group.issues[0]), keys);
      const screen = await open(d, width);
      assert.equal(screen.folds(label).length, 0);
      screen.press(`fold:${g.id}:${group.key}`);
      screen.toggle(label);
      assert.equal(count(screen.texts(), SUMMARY[lang]), 1);
      assert.equal(count(screen.texts(), ORIGINAL), 1);
    });

    test(`${lang}, width ${width}: in a range's approval the Issue's line stays, and the button adds its summary`, async () => {
      const d = base(lang, "model-range-approve-eaa95bb");
      const w = d.model.ranges.find((x) => x.id === 118).proposal.would_start[0];
      // makiba writes the original title into this line's detail too.
      w.detail = ORIGINAL;
      Object.assign(w, keys);
      const screen = await open(d, width);
      screen.press("range-approve:118");
      const closed = screen.texts();
      assert.equal(count(closed, ORIGINAL), 1);
      assert.equal(count(closed, SUMMARY[lang]), 0);
      assert.equal(screen.folds(label).length, 1);
      const [drawn, walked] = before(screen, label);
      assert.deepEqual(walked, drawn);
      const runs = host.runs;
      screen.toggle(label);
      assert.equal(count(screen.texts(), ORIGINAL), 2);
      assert.equal(count(screen.texts(), SUMMARY[lang]), 1);
      assert.ok(screen.controls().some((e) => e.own.id === "control-range-send"), "the confirmation stays open");
      screen.toggle(label);
      assert.deepEqual(screen.texts(), closed);
      assert.equal(host.runs, runs, "no verb is run");
    });

    const ready = PLACES.find((p) => p.name === "a ready row");
    const answer = PLACES.find((p) => p.name === "an answer card");

    test(`${lang}, width ${width}: without original the screen is drawn as before`, async () => {
      for (const place of PLACES) {
        const today = (await shown(lang, place, null, width)).texts();
        for (const none of [{ summary: SUMMARY[lang] }, { summary: null, original: null }]) {
          const screen = await shown(lang, place, none, width);
          assert.deepEqual(screen.texts(), today, `${place.name} ${JSON.stringify(none)}`);
        }
      }
    });

    test(`${lang}, width ${width}: with no word from the model the button reads its record name`, async () => {
      const d = placed(lang, ready, keys);
      delete d.model.summary_words;
      const screen = await open(d, width);
      assert.equal(screen.folds("summary.open ▾").length, 1);
    });

    test(`${lang}, width ${width}: original alone is shown; a value that cannot be read is a mark`, async () => {
      const alone = await open(placed(lang, ready, { original: ORIGINAL }), width);
      alone.toggle(label);
      assert.equal(count(alone.texts(), ORIGINAL), 1);
      const badSummary = await open(placed(lang, ready, { original: ORIGINAL, summary: 5 }), width);
      assert.equal(count(badSummary.texts(), "not readable: ready.rows[0].summary"), 1);
      badSummary.toggle(label);
      assert.equal(count(badSummary.texts(), ORIGINAL), 1);
      for (const original of [5, ""]) {
        const bad = await open(placed(lang, ready, { original, summary: SUMMARY[lang] }), width);
        assert.equal(count(bad.texts(), "not readable: ready.rows[0].original"), 1);
        assert.equal(bad.folds(label).length, 0);
        assert.equal(count(bad.texts(), SUMMARY[lang]), 0);
      }
    });

    test(`${lang}, width ${width}: the same words on a card's entry and its Issue are shown once`, async () => {
      const d = placed(lang, answer, keys);
      d.model.answers.entries[0].issue = { repo: "example-org/loom", number: 117, title: "Zq title", ...keys };
      const screen = await open(d, width);
      assert.equal(screen.folds(label).length, 1);
      screen.toggle(label);
      assert.equal(count(screen.texts(), SUMMARY[lang]), 1);
      assert.equal(count(screen.texts(), ORIGINAL), 1);
    });

    test(`${lang}, width ${width}: two rows of one ref are told apart by what they hold`, async () => {
      const d = placed(lang, ready, keys);
      Object.assign(d.model.ready.rows[1], { ref: d.model.ready.rows[0].ref, original: "Zq another title", summary: "Zq another summary" });
      const screen = await open(d, width);
      screen.toggle(label, 0);
      const swapped = structuredClone(d);
      swapped.model.ready.rows.splice(0, 2, swapped.model.ready.rows[1], swapped.model.ready.rows[0]);
      await screen.refresh(swapped);
      assert.equal(count(screen.texts(), ORIGINAL), 1);
      assert.equal(count(screen.texts(), "Zq another title"), 0);
    });

    test(`${lang}, width ${width}: an open summary follows its row, outlives a Refresh and closes on a settings change`, async () => {
      const d = placed(lang, ready, keys);
      Object.assign(d.model.ready.rows[1], { original: "Zq another title", summary: "Zq another summary" });
      const screen = await open(d, width);
      screen.toggle(label, 0);
      const swapped = structuredClone(d);
      swapped.model.ready.rows.splice(0, 2, swapped.model.ready.rows[1], swapped.model.ready.rows[0]);
      await screen.refresh(swapped);
      assert.equal(count(screen.texts(), ORIGINAL), 1);
      assert.equal(count(screen.texts(), "Zq another title"), 0);
      screen.screen.settingsChanged(screen.cx);
      await screen.refresh(swapped);
      assert.equal(count(screen.texts(), ORIGINAL), 0);
    });
  }

  test(`${lang}: the keys' cursor on a ready row's button scrolls its row into view`, async () => {
    const d = base(lang);
    Object.assign(d.model.ready.rows[3], keys);
    const screen = await open(d, null);
    screen.draw();
    const asked = () => screen.screen.readyScroll[NODE].calls.filter((c) => c[0] === "scroll_to_item").map((c) => c[1]);
    const size = screen.screen.lineControls.length;
    let before = 0;
    for (let i = 0; i < size; i += 1) {
      before = asked().length;
      screen.screen.rootTab(false, screen.cx);
      if (screen.screen.lineControls[screen.screen.keyCursor]?.label === label) break;
      screen.draw();
    }
    assert.equal(screen.screen.lineControls[screen.screen.keyCursor]?.label, label);
    // The step that reaches the button asks for the row itself.
    assert.deepEqual(asked().slice(before), [3]);
  });
}

test("scrub replaces original and summary with placeholders", () => {
  const out = scrub({ model: { ready: { rows: [{ title: "Real title", original: "Real original", summary: "Real summary" }] } } });
  const [row] = out.model.ready.rows;
  assert.match(row.original, /^Title [0-9]+$/);
  assert.match(row.summary, /^Text [0-9]+$/);
});
