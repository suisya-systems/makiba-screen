// Updating makiba to the latest release on the person's press (Issue #111):
// model.update (makiba#1583, #1588).
//
// Plain JavaScript with no herdr-app import, so it runs under node (see
// tests/update.test.js). main.js draws what updateDraw and updateStatus give,
// feeds updateReduce its events and runs the commands it gives through
// createUpdateRunner, with herdr's exec.
//
// Two vectors, both through the makiba program, the prefix and the machine of
// `makiba screen model` (answer.js planVerb), with the settings copied at the
// press:
//   1. `screen confirm --control <C> --typed <text>`, read-only;
//   2. only when (1) gave exactly `makiba upgrade --version <id>` for the
//      version shown: those words after `makiba`, and nothing else.
// One run at a time, never retried; nothing runs on render, refresh, timer or
// focus. Every word drawn is the model's, but the one said during the check.
import { planVerb } from "./answer.js";
import { modelLanguage } from "./hand-merges.js";
import { readCheck } from "./merge-approve.js";
import { exitDetail, rejectionDetail } from "./send.js";
import { SETUP_WORDS } from "./setup.js";

/** The check's cap in ms (as acts.js ACT_TIMEOUT_MS). */
export const UPDATE_CHECK_TIMEOUT_MS = 60000;
/** The update's cap in ms: the longest herdr's exec allows. */
export const UPDATE_RUN_TIMEOUT_MS = 600000;

const VERSION = /^(0|[1-9][0-9]{0,5})\.(0|[1-9][0-9]{0,5})\.(0|[1-9][0-9]{0,5})$/;
const WORD_KEYS = Object.freeze(["button", "confirm", "type_words", "cancel", "send", "running", "done", "failed", "check_failed", "mismatch"]);

