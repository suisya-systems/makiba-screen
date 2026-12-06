// A stand-in of herdr-app's modules (gpui-kit, gpui-base, herdr) for
// tests/range-approve-click.test.js (Issue #96), copied from
// tests/acts-click-stand-in/host.mjs: every element method returns the
// element and `when` runs its branch, so main.js's render() runs under node;
// each element keeps its id, its children, its text colour and the handlers
// it was handed (on_click by id, on_key_down, on_action by action), so a
// test presses a drawn control the way herdr-app does.
//
// Added for #96: the keyboard. One flag says who holds it: the screen's
// root (its focus handle) or one InputState (focus()); the root's
// is_focused() is true only while the root holds it, as gpui-kit.d.ts says.
// An InputState keeps its text (value, set_value) and records its calls.
// `exec` records every call and answers `screen model`, `screen confirm`
// (as makiba 0.1.0's screen::confirmed does for act "approve": the line
// only when the typed text equals confirm.id) and `range approve` (as the
// test sets).
export const drawn = { byId: new Map(), keyDown: [], actions: new Map() };

export const TREE = Symbol("tree");

/** Who holds the keyboard: "root", an InputState, or null. */
export const keyboard = { holder: null };

function element(value = "") {
  const own = { id: null, kids: [], color: null };
  const el = new Proxy(function () {}, {
    get(_t, prop) {
      if (prop === Symbol.toPrimitive) return () => "";
      if (prop === "then") return undefined;
      if (prop === TREE) return own;
      if (prop === "value") return () => value;
      if (prop === "when") return (c, f, g) => (c ? f(el) : typeof g === "function" ? g(el) : el);
      if (prop === "when_some") return (v, f) => (v !== null && v !== undefined ? f(el, v) : el);
      if (prop === "id")
        return (id) => {
          own.id = id;
          return el;
        };
      if (prop === "text_color")
        return (c) => {
          own.color = c;
          return el;
        };
      if (prop === "on_click")
        return (f) => {
          if (own.id !== null) drawn.byId.set(own.id, f);
          return el;
        };
      if (prop === "on_key_down")
        return (f) => {
          drawn.keyDown.push(f);
          return el;
        };
      if (prop === "on_action")
        return (action, f) => {
          drawn.actions.set(action, f);
          return el;
        };
      if (prop === "child" || prop === "children")
        return (...args) => {
          for (const a of args.flat(Infinity)) if (a !== null && a !== undefined && a !== false) own.kids.push(a);
          return el;
        };
      return () => el;
    },
    apply() {
      return el;
    },
  });
  return el;
}

/** Every string placed under `root`, in order (what the screen draws). */
export function placedTexts(root) {
  const out = [];
  const walk = (x) => {
    if (typeof x === "string") out.push(x);
    else if (x && (typeof x === "function" || typeof x === "object") && x[TREE]) for (const k of x[TREE].kids) walk(k);
  };
  walk(root);
  return out;
}

const anyStatic = new Proxy({}, { get: () => () => element() });

/** Every InputState made, in order, each with its calls. */
export const inputs = [];

function inputState(o) {
  let text = o && typeof o.value === "string" ? o.value : "";
  const st = {
    calls: [],
    value: () => text,
    set_value(v) {
      st.calls.push(["set_value", v]);
      text = String(v);
    },
    /** The person types: the text becomes `v` (no event is needed by the screen). */
    type(v) {
      text = String(v);
    },
    focus() {
      st.calls.push(["focus"]);
      keyboard.holder = st;
    },
    blur() {
      if (keyboard.holder === st) keyboard.holder = null;
    },
    on() {
      return true;
    },
  };
  inputs.push(st);
  return st;
}

export class View {}
export const div = () => element();
export const v_flex = () => element();
export const h_flex = () => element();
export const TextView = anyStatic;
export const Input = anyStatic;
export const ScrollHandle = anyStatic;
export const InputState = { new: inputState };

/** The root's focus handle, for cx.focus_handle(). */
export function focusHandle() {
  return {
    is_focused: () => keyboard.holder === "root",
    focus() {
      keyboard.holder = "root";
    },
  };
}

/** Every exec call, in order: {program, args, opts}. */
export const calls = [];
const host = { models: [""], approve: () => ({ code: 0, stdout: "", stderr: "" }), theme: {} };
/** The model printed by `screen model`: the first one now, the next after each `range approve`. */
export function setModels(...stdouts) {
  host.models = stdouts;
}
export function setApprove(f) {
  host.approve = f;
}
export function setTheme(t) {
  host.theme = t;
}
export const exec = async (program, args, opts) => {
  calls.push({ program, args: [...(args || [])], opts: { ...(opts || {}) } });
  const a = Array.isArray(args) ? args : [];
  if (a[0] === "screen" && a[1] === "model") return { code: 0, stdout: host.models[0], stderr: "" };
  if (a[0] === "screen" && a[1] === "confirm") {
    const control = JSON.parse(a[a.indexOf("--control") + 1]);
    const typed = a[a.indexOf("--typed") + 1];
    const k = control.confirm || {};
    const ok = typeof k.id === "string" && typed === k.id && /^[0-9]+$/.test(k.id) && Number.isInteger(k.read_id) && (k.mode === "human" || k.mode === "acceptance");
    const line = ok && k.act === "approve" ? `makiba range approve ${Number(k.id)} --read ${k.read_id} --mode ${k.mode}` : null;
    return { code: 0, stdout: JSON.stringify({ interface: 2, line }), stderr: "" };
  }
  if (a[0] === "range" && a[1] === "approve") {
    const got = await host.approve({ program, args, opts });
    if (host.models.length > 1) host.models = host.models.slice(1);
    return got;
  }
  return { code: 2, stdout: "", stderr: `stand-in: not a verb this test answers: ${JSON.stringify(args)}` };
};
export const theme = () => host.theme;
export const machines = () => [];
export const checking = () => false;
export const run = () => {};
export const terminals = () => [];
export const panes = () => [];
export const settings = () => ({});
export const nextCommand = () => new Promise(() => {});
