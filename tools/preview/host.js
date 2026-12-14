// A stand-in of herdr-app's modules (gpui-kit, gpui-base, herdr) for
// tools/preview.js (Issue #223): it lets makiba-screen/main.js render under
// node and keeps what the render built, so the preview draws the screen's
// own element tree and nothing else.
//
// Every element keeps its kind (div, v_flex, h_flex, input), each style
// call in order with its arguments, and its children; `when` and
// `when_some` run their branch as gpui does (gpui-kit.d.ts). Handlers
// (on_click, on_key_down, hover, ...) are kept as calls and never run: a
// still picture presses nothing. `exec` answers `screen model` with the
// model the preview was given and refuses every other verb, so the
// screen's reads of settings and the like find nothing, as with a makiba
// that cannot answer them. `theme` is the host theme the preview was
// given.
//
// gpui-base's Scrollbar and Popup are left out: main.js draws its areas
// and its project list without them (scrollWithBar, renderProjectMenu).
export const TREE = Symbol("preview-tree");

function element(kind) {
  const own = { kind, calls: [], kids: [], input: null };
  const el = new Proxy(function () {}, {
    get(_t, prop) {
      if (prop === TREE) return own;
      if (prop === Symbol.toPrimitive) return () => "";
      if (prop === "then") return undefined;
      if (prop === "when") return (c, f, g) => (c ? f(el) : typeof g === "function" ? g(el) : el);
      if (prop === "when_some") return (v, f) => (v !== null && v !== undefined ? f(el, v) : el);
      if (prop === "child" || prop === "children")
        return (...args) => {
          for (const a of args.flat(Infinity)) if (a !== null && a !== undefined && a !== false) own.kids.push(a);
          return el;
        };
      return (...args) => {
        if (typeof prop === "string") own.calls.push([prop, args]);
        return el;
      };
    },
    apply() {
      return el;
    },
  });
  return el;
}

/** The record an element keeps, or null for anything else. */
export function recordOf(x) {
  return x !== null && (typeof x === "function" || typeof x === "object") && x[TREE] ? x[TREE] : null;
}

function inputState(o) {
  let text = o && typeof o.value === "string" ? o.value : "";
  return {
    value: () => text,
    set_value(v) {
      text = String(v);
    },
    focus() {},
    blur() {},
    on() {
      return true;
    },
  };
}

// A scroll handle whose area has never been laid out: nothing to read.
function scrollHandle() {
  return new Proxy({}, { get: () => () => null });
}

export class View {}
export const div = () => element("div");
export const v_flex = () => element("v_flex");
export const h_flex = () => element("h_flex");
export const TextView = {
  // The screen hands TextView only plain text, each Markdown sign escaped
  // with a backslash (main.js text(), plain()); a backslash before ASCII
  // punctuation is that sign itself in Markdown (CommonMark, backslash
  // escapes), so the words are drawn without it.
  markdown(_id, md) {
    const el = element("div");
    el[TREE].kids.push(String(md).replace(/\\([!-/:-@[-`{-~])/g, "$1"));
    return el;
  },
};
export const Input = {
  new(state) {
    const el = element("input");
    el[TREE].input = state;
    return el;
  },
};
export const ScrollHandle = { new: scrollHandle };
export const InputState = { new: inputState };

const host = { model: "", theme: {} };

/** The answer of `screen model`, and the host theme. */
export function setUp(model, theme) {
  host.model = model;
  host.theme = theme;
}

export const exec = async (_program, args) => {
  const a = Array.isArray(args) ? args : [];
  if (a[0] === "screen" && a[1] === "model") return { code: 0, stdout: host.model, stderr: "" };
  return { code: 2, stdout: "", stderr: "" };
};
export const theme = () => host.theme;
export const machines = () => [];
export const checking = () => false;
export const run = async () => {};
export const terminals = () => [];
export const panes = () => [];
export const settings = () => ({});
export const props = () => null;
export const focused = () => null;
export const openOverlay = () => {};
export const closeOverlay = () => {};
// herdr-app's nextCommand waits for a command; none comes.
export const nextCommand = () => new Promise(() => {});
