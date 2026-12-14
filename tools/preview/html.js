// The element tree main.js built under the preview's stand-in
// (tools/preview/host.js), written as one standalone HTML page (Issue #223).
//
// Each element becomes a <div> whose style is its own style calls, in the
// order the screen made them, each turned into the CSS that gpui-kit.d.ts
// gives for it (its sizes in px, its Tailwind references); each string
// child is a <span> of its own, as gpui draws each string child as a text
// element of its own. The page adds no word and no colour: its only own
// style is the box model gpui lays out with (border-box, no margins),
// text that keeps its spaces and wraps, the width the screen was drawn
// at and the mods' font. A style call the table below does not know, and a colour the
// screen asked for that the host theme did not give, are drawn as nothing
// and named in the notes, so nothing is left out unsaid.
import { recordOf } from "./host.js";

const px = (v) => (typeof v === "number" ? `${v}px` : v);
const len = (prop) => (v) => [[prop, px(v)]];
const fixed = (...pairs) => () => pairs;
const color = (prop) => (c) => [[prop, c]];

// gpui-kit.d.ts: text_xs 0.75rem, text_sm 0.875rem, text_base 1rem,
// text_lg 1.125rem, text_xl 1.25rem, text_2xl 1.5rem, text_3xl 1.875rem
// (Tailwind's font sizes, which its docs link); the rounded_* sizes and
// shadow_sm as its docs give them.
const STYLE = {
  bg: color("background"),
  text_color: color("color"),
  border_color: color("border-color"),
  border: (n) => [["border-width", px(n)], ["border-style", "solid"]],
  p: len("padding"),
  px: (v) => [["padding-left", px(v)], ["padding-right", px(v)]],
  py: (v) => [["padding-top", px(v)], ["padding-bottom", px(v)]],
  pl: len("padding-left"),
  pr: len("padding-right"),
  pt: len("padding-top"),
  pb: len("padding-bottom"),
  gap: len("gap"),
  gap_x: len("column-gap"),
  gap_y: len("row-gap"),
  w: len("width"),
  h: len("height"),
  min_w: len("min-width"),
  min_h: len("min-height"),
  max_w: len("max-width"),
  max_h: len("max-height"),
  w_full: fixed(["width", "100%"]),
  h_full: fixed(["height", "100%"]),
  size_full: fixed(["width", "100%"], ["height", "100%"]),
  min_h_0: fixed(["min-height", "0"]),
  min_w_0: fixed(["min-width", "0"]),
  flex_1: fixed(["flex", "1 1 0%"]),
  flex_auto: fixed(["flex", "1 1 auto"]),
  flex_none: fixed(["flex", "none"]),
  flex_grow: fixed(["flex-grow", "1"]),
  flex_shrink: fixed(["flex-shrink", "1"]),
  flex_shrink_0: fixed(["flex-shrink", "0"]),
  flex_wrap: fixed(["flex-wrap", "wrap"]),
  items_center: fixed(["align-items", "center"]),
  items_start: fixed(["align-items", "flex-start"]),
  items_end: fixed(["align-items", "flex-end"]),
  items_stretch: fixed(["align-items", "stretch"]),
  justify_between: fixed(["justify-content", "space-between"]),
  justify_end: fixed(["justify-content", "flex-end"]),
  justify_start: fixed(["justify-content", "flex-start"]),
  justify_center: fixed(["justify-content", "center"]),
  ml_auto: fixed(["margin-left", "auto"]),
  rounded: len("border-radius"),
  rounded_sm: fixed(["border-radius", "2px"]),
  rounded_md: fixed(["border-radius", "6px"]),
  rounded_lg: fixed(["border-radius", "8px"]),
  rounded_full: fixed(["border-radius", "9999px"]),
  shadow_sm: fixed(["box-shadow", "0 1px 2px 0 rgb(0 0 0 / 0.05)"]),
  font_family: (f) => [["font-family", `"${String(f).replace(/["\\<>]/g, "")}"`]],
  font_weight: (n) => [["font-weight", String(n)]],
  font_light: fixed(["font-weight", "300"]),
  font_normal: fixed(["font-weight", "400"]),
  font_medium: fixed(["font-weight", "500"]),
  font_semibold: fixed(["font-weight", "600"]),
  font_bold: fixed(["font-weight", "700"]),
  text_xs: fixed(["font-size", "0.75rem"]),
  text_sm: fixed(["font-size", "0.875rem"]),
  text_base: fixed(["font-size", "1rem"]),
  text_lg: fixed(["font-size", "1.125rem"]),
  text_xl: fixed(["font-size", "1.25rem"]),
  text_2xl: fixed(["font-size", "1.5rem"]),
  text_3xl: fixed(["font-size", "1.875rem"]),
  text_size: len("font-size"),
  line_height: (v) => [["line-height", typeof v === "number" ? String(v) : v]],
  opacity: (v) => [["opacity", String(v)]],
  relative: fixed(["position", "relative"]),
  absolute: fixed(["position", "absolute"]),
  inset_0: fixed(["inset", "0"]),
  top_0: fixed(["top", "0"]),
  bottom_0: fixed(["bottom", "0"]),
  left_0: fixed(["left", "0"]),
  right_0: fixed(["right", "0"]),
  top: len("top"),
  bottom: len("bottom"),
  left: len("left"),
  right: len("right"),
  overflow_hidden: fixed(["overflow", "hidden"]),
  overflow_y_scroll: fixed(["overflow-y", "auto"]),
  overflow_y_scrollbar: fixed(["overflow-y", "auto"]),
  overflow_x_scroll: fixed(["overflow-x", "auto"]),
  cursor_pointer: fixed(["cursor", "pointer"]),
  cursor_text: fixed(["cursor", "text"]),
};

