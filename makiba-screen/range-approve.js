// Approving a proposed range from the screen, behind a typed id, on the
// person's press (Issue #96).
//
// Plain JavaScript with no herdr-app import, so it runs under node (see
// tests/range-approve.test.js). main.js draws what rangeApproveDraw gives
// in the card of a range that waits (range-waiting.js, Issue #131), feeds rangeApproveReduce its events and
// runs the commands it gives through createRangeApprover, with herdr's exec.
//
// The owner widened the press-to-send exception (#95, Q1 (a)) to two more
// vectors, both through the makiba program, the prefix and the machine of
// `makiba screen model` (answer.js planVerb), with the settings copied at
// the press:
//   1. `screen confirm --control <C> --typed <T>`, read-only: C is built here
//      from the snapshot of the range's approve control taken at the press,
//      T is the text the person typed, one argument;
//   2. only when (1) gave exactly `makiba range approve <id> --read <r>
//      --mode <m>` with the snapshot's values: those words after `makiba`,
//      then the one constant `--yes`.
// No other argument, no shell line, no text from the model. One run at a
// time, never retried; nothing runs on render, refresh, timer or focus.
// After the run the outcome is shown under the range's row and the model is
// read once.
import { planVerb, ACCEPTED_INTERFACES, INTERFACE_WORDS } from "./answer.js";
import { exitDetail, rejectionDetail } from "./send.js";

/** Each run's cap in ms (as acts.js ACT_TIMEOUT_MS). */
export const RANGE_APPROVE_TIMEOUT_MS = 60000;

/** More would-start lines than this stand in a box that scrolls. */
export const WOULD_START_BOX_LINES = 4;

/** The screen's own words (the model sends the button's and the type words), approved with #96's design. */
export const RANGE_APPROVE_WORDS = Object.freeze({
  cancel: "Cancel",
  send: "Send approval",
  wouldStart: "Would start:",
  ends: "Approving also ends the project's other active or paused ranges and its older proposals.",
  checkFailed: "Could not check the id: ",
  ok: (id) => `Approved range ${id}.`,
  failed: "Approval failed: ",
});

/** "Approve range <id>", the confirmation's first line. */
export function confirmLine(id) {
  return `Approve range ${id}`;
}

/** "Read <read> · <read_at>". */
export function readLine(read, readAt) {
  return `Read ${read} · ${readAt}`;
}

/** "Merge approval mode: <mode>". */
export function modeLine(mode) {
  return `Merge approval mode: ${mode}`;
}

/** "Not now: <n>". */
export function notNowLine(n) {
  return `Not now: ${n}`;
}

/** "Replaces range <n>". */
export function replacesLine(n) {
  return `Replaces range ${n}`;
}

/** "Checking range <id>…". */
export function checkingText(id) {
  return `Checking range ${id}…`;
}

/** "Approving range <id>…". */
export function runningText(id) {
  return `Approving range ${id}…`;
}

/** "The id typed is not <id>: nothing was run.". */
export function notIdText(id) {
  return `The id typed is not ${id}: nothing was run.`;
}

const RANGE_ID = /^[1-9][0-9]{0,9}$/;
const MODES = Object.freeze(["human", "acceptance"]);

