// A stand-in of herdr-app's modules (gpui-kit, gpui-base, herdr) for
// tests/reread.test.js (Issues #101, #104): a copy of
// tests/acts-stand-in/host.mjs (every element method returns the element and
// `when` runs its branch, so main.js's render() runs under node; `exec`
// records every call and answers `screen model` and `answer` as the test
// set), where `screen model` may also be held: setModel takes the stdout or
// a function of the call that returns it or a promise of it, so a test can
// keep a read out while it ticks, presses or ends an act.
// counts.texts: every string handed to an element, for the words drawn.
export const counts = { texts: [] };

function element(value = "") {
  const el = new Proxy(function () {}, {
    get(_t, prop) {
      if (prop === Symbol.toPrimitive) return () => "";
      if (prop === "then") return undefined;
      if (prop === "value") return () => value;
      if (prop === "when") return (c, f, g) => (c ? f(el) : typeof g === "function" ? g(el) : el);
      if (prop === "when_some") return (v, f) => (v !== null && v !== undefined ? f(el, v) : el);
      return (...args) => {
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

/** Every exec call, in order: {program, args, opts}. */
export const calls = [];
const host = { model: "", answer: () => ({ code: 0, stdout: "", stderr: "" }), theme: {} };
export function setModel(stdout) {
  host.model = stdout;
}
/** What `answer` gives: a function of the call returning a result or a promise. */
export function setAnswer(f) {
  host.answer = f;
}
export function setTheme(t) {
  host.theme = t;
}
export const exec = async (program, args, opts) => {
  calls.push({ program, args: [...(args || [])], opts: { ...(opts || {}) } });
  if (Array.isArray(args) && args[0] === "screen" && args[1] === "model") {
    const stdout = typeof host.model === "function" ? await host.model({ program, args, opts }) : host.model;
    return { code: 0, stdout, stderr: "" };
  }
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
// herdr-app's nextCommand waits for a command; this one never answers.
export const nextCommand = () => new Promise(() => {});
