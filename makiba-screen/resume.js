// Starting a paused range's new tasks again from its answer card, behind the
// typed range number, on the person's press (Issue #183): the answer entry's
// `resume` (makiba#1665).
//
// Plain JavaScript with no herdr-app import, so it runs under node (see
// tests/resume.test.js). main.js draws what resumeDraw gives in the answer
// card, feeds resumeReduce its events and runs the commands it gives through
// createResumeRunner, with herdr's exec.
//
// Two vectors, both through the makiba program, the prefix and the machine of
// `makiba screen model` (answer.js planVerb), with the settings copied at the
// press:
//   1. `screen confirm --control <C> --typed <text>`, read-only;
//   2. only when (1) gave exactly `makiba range resume <n>` for the range
//      shown: those words after `makiba`, then the one constant `--yes`.
// One run at a time, never retried; nothing runs on render, refresh, timer or
// focus. While an entry offers this, it offers no yes or no (acts.js).
import { planVerb } from "./answer.js";
import { modelLanguage } from "./hand-merges.js";
import { readCheck } from "./merge-approve.js";
import { exitDetail, rejectionDetail } from "./send.js";
import { SETUP_WORDS } from "./setup.js";

/** Each run's cap in ms (as acts.js ACT_TIMEOUT_MS). */
export const RESUME_TIMEOUT_MS = 60000;

/** The screen's own words: the model sends the button's and the type words. */
export const RESUME_WORDS = Object.freeze({
  en: Object.freeze({
    cancel: SETUP_WORDS.en.cancel,
    checking: SETUP_WORDS.en.checking,
    checkFailed: SETUP_WORDS.en.checkFailed,
    running: "Starting new tasks again…",
    ok: (id) => `Started new tasks again for #${id}.`,
    failed: "Could not start new tasks again: ",
    mismatch: (id) => `The number typed is not ${id}: nothing was run.`,
  }),
  ja: Object.freeze({
    cancel: SETUP_WORDS.ja.cancel,
    checking: SETUP_WORDS.ja.checking,
    checkFailed: SETUP_WORDS.ja.checkFailed,
    running: "着手を再開しています…",
    ok: (id) => `#${id} の着手を再開しました。`,
    failed: "着手を再開できませんでした: ",
    mismatch: (id) => `入力が ${id} と違うため、何もしていません。`,
  }),
});

const NUMBER = /^[1-9][0-9]{0,9}$/;

