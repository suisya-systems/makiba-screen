// A stand-in of herdr-app's modules (gpui-kit, gpui-base, herdr) for
// tests/acts-click.test.js (Issue #95): as tests/acts-stand-in/host.mjs,
// every element method returns the element and `when` runs its branch, so
// main.js's render() runs under node; and here each element keeps the id
// it was given and the handlers it was handed (on_click, on_key_down), so a
// test presses a drawn control the way herdr-app does: through the click
// handler of the element with that id, from the last render. `exec` records
// every call and answers `screen model` and `answer` as the test set.
// Each element also keeps its children and its text colour (TREE), so a
// test reads what render() places, and where.
export const drawn = { byId: new Map(), keyDown: [] };

// TREE marks an element's own record: its id, its children (elements and
// strings, in order), so a test reads what the screen actually places.
export const TREE = Symbol("tree");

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

export class View {}
export const div = () => element();
export const v_flex = () => element();
export const h_flex = () => element();
export const TextView = anyStatic;
export const Input = anyStatic;
export const ScrollHandle = anyStatic;
export const InputState = { new: (o) => element(o && typeof o.value === "string" ? o.value : "") };

/** Every exec call, in order: {program, args, opts}. */
export const calls = [];
const host = { model: "", answer: () => ({ code: 0, stdout: "", stderr: "" }), theme: {} };
export function setModel(stdout) {
  host.model = stdout;
}
export function setAnswer(f) {
  host.answer = f;
}
export function setTheme(t) {
  host.theme = t;
}
export const exec = async (program, args, opts) => {
  calls.push({ program, args: [...(args || [])], opts: { ...(opts || {}) } });
  if (Array.isArray(args) && args[0] === "screen" && args[1] === "model") return { code: 0, stdout: host.model, stderr: "" };
  if (Array.isArray(args) && args[0] === "answer") return host.answer({ program, args, opts });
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
