// Each project's phase and the landings it let through that the person has
// not marked seen (Issue #193; makiba#1545): model.projects[].phase_words and
// .unseen, with the control that marks them seen.
//
// Plain JavaScript with no herdr-app import, so it runs under node (see
// tests/phase.test.js). main.js draws what readPhase and readUnseen give,
// feeds seenReduce its events and runs the commands it gives through
// createMarker, with herdr's exec.
//
// Every word is the model's; the screen adds only the marks of what cannot be
// read. A field that is absent or null draws nothing (an older makiba).
//
// On the person's press of the control the screen runs the model's line once:
// `makiba config set phase_seen <n> --project <slug>`, through the program,
// prefix and machine of `makiba screen model` (answer.js planVerb). The
// control is offered only when the line is exactly that for the entry's own
// slug. Nothing runs on render, refresh, timer or focus; never retried.
//
// Issue #202 (makiba#1765): the card's explaining line (`about`), each
// landing's pull request title (`pr_title`) and address (`url`), and each
// file (`files[]`: path, address, reason). An address is used only in the
// exact form makiba sends (prUrl, fileUrl); a press opens the address the
// shown model holds at the pressed place, only while it is the one drawn
// (openTarget), through gpui-kit's open_url. The screen never builds one.
import { planVerb } from "./answer.js";
import { exitDetail, rejectionDetail } from "./send.js";
import { isPr, isRepo } from "./pr-open.js";

/** The run's cap in ms (as acts.js ACT_TIMEOUT_MS). */
export const SEEN_TIMEOUT_MS = 60000;

const SLUG = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
const NUMBER = /^(0|[1-9][0-9]{0,18})$/;

