// Turns a raw answer of `makiba screen model` (or of `makiba screen history`,
// Issue #70) into one that carries only placeholder names (Issue #68), for
// reference/makiba/ and the fixtures cut from such answers. Every string is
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

// Kept as recorded and never searched for names: the model's enums.
const ENUM = new Set([
  "state", "status", "kind", "ci", "merge_state", "term_state", "stop_kind",
  "key", "place", "place_order", "approval_mode", "mark", "cells", "makibad",
  "who", "after", "by", "clause_id", "takes", "follow_ups", "ended_reason",
  // Issue #65: a row's bar of state keys (makiba#1262).
  "bar",
]);
// Project names (one name space with the name part of a repo or ref).
const NAME = new Set(["project", "projects", "slug", "organization", "needs_you_in", "shared_with"]);
const PERSON = new Set(["approved_by", "merged_by"]);
const TITLE = new Set(["title", "pr_title", "original"]);
const TEXT = new Set([
  "question", "why", "background", "if_yes", "if_no", "recommend",
  "recommended_answer", "stop_line", "yes", "no", "detail", "line", "reason",
  "brief_head", "end", "hold", "resume", "summary",
  // Issue #176: an answer entry's explain line (makiba#2173), as yes and no.
  "explain",
]);
// Issue #176: the values of a setting that are the model's own choice words.
const SETTING_CHOICES = new Set([
  "en", "ja", "every", "flagged", "fewest", "adapt", "limits", "on", "off", "tests",
]);
const TIME = new Set(["since", "approved_at", "scanned_at", "occurred_at"]);
const FIXED = { name: "secretary" };
const PLACEHOLDER_TIME = "2026-01-01T00:00:00.000Z";
// Issue #97: a merge entry's head (a commit id of the person's repository).
const PLACEHOLDER_HEAD = "0000000000000000000000000000000000000000";
const REF = /^(?:([^/#\s]+)\/)?([^/#\s]+)#([0-9]+)$/;

// The rule for the string at `path` (object keys from the root; array
// elements add none).
function rule(path) {
  // Issue #176: the words of what the secretary needs (model.ready.
  // needs_person.words) are the sentence itself, in the person's language:
  // free text, not makiba's own words.
  if (path[1] === "ready" && path[2] === "needs_person" && path[path.length - 1] === "words") return "text";
  if (path.some((k) => k.endsWith("words") || k === "where")) return "keep";
  const key = path[path.length - 1];
  // Issue #117: the secretary's row (conv.row) holds makiba's own words (its
  // name in the person's language, and where its terminal is).
  if (path.length === 4 && path[1] === "conv" && path[2] === "row" && (key === "title" || key === "detail")) return "keep";
  if (key === "heading") return path.includes("ranges") ? "keep" : "text";
  // `makiba screen history --task <id>` (Issue #70): {interface, task,
  // history: [{id, occurred_at, kind, words, detail}]}. Its task is a task
  // id; a row's detail is makiba's words (hist.review.passed or
  // hist.review.found), not record text.
  if (path.length === 1 && key === "task") return "task";
  if (path.length === 2 && path[0] === "history" && key === "detail") return "keep";
  // Issue #65: a sidebar line's name (makiba#1262) names a project or a
  // range in the person's words: replaced as free text.
  if (key === "name" && path[path.length - 2] === "line") return "text";
  // Issue #97: a pending merge (model.merges, makiba#1414): its head is a
  // commit id (one placeholder), its method, verdict and confirm act are
  // enums, its warnings (and warning_lines, the same in the person's
  // language, makiba#1603) and approval text are free text, and the approve
  // control's confirm id is the entry's number as a string.
  if (path.includes("merges")) {
    if (key === "head") return "head";
    if (key === "method" || key === "verdict" || key === "act") return "enum";
    if (key === "warnings" || key === "warning_lines" || key === "approval") return "text";
    if (key === "id" && path[path.length - 2] === "confirm") return "digits";
  }
  // Issue #96: a proposed range's approve control (makiba screen.rs, Issue
  // 570) and its proposal: the confirm act and mode and the mode the range
  // approves under are enums, the confirm id is the range's number as a
  // string (type_words is kept as a words key), and the read's time is a
  // time.
  if (path.includes("ranges")) {
    if (path[path.length - 2] === "confirm" && (key === "act" || key === "mode")) return "enum";
    if (path[path.length - 2] === "confirm" && key === "id") return "digits";
    if (path[path.length - 2] === "proposal" && key === "approves_under") return "enum";
    if (path[path.length - 2] === "proposal" && key === "read_at") return "time";
  }
  // Issue #112: a registration proposal (model.setups, makiba#1580): the
  // owner it proposes and each network host are replaced, its notes are free
  // text, and the approve control's confirm id is the project's slug. Its
  // reasons are free text and its repo and slug names, by the rules below.
  if (path.includes("setups")) {
    if (key === "name" && path[path.length - 2] === "owner") return "owner";
    if (key === "host") return "host";
    if (key === "notes") return "text";
    if (key === "act") return "enum";
    if (key === "id" && path[path.length - 2] === "confirm") return "name";
  }
  // Issue #111: the update offered (model.update, makiba#1583, #1588): its
  // words are kept by the rule above; the confirm act is an enum and the
  // confirm id a public release number, or "latest".
  if (path.length === 4 && path[1] === "update" && path[2] === "confirm") {
    if (key === "act") return "enum";
    if (key === "id") return "release";
  }
  // Issue #183: an answer entry's resume control (makiba#1665): the confirm
  // act is an enum and the confirm id the range's number as a string (words
  // and type_words are kept by the rule above).
  if (path.includes("answers") && path[path.length - 3] === "resume" && path[path.length - 2] === "confirm") {
    if (key === "act") return "enum";
    if (key === "id") return "digits";
  }
  // Issue #193: a project's phase (makiba#1545) is an enum; an unseen row's
  // title is OWNER/NAME#N and its paths are files of the person's repository
  // (free text). The words are kept by the rule above; the mark's line is
  // free text by the rules below.
  if (path.includes("projects")) {
    if (key === "phase") return "enum";
    if (path.includes("unseen")) {
      if (key === "title") return "ref";
      if (key === "paths") return "text";
      if (key === "key") return "enum";
    }
  }
  // Issue #176 (interface 3): the last report of a range (model.ranges.report):
  // its time is a time, its language and trigger are enums, and the text of
  // each landed and unlanded line is free text.
  if (path[1] === "ranges" && path.includes("report")) {
    if (key === "at") return "time";
    if (key === "language" || key === "trigger") return "enum";
    if (key === "text") return "text";
  }
  // Issue #176: what the secretary needs from the person (model.ready.
  // needs_person): the sentence is free text.
  if (path[1] === "ready" && path[2] === "needs_person" && key === "what") return "text";
  // Issue #176: the settings (model.settings, makiba#1729): a setting's label
  // (name) and its description (does) are makiba's own words and kept; the
  // confirm act is an enum; a value or choice is kept only when it is one of
  // the model's own choice words, else replaced as free text (it may be a
  // path or a list the person typed).
  if (path[1] === "settings") {
    if (key === "name" || key === "does") return "keep";
    if (key === "act") return "enum";
    if (key === "value") return "setting";
  }
  if (ENUM.has(key)) return "enum";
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

// Objects whose keys are project names (top.failed_in); the keys listed
// with them are the model's own and are kept.
const KEYED_BY_NAME = { failed_in: new Set(["organization"]) };
const keyedByName = (path) => {
  const key = path[path.length - 1];
  return Object.hasOwn(KEYED_BY_NAME, key) ? KEYED_BY_NAME[key] : undefined;
};

// A name is a whole token: not inside a Latin word or number (so `caf` is
// not found in `café`), while Japanese text may follow it directly.
const WORD = "\\p{Script=Latin}\\p{N}_";
const LEFT = `(?<![${WORD}.-])`;
const RIGHT = `(?![${WORD}-]|\\.[${WORD}])`;
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const tokens = (raws) => new RegExp(`${LEFT}(?:${raws.map(escape).join("|")})${RIGHT}`, "gu");

class Kept {
  constructor(value, path) {
    this.value = value;
    this.path = path;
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
    host: [new Map(), (n) => `host-${n}.example.com`],
  };
  const put = (kind, raw) => {
    const [map, make] = maps[kind];
    if (!map.has(raw)) map.set(raw, make(map.size + 1));
    return map.get(raw);
  };
  const kept = [];
  // OWNER/NAME as recorded -> its placeholder, for names inside words.
  const qualified = new Map();

  function where(path) {
    return path.length ? path.join(".") : "(root)";
  }

  function str(value, path) {
    const r = rule(path);
    switch (r) {
      case "keep": {
        const box = new Kept(value, path);
        kept.push(box);
        return box;
      }
      case "enum": return value;
      case "setting": return SETTING_CHOICES.has(value) ? value : put("text", value);
      case "fixed": return FIXED[path[path.length - 1]];
      case "name": case "person": case "task": case "title": case "text": case "owner": case "host":
        return put(r, value);
      case "time": return PLACEHOLDER_TIME;
      case "head": return PLACEHOLDER_HEAD;
      case "digits":
        if (!/^[0-9]+$/.test(value)) throw new Error(`scrub: ${where(path)}: not a number`);
        return value;
      case "release":
        if (!/^(latest|[0-9]+\.[0-9]+\.[0-9]+)$/.test(value)) throw new Error(`scrub: ${where(path)}: not a release number`);
        return value;
      case "repo": {
        const i = value.indexOf("/");
        if (i <= 0 || i !== value.lastIndexOf("/")) throw new Error(`scrub: ${where(path)}: not OWNER/NAME`);
        const ph = `${put("owner", value.slice(0, i))}/${put("name", value.slice(i + 1))}`;
        qualified.set(value, ph);
        return ph;
      }
      case "ref": {
        const m = REF.exec(value);
        if (!m) throw new Error(`scrub: ${where(path)}: not [OWNER/]NAME#N`);
        const owner = m[1] === undefined ? "" : `${put("owner", m[1])}/`;
        const name = put("name", m[2]);
        if (owner) qualified.set(`${m[1]}/${m[2]}`, `${owner}${name}`);
        return `${owner}${name}#${m[3]}`;
      }
      default:
        throw new Error(`scrub: ${where(path)}: a string under a key scrub.js does not know`);
    }
  }

  function walk(v, path) {
    if (Array.isArray(v)) return v.map((x) => walk(x, path));
    if (v !== null && typeof v === "object") {
      const keyed = keyedByName(path);
      const out = {};
      // Issue #176: a setting that is not a choice (a path, a list, a
      // number) says its value in value_words: that is the value itself, so
      // it is replaced as free text, not kept as makiba's words.
      const valueIsText = path[1] === "settings" && typeof v.kind === "string" && v.kind !== "choice";
      for (const [k, x] of Object.entries(v)) {
        // Issue #274: what the work cost (model.usage) is left out whole:
        // its amounts are numbers, which nothing here replaces, and its
        // words hold them too. No real amount goes into a recording.
        if (k === "usage" && path.length === 1 && path[0] === "model") continue;
        const key = keyed && !keyed.has(k) ? put("name", k) : k;
        out[key] = valueIsText && k === "value_words" && typeof x === "string" ? put("text", x) : walk(x, [...path, k]);
      }
      return out;
    }
    if (typeof v === "string") return str(v, path);
    return v;
  }

  const boxed = walk(answer, []);

  // Names inside kept words, in one pass over each word so that a
  // placeholder put in is never replaced again. A whole OWNER/NAME goes
  // first (an owner and a project of the same name stay apart); a bare
  // token is a project name before it is an owner. Free text is not
  // collected.
  const swap = new Map(qualified);
  // Issue #176: a title is not searched for inside a word: a short title
  // ("Question") also occurs inside the model's own fixed words and would
  // damage them. A word that is exactly a title is that title (a range's
  // words), and goes to its placeholder whole. A title of several words, or
  // of 12 characters or more, cannot be one of the model's own words by
  // chance: it is searched for inside kept words and checked for survivors
  // like a name.
  for (const kind of ["name", "task", "person", "owner", "host"]) {
    for (const [raw, ph] of maps[kind][0]) if (!swap.has(raw)) swap.set(raw, ph);
  }
  const titles = maps.title[0];
  for (const [raw, ph] of titles) if ((raw.length >= 12 || /\s/.test(raw)) && !swap.has(raw)) swap.set(raw, ph);
  // The text of each word that the pass left as recorded (the word less
  // the spans it replaced), for the survivor check below.
  const untouched = new Map();
  const re = swap.size > 0 ? tokens([...swap.keys()].sort((a, b) => b.length - a.length)) : null;
  for (const box of kept) {
    if (titles.has(box.value)) {
      box.value = titles.get(box.value);
    } else if (re !== null) {
      untouched.set(box, box.value.replace(re, "\u0000"));
      box.value = box.value.replace(re, (m) => swap.get(m));
    }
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

  // No raw value survives in the text of a word that the pass left as
  // recorded. Every other string of the output is a placeholder, a fixed
  // value or an enum, made or kept by the rules above, and is not searched
  // (a title "1" is not found again inside "Title 1"). A raw value that is
  // itself a placeholder (a project named "loom") cannot be told apart and
  // is not looked for.
  const placeholders = new Set();
  for (const [, ph] of swap) placeholders.add(ph);
  for (const kind of Object.keys(maps)) for (const ph of maps[kind][0].values()) placeholders.add(ph);
  const raws = [...swap.keys()].filter((raw) => swap.get(raw) !== raw && !placeholders.has(raw));
  if (raws.length > 0) {
    const re = tokens(raws.sort((a, b) => b.length - a.length));
    for (const [box, rest] of untouched) {
      re.lastIndex = 0;
      if (re.test(rest)) throw new Error(`scrub: ${where(box.path)}: a raw value survives`);
    }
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
