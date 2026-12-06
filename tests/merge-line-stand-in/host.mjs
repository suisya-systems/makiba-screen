// The merge approval's stand-in (tests/merge-approve-click-stand-in/), used
// as it is, with what tests/merge-line.test.js (Issue #136) needs to read the
// screen as a person does, kept too: which elements are rows, their fonts,
// and the space around and between them. An Input reads "<field>".
import { TREE, div as plainDiv, h_flex as plainRow, v_flex as plainColumn } from "../merge-approve-click-stand-in/host.mjs";
export * from "../merge-approve-click-stand-in/host.mjs";

/** How each element was drawn, by its tree: {row, font, gap, left, right, width}. */
const looks = new WeakMap();

// A length given to a style method is some space when it is above 0: a
// number, a string ("9px"), or the method's own suffix (gap_2, ml_0p5, gap_px).
function some(suffix, args) {
  if (suffix === undefined) return parseFloat(args[0]) > 0;
  return suffix === "px" || suffix === "full" || parseFloat(suffix.replace("p", ".")) > 0;
}

const SPACE = /^(gap|gap_x|m|mx|ml|mr|p|px|pl|pr|w|min_w|size)(?:_(\d+(?:p\d+)?|px|full))?$/;
const SETS = { gap: ["gap"], gap_x: ["gap"], m: ["left", "right"], mx: ["left", "right"], ml: ["left"], mr: ["right"], p: ["left", "right"], px: ["left", "right"], pl: ["left"], pr: ["right"], w: ["width"], min_w: ["width"], size: ["width"] };
const ROW = { flex: true, flex_row: true, flex_col: false };

function kept(el, row) {
  const look = { row, font: null, gap: false, left: false, right: false, width: false };
  looks.set(el[TREE], look);
  const p = new Proxy(el, {
    get(t, prop) {
      if (prop === "when") return (c, f, g) => (c ? f(p) : typeof g === "function" ? g(p) : p);
      if (prop === "when_some") return (v, f) => (v !== null && v !== undefined ? f(p, v) : p);
      const v = t[prop];
      if (typeof v !== "function") return v;
      return (...args) => {
        const space = typeof prop === "string" ? SPACE.exec(prop) : null;
        if (space) for (const k of SETS[space[1]]) look[k] = some(space[2], args);
        else if (prop === "font_family") look.font = args[0];
        else if (Object.hasOwn(ROW, prop)) look.row = ROW[prop];
        const got = v(...args);
        return got === t ? p : got;
      };
    },
  });
  return p;
}

export const div = () => kept(plainDiv(), false);
export const h_flex = () => kept(plainRow(), true);
export const v_flex = () => kept(plainColumn(), false);
export const Input = { new: () => plainDiv().child("<field>") };

const APART = { ch: " ", font: null };
const NO_LOOK = { row: false, font: null, gap: false, left: false, right: false, width: false };

/**
 * The lines a person reads under `root`, in order, however they are split
 * into elements: {text, fonts}. The children of a row read as one line (when
 * none of them holds more than one), those of anything else as one line each.
 * A run of space is one " " in text, whether it is a space character, a row's
 * gap, a margin or padding, or an empty element with a width; with none, two
 * texts touch. fonts are the fonts of the line's other characters.
 */
export function readLines(root) {
  const walk = (x, font) => {
    if (typeof x === "string" || typeof x === "number") return String(x).split("\n").map((l) => Array.from(l, (ch) => ({ ch, font })));
    if (!x || (typeof x !== "function" && typeof x !== "object") || !x[TREE]) return [];
    const look = looks.get(x[TREE]) ?? NO_LOOK;
    const kids = x[TREE].kids.map((k) => ({ lines: walk(k, look.font ?? font), look: (k && k[TREE] && looks.get(k[TREE])) || NO_LOOK }));
    let lines;
    if (look.row && kids.every((k) => k.lines.length <= 1)) {
      const line = [];
      kids.forEach((k, i) => {
        if (i > 0 && look.gap) line.push(APART);
        if (k.lines.length === 1) line.push(...k.lines[0]);
        else if (k.look.width) line.push(APART);
      });
      lines = line.some((c) => c.ch !== " ") ? [line] : [];
    } else lines = kids.flatMap((k) => k.lines);
    return lines.map((l) => [...(look.left ? [APART] : []), ...l, ...(look.right ? [APART] : [])]);
  };
  return walk(root, null).map((l) => ({
    text: l.map((c) => c.ch).join("").replace(/ +/g, " ").trim(),
    fonts: [...new Set(l.filter((c) => c.ch !== " ").map((c) => c.font))],
  }));
}