function isPlainObject(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

function own(o, k) {
  return Object.prototype.hasOwnProperty.call(o, k);
}

/** A range id the gate runs: an integer of 1 to 10 digits, no leading zero. */
export function isRangeId(v) {
  return Number.isSafeInteger(v) && v > 0 && RANGE_ID.test(String(v));
}

/** A read id the gate runs: a positive safe integer. */
export function isReadId(v) {
  return Number.isSafeInteger(v) && v > 0;
}

/** human or acceptance, exactly. */
export function isMode(v) {
  return typeof v === "string" && MODES.includes(v);
}

function isWords(v) {
  return typeof v === "string" && v !== "";
}

function isTextOrNull(v) {
  return v === null || typeof v === "string";
}

// The first field of a proposed range's approve control or proposal that
// cannot be read, as a path under the range, or null when every field the
// confirmation draws and the gate needs is readable.
function badField(g) {
  if (!own(g, "approve")) return "approve";
  const a = g.approve;
  if (!isPlainObject(a)) return "approve";
  if (a.key !== "range.approve") return "approve.key";
  if (!isWords(a.words)) return "approve.words";
  if (!own(a, "line") || a.line !== null) return "approve.line";
  const c = a.confirm;
  if (!isPlainObject(c)) return "approve.confirm";
  if (c.act !== "approve") return "approve.confirm.act";
  if (c.id !== String(g.id)) return "approve.confirm.id";
  if (!isReadId(c.read_id)) return "approve.confirm.read_id";
  if (!isMode(c.mode)) return "approve.confirm.mode";
  if (!isWords(c.type_words)) return "approve.confirm.type_words";
  if (!own(g, "proposal")) return "proposal";
  const p = g.proposal;
  if (!isPlainObject(p)) return "proposal";
  if (p.read_id !== c.read_id) return "proposal.read_id";
  if (p.approves_under !== c.mode) return "proposal.approves_under";
  if (!isWords(p.read_at)) return "proposal.read_at";
  if (!Array.isArray(p.would_start)) return "proposal.would_start";
  for (let k = 0; k < p.would_start.length; k++) {
    const w = p.would_start[k];
    const at = `proposal.would_start[${k}]`;
    if (!isPlainObject(w)) return at;
    if (!Number.isSafeInteger(w.issue) || w.issue <= 0) return `${at}.issue`;
    if (!isWords(w.ref)) return `${at}.ref`;
    if (!own(w, "title") || !isTextOrNull(w.title)) return `${at}.title`;
    if (!own(w, "detail") || !isTextOrNull(w.detail)) return `${at}.detail`;
  }
  if (!Array.isArray(p.not_now)) return "proposal.not_now";
  for (let k = 0; k < p.not_now.length; k++) if (!isPlainObject(p.not_now[k])) return `proposal.not_now[${k}]`;
  if (!own(p, "replaces") || !(p.replaces === null || isRangeId(p.replaces))) return "proposal.replaces";
  return null;
}

/**
 * Which ranges of the model offer Approve (model.ranges), and the marks of
 * those whose approve control cannot be read. Approve is offered only for a
 * proposed range whose every field section 3 of #96's design names reads,
 * within the bounds the gate runs; `approve: null` is makiba's answer (no
 * complete read yet, or makibad's mode unknown): no offer and no mark.
 * @returns {{offers: object[], marks: {id: number|null, index: number, text: string}[]}}
 */
export function readRangeApprovals(model) {
  const ranges = isPlainObject(model) && Array.isArray(model.ranges) ? model.ranges : [];
  const offers = [];
  const marks = [];
  ranges.forEach((g, index) => {
    if (!isPlainObject(g) || !own(g, "approve") || g.approve === null) return;
    if (!isRangeId(g.id)) {
      marks.push({ id: null, index, text: `not readable: ranges[${index}].id` });
      return;
    }
    if (offers.some((o) => o.id === g.id)) return;
    const where = `ranges[id ${g.id}]`;
    if (g.status !== "proposed") {
      marks.push({ id: g.id, index, text: `not readable: ${where}.status` });
      return;
    }
    const bad = badField(g);
    if (bad !== null) {
      marks.push({ id: g.id, index, text: `not readable: ${where}.${bad}` });
      return;
    }
    const c = g.approve.confirm;
    const p = g.proposal;
    offers.push(
      Object.freeze({
        id: g.id,
        words: g.approve.words,
        typeWords: c.type_words,
        read: c.read_id,
        mode: c.mode,
        readAt: p.read_at,
        wouldStart: Object.freeze(p.would_start.map((w) => Object.freeze({ ref: w.ref, title: w.title, detail: w.detail, ...(Object.hasOwn(w, "original") ? { original: w.original } : {}), ...(Object.hasOwn(w, "summary") ? { summary: w.summary } : {}) }))),
        notNow: p.not_now.length,
        replaces: p.replaces,
      }),
    );
  });
  return { offers, marks };
}

/** The offer of one range, or null when the model offers none for it. */
export function rangeOffer(read, id) {
  if (!read || !Array.isArray(read.offers)) return null;
  return read.offers.find((o) => o.id === id) ?? null;
}

/** The mark of one range's approve control, or null. */
export function rangeMark(read, id) {
  if (!read || !Array.isArray(read.marks)) return null;
  const m = read.marks.find((x) => x.id === id);
  return m ? m.text : null;
}

function isOffer(o) {
  return (
    isPlainObject(o) &&
    isRangeId(o.id) &&
    isReadId(o.read) &&
    isMode(o.mode) &&
    isWords(o.words) &&
    isWords(o.typeWords) &&
    isWords(o.readAt) &&
    Array.isArray(o.wouldStart) &&
    Number.isSafeInteger(o.notNow) &&
    o.notNow >= 0 &&
    (o.replaces === null || isRangeId(o.replaces))
  );
}

/** Whether two offers show the same thing (the snapshot still holds). */
export function sameOffer(a, b) {
  if (!isOffer(a) || !isOffer(b)) return false;
  if (a.id !== b.id || a.read !== b.read || a.mode !== b.mode || a.readAt !== b.readAt) return false;
  if (a.typeWords !== b.typeWords || a.words !== b.words || a.notNow !== b.notNow || a.replaces !== b.replaces) return false;
  if (a.wouldStart.length !== b.wouldStart.length) return false;
  // Issue #167: `original` and `summary` are shown too, in each Issue's fold.
  return a.wouldStart.every((w, i) => ["ref", "title", "detail", "original", "summary"].every((k) => w[k] === b.wouldStart[i][k]));
}

/** The line `makiba screen confirm` must give for a snapshot. */
export function approveLine(snap) {
  return `makiba range approve ${snap.id} --read ${snap.read} --mode ${snap.mode}`;
}

/**
 * The words of the line the approval runs, shown under the id field while it
 * holds exactly the range's id (Issue #140), or null. Display only: what runs
 * is still approveVector's, after `makiba screen confirm`.
 * @returns {string[]|null}
 */
export function rangeTypedWords(snap, typed) {
  return isOffer(snap) && typed === String(snap.id) ? [...approveLine(snap).split(" "), "--yes"] : null;
}

/** The control passed to `makiba screen confirm`, built from the snapshot only. */
export function confirmControl(snap) {
  return JSON.stringify({ key: "range.approve", confirm: { act: "approve", id: String(snap.id), read_id: snap.read, mode: snap.mode } });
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

/** Whether args is exactly a check of `screen confirm` for a range approval. */
export function isCheckVector(args) {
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
    Object.keys(c.confirm).length === 4 &&
    c.confirm.act === "approve" &&
    typeof c.confirm.id === "string" &&
    RANGE_ID.test(c.confirm.id) &&
    isReadId(c.confirm.read_id) &&
    isMode(c.confirm.mode)
  );
}

/** Whether args is exactly ["range", "approve", <id>, "--read", <r>, "--mode", <m>, "--yes"]. */
export function isRangeApproveVector(args) {
  return (
    Array.isArray(args) &&
    args.length === 8 &&
    args[0] === "range" &&
    args[1] === "approve" &&
    typeof args[2] === "string" &&
    RANGE_ID.test(args[2]) &&
    args[3] === "--read" &&
    typeof args[4] === "string" &&
    /^[1-9][0-9]*$/.test(args[4]) &&
    isReadId(Number(args[4])) &&
    args[5] === "--mode" &&
    isMode(args[6]) &&
    args[7] === "--yes"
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
  if (!isRangeApproveVector(args)) return null;
  if (args[2] !== String(snap.id) || args[4] !== String(snap.read) || args[6] !== snap.mode) return null;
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
export function createRangeApprover({ exec, timeout = RANGE_APPROVE_TIMEOUT_MS }) {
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
      if (!isCheckVector(args)) return { ok: false, detail: "not a check the screen runs" };
      const got = await go(settings, args);
      if (own(got, "rejected")) return { ok: false, detail: got.rejected };
      return readCheck(got.result);
    },
    /** @returns {Promise<{ok: boolean, detail: string}>} */
    async run(settings, args) {
      if (!isRangeApproveVector(args)) return { ok: false, detail: "not an approval the screen runs" };
      const got = await go(settings, args);
      if (own(got, "rejected")) return { ok: false, detail: got.rejected };
      const r = got.result;
      if (!!r && r.code === 0) return { ok: true, detail: "" };
      // stderr's first line, never stdout's (the draft, with record text).
      return { ok: false, detail: exitDetail({ code: r && r.code, stderr: r && r.stderr, stdout: "" }) };
    },
  };
}

const PRESS = /^range-approve:([1-9][0-9]{0,9})$/;

/** The reducer event of a drawn control's id, or null. */
export function rangeApproveAction(id) {
  if (typeof id !== "string") return null;
  if (id === "range-cancel") return { type: "cancel" };
  if (id === "range-send") return { type: "send" };
  const m = PRESS.exec(id);
  return m ? { type: "press", id: Number(m[1]) } : null;
}

/** The memory before any press (screen memory, lost on restart). */
export const RANGE_APPROVE_START = Object.freeze({
  phase: "idle",
  snap: null,
  settings: null,
  snapRevision: null,
  n: null,
  nextN: 1,
  note: null,
  revision: 0,
  shown: null,
  readOut: false,
  readQueued: false,
});

/** Whether a check or a run is out (no other act may run meanwhile). */
export function rangeApproveBusy(state) {
  const s = state || RANGE_APPROVE_START;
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
 * The memory. Events:
 * - press {offer, settings, otherBusy}: idle or confirming -> confirming
 *   that range, with the snapshot (offer, settings copy, revision); the
 *   last outcome is dropped; commands: focus_input (cleared);
 * - cancel: confirming -> idle; command focus_root;
 * (focus_root: the root takes the keyboard back from the id field, and
 * only when the id field holds it: a settings field being typed in keeps it.)
 * - send {typed, otherBusy}: confirming -> checking, commands focus_root
 *   (the id field is no longer drawn) and {type: "check", n, settings,
 *   args}; an empty text stays confirming with the
 *   "not the id" note and runs nothing;
 * - checked {n, ok, line | detail, otherBusy}: only for the check out
 *   under the snapshot's revision; the snapshot's line -> running, command
 *   {type: "run", n, settings, args}; another line or null -> confirming
 *   with the "not the id" note; a failed check -> confirming with the
 *   "could not check" note; each note gives focus_input (kept);
 * - done {n, ok, detail}: the run ended: idle; from the same settings, the
 *   outcome ({ok, detail, id}) is shown and the model is read once: {type:
 *   "read"} now, or when the read already out ends;
 * - read_start / read_end: a read of the model went out / came back;
 * - read {read}: readRangeApprovals of a read drawn: a confirmation or a
 *   check whose range no longer offers the same is closed (focus_root);
 * - settings_changed: the confirmation, a check out, the outcome and a
 *   read still owed are dropped; a run out shows nothing when it ends.
 * @returns {{state: object, commands: object[]}}
 */
export function rangeApproveReduce(state, event) {
  const s = state || RANGE_APPROVE_START;
  const none = { state: s, commands: [] };
  if (!event || typeof event !== "object") return none;
  switch (event.type) {
    case "press": {
      if (rangeApproveBusy(s) || event.otherBusy === true || !isOffer(event.offer)) return none;
      const settings = copySettings(event.settings);
      if (settings === null) return none;
      return {
        state: { ...s, phase: "confirming", snap: event.offer, settings, snapRevision: s.revision, n: null, note: null, shown: null },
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
      if (s.readOut) return { state: { ...ended, shown, readQueued: true }, commands: [] };
      return { state: { ...ended, shown }, commands: [{ type: "read" }] };
    }
    case "read_start":
      return { state: { ...s, readOut: true }, commands: [] };
    case "read_end":
      if (s.readQueued) return { state: { ...s, readOut: false, readQueued: false }, commands: [{ type: "read" }] };
      return { state: { ...s, readOut: false }, commands: [] };
    case "read": {
      if (s.phase !== "confirming" && s.phase !== "checking") return none;
      const offer = rangeOffer(event.read, s.snap.id);
      if (offer !== null && sameOffer(offer, s.snap)) return none;
      return { state: closed(s), commands: [{ type: "focus_root" }] };
    }
    case "settings_changed": {
      const open = s.phase === "confirming" || s.phase === "checking";
      return {
        state: { ...(open ? closed(s) : s), revision: s.revision + 1, shown: null, readQueued: false },
        commands: open ? [{ type: "focus_root" }] : [],
      };
    }
    default:
      return none;
  }
}

/**
 * What one range's row draws for the act, under its row: null (nothing),
 * the button, the confirmation, or the line while a check or the run is out.
 * @param {object} state the memory
 * @param {number} id the range's id
 * @param {object|null} offer rangeOffer's
 * @param {boolean} otherBusy another act (#95's answer) is running
 * @returns {null
 *   | {kind: "button", control: {id: string, words: string}}
 *   | {kind: "line", text: string}
 *   | {kind: "confirm", lines: {text: string, tone: string}[], wouldStart: string[], boxed: boolean,
 *      typeWords: string, note: {text: string, tone: string}|null, controls: {id: string, words: string}[]}}
 */
export function rangeApproveDraw(state, id, offer, otherBusy = false) {
  const s = state && typeof state === "object" ? state : RANGE_APPROVE_START;
  const mine = s.snap !== null && s.snap.id === id;
  if (s.phase === "checking" && mine) return { kind: "line", text: checkingText(id) };
  if (s.phase === "running" && mine) return { kind: "line", text: runningText(id) };
  if (s.phase === "confirming" && mine) {
    const p = s.snap;
    const lines = [
      { text: confirmLine(id), tone: "foreground" },
      { text: readLine(p.read, p.readAt), tone: "muted" },
      { text: modeLine(p.mode), tone: "muted" },
      { text: RANGE_APPROVE_WORDS.wouldStart, tone: "muted" },
    ];
    const wouldStart = p.wouldStart.map((w) => [w.ref, w.title, w.detail].filter((x) => typeof x === "string" && x !== "").join(" · "));
    const after = [{ text: notNowLine(p.notNow), tone: "muted" }];
    if (p.replaces !== null) after.push({ text: replacesLine(p.replaces), tone: "muted" });
    after.push({ text: RANGE_APPROVE_WORDS.ends, tone: "muted" });
    let note = null;
    if (s.note && s.note.kind === "not_id") note = { text: notIdText(id), tone: "blocked" };
    else if (s.note && s.note.kind === "check_failed") note = { text: `${RANGE_APPROVE_WORDS.checkFailed}${s.note.detail}`, tone: "blocked" };
    return {
      kind: "confirm",
      lines,
      wouldStart,
      sources: p.wouldStart,
      boxed: wouldStart.length > WOULD_START_BOX_LINES,
      after,
      typeWords: p.typeWords,
      note,
      controls: [
        { id: "range-cancel", words: RANGE_APPROVE_WORDS.cancel },
        { id: "range-send", words: RANGE_APPROVE_WORDS.send },
      ],
    };
  }
  if (rangeApproveBusy(s) || otherBusy || !isOffer(offer) || offer.id !== id) return null;
  return { kind: "button", control: { id: `range-approve:${id}`, words: offer.words } };
}

/**
 * Where the ranges part draws the last outcome, besides the foot: "row"
 * under the row of the range approved when it is drawn; "top" once at the
 * top of the part when it is not; null with no outcome.
 */
export function rangeShownPlace(shown, drawnIds) {
  if (!shown || typeof shown !== "object") return null;
  return Array.isArray(drawnIds) && drawnIds.includes(shown.id) ? "row" : "top";
}

/** The outcome line of the last run, or null. */
export function rangeShownText(shown) {
  if (!shown || typeof shown !== "object") return null;
  if (shown.ok === true) return RANGE_APPROVE_WORDS.ok(shown.id);
  return `${RANGE_APPROVE_WORDS.failed}${typeof shown.detail === "string" ? shown.detail : ""}`;
}