// Calls that change no look in a still picture: ids, handlers, focus, keys,
// scrolling handles and what a text view accepts.
const QUIET = new Set([
  "id",
  "on_click",
  "on_hover",
  "on_key_down",
  "on_action",
  "on_size_change",
  "on_mouse_down",
  "on_mouse_up",
  "hover",
  "track_focus",
  "track_scroll",
  "tab_index",
  "tab_stop",
  "key_context",
  "selectable",
  "raw_html",
]);

// Each kind's layout (gpui-kit.d.ts: h_flex "lays children out in a row,
// centered on the cross axis"; v_flex "lays children out in a column,
// stretching them across the cross axis").
const KIND = {
  div: [],
  input: [],
  v_flex: [["display", "flex"], ["flex-direction", "column"]],
  h_flex: [["display", "flex"], ["flex-direction", "row"], ["align-items", "center"]],
};

// A CSS value made only of what a length, a colour or a font name holds.
const SAFE = /^[#a-zA-Z0-9.%() ,/"_-]*$/;

const escapeText = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const escapeAttr = (s) => escapeText(s).replace(/"/g, "&quot;");

/** The first words under an element, to name it in a note. */
function wordsUnder(x, max = 40) {
  const out = [];
  const walk = (k) => {
    if (out.join(" ").length > max) return;
    if (typeof k === "string") out.push(k);
    const own = recordOf(k);
    if (own) own.kids.forEach(walk);
  };
  walk(x);
  const s = out.join(" ");
  return s.length > max ? `${s.slice(0, max)}…` : s;
}

/**
 * The page for `root`, the tree main.js's render() returned, drawn `width`
 * px wide in the mods' font `font` (herdr-app's AGENTS.md: `ui_font`,
 * Herdr's own Geist when the layout and settings.json set none). `shown`: null for the whole screen, or the elements of the part
 * to show: every element on the way to them keeps its own look, and the
 * rest is taken out of a column (it would only push the part down) or left
 * invisible in a row (where it holds the part's width).
 * @returns {{html: string, notes: string[]}}
 */
export function pageOf(root, width, shown = null, font = "Geist") {
  const notes = new Set();
  // Calls handed no value (a host theme colour not given): name -> {n, first}.
  const unset = new Map();
  const keep = new Set();
  const inside = new Set();
  if (shown !== null) {
    const parts = new Set(shown.map(recordOf));
    const walk = (x, up) => {
      const own = recordOf(x);
      if (!own) return false;
      if (parts.has(own)) {
        for (const a of up) keep.add(a);
        inside.add(own);
        return true;
      }
      let found = false;
      for (const k of own.kids) found = walk(k, [...up, own]) || found;
      return found;
    };
    walk(root, []);
  }
  // whole: x and everything under it is drawn as the screen built it (the
  // part, or a box left out or invisible: its own hide style is inherited,
  // and what is in it keeps its size).
  const draw = (x, hide, whole) => {
    if (typeof x === "string") return `<span${hide ? ` style="${hide}"` : ""}>${escapeText(x)}</span>`;
    const own = recordOf(x);
    if (!own) {
      notes.add(`not an element or words, drawn as nothing: ${typeof x}`);
      return "";
    }
    const css = [...(KIND[own.kind] ?? [])];
    for (const [name, args] of own.calls) {
      if (QUIET.has(name)) continue;
      const f = STYLE[name];
      if (f === undefined) {
        notes.add(`not drawn by the preview: ${name}(${args.map((a) => JSON.stringify(a)).join(", ")})`);
        continue;
      }
      if (args.length > 0 && (args[0] === undefined || args[0] === null)) {
        const was = unset.get(name);
        unset.set(name, was ? { ...was, n: was.n + 1 } : { n: 1, first: wordsUnder(x) });
        continue;
      }
      for (const [p, v] of f(...args)) {
        if (typeof v !== "string" || !SAFE.test(v)) notes.add(`not a CSS value, drawn as nothing: ${name}(${JSON.stringify(v)})`);
        else css.push([p, v]);
      }
    }
    const row = css.some(([p, v]) => p === "flex-direction" && v === "row");
    const kids = own.kids.map((k) => {
      if (shown === null || whole || inside.has(own)) return draw(k, "", true);
      const ko = recordOf(k);
      if (ko !== null && (keep.has(ko) || inside.has(ko))) return draw(k, "", false);
      return draw(k, row ? "visibility:hidden" : "display:none", true);
    });
    if (own.kind === "input" && own.input !== null) kids.push(`<span>${escapeText(String(own.input.value() ?? ""))}</span>`);
    const style = [...css.map(([p, v]) => `${p}:${v}`), ...(hide ? [hide] : [])].join(";");
    return `<div${style ? ` style="${escapeAttr(style)}"` : ""}>${kids.join("")}</div>`;
  };
  const body = draw(root, "", shown === null);
  for (const [name, { n, first }] of unset) notes.add(`${name} was handed no value ${n} time(s), drawn as nothing (a host theme colour not given? first on "${first}")`);
  const html = [
    "<!doctype html>",
    '<html><head><meta charset="utf-8">',
    "<style>*{box-sizing:border-box;margin:0}body{margin:0}span{white-space:pre-wrap;overflow-wrap:anywhere}</style>",
    "</head><body>",
    `<div style="${escapeAttr(`width:${Number(width)}px;${STYLE.font_family(font)[0].join(":")}`)}">${body}</div>`,
    "</body></html>",
    "",
  ].join("\n");
  return { html, notes: [...notes] };
}
