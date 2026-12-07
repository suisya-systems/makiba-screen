// Issue #164: a click on the conversation panel's buttons moves the keys'
// cursor to the pressed button, as a click on the sidebar's entries does, and
// the chosen size is plain to see wherever the cursor is.
//
// The real main.js is drawn over a stand-in of herdr-app's modules that keeps
// each element's calls and children. The cursor is read as the person sees it
// (the one button with the green border), and so is the chosen size (the one
// size button with a strong mark that is not green).
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";
import { SCREEN_DARK, SCREEN_LIGHT } from "../makiba-screen/look.js";

const NODE = Symbol("node");
const THEMES = {
  light: { own: SCREEN_LIGHT, theme: { background: "#fafaf9", foreground: "#1c1917", border: "#e7e5e4", muted: "#78716c", hover: "#eeeeee" } },
  dark: { own: SCREEN_DARK, theme: { background: "#1c1917", foreground: "#fafaf9", border: "#44403c", muted: "#a8a29e", hover: "#292524" } },
};
const AT = "makiba/t1";
const SCREEN = { pane: "p1", tab: "tab1", mod: "makiba-screen", terminal: null };
const BELOW = { pane: "p9", tab: "tab1", terminal: AT };
const SECRETARY = { name: "secretary", address: AT };
const host = { stdout: "", theme: THEMES.light.theme, terminals: [SECRETARY], panes: [], ran: [], execs: [] };

