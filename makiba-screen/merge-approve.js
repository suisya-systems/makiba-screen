// Approving a pending merge from its card, behind a typed id, on the
// person's press (Issue #103, slice B of #97).
//
// Plain JavaScript with no herdr-app import, so it runs under node (see
// tests/merge-approve.test.js). main.js draws what mergeApproveDraw gives in
// a merge card (merges.js, slice A), feeds mergeApproveReduce its events and
// runs the commands it gives through createMergeApprover, with herdr's exec.
//
// The owner widened the press-to-send exception (#95, Q1 (a); #97) to two
// more vectors, both through the makiba program, the prefix and the machine
// of `makiba screen model` (answer.js planVerb), with the settings copied at
// the press:
//   1. `screen confirm --control <C> --typed <T>`, read-only: C is built here
//      from the snapshot's id, T is the text the person typed, one argument;
//   2. only when (1) gave exactly `makiba merge approve <id>` for the
//      snapshot's id: those words after `makiba`, then the one constant
//      `--yes`.
// No other argument, no shell line, no text from the model. One run at a
// time, never retried; nothing runs on render, refresh, timer or focus.
// After the run the outcome is shown in the entry's card (or at the head of
// the merge cards when it is no longer drawn) and the model is read once.
import { planVerb, ACCEPTED_INTERFACES, INTERFACE_WORDS } from "./answer.js";
import { readMergeCard, readWarningLines, sameMergeCard } from "./merge-card.js";
import { exitDetail, rejectionDetail } from "./send.js";

/** Each run's cap in ms (as acts.js ACT_TIMEOUT_MS). */
export const MERGE_APPROVE_TIMEOUT_MS = 60000;

/** The screen's own words (the model sends the button's and the type words), approved with #97's and #103's designs. */
export const MERGE_APPROVE_WORDS = Object.freeze({
  cancel: "Cancel",
  send: "Send approval",
  pr: "Pull request",
  head: "Head",
  method: "Method",
  verdict: "Gate's verdict",
  warnings: "Warnings",
  none: "none",
  checkFailed: "Could not check the id: ",
  ok: (id) => `Approved merge entry ${id}.`,
  failed: "Approve failed: ",
});

// Issue #152: where each label and button of the confirmation is in
// model.merges_words, makiba's words in the model's language.
const LABELS = Object.freeze({
  pr: "pull_request",
  head: "head",
  method: "method",
  verdict: "verdict",
  warnings: "warnings",
  none: "no_warnings",
  cancel: "cancel",
  send: "send",
});

// Issue #168: the labels of what approving and refusing do (makiba#1602),
// named as the card's two sentences (merge-card.js). One not sent, or null,
// is no mark: its sentence is not drawn.
const FOLLOWS = Object.freeze({ ifYes: "if_yes", ifNo: "if_no" });

// The confirmation's labels that model.merges_words sends, and a mark for
// each it does not; none of either from a makiba without merges_words.
function readLabels(model) {
  const marks = [];
  if (!own(model, "merges_words")) return { labels: null, marks };
  const words = model.merges_words;
  if (!isPlainObject(words)) return { labels: null, marks: ["not readable: merges_words"] };
  const labels = {};
  for (const [k, key] of Object.entries(LABELS)) {
    if (!own(words, key)) marks.push(`not in the model: merges_words.${key}`);
    else if (!isWords(words[key])) marks.push(`not readable: merges_words.${key}`);
    else labels[k] = words[key];
  }
  for (const [k, key] of Object.entries(FOLLOWS)) {
    if (!own(words, key) || words[key] === null) continue;
    if (isWords(words[key])) labels[k] = words[key];
    else marks.push(`not readable: merges_words.${key}`);
  }
  return { labels: Object.freeze(labels), marks };
}

function sameLabels(a, b) {
  if (!a || !b) return !a && !b;
  return Object.keys({ ...LABELS, ...FOLLOWS }).every((k) => a[k] === b[k]);
}

