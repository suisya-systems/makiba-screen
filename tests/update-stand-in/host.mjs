// A stand-in of herdr-app's modules (gpui-kit, gpui-base, herdr) for
// tests/update.test.js (Issue #111), copied from
// tests/setup-stand-in/host.mjs, with its `exec` answering the verbs of an
// update: `screen model`, `screen confirm` (for act "update": the line only
// when the typed text is the control's confirm id) and `upgrade` (as the
// test sets).
export const drawn = { byId: new Map(), keyDown: [], actions: new Map() };

export const TREE = Symbol("tree");

/** Who holds the keyboard: "root", an InputState, or null. */
export const keyboard = { holder: null };

/** Moves the keyboard to `next` ("root" or an InputState), firing blur and focus. */
function moveKeys(next) {
  const was = keyboard.holder;
  if (was === next) return;
  keyboard.holder = next;
  if (was && typeof was === "object") was.fire("blur");
  if (next && typeof next === "object") next.fire("focus");
}

function element(value = "") {
  const own = { id: null, kids: [], color: null, bg: null, input: null };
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
      if (prop === "bg")
        return (c) => {
          own.bg = c;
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

/** The InputState of every field placed under `root`, in order. */
export function drawnInputs(root) {
  const out = [];
  const walk = (x) => {
    if (!x || (typeof x !== "function" && typeof x !== "object") || !x[TREE]) return;
    if (x[TREE].input) out.push(x[TREE].input);
    for (const k of x[TREE].kids) walk(k);
  };
  walk(root);
  return out;
}

const anyStatic = new Proxy({}, { get: () => () => element() });

/** Every InputState made, in order, each with its calls. */
export const inputs = [];

function inputState(o) {
  let text = o && typeof o.value === "string" ? o.value : "";
  const handlers = new Map();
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
    /** The person types into this field: the text becomes `v` and `change` is heard. */
    edit(v) {
      text = String(v);
      st.fire("change");
    },
    focus() {
      st.calls.push(["focus"]);
      moveKeys(st);
    },
    blur() {
      if (keyboard.holder === st) moveKeys(null);
    },
    on(event, f) {
      handlers.set(event, [...(handlers.get(event) || []), f]);
      return true;
    },
    fire(event) {
      for (const f of handlers.get(event) || []) f({}, host.cx);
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
export const Input = {
  new(state) {
    const el = element();
    el[TREE].input = state;
    return el;
  },
};
export const ScrollHandle = anyStatic;
export const InputState = { new: inputState };

/** The root's focus handle, for cx.focus_handle(). */
export function focusHandle() {
  return {
    is_focused: () => keyboard.holder === "root",
    focus() {
      moveKeys("root");
    },
  };
}

/** Every exec call, in order: {program, args, opts}. */
export const calls = [];
const host = { models: [""], approve: () => ({ code: 0, stdout: "", stderr: "" }), theme: {}, cx: null, confirm: () => null, held: null };
/** The next `screen model` answers only once `until` resolves, with the model set by then. */
export function holdRead(until) {
  host.held = until;
}
/** The context an input's handlers are called with. */
export function setCx(cx) {
  host.cx = cx;
}
/** The model printed by `screen model`: the first one now, the next after each `setup`. */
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
  // Behind a `["…", "-e"]` prefix the verb follows the makiba program.
  const a = !Array.isArray(args) ? [] : args[0] === "-e" ? args.slice(2) : args;
  if (a[0] === "screen" && a[1] === "model") {
    const until = host.held;
    host.held = null;
    if (until !== null) await until;
    return { code: 0, stdout: host.models[0], stderr: "" };
  }
  if (a[0] === "screen" && a[1] === "confirm") {
    const got = await host.confirm(a);
    if (got !== null) return got;
    // The range's and the merge's checks of the other acts are not answered.
    const k = a[2] === "--control" ? JSON.parse(a[3]).confirm || {} : {};
    if (k.act !== "update") return { code: 0, stdout: JSON.stringify({ interface: 2, line: null }), stderr: "" };
    const typed = a[4] === "--typed" ? a[5] : null;
    const line = typed === k.id ? `makiba upgrade --version ${k.id}` : null;
    return { code: 0, stdout: JSON.stringify({ interface: 2, line }), stderr: "" };
  }
  if (a[0] === "upgrade" || a[0] === "restart" || a[0] === "answer") {
    const got = await host.approve({ program, args, opts });
    if (host.models.length > 1) host.models = host.models.slice(1);
    return got;
  }
  return { code: 2, stdout: "", stderr: `stand-in: not a verb this test answers: ${JSON.stringify(args)}` };
};
/** Answers `screen confirm` in the stand-in's place when it gives non-null. */
export function setConfirm(f) {
  host.confirm = f;
}
export const theme = () => host.theme;
export const machines = () => [];
export const checking = () => false;
export const run = () => {};
export const terminals = () => [];
export const panes = () => [];
export const settings = () => ({});
export const nextCommand = () => new Promise(() => {});
