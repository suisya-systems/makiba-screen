// A stand-in of herdr-app's modules (gpui-kit, gpui-base, herdr) for
// tests/render.test.js: every element method returns the element, `when`
// runs its branch as gpui does, and `exec` prints the fixture the test set.
// It draws nothing; it lets main.js's render() run under node.
// counts.texts: every string handed to an element (a child's text), so a
// test can ask whether some words were drawn.
// counts.calls: how many times each element method was called (a card is
// drawn with shadow_sm, main.js card()).
export const counts = { elements: 0, texts: [], calls: {} };

function element(value = "") {
  counts.elements++;
  const el = new Proxy(function () {}, {
    get(_t, prop) {
      if (prop === Symbol.toPrimitive) return () => "";
      if (prop === "then") return undefined;
      if (prop === "value") return () => value;
      if (prop === "when") return (c, f, g) => (c ? f(el) : typeof g === "function" ? g(el) : el);
      if (prop === "when_some") return (v, f) => (v !== null && v !== undefined ? f(el, v) : el);
      return (...args) => {
        if (typeof prop === "string") counts.calls[prop] = (counts.calls[prop] ?? 0) + 1;
        for (const a of args) if (typeof a === "string") counts.texts.push(a);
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
export const InputState = { new: (o) => element(o && typeof o.value === "string" ? o.value : "") };

const host = { stdout: "", theme: {} };
export function setAnswer(stdout) {
  host.stdout = stdout;
}
export function setTheme(t) {
  host.theme = t;
}
export const exec = async () => ({ code: 0, stdout: host.stdout, stderr: "" });
export const theme = () => host.theme;
export const machines = () => [];
export const checking = () => false;
export const run = () => {};
export const terminals = () => [];
export const panes = () => [];
export const settings = () => ({});
// herdr-app's nextCommand waits for a command; this one never answers.
export const nextCommand = () => new Promise(() => {});
