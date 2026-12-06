// The merge approval's stand-in (tests/merge-approve-click-stand-in/), used
// as it is, with two things kept too for tests/merge-line.test.js (Issue
// #136): the font family a div was given, and the InputState an Input draws
// (its place among the texts is the string "<field>").
import { TREE, div as plainDiv } from "../merge-approve-click-stand-in/host.mjs";
export * from "../merge-approve-click-stand-in/host.mjs";

/** The font family of each drawn div, by its tree. */
const fonts = new WeakMap();

function kept(el) {
  const p = new Proxy(el, {
    get(t, prop) {
      if (prop === "font_family")
        return (f) => {
          fonts.set(t[TREE], f);
          return p;
        };
      const v = t[prop];
      if (typeof v !== "function") return v;
      return (...args) => {
        const got = v(...args);
        return got === t ? p : got;
      };
    },
  });
  return p;
}

export const div = () => kept(plainDiv());
export const Input = { new: () => plainDiv().child("<field>") };

/** Every string placed under `root`, in order: {text, font} (the font of the div that holds it, or null). */
export function placed(root) {
  const out = [];
  const walk = (x, font) => {
    if (typeof x === "string") out.push({ text: x, font });
    else if (x && (typeof x === "function" || typeof x === "object") && x[TREE]) for (const k of x[TREE].kids) walk(k, fonts.get(x[TREE]) ?? null);
  };
  walk(root, null);
  return out;
}