/** "Approve merge entry <id>", the confirmation's first line. */
export function confirmLine(id) {
  return `Approve merge entry ${id}`;
}

/** "Checking entry <id>…". */
export function checkingText(id) {
  return `Checking entry ${id}…`;
}

/** "Approving entry <id>…". */
export function runningText(id) {
  return `Approving entry ${id}…`;
}

/** "The id typed is not <id>: nothing was run.". */
export function notIdText(id) {
  return `The id typed is not ${id}: nothing was run.`;
}

const ENTRY_ID = /^[1-9][0-9]{0,9}$/;
const HEAD = /^([0-9a-f]{40}|[0-9a-f]{64})$/;

function isPlainObject(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

function own(o, k) {
  return Object.prototype.hasOwnProperty.call(o, k);
}

function isWords(v) {
  return typeof v === "string" && v !== "";
}

/** An entry id the gate runs: an integer of 1 to 10 digits, no leading zero. */
export function isEntryId(v) {
  return Number.isSafeInteger(v) && v > 0 && ENTRY_ID.test(String(v));
}

// Whether slice A (merges.js) marks this field already: then slice B adds
// no second mark, and offers nothing.
function sliceAMarks(e) {
  if (!own(e, "id") || !(Number.isInteger(e.id) && e.id > 0)) return true;
  for (const k of ["repo", "method", "reason"]) if (!own(e, k) || !(e[k] === null || isWords(e[k]))) return true;
  if (!own(e, "pr") || !(e.pr === null || (Number.isInteger(e.pr) && e.pr > 0))) return true;
  if (!own(e, "warnings") || !Array.isArray(e.warnings) || !e.warnings.every(isWords)) return true;
  if (!own(e, "approve")) return true;
  const a = e.approve;
  if (a === null) return false;
  if (!isPlainObject(a) || a.key !== "range.approve" || !isWords(a.words)) return true;
  return false;
}

// The first field slice B needs that cannot be read, as a path under the
// entry, or null.
function badField(e) {
  for (const k of ["repo", "pr", "method", "reason"]) if (e[k] === null) return k;
  if (!own(e, "head") || typeof e.head !== "string" || !HEAD.test(e.head)) return "head";
  if (!own(e, "verdict") || !isWords(e.verdict)) return "verdict";
  if (!own(e, "approval") || !(e.approval === null || isWords(e.approval))) return "approval";
  const a = e.approve;
  if (!own(a, "line") || a.line !== null) return "approve.line";
  const c = a.confirm;
  if (!isPlainObject(c)) return "approve.confirm";
  if (c.act !== "merge_approve") return "approve.confirm.act";
  if (c.id !== String(e.id)) return "approve.confirm.id";
  if (!isWords(c.type_words)) return "approve.confirm.type_words";
  return null;
}

/**
 * Which merge entries of the model offer Approve (model.merges), and the
 * marks of those whose approval cannot be read that slice A does not mark.
 * An id that is not 1 to 10 digits, or that names more than one entry, is
 * marked on each card and offers nothing. `approve: null` is makiba's
 * answer: no offer and no mark.
 * @returns {{offers: object[], marks: {id: number|null, index: number, text: string}[]}}
 */
export function readMergeApprovals(model) {
  const merges = isPlainObject(model) && Array.isArray(model.merges) ? model.merges : [];
  const offers = [];
  const marks = [];
  const { labels, marks: labelMarks } = merges.length > 0 ? readLabels(model) : { labels: null, marks: [] };
  const seen = new Map();
  merges.forEach((e) => {
    if (isPlainObject(e) && Number.isInteger(e.id)) seen.set(e.id, (seen.get(e.id) || 0) + 1);
  });
  merges.forEach((e, index) => {
    if (!isPlainObject(e) || sliceAMarks(e) || e.approve === null) return;
    const at = `merges[${index}]`;
    if (!isEntryId(e.id) || seen.get(e.id) > 1) {
      marks.push({ id: e.id, index, text: `not readable: ${at}.id` });
      return;
    }
    const bad = badField(e);
    if (bad !== null) {
      marks.push({ id: e.id, index, text: `not readable: ${at}.${bad}` });
      return;
    }
    for (const text of labelMarks) marks.push({ id: e.id, index, text });
    const { card } = readMergeCard(merges, index);
    const { lines: warningLines } = readWarningLines(e);
    offers.push(
      Object.freeze({
        id: e.id,
        words: e.approve.words,
        typeWords: e.approve.confirm.type_words,
        repo: e.repo,
        pr: e.pr,
        head: e.head,
        method: e.method,
        verdict: e.verdict,
        reason: e.reason,
        warnings: Object.freeze([...e.warnings]),
        approval: e.approval,
        // Issue #177: the warnings in the person's language, when readable.
        ...(warningLines === null ? {} : { warningLines }),
        // Issue #123: the words the confirmation shows, when the model sends them.
        ...(card === null ? {} : { card }),
        // Issue #152: the confirmation's labels, when the model sends them.
        ...(labels === null ? {} : { labels }),
      }),
    );
  });
  return { offers, marks };
}

/** The offer of one entry, or null when the model offers none for it. */
export function mergeOffer(read, id) {
  if (!read || !Array.isArray(read.offers)) return null;
  return read.offers.find((o) => o.id === id) ?? null;
}

/** The marks of one entry's card (by its index in model.merges). */
export function mergeMarks(read, index) {
  if (!read || !Array.isArray(read.marks)) return [];
  return read.marks.filter((m) => m.index === index).map((m) => m.text);
}

/**
 * What one drawn card offers, and its marks. The cards are read from the
 * shown (project-filtered) model, so their index is the shown one; the
 * press reads the whole model's offer. A card offers Approve only when
 * both reads offer the same; an entry offered in the shown model but not
 * in the whole one (its id repeats in a card the filter hides) is marked.
 * @param {object} whole readMergeApprovals of the whole model
 * @param {object} shown readMergeApprovals of the shown model
 * @param {number} index the card's index in the shown model's merges
 * @param {number|null} id the card's id
 * @returns {{offer: object|null, marks: string[]}}
 */
export function mergeCardAct(whole, shown, index, id) {
  const marks = mergeMarks(shown, index);
  const here = mergeOffer(shown, id);
  if (here === null) return { offer: null, marks };
  const there = mergeOffer(whole, id);
  if (there !== null && sameOffer(here, there)) return { offer: there, marks };
  return { offer: null, marks: [...marks, `not readable: merges[${index}].id`] };
}

function isOffer(o) {
  return (
    isPlainObject(o) &&
    isEntryId(o.id) &&
    isWords(o.words) &&
    isWords(o.typeWords) &&
    isWords(o.repo) &&
    Number.isInteger(o.pr) &&
    o.pr > 0 &&
    typeof o.head === "string" &&
    HEAD.test(o.head) &&
    isWords(o.method) &&
    isWords(o.verdict) &&
    isWords(o.reason) &&
    Array.isArray(o.warnings) &&
    o.warnings.every(isWords) &&
    (o.approval === null || isWords(o.approval))
  );
}

// Two lists (undefined: none) with the same texts, one by one.
function sameList(a, b) {
  if (a === undefined || b === undefined) return a === b;
  return a.length === b.length && a.every((x, i) => x === b[i]);
}

/** Whether two offers show the same thing (the snapshot still holds). */
export function sameOffer(a, b) {
  if (!isOffer(a) || !isOffer(b)) return false;
  for (const k of ["id", "words", "typeWords", "repo", "pr", "head", "method", "verdict", "reason", "approval"]) if (a[k] !== b[k]) return false;
  if (!sameMergeCard(a.card, b.card) || !sameLabels(a.labels, b.labels)) return false;
  return sameList(a.warnings, b.warnings) && sameList(a.warningLines, b.warningLines);
}

/** The line `makiba screen confirm` must give for a snapshot. */
export function approveLine(snap) {
  return `makiba merge approve ${snap.id}`;
}

/**
 * The words of the line the approval runs, shown under the id field while it
 * holds exactly the entry's id (Issue #136), or null. Display only: what runs
 * is still approveVector's, after `makiba screen confirm`.
 * @returns {string[]|null}
 */
export function mergeTypedWords(id, typed) {
  return isEntryId(id) && typed === String(id) ? [...approveLine({ id }).split(" "), "--yes"] : null;
}

/** The control passed to `makiba screen confirm`, built from the snapshot's id only. */
export function confirmControl(snap) {
  return JSON.stringify({ key: "range.approve", confirm: { act: "merge_approve", id: String(snap.id) } });
}

/**
 * The check's arguments after the makiba program, or null when nothing can
 * be checked (an empty text: planVerb refuses an empty argument).
 * @returns {string[]|null}
 */
export function checkVector(snap, typed) {
  if (!isOffer(snap) || typeof typed !== "string" || typed === "") return null;
  return ["screen", "confirm", "--control", confirmControl(snap), "--typed", typed];
}

/** Whether args is exactly a check of `screen confirm` for a merge approval. */
export function isMergeCheckVector(args) {
  if (!Array.isArray(args) || args.length !== 6) return false;
  if (args[0] !== "screen" || args[1] !== "confirm" || args[2] !== "--control" || args[4] !== "--typed") return false;
  if (typeof args[5] !== "string" || args[5] === "") return false;
  let c;
  try {
    c = JSON.parse(args[3]);
  } catch {
    return false;
  }
  return (
    isPlainObject(c) &&
    Object.keys(c).length === 2 &&
    c.key === "range.approve" &&
    isPlainObject(c.confirm) &&
    Object.keys(c.confirm).length === 2 &&
    c.confirm.act === "merge_approve" &&
    typeof c.confirm.id === "string" &&
    ENTRY_ID.test(c.confirm.id)
  );
}

/** Whether args is exactly ["merge", "approve", <id>, "--yes"]. */
export function isMergeApproveVector(args) {
  return (
    Array.isArray(args) &&
    args.length === 4 &&
    args[0] === "merge" &&
    args[1] === "approve" &&
    typeof args[2] === "string" &&
    ENTRY_ID.test(args[2]) &&
    args[3] === "--yes"
  );
}

/**
 * The act's arguments after the makiba program, from the line `makiba screen
 * confirm` gave, or null: the line must be exactly the snapshot's; its words
 * after `makiba`, then the one constant `--yes`.
 * @returns {string[]|null}
 */
export function approveVector(line, snap) {
  if (!isOffer(snap) || typeof line !== "string" || line !== approveLine(snap)) return null;
  const words = line.split(" ");
  if (words[0] !== "makiba") return null;
  const args = [...words.slice(1), "--yes"];
  if (!isMergeApproveVector(args) || args[2] !== String(snap.id)) return null;
  return args;
}

/**
 * Read what `makiba screen confirm` printed: {ok: true, line} (line a
 * string or null) or {ok: false, detail}.
 */
export function readCheck(result) {
  const r = result && typeof result === "object" ? result : {};
  if (r.code !== 0) return { ok: false, detail: exitDetail({ code: r.code, stderr: r.stderr, stdout: "" }) };
  let v;
  try {
    v = JSON.parse(typeof r.stdout === "string" ? r.stdout : "");
  } catch {
    return { ok: false, detail: "the answer is not JSON" };
  }
  if (!isPlainObject(v) || !ACCEPTED_INTERFACES.includes(v.interface)) return { ok: false, detail: `interface ${isPlainObject(v) ? JSON.stringify(v.interface) : "none"}, this screen reads ${INTERFACE_WORDS}` };
  if (!own(v, "line") || !(v.line === null || typeof v.line === "string")) return { ok: false, detail: "the answer has no line" };
  return { ok: true, line: v.line };
}

/**
 * The two runs, each once per call, never a retry: the settings are the
 * snapshot's copy, passed in, not read at the exec.
 * @param {{exec: Function, timeout?: number}} deps
 */
export function createMergeApprover({ exec, timeout = MERGE_APPROVE_TIMEOUT_MS }) {
  const go = async (settings, args) => {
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
    /** @returns {Promise<{ok: true, line: string|null}|{ok: false, detail: string}>} */
    async check(settings, args) {
      if (!isMergeCheckVector(args)) return { ok: false, detail: "not a check the screen runs" };
      const got = await go(settings, args);
      if (own(got, "rejected")) return { ok: false, detail: got.rejected };
      return readCheck(got.result);
    },
    /** @returns {Promise<{ok: boolean, detail: string}>} */
    async run(settings, args) {
      if (!isMergeApproveVector(args)) return { ok: false, detail: "not an approval the screen runs" };
      const got = await go(settings, args);
      if (own(got, "rejected")) return { ok: false, detail: got.rejected };
      const r = got.result;
      if (!!r && r.code === 0) return { ok: true, detail: "" };
      // stderr's first line, never stdout's (the entry's text, with record text).
      return { ok: false, detail: exitDetail({ code: r && r.code, stderr: r && r.stderr, stdout: "" }) };
    },
  };
}

const PRESS = /^merge-approve:([1-9][0-9]{0,9})$/;

/** The reducer event of a drawn control's id, or null. */
export function mergeApproveAction(id) {
  if (typeof id !== "string") return null;
  if (id === "merge-cancel") return { type: "cancel" };
  if (id === "merge-send") return { type: "send" };
  if (id === "merge-dismiss") return { type: "dismiss" };
  const m = PRESS.exec(id);
  return m ? { type: "press", id: Number(m[1]) } : null;
}

/** The memory before any press (screen memory, lost on restart). */
export const MERGE_APPROVE_START = Object.freeze({
  phase: "idle",
  snap: null,
  settings: null,
  snapRevision: null,
  n: null,
  nextN: 1,
  note: null,
  revision: 0,
  shown: null,
  // Issue #121: as acts.js (read ends still owed before the owed read is
  // over; whether a read started after it).
  shownWait: 0,
  shownLater: false,
  readOut: false,
  readQueued: false,
});

// No outcome shown, and nothing counted toward its end.
const NO_SHOWN = Object.freeze({ shown: null, shownWait: 0, shownLater: false });

/**
 * The ids of every entry of model.merges (offered, marked or not), or null
 * when the model has no readable merges list: what "the entry is still
 * listed" reads (#121).
 * @returns {unknown[]|null}
 */
export function mergeEntryIds(model) {
  if (!isPlainObject(model) || !Array.isArray(model.merges)) return null;
  return model.merges.filter((e) => isPlainObject(e)).map((e) => e.id);
}

/** Whether a check or a run is out (no other act may run meanwhile). */
export function mergeApproveBusy(state) {
  const s = state || MERGE_APPROVE_START;
  return s.phase === "checking" || s.phase === "running";
}

function copySettings(v) {
  if (!isPlainObject(v)) return null;
  return Object.freeze({ program: v.program, on: v.on === undefined ? null : v.on, prefix: Array.isArray(v.prefix) ? [...v.prefix] : v.prefix });
}

function closed(s) {
  return { ...s, phase: "idle", snap: null, settings: null, snapRevision: null, n: null, note: null };
}

/**
 * The memory. Events (as range-approve.js rangeApproveReduce):
 * - press {offer, settings, otherBusy}: idle or confirming -> confirming
 *   that entry, with the snapshot (offer, settings copy, revision); the
 *   last outcome is dropped; command focus_input (cleared);
 * - cancel: confirming -> idle; command focus_root;
 * - send {typed, otherBusy}: confirming -> checking, commands focus_root and
 *   {type: "check", n, settings, args}; an empty text stays confirming with
 *   the "not the id" note and runs nothing;
 * - checked {n, ok, line | detail, otherBusy}: only for the check out under
 *   the snapshot's revision; the snapshot's line -> running, command
 *   {type: "run", n, settings, args}; another line or null -> confirming
 *   with the "not the id" note; a failed check -> confirming with the
 *   "could not check" note;
 * - done {n, ok, detail}: the run ended: idle; from the same settings, the
 *   outcome ({ok, detail, id}) is shown and the model is read once;
 * - read_start / read_end: a read of the model went out / came back;
 * - read {read}: readMergeApprovals of a read drawn: a confirmation or a
 *   check whose entry no longer offers the same is closed (focus_root);
 * - seen {ids}: a read of the same settings came back and is drawn or
 *   unchanged from the drawing (mergeEntryIds; null when unreadable): a
 *   success outcome ends once a read that started after the read the run
 *   owes lists no entry with its id (#121); a failure stays;
 * - settings_changed: the confirmation, a check out, the outcome and a
 *   read still owed are dropped; a run out shows nothing when it ends.
 * @returns {{state: object, commands: object[]}}
 */
export function mergeApproveReduce(state, event) {
  const s = state || MERGE_APPROVE_START;
  const none = { state: s, commands: [] };
  if (!event || typeof event !== "object") return none;
  switch (event.type) {
    case "press": {
      if (mergeApproveBusy(s) || event.otherBusy === true || !isOffer(event.offer)) return none;
      const settings = copySettings(event.settings);
      if (settings === null) return none;
      return {
        state: { ...s, phase: "confirming", snap: event.offer, settings, snapRevision: s.revision, n: null, note: null, ...NO_SHOWN },
        commands: [{ type: "focus_input", clear: true }],
      };
    }
    case "cancel":
      return s.phase === "confirming" ? { state: closed(s), commands: [{ type: "focus_root" }] } : none;
    case "send": {
      if (s.phase !== "confirming" || event.otherBusy === true || s.snapRevision !== s.revision) return none;
      const args = checkVector(s.snap, event.typed);
      if (args === null) return { state: { ...s, note: { kind: "not_id" } }, commands: [{ type: "focus_input", clear: false }] };
      const n = s.nextN;
      return { state: { ...s, phase: "checking", n, nextN: n + 1, note: null }, commands: [{ type: "focus_root" }, { type: "check", n, settings: s.settings, args }] };
    }
    case "checked": {
      if (s.phase !== "checking" || event.n !== s.n || s.snapRevision !== s.revision) return none;
      if (event.ok !== true) {
        const detail = typeof event.detail === "string" ? event.detail : "";
        return { state: { ...s, phase: "confirming", n: null, note: { kind: "check_failed", detail } }, commands: [{ type: "focus_input", clear: false }] };
      }
      const args = approveVector(event.line, s.snap);
      if (args === null) return { state: { ...s, phase: "confirming", n: null, note: { kind: "not_id" } }, commands: [{ type: "focus_input", clear: false }] };
      // Another act out (main.js keeps this from happening): nothing runs.
      if (event.otherBusy === true) return { state: { ...s, phase: "confirming", n: null }, commands: [] };
      return { state: { ...s, phase: "running" }, commands: [{ type: "run", n: s.n, settings: s.settings, args }] };
    }
    case "done": {
      if (s.phase !== "running" || event.n !== s.n) return none;
      const id = s.snap.id;
      const same = s.snapRevision === s.revision;
      const ended = closed(s);
      if (!same) return { state: ended, commands: [] };
      const shown = { ok: event.ok === true, detail: typeof event.detail === "string" ? event.detail : "", id };
      if (s.readOut) return { state: { ...ended, shown, shownWait: 2, shownLater: false, readQueued: true }, commands: [] };
      return { state: { ...ended, shown, shownWait: 1, shownLater: false }, commands: [{ type: "read" }] };
    }
    case "dismiss":
      // Issue #125: the person puts a failure line away; nothing runs.
      return s.shown !== null && s.shown.ok !== true ? { state: { ...s, ...NO_SHOWN }, commands: [] } : none;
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
      if (event.ids.includes(sh.id)) return none;
      return { state: { ...s, ...NO_SHOWN }, commands: [] };
    }
    case "read": {
      if (s.phase !== "confirming" && s.phase !== "checking") return none;
      const offer = mergeOffer(event.read, s.snap.id);
      if (offer !== null && sameOffer(offer, s.snap)) return none;
      return { state: closed(s), commands: [{ type: "focus_root" }] };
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
 * What one merge card draws for the act: null (nothing), the button, the
 * confirmation, or the line while a check or the run is out.
 * @param {object} state the memory
 * @param {number} id the entry's id
 * @param {object|null} offer mergeOffer's
 * @param {boolean} otherBusy another act (#95's answer, #96's range approval) is running
 * @returns {null
 *   | {kind: "button", control: {id: string, words: string}}
 *   | {kind: "line", text: string}
 *   | {kind: "confirm", title: string, fields: {label: string, values: string[]}[], reason: string,
 *      approval: string|null, typeWords: string, note: {text: string, tone: string}|null,
 *      controls: {id: string, words: string}[]}}
 */
export function mergeApproveDraw(state, id, offer, otherBusy = false) {
  const s = state && typeof state === "object" ? state : MERGE_APPROVE_START;
  const mine = s.snap !== null && s.snap.id === id;
  if (s.phase === "checking" && mine) return { kind: "line", text: checkingText(id) };
  if (s.phase === "running" && mine) return { kind: "line", text: runningText(id) };
  if (s.phase === "confirming" && mine) {
    const p = s.snap;
    const W = { ...MERGE_APPROVE_WORDS, ...p.labels };
    let note = null;
    if (s.note && s.note.kind === "not_id") note = { text: notIdText(id), tone: "blocked" };
    else if (s.note && s.note.kind === "check_failed") note = { text: `${W.checkFailed}${s.note.detail}`, tone: "blocked" };
    // Issue #123: with the model's card words, the card's first line is the
    // confirmation's, the head is short and the verdict is the gate line; the
    // reason and the warnings are the card's two folds (main.js).
    const plain = p.card !== undefined;
    // Issue #168: each sentence with its label, and only with it.
    const follows = Object.keys(FOLLOWS)
      .filter((k) => p.card?.[k] !== undefined && p.labels?.[k] !== undefined)
      .map((k) => ({ label: p.labels[k], text: p.card[k] }));
    return {
      kind: "confirm",
      ...(plain ? { card: p.card } : {}),
      ...(follows.length > 0 ? { follows } : {}),
      title: plain ? null : confirmLine(id),
      fields: [
        { label: W.pr, values: [`${p.repo}#${p.pr}`] },
        { label: W.head, values: [plain ? p.head.slice(0, 12) : p.head] },
        { label: W.method, values: [p.method] },
        { label: W.verdict, values: [plain ? p.card.gate : p.verdict] },
      ],
      reason: p.reason,
      warnings: { label: W.warnings, values: p.warnings.length > 0 ? [...p.warnings] : [W.none] },
      approval: p.approval,
      typeWords: p.typeWords,
      note,
      controls: [
        { id: "merge-cancel", words: W.cancel },
        { id: "merge-send", words: W.send },
      ],
    };
  }
  if (mergeApproveBusy(s) || otherBusy || !isOffer(offer) || offer.id !== id) return null;
  return { kind: "button", control: { id: `merge-approve:${id}`, words: offer.words } };
}

/**
 * Where the last outcome is drawn, besides the foot: "card" in the card of
 * the entry approved when it is drawn; "top" once at the head of the merge
 * cards when it is not; null with no outcome.
 */
export function mergeShownPlace(shown, drawnIds) {
  if (!shown || typeof shown !== "object") return null;
  return Array.isArray(drawnIds) && drawnIds.includes(shown.id) ? "card" : "top";
}

/** The outcome line of the last run, or null. */
export function mergeShownText(shown) {
  if (!shown || typeof shown !== "object") return null;
  if (shown.ok === true) return MERGE_APPROVE_WORDS.ok(shown.id);
  return `${MERGE_APPROVE_WORDS.failed}${typeof shown.detail === "string" ? shown.detail : ""}`;
}
