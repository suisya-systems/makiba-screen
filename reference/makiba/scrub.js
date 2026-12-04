// Turns a raw answer of `makiba screen model` into one that carries only
// placeholder names (Issue #68), for reference/makiba/. Every string is
// decided by its key: the model's own words and enums are kept, names,
// titles, free text and times are replaced, and a string under any other
// key stops the scrub, so a new model key needs a decision here first.
//
//   node reference/makiba/scrub.js <raw.json>   prints the scrubbed JSON
//
// Plain JavaScript, no herdr-app import; runs under node.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

// Kept as recorded: the model's enums and fixed words.
const ENUM = new Set([
  "state", "status", "kind", "ci", "merge_state", "term_state", "stop_kind",
  "key", "place", "place_order", "approval_mode", "mark", "cells", "makibad",
  "who", "after", "by", "clause_id", "takes", "follow_ups", "ended_reason",
]);
// Project names (one name space with the name part of a repo or ref).
const NAME = new Set(["project", "projects", "slug", "organization", "needs_you_in", "shared_with"]);
const PERSON = new Set(["approved_by", "merged_by"]);
const TITLE = new Set(["title", "pr_title"]);
const TEXT = new Set([
  "question", "why", "background", "if_yes", "if_no", "recommend",
  "recommended_answer", "stop_line", "yes", "no", "detail", "line", "reason",
  "brief_head", "end", "hold", "resume",
]);
const TIME = new Set(["since", "approved_at", "scanned_at"]);
const FIXED = { name: "secretary" };
const PLACEHOLDER_TIME = "2026-01-01T00:00:00.000Z";
const REF = /^(?:([^/#\s]+)\/)?([^/#\s]+)#([0-9]+)$/;

// The rule for the string at `path` (object keys from the root; array
// elements add none).
function rule(path) {
  if (path.some((k) => k.endsWith("words") || k === "where")) return "keep";
  const key = path[path.length - 1];
  if (key === "heading") return path.includes("ranges") ? "keep" : "text";
  if (ENUM.has(key)) return "keep";
  if (Object.hasOwn(FIXED, key)) return "fixed";
  if (NAME.has(key)) return "name";
  if (key === "repo") return "repo";
  if (key === "ref") return "ref";
  if (key === "task_id") return "task";
  if (PERSON.has(key)) return "person";
  if (TITLE.has(key)) return "title";
  if (TEXT.has(key)) return "text";
  if (TIME.has(key)) return "time";
  return null;
}

const LEFT = "(?<![A-Za-z0-9_.-])";
const RIGHT = "(?![A-Za-z0-9_-]|\\.[A-Za-z0-9])";
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const token = (s) => new RegExp(LEFT + escape(s) + RIGHT, "g");

class Kept {
  constructor(value) {
    this.value = value;
  }
}

export function scrub(answer) {
  // One map per kind, raw value -> placeholder, numbered by first occurrence.
  const maps = {
    name: [new Map(), (n) => (n === 1 ? "loom" : `loom-${n}`)],
    owner: [new Map(), (n) => (n === 1 ? "example-org" : `example-org-${n}`)],
    person: [new Map(), (n) => (n === 1 ? "person" : `person-${n}`)],
    task: [new Map(), (n) => `t${n}`],
    title: [new Map(), (n) => `Title ${n}`],
    text: [new Map(), (n) => `Text ${n}`],
  };
  const put = (kind, raw) => {
    const [map, make] = maps[kind];
    if (!map.has(raw)) map.set(raw, make(map.size + 1));
    return map.get(raw);
  };
  const kept = [];

  function where(path) {
    return path.length ? path.join(".") : "(root)";
  }

  function str(value, path) {
    const r = rule(path);
    switch (r) {
      case "keep": {
        const box = new Kept(value);
        kept.push(box);
        return box;
      }
      case "fixed": return FIXED[path[path.length - 1]];
      case "name": case "person": case "task": case "title": case "text":
        return put(r, value);
      case "time": return PLACEHOLDER_TIME;
      case "repo": {
        const i = value.indexOf("/");
        if (i <= 0 || i !== value.lastIndexOf("/")) throw new Error(`scrub: ${where(path)}: not OWNER/NAME`);
        return `${put("owner", value.slice(0, i))}/${put("name", value.slice(i + 1))}`;
      }
      case "ref": {
        const m = REF.exec(value);
        if (!m) throw new Error(`scrub: ${where(path)}: not [OWNER/]NAME#N`);
        const owner = m[1] === undefined ? "" : `${put("owner", m[1])}/`;
        return `${owner}${put("name", m[2])}#${m[3]}`;
      }
      default:
        throw new Error(`scrub: ${where(path)}: a string under a key scrub.js does not know`);
    }
  }

  function walk(v, path) {
    if (Array.isArray(v)) return v.map((x) => walk(x, path));
    if (v !== null && typeof v === "object") {
      const out = {};
      for (const [k, x] of Object.entries(v)) out[k] = walk(x, [...path, k]);
      return out;
    }
    if (typeof v === "string") return str(v, path);
    return v;
  }

  const boxed = walk(answer, []);

  // Names inside kept words: each collected raw value, as a whole token,
  // longest first, becomes its placeholder. Free text is not collected.
  const placeholders = new Set();
  const pairs = [];
  for (const kind of ["name", "owner", "person", "task", "title"]) {
    for (const [raw, ph] of maps[kind][0]) pairs.push([raw, ph]);
  }
  for (const kind of Object.keys(maps)) for (const ph of maps[kind][0].values()) placeholders.add(ph);
  const swaps = pairs
    .filter(([raw, ph]) => raw !== ph && !placeholders.has(raw))
    .sort((a, b) => b[0].length - a[0].length);
  for (const box of kept) {
    for (const [raw, ph] of swaps) box.value = box.value.replace(token(raw), ph);
  }

  const unbox = (v) => {
    if (v instanceof Kept) return v.value;
    if (Array.isArray(v)) return v.map(unbox);
    if (v !== null && typeof v === "object") {
      const o = {};
      for (const [k, x] of Object.entries(v)) o[k] = unbox(x);
      return o;
    }
    return v;
  };
  const out = unbox(boxed);

  // No raw value survives anywhere in the output.
  const text = JSON.stringify(out);
  for (const [raw] of swaps) {
    if (token(raw).test(text)) throw new Error(`scrub: a raw value survives (${raw.length} characters)`);
  }
  return out;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.length !== 3) {
    process.stderr.write("usage: node reference/makiba/scrub.js <raw.json>\n");
    process.exit(2);
  }
  const raw = JSON.parse(readFileSync(process.argv[2], "utf8"));
  process.stdout.write(`${JSON.stringify(scrub(raw), null, 2)}\n`);
}
