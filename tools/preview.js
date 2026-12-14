// A preview of the screen drawn by the screen's own code (Issue #223).
//
//   node tools/preview.js --model <file> [--merge <file or JSON>]...
//     [--part <method>] [--having <words>] [--width one|two|wide|<px>]
//     [--theme <file or JSON>] [--font <name>] [--out <file>]
//
// It loads makiba-screen/main.js under a stand-in of herdr-app's modules
// (tools/preview/host.js), lets the screen read the model as the answer of
// `makiba screen model`, renders it once at the width, and writes the tree
// the render built as one standalone HTML page (tools/preview/html.js):
// every word, colour and box in it is one the screen drew. docs/preview.md
// says how to use it; nothing here runs makiba or reaches herdr-app.
//
// --model: a recorded answer of `makiba screen model`, such as the files
//   under tests/fixtures/ or reference/makiba/; its words are in makiba's
//   language, so the recording chooses the language.
// --merge: a JSON object merged into the model's answer, objects key by
//   key, anything else replaced (a sample field on a recording); repeatable.
// --part: a MakibaScreen method that draws a part (waitingCards,
//   renderAnswers, renderTop, ...): only what it returned in this render is
//   shown, in its place at the width; without it, the whole screen.
// --having: keep only the part's elements whose words include these.
// --width: the screen's width in px; one (the widest one column), two (the
//   narrowest two columns) and wide (the narrowest three columns) are
//   layout.js's own limits. Default: wide.
// --theme: herdr-app's theme() colours (herdr.d.ts), as a JSON object;
//   the screen puts its own colours over them (look.js screenTheme).
//   Default: {"background": "#ffffff"}, a light theme with nothing else.
// --font: the mods' font (herdr-app's AGENTS.md, ui_font); default Geist,
//   Herdr's own.
// --out: where to write the page; default: standard output.
// Notes on what could not be drawn go to standard error.
import { register } from "node:module";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

register("./preview/loader.js", import.meta.url);
const host = await import("./preview/host.js");
const { pageOf } = await import("./preview/html.js");
const { TWO_COLUMNS_FROM, THREE_COLUMNS_FROM } = await import("../makiba-screen/layout.js");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");

/** The named widths, from layout.js. */
export const WIDTHS = Object.freeze({ one: TWO_COLUMNS_FROM - 1, two: TWO_COLUMNS_FROM, wide: THREE_COLUMNS_FROM });

const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

/** `over` merged into `base`: objects key by key, anything else replaced. */
export function merged(base, over) {
  if (!isObject(base) || !isObject(over)) return structuredClone(over);
  const out = { ...base };
  for (const [k, v] of Object.entries(over)) out[k] = Object.prototype.hasOwnProperty.call(base, k) ? merged(base[k], v) : structuredClone(v);
  return out;
}

function widthOf(w) {
  if (w === undefined || w === null) return WIDTHS.wide;
  if (typeof w === "string" && Object.prototype.hasOwnProperty.call(WIDTHS, w)) return WIDTHS[w];
  const n = Number(w);
  if (!Number.isFinite(n) || n <= 0) throw new Error(`not a width: ${w} (one, two, wide or a number of px)`);
  return n;
}

const asTree = (r) => (Array.isArray(r) ? r.flat(Infinity) : [r]);

/**
 * The page of the screen, or of one part, for a model.
 * @param {{model: string|object, merge?: object[], part?: string|null, having?: string|null, width?: string|number, theme?: object, font?: string}} o
 * @returns {Promise<{html: string, notes: string[]}>}
 */
export async function preview(o) {
  let doc = typeof o.model === "string" ? JSON.parse(o.model) : structuredClone(o.model);
  for (const m of o.merge ?? []) doc = merged(doc, m);
  const width = widthOf(o.width);
  host.setUp(JSON.stringify(doc), o.theme ?? { background: "#ffffff" });
  // main.js keeps its settings in localStorage; a program path is needed
  // for its read to start, and the stand-in answers it.
  globalThis.localStorage = { getItem: () => JSON.stringify({ program: "/preview/makiba", prefixText: "" }), setItem() {} };
  const spawned = [];
  const cx = {
    notify() {},
    focus_handle: () => ({ is_focused: () => false, focus() {} }),
    timer: { every() {} },
    bind_keys() {},
    stop_propagation() {},
    spawn(f) {
      spawned.push(f(cx));
    },
  };
  const screen = new MakibaScreen();
  screen.init({}, cx);
  // The first task spawned waits on herdr-app's next command forever; the
  // rest are the reads, which may spawn more.
  let done = 1;
  while (done < spawned.length) {
    const now = spawned.length;
    await Promise.all(spawned.slice(done, now));
    done = now;
  }
  const notes = [];
  if (screen.state.phase !== "ok") notes.push(`the screen did not read the model: ${screen.state.phase}${screen.state.message ? `: ${screen.state.message}` : ""}`);
  screen.screenWidth = width;
  let parts = null;
  if (o.part) {
    const f = screen[o.part];
    if (typeof f !== "function" || o.part === "render" || o.part === "constructor") throw new Error(`not a part the screen draws: ${o.part}`);
    parts = [];
    screen[o.part] = function (...args) {
      const r = f.apply(this, args);
      parts.push(...asTree(r));
      return r;
    };
  }
  const root = screen.render(cx);
  let shown = null;
  if (parts !== null) {
    const words = (x) => {
      const out = [];
      const walk = (k) => {
        if (typeof k === "string") out.push(k);
        const own = host.recordOf(k);
        if (own) own.kids.forEach(walk);
      };
      walk(x);
      return out;
    };
    shown = parts.filter((p) => host.recordOf(p) !== null && (!o.having || words(p).some((w) => w.includes(o.having))));
    if (shown.length === 0) throw new Error(`${o.part} drew nothing${o.having ? ` with "${o.having}"` : ""} in this model at ${width} px`);
  }
  const page = pageOf(root, width, shown, o.font ?? "Geist");
  return { html: page.html, notes: [...notes, ...page.notes] };
}

const jsonArg = (v) => JSON.parse(v.trimStart().startsWith("{") ? v : readFileSync(v, "utf8"));

async function main(argv) {
  const o = { merge: [] };
  let out = null;
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    const v = argv[i + 1];
    if (v === undefined) throw new Error(`${k} wants a value`);
    i++;
    if (k === "--model") o.model = readFileSync(v, "utf8");
    else if (k === "--merge") o.merge.push(jsonArg(v));
    else if (k === "--part") o.part = v;
    else if (k === "--having") o.having = v;
    else if (k === "--width") o.width = v;
    else if (k === "--theme") o.theme = jsonArg(v);
    else if (k === "--font") o.font = v;
    else if (k === "--out") out = v;
    else throw new Error(`not an option: ${k}`);
  }
  if (o.model === undefined) throw new Error("--model <file> is needed");
  const { html, notes } = await preview(o);
  for (const n of notes) process.stderr.write(`preview: ${n}\n`);
  if (out === null) process.stdout.write(html);
  else writeFileSync(out, html);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main(process.argv.slice(2)).then(
    () => process.exit(0),
    (e) => {
      process.stderr.write(`preview: ${e.message}\n`);
      process.exit(2);
    },
  );
}