function isPlainObject(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

function isText(v) {
  return typeof v === "string" && v !== "";
}

function own(o, k) {
  return isPlainObject(o) && Object.prototype.hasOwnProperty.call(o, k);
}

const bad = (at) => `not readable: ${at}`;

/** The phase line of the project at `n` of model.projects: {words, mark}, each null when there is none. */
export function readPhase(model, n) {
  const list = own(model, "projects") && Array.isArray(model.projects) ? model.projects : [];
  const e = list[n];
  if (!own(e, "phase_words") || e.phase_words === null) return { words: null, mark: null };
  return isText(e.phase_words) ? { words: e.phase_words, mark: null } : { words: null, mark: bad(`projects[${n}].phase_words`) };
}

/**
 * The arguments after the makiba program for a model line, or null: only
 * `makiba config set phase_seen <n> --project <slug>`, word for word, for
 * the entry's own slug.
 */
export function seenVector(line, slug) {
  if (!isText(slug) || !SLUG.test(slug) || typeof line !== "string") return null;
  const n = line.split(" ")[4];
  if (n === undefined || !NUMBER.test(n)) return null;
  const args = ["config", "set", "phase_seen", n, "--project", slug];
  return line === ["makiba", ...args].join(" ") ? args : null;
}

function isRunVector(args) {
  return Array.isArray(args) && args.length === 6 && seenVector(["makiba", ...args].join(" "), args[5]) !== null;
}

// Issue #202 (makiba#1765): a pull request's address is used only when it is
// exactly https://github.com/OWNER/NAME/pull/N, and a file's only when it is
// exactly that address, "/files#diff-" and 64 lowercase hex. The screen
// compares the model's string; it never builds one.
const PR_URL = /^https:\/\/github\.com\/([^/]+\/[^/]+)\/pull\/([1-9][0-9]{0,15})$/;
const DIFF = /^\/files#diff-[0-9a-f]{64}$/;

function prUrl(v) {
  const m = typeof v === "string" ? PR_URL.exec(v) : null;
  return m !== null && isRepo(m[1]) && isPr(Number(m[2])) ? v : null;
}

function fileUrl(v, pr) {
  return typeof v === "string" && pr !== null && v.startsWith(pr) && DIFF.test(v.slice(pr.length)) ? v : null;
}

// An optional text field: absent or null is null with no mark; any other
// value that is not a text is null with a mark.
function optionalText(o, k, at, marks) {
  if (!own(o, k) || o[k] === null) return null;
  if (isText(o[k])) return o[k];
  marks.push(bad(`${at}.${k}`));
  return null;
}

function readFiles(r, url, at, marks) {
  if (!own(r, "files") || r.files === null) return [];
  if (!Array.isArray(r.files)) {
    marks.push(bad(`${at}.files`));
    return [];
  }
  const out = [];
  r.files.forEach((f, j) => {
    const fat = `${at}.files[${j}]`;
    if (!isPlainObject(f) || !isText(f.path)) {
      marks.push(bad(isPlainObject(f) ? `${fat}.path` : fat));
      return;
    }
    let fu = null;
    if (own(f, "url") && f.url !== null) {
      fu = fileUrl(f.url, url);
      if (fu === null) marks.push(bad(`${fat}.url`));
    }
    out.push({ path: f.path, url: fu, why: optionalText(f, "why", fat, marks) });
  });
  return out;
}

function readRow(r, at, marks) {
  if (!isPlainObject(r)) {
    marks.push(bad(at));
    return null;
  }
  const ref = [isText(r.repo) ? r.repo : null, Number.isInteger(r.pr) ? `#${r.pr}` : null].filter((x) => x !== null).join("");
  const title = isText(r.title) ? r.title : ref || null;
  if (title === null || !(r.title === null || r.title === undefined || isText(r.title))) marks.push(bad(`${at}.title`));
  let paths = [];
  if (Array.isArray(r.paths) && r.paths.every(isText)) paths = [...r.paths];
  else marks.push(bad(`${at}.paths`));
  const prTitle = optionalText(r, "pr_title", at, marks);
  let url = null;
  if (own(r, "url") && r.url !== null) {
    url = prUrl(r.url);
    if (url === null) marks.push(bad(`${at}.url`));
  }
  return { title, paths, prTitle, url, files: readFiles(r, url, at, marks) };
}

function readControl(u, slug, at, marks) {
  const m = u.mark;
  if (!isPlainObject(m)) {
    marks.push(bad(`${at}.mark`));
    return null;
  }
  if (m.line === null) return null;
  // A control that asks for a typed confirmation is not run on one press.
  if (m.confirm !== undefined && m.confirm !== null) {
    marks.push(bad(`${at}.mark.confirm`));
    return null;
  }
  const args = seenVector(m.line, slug);
  if (args === null) marks.push(bad(`${at}.mark.line`));
  if (!isText(m.words)) marks.push(bad(`${at}.mark.words`));
  return args === null || !isText(m.words) ? null : { words: m.words, line: m.line, args };
}

/**
 * One entry per project whose `unseen` is not null, in the model's order.
 * @returns {{project: string|null, phaseWords: string|null, about: string|null, words: string|null,
 *   rows: {title: string|null, paths: string[], prTitle: string|null, url: string|null,
 *     files: {path: string, url: string|null, why: string|null}[]}[],
 *   button: {words: string, line: string, args: string[]}|null, marks: string[]}[]}
 */
export function readUnseen(model) {
  const list = own(model, "projects") && Array.isArray(model.projects) ? model.projects : [];
  const out = [];
  list.forEach((e, i) => {
    if (!own(e, "unseen") || e.unseen === null) return;
    const at = `projects[${i}].unseen`;
    const project = isText(e.slug) ? e.slug : null;
    const phaseWords = readPhase(model, i).words;
    const u = e.unseen;
    if (!isPlainObject(u)) {
      out.push({ project, phaseWords, about: null, words: null, rows: [], button: null, marks: [bad(at)] });
      return;
    }
    const marks = [];
    const about = optionalText(u, "about", at, marks);
    const words = isText(u.words) ? u.words : null;
    if (words === null) marks.push(bad(`${at}.words`));
    let rows = [];
    if (Array.isArray(u.rows)) rows = u.rows.map((r, k) => readRow(r, `${at}.rows[${k}]`, marks)).filter((r) => r !== null);
    else marks.push(bad(`${at}.rows`));
    out.push({ project, phaseWords, about, words, rows, button: readControl(u, project, at, marks), marks });
  });
  return out;
}

/** More rows than this are folded (Issue #186: a long render is interrupted). */
export const UNSEEN_FIRST = 10;

/** The id of the control that draws a project's other rows. */
export function allId(slug) {
  return `unseen-all:${slug}`;
}

/** The slug of that control's id, or null. */
export function allAction(id) {
  return typeof id === "string" && id.startsWith("unseen-all:") ? id.slice("unseen-all:".length) : null;
}

/** The id of a project's control. */
export function seenId(slug) {
  return `mark-seen:${slug}`;
}

/** The slug of a drawn control's id, or null. */
export function seenAction(id) {
  return typeof id === "string" && id.startsWith("mark-seen:") ? id.slice("mark-seen:".length) : null;
}

/**
 * The id of the control that opens a landing's pull request (`j` null) or a
 * file's diff (Issue #202): the entry's index in readUnseen's list, the row's,
 * the file's, and the address drawn.
 */
export function openId(i, k, j, url) {
  return j === null ? `unseen-pr:${i}:${k}:${url}` : `unseen-file:${i}:${k}:${j}:${url}`;
}

const OPEN_ID = /^unseen-(?:pr:(0|[1-9][0-9]{0,8}):(0|[1-9][0-9]{0,8})|file:(0|[1-9][0-9]{0,8}):(0|[1-9][0-9]{0,8}):(0|[1-9][0-9]{0,8})):(https:\/\/.+)$/;

/** A drawn open control's id: {i, k, j, url} (j null for a landing), or null. */
export function openAction(id) {
  const m = typeof id === "string" ? OPEN_ID.exec(id) : null;
  if (m === null) return null;
  return m[1] !== undefined ? { i: Number(m[1]), k: Number(m[2]), j: null, url: m[6] } : { i: Number(m[3]), k: Number(m[4]), j: Number(m[5]), url: m[6] };
}

/**
 * The address a press opens: the one readUnseen's list `unseen` (of the
 * model shown at the press) holds at the pressed place, and only when it is
 * still the address drawn; else null.
 */
export function openTarget(action, unseen) {
  if (action === null || !Array.isArray(unseen)) return null;
  const row = unseen[action.i]?.rows?.[action.k];
  if (row === undefined) return null;
  const url = action.j === null ? row.url : row.files?.[action.j]?.url;
  return typeof url === "string" && url === action.url ? url : null;
}

/** One run per call, never a retry. */
export function createMarker({ exec, settings, timeout = SEEN_TIMEOUT_MS }) {
  return {
    /** @returns {Promise<{ok: boolean, detail: string}>} */
    async run(args) {
      if (!isRunVector(args)) return { ok: false, detail: "not a line the screen runs" };
      const plan = planVerb(settings(), [...args]);
      if (!plan.ok) return { ok: false, detail: plan.error };
      const opts = { timeout };
      if (plan.run.on !== null) opts.on = plan.run.on;
      try {
        const r = await exec(plan.run.program, plan.run.args, opts);
        if (!!r && r.code === 0) return { ok: true, detail: "" };
        return { ok: false, detail: exitDetail({ code: r && r.code, stderr: r && r.stderr, stdout: "" }) };
      } catch (err) {
        return { ok: false, detail: rejectionDetail(err && typeof err.message === "string" ? err.message : String(err)) };
      }
    },
  };
}

/**
 * The act's memory. `sent` is the run that is out or whose read is owed (its
 * button is not drawn); `failed` the last failure.
 */
export const SEEN_START = Object.freeze({ phase: "idle", sent: null, failed: null, wait: 0, revision: 0, readOut: false, readQueued: false });

/** @returns {{state: object, commands: ({type: "run", args: string[]}|{type: "read"})[]}} */
export function seenReduce(state, event) {
  const s = state || SEEN_START;
  const none = { state: s, commands: [] };
  switch (event?.type) {
    case "press": {
      if (s.phase !== "idle" || !isPlainObject(event.button) || !isRunVector(event.button.args)) return none;
      const sent = { project: event.project, line: event.button.line, revision: s.revision };
      return { state: { ...s, phase: "running", sent, failed: null, wait: 0 }, commands: [{ type: "run", args: [...event.button.args] }] };
    }
    case "done": {
      if (s.phase !== "running") return none;
      const ended = { ...s, phase: "idle" };
      if (s.sent.revision !== s.revision) return { state: { ...ended, sent: null }, commands: [] };
      const next = event.ok === true ? ended : { ...ended, sent: null, failed: { project: s.sent.project, detail: String(event.detail ?? "") } };
      if (s.readOut) return { state: { ...next, wait: 2, readQueued: true }, commands: [] };
      return { state: { ...next, wait: 1 }, commands: [{ type: "read" }] };
    }
    case "read_start":
      return { state: { ...s, readOut: true }, commands: [] };
    case "read_end": {
      const wait = Math.max(0, s.wait - 1);
      if (s.readQueued) return { state: { ...s, readOut: false, readQueued: false, wait }, commands: [{ type: "read" }] };
      return { state: { ...s, readOut: false, wait }, commands: [] };
    }
    case "seen": {
      // A read after the run: the button follows the model again; a failure
      // is dropped once its project has nothing unseen.
      if (!Array.isArray(event.unseen)) return none;
      const sent = s.phase === "idle" && s.wait === 0 ? null : s.sent;
      const failed = s.failed !== null && !event.unseen.some((u) => u.project === s.failed.project) ? null : s.failed;
      return sent === s.sent && failed === s.failed ? none : { state: { ...s, sent, failed }, commands: [] };
    }
    case "settings_changed":
      return { state: { ...s, sent: s.phase === "running" ? s.sent : null, failed: null, wait: 0, readQueued: false, revision: s.revision + 1 }, commands: [] };
    default:
      return none;
  }
}

/** The control a project's card draws now, or null. */
export function seenButton(state, entry, otherBusy) {
  const s = state || SEEN_START;
  if (otherBusy || s.phase !== "idle" || entry.button === null) return null;
  return s.sent !== null && s.sent.line === entry.button.line ? null : entry.button;
}
