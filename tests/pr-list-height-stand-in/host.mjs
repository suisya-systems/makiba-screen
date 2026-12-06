// A stand-in of herdr-app's modules (gpui-kit, gpui-base, herdr) for
// tests/pr-list-height.test.js (Issue #134): main.js's render() runs under
// node, and each element keeps its id, its children in order and the other
// calls made on it (TREE), so a test reads what stands in what. A Scrollbar
// is an element whose record names the area it was made for (bar).
export const TREE = Symbol("tree");

function element(value = "", bar = null) {
  const own = { id: null, kids: [], calls: [], bar };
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
      if (prop === "child" || prop === "children")
        return (...args) => {
          for (const a of args.flat(Infinity)) if (a !== null && a !== undefined && a !== false) own.kids.push(a);
          return el;
        };
      return (...args) => {
        if (typeof prop === "string") own.calls.push([prop, ...args]);
        return el;
      };
    },
    apply() {
      return el;
    },
  });
  return el;
}

const anyStatic = new Proxy({}, { get: () => () => element() });

export class View {}
export const div = () => element();
export const v_flex = () => element();
export const h_flex = () => element();
export const TextView = anyStatic;
export const Input = anyStatic;
export const ScrollHandle = anyStatic;
export const Scrollbar = {
  new: (id) => element("", { axis: "both", id }),
  vertical: (id) => element("", { axis: "vertical", id }),
  horizontal: (id) => element("", { axis: "horizontal", id }),
};
export const InputState = { new: (o) => element(o && typeof o.value === "string" ? o.value : "") };

const host = { stdout: "" };
export function setAnswer(stdout) {
  host.stdout = stdout;
}
export const exec = async () => ({ code: 0, stdout: host.stdout, stderr: "" });
export const theme = () => ({ background: "#fafaf9", foreground: "#1c1917", border: "#e7e5e4", muted: "#78716c" });
export const machines = () => [];
export const checking = () => false;
export const run = () => {};
export const terminals = () => [];
export const panes = () => [];
export const settings = () => ({});
export const nextCommand = () => new Promise(() => {});