function isPlainObject(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

function isText(v) {
  return typeof v === "string" && v !== "";
}

function isVersion(v) {
  return typeof v === "string" && VERSION.test(v);
}

/**
 * model.update as what is offered. No offer and no mark: no `update`, null,
 * or no next_words (a version that is not named is not approved). A field
 * that cannot be read is a mark and no offer.
 * @returns {{offer: object|null, mark: string|null}}
 */
export function readUpdate(model) {
  const none = { offer: null, mark: null };
  if (!isPlainObject(model) || !Object.hasOwn(model, "update") || model.update === null) return none;
  const u = model.update;
  const bad = (k) => ({ offer: null, mark: `not readable: update${k}` });
  if (!isPlainObject(u)) return bad("");
  if (u.next_words === null) return none;
  if (u.key !== "update.latest") return bad(".key");
  if (!isText(u.next_words)) return bad(".next_words");
  if (!(u.now_words === null || isText(u.now_words))) return bad(".now_words");
  const w = u.words;
  if (!isPlainObject(w)) return bad(".words");
  const missing = WORD_KEYS.find((k) => !isText(w[k]));
  if (missing !== undefined) return bad(`.words.${missing}`);
  const c = u.confirm;
  if (!isPlainObject(c) || c.act !== "update") return bad(".confirm.act");
  if (!isVersion(c.id)) return bad(".confirm.id");
  const words = Object.freeze(Object.fromEntries(WORD_KEYS.map((k) => [k, w[k]])));
  return { offer: Object.freeze({ id: c.id, lang: modelLanguage(model), now: u.now_words, next: u.next_words, words }), mark: null };
}

/** The running build as the model names it, or null. */
export function buildWords(model) {
  return isPlainObject(model) && isText(model.build_words) ? model.build_words : null;
}

/**
 * How far the running build is behind the default branch, as the model says
 * it (Issue #226, makiba#1991), or null: null, absent or not a non-empty
 * string. Nothing else is read from it.
 */
export function behindWords(model) {
  return isPlainObject(model) && isText(model.behind_words) ? model.behind_words : null;
}

function isOffer(o) {
  return isPlainObject(o) && isVersion(o.id) && isText(o.next) && isPlainObject(o.words);
}

/** Whether two offers show and run the same thing. */
export function sameOffer(a, b) {
  return isOffer(a) && isOffer(b) && JSON.stringify(a) === JSON.stringify(b);
}

/** The line `makiba screen confirm` must give for a snapshot. */
export function updateLine(snap) {
  return `makiba upgrade --version ${snap.id}`;
}

/** The words shown under the field while it holds exactly the version, or null. */
export function updateTypedWords(snap, typed) {
  return isOffer(snap) && typed === snap.id ? updateLine(snap).split(" ") : null;
}

/** The control passed to `makiba screen confirm`, built from the snapshot. */
export function updateControl(snap) {
  return JSON.stringify({ key: "update.latest", confirm: { act: "update", id: snap.id } });
}

/** The check's arguments after the makiba program, or null (an empty text). */
export function updateCheckVector(snap, typed) {
  if (!isOffer(snap) || typeof typed !== "string" || typed === "") return null;
  return ["screen", "confirm", "--control", updateControl(snap), "--typed", typed];
}

/** The update's arguments after the makiba program, from the checked line, or null. */
export function updateVector(line, snap) {
  if (!isOffer(snap) || line !== updateLine(snap)) return null;
  return line.split(" ").slice(1);
}

function isCheckVector(args) {
  if (!Array.isArray(args) || args.length !== 6 || args[0] !== "screen" || args[1] !== "confirm" || args[2] !== "--control" || args[4] !== "--typed") return false;
  if (!isText(args[5])) return false;
  let c;
  try {
    c = JSON.parse(args[3]);
  } catch {
    return false;
  }
  return c?.key === "update.latest" && c.confirm?.act === "update" && isVersion(c.confirm.id);
}

function isRunVector(args) {
  return Array.isArray(args) && args.length === 3 && args[0] === "upgrade" && args[1] === "--version" && isVersion(args[2]);
}

/**
 * The two runs, each once per call, never a retry, with the snapshot's copy
 * of the settings.
 */
export function createUpdateRunner({ exec }) {
  const go = async (settings, args, timeout) => {
    const plan = planVerb(settings, [...args]);
    if (!plan.ok) return { rejected: plan.error };
    const opts = { timeout };
    if (plan.run.on !== null) opts.on = plan.run.on;
    try {
      return { result: await exec(plan.run.program, plan.run.args, opts) };
    } catch (err) {
      return { rejected: rejectionDetail(err && typeof err.message === "string" ? err.message : String(err)) };
    }
  };
  return {
    async check(settings, args) {
      if (!isCheckVector(args)) return { ok: false, detail: "not a check the screen runs" };
      const got = await go(settings, args, UPDATE_CHECK_TIMEOUT_MS);
      return "rejected" in got ? { ok: false, detail: got.rejected } : readCheck(got.result);
    },
    async run(settings, args) {
      if (!isRunVector(args)) return { ok: false, detail: "not an update the screen runs" };
      const got = await go(settings, args, UPDATE_RUN_TIMEOUT_MS);
      if ("rejected" in got) return { ok: false, detail: got.rejected };
      const r = got.result;
      if (!!r && r.code === 0) return { ok: true, detail: "" };
      // stderr's first line, never stdout.
      return { ok: false, detail: exitDetail({ code: r && r.code, stderr: r && r.stderr, stdout: "" }) };
    },
  };
}

const ACTIONS = Object.freeze({ "update-open": "press", "update-cancel": "cancel", "update-send": "send" });

/** The reducer event of a drawn control's id, or null. */
export function updateAction(id) {
  if (typeof id !== "string" || !Object.hasOwn(ACTIONS, id)) return null;
  return { type: ACTIONS[id] };
}

export const UPDATE_START = Object.freeze({
  phase: "idle",
  snap: null,
  settings: null,
  snapRevision: null,
  n: null,
  nextN: 1,
  note: null,
  revision: 0,
  shown: null,
  // Issue #121: as merge-approve.js.
  shownWait: 0,
  shownLater: false,
  readOut: false,
  readQueued: false,
});

const NO_SHOWN = Object.freeze({ shown: null, shownWait: 0, shownLater: false });

/** Whether a check or a run is out. */
export function updateBusy(state) {
  const s = state || UPDATE_START;
  return s.phase === "checking" || s.phase === "running";
}

function closed(s) {
  return { ...s, phase: "idle", snap: null, settings: null, snapRevision: null, n: null, note: null };
}

/**
 * The memory; its events are merge-approve.js mergeApproveReduce's, but
 * `read` takes readUpdate's offer and `seen` the offer and the build.
 * @returns {{state: object, commands: object[]}}
 */
export function updateReduce(state, event) {
  const s = state || UPDATE_START;
  const none = { state: s, commands: [] };
  if (!event || typeof event !== "object") return none;
  switch (event.type) {
    case "press": {
      if (s.phase !== "idle" || event.otherBusy === true || !isOffer(event.offer) || !isPlainObject(event.settings)) return none;
      const v = event.settings;
      const settings = Object.freeze({ program: v.program, on: v.on === undefined ? null : v.on, prefix: Array.isArray(v.prefix) ? [...v.prefix] : v.prefix });
      return {
        state: { ...s, phase: "confirming", snap: event.offer, settings, snapRevision: s.revision, n: null, note: null, ...NO_SHOWN },
        commands: [{ type: "focus_input", clear: true }],
      };
    }
    case "cancel":
      return s.phase === "confirming" ? { state: closed(s), commands: [{ type: "focus_root" }] } : none;
    case "send": {
      if (s.phase !== "confirming" || event.otherBusy === true || s.snapRevision !== s.revision) return none;
      const args = updateCheckVector(s.snap, event.typed);
      if (args === null) return { state: { ...s, note: { kind: "mismatch" } }, commands: [{ type: "focus_input", clear: false }] };
      const n = s.nextN;
      return { state: { ...s, phase: "checking", n, nextN: n + 1, note: null }, commands: [{ type: "focus_root" }, { type: "check", n, settings: s.settings, args }] };
    }
    case "checked": {
      if (s.phase !== "checking" || event.n !== s.n || s.snapRevision !== s.revision) return none;
      const back = (note) => ({ state: { ...s, phase: "confirming", n: null, note }, commands: [{ type: "focus_input", clear: false }] });
      if (event.ok !== true) return back({ kind: "check_failed", detail: String(event.detail ?? "") });
      const args = updateVector(event.line, s.snap);
      if (args === null) return back({ kind: "mismatch" });
      if (event.otherBusy === true) return { state: closed(s), commands: [] };
      return { state: { ...s, phase: "running" }, commands: [{ type: "run", n: s.n, settings: s.settings, args }] };
    }
    case "done": {
      if (s.phase !== "running" || event.n !== s.n) return none;
      const base = closed(s);
      if (s.snapRevision !== s.revision) return { state: base, commands: [] };
      const shown = { ok: event.ok === true, detail: String(event.detail ?? ""), id: s.snap.id, words: s.snap.words, read: false, build: null };
      if (s.readOut) return { state: { ...base, shown, shownWait: 2, shownLater: false, readQueued: true }, commands: [] };
      return { state: { ...base, shown, shownWait: 1, shownLater: false }, commands: [{ type: "read" }] };
    }
    case "read_start":
      return { state: { ...s, readOut: true, shownLater: s.shownLater || (s.shown !== null && s.shownWait === 0) }, commands: [] };
    case "read_end": {
      const shownWait = Math.max(0, s.shownWait - 1);
      if (s.readQueued) return { state: { ...s, readOut: false, readQueued: false, shownWait }, commands: [{ type: "read" }] };
      return { state: { ...s, readOut: false, shownWait }, commands: [] };
    }
    case "seen": {
      const sh = s.shown;
      // Only a readable read made after the run ended says what runs now.
      if (!sh || sh.ok !== true || s.shownWait !== 0 || event.ok !== true) return none;
      const build = event.build ?? null;
      // Ends as Restart's does: a later read that no longer offers it.
      if (sh.read === true && s.shownLater === true && event.offer?.id !== sh.id) return { state: { ...s, ...NO_SHOWN }, commands: [] };
      if (sh.read === true && sh.build === build) return none;
      return { state: { ...s, shown: { ...sh, read: true, build } }, commands: [] };
    }
    case "read": {
      if (s.phase !== "confirming" && s.phase !== "checking") return none;
      return sameOffer(event.offer, s.snap) ? none : { state: closed(s), commands: [{ type: "focus_root" }] };
    }
    case "settings_changed": {
      const open = s.phase === "confirming" || s.phase === "checking";
      return {
        state: { ...(open ? closed(s) : s), revision: s.revision + 1, ...NO_SHOWN, readQueued: false },
        commands: open ? [{ type: "focus_root" }] : [],
      };
    }
    default:
      return none;
  }
}

/**
 * What is drawn at the control's place: null, the button, the confirmation,
 * or the confirmation's text with a line while the check is out. While the
 * update runs nothing is drawn here (updateStatus says it).
 */
export function updateDraw(state, offer, otherBusy = false) {
  const s = state || UPDATE_START;
  if (s.phase === "running") return null;
  if (s.phase === "idle") {
    return otherBusy || !isOffer(offer) ? null : { kind: "button", control: { id: "update-open", words: offer.words.button } };
  }
  const p = s.snap;
  const W = p.words;
  const said = { lines: [W.confirm], versions: [p.now, p.next].filter((x) => x !== null), typeWords: W.type_words };
  if (s.phase === "checking") return { kind: "checking", ...said, text: SETUP_WORDS[p.lang].checking };
  let note = null;
  if (s.note?.kind === "mismatch") note = W.mismatch;
  else if (s.note?.kind === "check_failed") note = `${W.check_failed} ${s.note.detail}`;
  return {
    kind: "confirm",
    ...said,
    note,
    controls: [
      { id: "update-cancel", words: W.cancel },
      { id: "update-send", words: W.send },
    ],
  };
}

/** The lines where the outcome stands: running, finished or failed; or null. */
export function updateStatus(state) {
  const s = state || UPDATE_START;
  if (s.phase === "running") return { tone: "muted", lines: [s.snap.words.running] };
  const sh = s.shown;
  if (!sh) return null;
  if (sh.ok) return { tone: "muted", lines: [sh.words.done, ...(sh.build === null ? [] : [sh.build])] };
  return { tone: "blocked", lines: [`${sh.words.failed} ${sh.detail}`] };
}