function isPlainObject(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

function isText(v) {
  return typeof v === "string" && v !== "";
}

function isNumber(v) {
  return typeof v === "string" && NUMBER.test(v);
}

function isEntryId(v) {
  return Number.isInteger(v) && v > 0 && NUMBER.test(String(v));
}

// The first field of an entry's `resume` that cannot be read, or null.
function badField(e) {
  const r = e.resume;
  if (!isPlainObject(r)) return "resume";
  if (!isText(r.words)) return "resume.words";
  if (r.line !== null) return "resume.line";
  const c = r.confirm;
  if (!isPlainObject(c)) return "resume.confirm";
  if (c.act !== "resume") return "resume.confirm.act";
  if (!isNumber(c.id)) return "resume.confirm.id";
  // The card's own range, where the entry names one.
  if (Number.isInteger(e.range_id) && String(e.range_id) !== c.id) return "resume.confirm.id";
  if (!isText(c.type_words)) return "resume.confirm.type_words";
  const w = r.replaces_words;
  if (!(w === undefined || w === null || (Array.isArray(w) && w.every(isText)))) return "resume.replaces_words";
  return null;
}

/**
 * Which answer entries offer to start a paused range's new tasks again, and
 * the marks of those whose `resume` cannot be read. No `resume`, or null, or
 * no `resume.replaces_words`: no offer and no mark (the card is drawn as
 * before).
 * @returns {{offers: object[], marks: {entry: number, text: string}[]}}
 */
export function readResumes(model) {
  const a = isPlainObject(model) ? model.answers : undefined;
  const entries = isPlainObject(a) && Array.isArray(a.entries) ? a.entries : [];
  const offers = [];
  const marks = [];
  const seen = new Set();
  for (const e of entries) {
    if (!isPlainObject(e) || !isEntryId(e.id) || seen.has(e.id)) continue;
    seen.add(e.id);
    if (!Object.hasOwn(e, "resume") || e.resume === null) continue;
    const bad = badField(e);
    if (bad !== null) {
      marks.push({ entry: e.id, text: `not readable: answers.entries[id ${e.id}].${bad}` });
      continue;
    }
    const r = e.resume;
    // The act runs with --yes, so it is offered only once the model says what
    // a resume replaces ([] when nothing): without that, the card is as before.
    if (!Array.isArray(r.replaces_words)) continue;
    offers.push(
      Object.freeze({
        entry: e.id,
        id: r.confirm.id,
        lang: modelLanguage(model),
        words: r.words,
        typeWords: r.confirm.type_words,
        replaces: Object.freeze([...r.replaces_words]),
      }),
    );
  }
  return { offers, marks };
}

/** The offer of one entry, or null. */
export function resumeOffer(read, entry) {
  return read && Array.isArray(read.offers) ? read.offers.find((o) => o.entry === entry) ?? null : null;
}

/** The mark of one entry's `resume`, or null. */
export function resumeMark(read, entry) {
  const m = read && Array.isArray(read.marks) ? read.marks.find((x) => x.entry === entry) : undefined;
  return m ? m.text : null;
}

function isOffer(o) {
  return isPlainObject(o) && isEntryId(o.entry) && isNumber(o.id) && isText(o.words) && isText(o.typeWords) && Array.isArray(o.replaces);
}

/** Whether two offers show and run the same thing. */
export function sameOffer(a, b) {
  return isOffer(a) && isOffer(b) && JSON.stringify(a) === JSON.stringify(b);
}

/** The line `makiba screen confirm` must give for a snapshot. */
export function resumeLine(snap) {
  return `makiba range resume ${snap.id}`;
}

/** The words of the line that runs, shown while the field holds exactly the number, or null. */
export function resumeTypedWords(snap, typed) {
  return isOffer(snap) && typed === snap.id ? [...resumeLine(snap).split(" "), "--yes"] : null;
}

/** The control passed to `makiba screen confirm`, built from the snapshot. */
export function resumeControl(snap) {
  return JSON.stringify({ key: "range.resume", confirm: { act: "resume", id: snap.id } });
}

/** The check's arguments after the makiba program, or null (an empty text). */
export function resumeCheckVector(snap, typed) {
  if (!isOffer(snap) || typeof typed !== "string" || typed === "") return null;
  return ["screen", "confirm", "--control", resumeControl(snap), "--typed", typed];
}

/** The act's arguments after the makiba program, from the checked line, or null. */
export function resumeVector(line, snap) {
  if (!isOffer(snap) || line !== resumeLine(snap)) return null;
  return [...line.split(" ").slice(1), "--yes"];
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
  return c?.key === "range.resume" && c.confirm?.act === "resume" && isNumber(c.confirm.id);
}

function isRunVector(args) {
  return Array.isArray(args) && args.length === 4 && args[0] === "range" && args[1] === "resume" && isNumber(args[2]) && args[3] === "--yes";
}

/**
 * The two runs, each once per call, never a retry, with the snapshot's copy
 * of the settings.
 */
export function createResumeRunner({ exec }) {
  const go = async (settings, args) => {
    const plan = planVerb(settings, [...args]);
    if (!plan.ok) return { rejected: plan.error };
    const opts = { timeout: RESUME_TIMEOUT_MS };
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
      const got = await go(settings, args);
      return "rejected" in got ? { ok: false, detail: got.rejected } : readCheck(got.result);
    },
    async run(settings, args) {
      if (!isRunVector(args)) return { ok: false, detail: "not a resume the screen runs" };
      const got = await go(settings, args);
      if ("rejected" in got) return { ok: false, detail: got.rejected };
      const r = got.result;
      if (!!r && r.code === 0) return { ok: true, detail: "" };
      // stderr's first line, never stdout (what a resume replaces).
      return { ok: false, detail: exitDetail({ code: r && r.code, stderr: r && r.stderr, stdout: "" }) };
    },
  };
}

const PRESS = /^resume-open:([1-9][0-9]{0,9})$/;

/** The reducer event of a drawn control's id, or null. */
export function resumeAction(id) {
  if (typeof id !== "string") return null;
  if (id === "resume-cancel") return { type: "cancel" };
  if (id === "resume-send") return { type: "send" };
  const m = PRESS.exec(id);
  return m ? { type: "press", entry: Number(m[1]) } : null;
}

