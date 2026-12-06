// The merge approval's stand-in (tests/merge-approve-click-stand-in/), used
// as it is, with three things kept too for tests/merge-line.test.js (Issue
// #136): the font family a div was given, the gap of a row (h_flex), and the
// place of an Input among the texts (the string "<field>").
import { TREE, div as plainDiv, h_flex as plainRow } from "../merge-approve-click-stand-in/host.mjs";
export * from "../merge-approve-click-stand-in/host.mjs";

/** The font family of each drawn div, and the gap of each drawn row (0 until it is given one), by its tree. */
const fonts = new WeakMap();
const gaps = new WeakMap();

function kept(el) {
  const p = new Proxy(el, {
    get(t, prop) {
      if (prop === "font_family")
        return (f) => {
          fonts.set(t[TREE], f);
          return p;
        };
      if (prop === "gap" && gaps.has(t[TREE]))
        return (n) => {
          gaps.set(t[TREE], n);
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
export const h_flex = () => {
  const el = plainRow();
  gaps.set(el[TREE], 0);
  return kept(el);
};
export const Input = { new: () => plainDiv().child("<field>") };

/**
 * Every string placed under `root`, in order: {text, font, alone, row}. font
 * is that of the element that holds it (or null), alone is whether it is all
 * that element holds, and row is the row (h_flex) that element sits right in,
 * {gap, count} (one object per row, count its children), or null.
 */
export function placed(root) {
  const out = [];
  const walk = (x, holder, row) => {
    if (typeof x === "string") out.push({ text: x, font: fonts.get(holder) ?? null, alone: holder !== null && holder.kids.length === 1, row });
    else if (x && (typeof x === "function" || typeof x === "object") && x[TREE]) {
      const own = x[TREE];
      const inRow = holder !== null && gaps.has(holder) ? rowOf(holder) : null;
      for (const k of own.kids) walk(k, own, inRow);
    }
  };
  const rows = new Map();
  const rowOf = (tree) => {
    if (!rows.has(tree)) rows.set(tree, { gap: gaps.get(tree), count: tree.kids.length });
    return rows.get(tree);
  };
  walk(root, null, null);
  return out;
}