function element(value = "") {
  const own = { kids: [], calls: [], id: null, click: null, keys: null };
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
      if (prop === "on_key_down") return (f) => ((own.keys = f), el);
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
globalThis.panelCursorHost = {
  View: class {},
  div: () => element(),
  v_flex: () => element(),
  h_flex: () => element(),
  TextView: anyStatic,
  Input: anyStatic,
  ScrollHandle: anyStatic,
  Scrollbar: anyStatic,
  InputState: { new: (o) => element(o && typeof o.value === "string" ? o.value : "") },
  exec: async (_program, args) => {
    host.execs.push(args);
    return args[0] === "screen" ? { code: 0, stdout: host.stdout, stderr: "" } : { code: 0, stdout: "", stderr: "" };
  },
  theme: () => host.theme,
  machines: () => [],
  checking: () => false,
  run: (name) => {
    host.ran.push(name);
    if (name === "terminal.keep") host.panes = [SCREEN, BELOW];
    if (name === "terminal.park") host.panes = [SCREEN];
  },
  terminals: () => host.terminals,
  panes: () => host.panes,
  settings: () => ({}),
  nextCommand: () => new Promise(() => {}),
};
const asUrl = (text) => `data:text/javascript,${encodeURIComponent(text)}`;
const HOST = asUrl(Object.keys(globalThis.panelCursorHost).map((k) => `export const ${k} = globalThis.panelCursorHost.${k};`).join("\n"));
register(
  asUrl(`export async function resolve(spec, ctx, next) {
    if (spec === "gpui-kit" || spec === "gpui-base" || spec === "herdr") return { url: ${JSON.stringify(HOST)}, shortCircuit: true };
    return next(spec, ctx);
  }`),
);
const { default: MakibaScreen } = await import("../makiba-screen/main.js");

const node = (x) => (x && (typeof x === "function" || typeof x === "object") ? x[NODE] : undefined);
function all(root) {
  const n = node(root);
  return n ? [n, ...n.kids.flatMap(all)] : [];
}

function contrast(a, b) {
  const lum = (hex) => {
    const n = parseInt(hex.slice(1, 7), 16);
    const [r, g, bl] = [n >> 16, (n >> 8) & 255, n & 255].map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

async function screenAt(width, name = "light", fixture = "model-interface-2-answers-ranges.json") {
  const { own, theme } = THEMES[name];
  Object.assign(host, { theme, terminals: [SECRETARY], panes: [SCREEN], ran: [], execs: [] });
  host.stdout = readFileSync(new URL(`./fixtures/${fixture}`, import.meta.url), "utf8");
  globalThis.localStorage = { getItem: () => JSON.stringify({ program: "/abs/makiba", prefixText: "" }), setItem() {} };
  const spawned = [];
  const timers = [];
  const cx = {
    notify() {},
    focus_handle: () => ({ is_focused: () => true, focus() {} }),
    timer: { every: (_ms, f) => timers.push([_ms, f]) },
    bind_keys() {},
    stop_propagation() {},
    open_url() {},
    spawn: (f) => spawned.push(f(cx)),
  };
  const screen = new MakibaScreen();
  screen.init({}, cx);
  let done = 1; // The first spawn is the command loop, which never ends.
  const settle = async () => {
    while (done < spawned.length) await spawned[done++];
  };
  await settle();
  assert.equal(screen.state.phase, "ok", screen.state.message);
  screen.screenWidth = width;
  screen.screenHeight = 600;
  let frame = [];
  const draw = () => (frame = all(screen.render(cx)));
  const buttons = () => frame.filter((n) => typeof n.id === "string" && n.id.startsWith("control-"));
  const button = (id) => {
    const b = frame.find((n) => n.id === `control-${id}`);
    assert.ok(b, `${id} is drawn`);
    return b;
  };
  const last = (n, call) => n.calls.filter((c) => c[0] === call).at(-1)?.[1];
  draw();
  const s = {
    drawn: (id) => frame.some((n) => n.id === `control-${id}`),
    ids: () => buttons().map((b) => b.id.slice("control-".length)),
    // The control with the green border.
    cursor() {
      const at = buttons().filter((b) => last(b, "border_color") === own.accent || last(b, "border_color") === own.accent_ground);
      assert.equal(at.length, 1, `one green border: ${at.map((b) => b.id)}`);
      return at[0].id.slice("control-".length);
    },
    // The buttons of the panel with a strong mark that is not the cursor's:
    // something in them other than words, clear against the button's ground
    // and not green.
    chosen: () =>
      ["quarter", "half", "whole", "close"].filter((id) => {
        const n = button(id);
        const inside = n.kids.flatMap(all);
        const painted = [...n.calls.filter((c) => c[0] === "border_color"), ...inside.flatMap((k) => k.calls.filter((c) => c[0] === "bg" || c[0] === "border_color"))];
        const green = [own.accent, own.accent_ground];
        return painted.some((c) => typeof c[1] === "string" && !green.includes(c[1]) && contrast(c[1], last(n, "bg")) >= 3);
      }),
    async click(id) {
      button(id).click({}, cx);
      draw();
      await settle();
      draw();
    },
    async key(key) {
      frame.find((n) => n.id === "root").keys({ key }, cx);
      draw();
      await settle();
      draw();
    },
    async keyTo(id) {
      for (let i = s.ids().length; i > 0 && s.cursor() !== id; i--) await s.key("right");
      assert.equal(s.cursor(), id);
    },
    // The panel's and the cursor's timers, until nothing more is under way.
    async look() {
      for (let i = 0; i < 4; i++) {
        for (const [ms, f] of timers) if (ms === 250) f(cx);
        await settle();
        draw();
      }
    },
    // The person closes the conversation's pane with herdr-app's own controls.
    async closeElsewhere() {
      host.panes = [SCREEN];
      screen.refresh(cx);
      await settle();
      draw();
      await s.look();
      assert.ok(!s.drawn("close"), "the conversation is closed");
    },
    async open() {
      await s.click("open");
      await s.look();
      assert.ok(s.drawn("close"), "the conversation is open");
    },
  };
  return s;
}

for (const name of Object.keys(THEMES)) {
  for (const width of [null, 1440]) {
    test(`${name}, width ${width}: a click on a size moves the green border there, and that size alone is marked`, async () => {
      const s = await screenAt(width, name);
      await s.open();
      assert.deepEqual(s.chosen(), ["quarter"]);
      for (const size of ["half", "whole", "quarter", "half", "half"]) {
        await s.click(size);
        assert.equal(s.cursor(), size);
        assert.deepEqual(s.chosen(), [size]);
      }
      // The keys' cursor elsewhere leaves the mark where it is.
      for (const at of ["whole", "close"]) {
        await s.key("right");
        assert.equal(s.cursor(), at);
        assert.deepEqual(s.chosen(), ["half"]);
      }
      await s.key("right");
      assert.ok(!["quarter", "half", "whole", "close"].includes(s.cursor()));
      assert.deepEqual(s.chosen(), ["half"]);
      // Enter on a size chooses it, as a click does.
      await s.keyTo("whole");
      await s.key("enter");
      assert.equal(s.cursor(), "whole");
      assert.deepEqual(s.chosen(), ["whole"]);
    });
  }
}

for (const width of [null, 1440]) {
  for (const by of ["a click", "Enter"]) {
    test(`width ${width}: ${by} on Open leaves the cursor on Quarter, and on Close on Open`, async () => {
      const s = await screenAt(width);
      const press = async (id) => {
        if (by === "a click") return s.click(id);
        await s.keyTo(id);
        await s.key("enter");
      };
      await press("open");
      assert.equal(s.cursor(), "open", "still drawn until the conversation is there");
      await s.look();
      assert.equal(s.cursor(), "quarter");
      assert.deepEqual(s.chosen(), ["quarter"]);
      await press("close");
      await s.look();
      assert.equal(s.cursor(), "open");
      assert.deepEqual(host.ran, ["terminal.keep", "pane.focus", "pane.resize", "terminal.park"], "each press runs what it ran");
    });
  }

  test(`width ${width}: a cursor the person moved away stays on its control when the conversation opens`, async () => {
    const s = await screenAt(width);
    await s.click("open");
    await s.key("left");
    const other = s.cursor();
    assert.notEqual(other, "open");
    await s.look();
    assert.ok(s.drawn("close"));
    assert.equal(s.cursor(), other);
  });

  test(`width ${width}: the conversation closed elsewhere takes a cursor on its buttons to Open, or to the first button without one`, async () => {
    for (const terminals of [[SECRETARY], []]) {
      const s = await screenAt(width);
      await s.open();
      await s.click("half");
      host.terminals = terminals;
      await s.closeElsewhere();
      assert.equal(s.drawn("open"), terminals.length > 0);
      assert.equal(s.cursor(), terminals.length > 0 ? "open" : s.ids()[0]);
    }
  });

  test(`width ${width}: a cursor on another control stays on it when the conversation closes`, async () => {
    const s = await screenAt(width);
    const other = s.ids().find((id) => id.startsWith("discuss:"));
    await s.open();
    await s.keyTo(other);
    await s.closeElsewhere();
    assert.equal(s.cursor(), other);
  });

  test(`width ${width}: a click on what acts does not leave the cursor on it`, async () => {
    const s = await screenAt(width);
    const yes = s.ids().find((id) => id.startsWith("answer-yes:"));
    await s.click(yes);
    assert.equal(s.cursor(), "act-cancel", "a doubled Enter cancels");
    await s.click("act-cancel");
    const ask = s.ids().find((id) => /^(ask|start|fail):/.test(id));
    assert.ok(ask, "a button that sends at one press is drawn");
    const at = s.cursor();
    assert.notEqual(at, ask);
    await s.click(ask);
    assert.equal(s.cursor(), at);
  });
}