export const RESUME_START = Object.freeze({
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
export function resumeBusy(state) {
  const s = state || RESUME_START;
  return s.phase === "checking" || s.phase === "running";
}

function closed(s) {
  return { ...s, phase: "idle", snap: null, settings: null, snapRevision: null, n: null, note: null };
}

/**
 * The memory; its events are merge-approve.js mergeApproveReduce's, but
 * `read` takes readResumes' result and `seen` the answer entries' ids.
 * @returns {{state: object, commands: object[]}}
 */
export function resumeReduce(state, event) {
  const s = state || RESUME_START;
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
      const args = resumeCheckVector(s.snap, event.typed);
      if (args === null) return { state: { ...s, note: { kind: "mismatch" } }, commands: [{ type: "focus_input", clear: false }] };
      const n = s.nextN;
      return { state: { ...s, phase: "checking", n, nextN: n + 1, note: null }, commands: [{ type: "focus_root" }, { type: "check", n, settings: s.settings, args }] };
    }
    case "checked": {
      if (s.phase !== "checking" || event.n !== s.n || s.snapRevision !== s.revision) return none;
      const back = (note) => ({ state: { ...s, phase: "confirming", n: null, note }, commands: [{ type: "focus_input", clear: false }] });
      if (event.ok !== true) return back({ kind: "check_failed", detail: String(event.detail ?? "") });
      const args = resumeVector(event.line, s.snap);
      if (args === null) return back({ kind: "mismatch" });
      if (event.otherBusy === true) return { state: closed(s), commands: [] };
      return { state: { ...s, phase: "running" }, commands: [{ type: "run", n: s.n, settings: s.settings, args }] };
    }
    case "done": {
      if (s.phase !== "running" || event.n !== s.n) return none;
      const base = closed(s);
      if (s.snapRevision !== s.revision) return { state: base, commands: [] };
      const shown = { ok: event.ok === true, detail: String(event.detail ?? ""), entry: s.snap.entry, id: s.snap.id, lang: s.snap.lang };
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
      if (!sh || sh.ok !== true || s.shownLater !== true || !Array.isArray(event.ids)) return none;
      if (event.ids.includes(sh.entry)) return none;
      return { state: { ...s, ...NO_SHOWN }, commands: [] };
    }
    case "read": {
      if (s.phase !== "confirming" && s.phase !== "checking") return none;
      return sameOffer(resumeOffer(event.read, s.snap.entry), s.snap) ? none : { state: closed(s), commands: [{ type: "focus_root" }] };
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
 * What one answer card draws for the act: null, the button, the
 * confirmation, or a line while the check or the run is out.
 */
export function resumeDraw(state, entry, offer, otherBusy = false) {
  const s = state || RESUME_START;
  const mine = s.snap !== null && s.snap.entry === entry;
  if (mine && s.phase === "checking") return { kind: "line", text: RESUME_WORDS[s.snap.lang].checking };
  if (mine && s.phase === "running") return { kind: "line", text: RESUME_WORDS[s.snap.lang].running };
  if (mine && s.phase === "confirming") {
    const p = s.snap;
    const W = RESUME_WORDS[p.lang];
    let note = null;
    if (s.note?.kind === "mismatch") note = W.mismatch(p.id);
    else if (s.note?.kind === "check_failed") note = `${W.checkFailed}${s.note.detail}`;
    return {
      kind: "confirm",
      lines: [...p.replaces],
      typeWords: p.typeWords,
      note,
      controls: [
        { id: "resume-cancel", words: W.cancel },
        { id: "resume-send", words: p.words },
      ],
    };
  }
  if (resumeBusy(s) || otherBusy || !isOffer(offer) || offer.entry !== entry) return null;
  return { kind: "button", control: { id: `resume-open:${entry}`, words: offer.words } };
}

/** "card" in the card of the entry acted on, "top" when it is not drawn, null with no outcome. */
export function resumeShownPlace(shown, drawnIds) {
  if (!shown || typeof shown !== "object") return null;
  return Array.isArray(drawnIds) && drawnIds.includes(shown.entry) ? "card" : "top";
}

/** The outcome line of the last run, or null. */
export function resumeShownText(shown) {
  if (!shown || typeof shown !== "object") return null;
  const W = RESUME_WORDS[shown.lang];
  return shown.ok === true ? W.ok(shown.id) : `${W.failed}${shown.detail}`;
}
