// A stand-in of herdr-app's modules (gpui-kit, gpui-base, herdr) for
// tests/cost.test.js (Issue #274). Each element keeps its id, size, ground,
// ink, border and handlers, so a test sees what a render drew: the words, the
// pieces of a bar, and what a press or a key reaches.

const NODE = Symbol("node");
const KEPT = new Set(["h", "w", "bg", "text_color", "border", "border_color", "gap"]);
const HANDLERS = new Set(["on_click", "on_key_down", "on_size_change"]);

function element() {
  const own = { id: null, kids: [], style: {}, on: {}, held: false };
  const el = new Proxy(function () {}, {
    get(_t, prop) {
      if (prop === Symbol.toPrimitive) return () => "";
      if (prop === "then") return undefined;
      if (prop === NODE) return own;
      if (prop === "when") return (c, f, g) => (c ? f(el) : typeof g === "function" ? g(el) : el);
      if (prop === "when_some") return (v, f) => (v !== null && v !== undefined ? f(el, v) : el);
      if (prop === "id") return (id) => ((own.id = id), el);
      if (KEPT.has(prop)) return (v) => ((own.style[prop] = v), el);
      if (HANDLERS.has(prop)) return (f) => ((own.on[prop] = f), el);
      if (prop === "on_action") return (action, f) => ((own.on[action] = f), el);
      // Whether a left press here is kept from dragging the window.
      if (prop === "on_mouse_down")
        return (which, f) => {
          if (which === "left") f({}, { stop_propagation: () => (own.held = true) });
          return el;
        };
      if (prop === "child" || prop === "children")
        return (...args) => {
          for (const a of args.flat(Infinity)) if (a !== null && a !== undefined && a !== false) own.kids.push(a);
          return el;
        };
      return () => el;
    },
    apply: () => el,
  });
  return el;
}

const nodeOf = (x) => (x !== null && (typeof x === "function" || typeof x === "object") ? x[NODE] ?? null : null);

/** Every node under `root`, itself first, in the order they stand: {id, kids, style, on, held}; words are strings. */
export function nodes(root) {
  const out = [];
  const walk = (x) => {
    if (typeof x === "string" || typeof x === "number") return void out.push(String(x));
    const n = nodeOf(x);
    if (n === null) return;
    out.push(n);
    n.kids.forEach(walk);
  };
  walk(root);
  return out;
}

/** The words under `root`, in order. */
export const words = (root) => nodes(root).filter((n) => typeof n === "string");

/** The words under one node of nodes(). */
export const wordsOf = (node) => node.kids.flatMap((k) => words(k));

/** Every node under one node of nodes(), in order. */
export const under = (node) => node.kids.flatMap((k) => nodes(k));

const anyStatic = new Proxy({}, { get: () => () => element() });

function inputState(o) {
  let text = o && typeof o.value === "string" ? o.value : "";
  const handlers = new Map();
  return {
    value: () => text,
    set_value: (v) => (text = String(v)),
    focus() {},
    blur() {},
    on(event, f) {
      handlers.set(event, [...(handlers.get(event) || []), f]);
      return true;
    },
    /** The person types: the text becomes `v` and `change` is heard. */
    edit(v, cx) {
      text = String(v);
      for (const f of handlers.get("change") || []) f({}, cx);
    },
  };
}

export class View {}
export const div = () => element();
export const v_flex = () => element();
export const h_flex = () => element();
export const TextView = anyStatic;
export const Input = anyStatic;
export const ScrollHandle = anyStatic;
export const InputState = { new: inputState };

/** One view's focus handle. */
let holder = null;
export function focusHandle() {
  const h = { is_focused: () => holder === h, focus: () => (holder = h) };
  return h;
}

/** Every overlay opened and closed, and the props of the copy being made. */
export const overlays = { opened: [], closed: [], props: null };
export const openOverlay = (spec) => {
  overlays.opened.push(spec);
  return `overlay-${overlays.opened.length}`;
};
export const closeOverlay = (id) => void overlays.closed.push(id);
export const props = () => overlays.props;

/** Every exec call's arguments, and what `screen model` answers next (a string, or a function that may throw). */
export const calls = [];
export const answer = { model: "" };
export const colours = { theme: {} };
export const exec = async (_program, args) => {
  calls.push([...(args || [])]);
  if (args[0] === "screen" && args[1] === "model") {
    const out = typeof answer.model === "function" ? answer.model() : answer.model;
    return { code: 0, stdout: out, stderr: "" };
  }
  return { code: 2, stdout: "", stderr: "stand-in: not a verb this test answers" };
};
export const theme = () => colours.theme;
export const machines = () => [];
export const checking = () => false;
export const run = () => {};
export const terminals = () => [];
export const panes = () => [];
export const settings = () => ({});
export const nextCommand = () => new Promise(() => {});
