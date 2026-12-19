// Turning down a proposed range from its waiting card, on the person's two
// presses (Issue #213).
//
// Plain JavaScript with no herdr-app import, so it runs under node (see
// tests/range-end.test.js). main.js draws what rangeEndDraw gives in the card
// of a range that waits, feeds rangeEndReduce its events and runs the
// commands it gives through createRangeEnder, with herdr's exec.
//
// Both runs go through the makiba program, the prefix and the machine of
// `makiba screen model` (answer.js planVerb), with the settings copied at the
// first press:
//   1. `screen model`, read-only;
//   2. only when (1) still has the range proposed with the read the card was
//      drawn from: `range end <id> --reason <END_REASON> --if-proposed`.
// `--if-proposed` makes makiba end the range only while it is still proposed,
// so a range approved between (1) and (2) is not ended; makiba's refusal is
// shown (Issue #216). An older makiba rejects the flag and ends nothing.
// One run at a time, never retried; nothing runs on render, refresh, timer or
// focus.
import { MODEL_ARGS, RUN_TIMEOUT_MS, planVerb, readAnswer } from "./answer.js";
import { isRangeId } from "./range-approve.js";
import { exitDetail, rejectionDetail } from "./send.js";

/** `range end`'s cap in ms (as acts.js ACT_TIMEOUT_MS). */
export const RANGE_END_TIMEOUT_MS = 60000;

/** The reason makiba records: one word, so no prefix can split it. */
export const END_REASON = "turned-down-by-the-person-on-the-screen";

/** The screen's own words (the model sends none for this), approved with #213's design. */
export const RANGE_END_WORDS = Object.freeze({
  en: Object.freeze({
    button: "Turn it down",
    title: (id) => `Turn down range ${id}`,
    says: "The proposal ends and stops waiting for you.",
    cancel: "Cancel",
    send: "Turn down now",
    checking: (id) => `Checking range ${id}…`,
    running: (id) => `Turning down range ${id}…`,
    ok: (id) => `Turned down range ${id}.`,
    failed: "Could not turn it down: ",
    changed: (id) => `Range ${id} changed since it was shown: nothing was run.`,
    unread: (id) => `Could not check range ${id}, so nothing was run: `,
  }),
  ja: Object.freeze({
    button: "見送る",
    title: (id) => `範囲 #${id} を見送る`,
    says: "この提案を終了し、承認待ちから外します。",
    cancel: "キャンセル",
    send: "今すぐ見送る",
    checking: (id) => `範囲 #${id} を確認しています…`,
    running: (id) => `範囲 #${id} を見送っています…`,
    ok: (id) => `範囲 #${id} を見送りました。`,
    failed: "見送れませんでした: ",
    changed: (id) => `範囲 #${id} は表示した内容から変わったため、何もしていません。`,
    unread: (id) => `範囲 #${id} を確認できないため、何もしていません: `,
  }),
});

function isPlainObject(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

const wordsOf = (lang) => RANGE_END_WORDS[lang === "ja" ? "ja" : "en"];

/**
 * The proposed ranges of a model, each with the read it was proposed at
 * (null while makiba has none), or null when the ranges cannot be read.
 * @returns {{id: number, read: unknown}[]|null}
 */
export function readDrafts(model) {
  if (!isPlainObject(model) || !Array.isArray(model.ranges)) return null;
  return model.ranges
    .filter((g) => isPlainObject(g) && g.status === "proposed" && isRangeId(g.id))
    .map((g) => ({ id: g.id, read: (isPlainObject(g.proposal) ? g.proposal.read_id : null) ?? null }));
}

/** The words of the command that ends a range, after the makiba program. */
export function endVector(id) {
  return ["range", "end", String(id), "--reason", END_REASON, "--if-proposed"];
}

/** The line shown in the confirmation. Display only: what runs is endVector's. */
export function endTypedWords(id) {
  return ["makiba", ...endVector(id)];
}

/**
 * The two runs, each once per call, never a retry.
 * @param {{exec: Function}} deps
 */
export function createRangeEnder({ exec }) {
  const go = async (settings, args, timeout) => {
    const plan = planVerb(settings, args);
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
    /** @returns {Promise<{ok: true, drafts: object[]}|{ok: false, detail: string}>} */
    async check(settings) {
      const got = await go(settings, MODEL_ARGS, RUN_TIMEOUT_MS);
      if (Object.hasOwn(got, "rejected")) return { ok: false, detail: got.rejected };
      const answer = readAnswer(got.result);
      if (!answer.ok) return { ok: false, detail: answer.message };
      const drafts = readDrafts(answer.model);
      return drafts === null ? { ok: false, detail: "not readable: ranges" } : { ok: true, drafts };
    },
    /** @returns {Promise<{ok: boolean, detail: string}>} */
    async run(settings, id) {
      if (!isRangeId(id)) return { ok: false, detail: "not a range the screen ends" };
      const got = await go(settings, endVector(id), RANGE_END_TIMEOUT_MS);
      if (Object.hasOwn(got, "rejected")) return { ok: false, detail: got.rejected };
      const r = got.result;
      if (!!r && r.code === 0) return { ok: true, detail: "" };
      // stderr's first line, never stdout's.
      return { ok: false, detail: exitDetail({ code: r && r.code, stderr: r && r.stderr, stdout: "" }) };
    },
  };
}

const PRESS = /^range-end:([1-9][0-9]{0,9})$/;

/** The reducer event of a drawn control's id, or null. */
export function rangeEndAction(id) {
  if (typeof id !== "string") return null;
  if (id === "range-end-cancel") return { type: "cancel" };
  if (id === "range-end-send") return { type: "send" };
  const m = PRESS.exec(id);
  return m ? { type: "press", id: Number(m[1]) } : null;
}

/** The memory before any press (screen memory, lost on restart). */
export const RANGE_END_START = Object.freeze({
  phase: "idle",
  snap: null,
  settings: null,
  n: null,
  nextN: 1,
  revision: 0,
  snapRevision: null,
  shown: null,
  readOut: false,
  readQueued: false,
});

/** Whether the check or the run is out (no other act may run meanwhile). */
export function rangeEndBusy(state) {
  const s = state || RANGE_END_START;
  return s.phase === "checking" || s.phase === "running";
}

function copySettings(v) {
  if (!isPlainObject(v)) return null;
  return Object.freeze({ program: v.program, on: v.on === undefined ? null : v.on, prefix: Array.isArray(v.prefix) ? [...v.prefix] : v.prefix });
}

function closed(s) {
  return { ...s, phase: "idle", snap: null, settings: null, n: null, snapRevision: null };
}

// The act is over: its outcome is shown and the model is read once (when the
// read already out ends, if one is).
function ended(s, kind, detail) {
  if (s.snapRevision !== s.revision) return { state: closed(s), commands: [] };
  const shown = { kind, detail: typeof detail === "string" ? detail : "", id: s.snap.id, lang: s.snap.lang };
  const state = { ...closed(s), shown };
  if (s.readOut) return { state: { ...state, readQueued: true }, commands: [] };
  return { state, commands: [{ type: "read" }] };
}

/**
 * The memory. Events:
 * - press {id, read, lang, settings, otherBusy}: -> confirming that range;
 * - cancel: confirming -> idle;
 * - send {otherBusy}: confirming -> checking, command {type: "check"};
 * - checked {n, ok, drafts | detail, otherBusy}: the same range with the same
 *   read -> running, command {type: "run"}; anything else ends the act;
 * - done {n, ok, detail}: the run ended;
 * - read_start / read_end: a read of the model went out / came back;
 * - waiting {ids}: the cards drawn: a confirmation whose card is not one of
 *   them is closed;
 * - settings_changed: the confirmation, a check out, the outcome and a read
 *   still owed are dropped; a run out shows nothing when it ends.
 * @returns {{state: object, commands: object[]}}
 */
export function rangeEndReduce(state, event) {
  const s = state || RANGE_END_START;
  const none = { state: s, commands: [] };
  if (!event || typeof event !== "object") return none;
  switch (event.type) {
    case "press": {
      if (rangeEndBusy(s) || event.otherBusy === true || !isRangeId(event.id)) return none;
      const settings = copySettings(event.settings);
      if (settings === null) return none;
      const snap = Object.freeze({ id: event.id, read: event.read ?? null, lang: event.lang });
      return { state: { ...s, phase: "confirming", snap, settings, snapRevision: s.revision, n: null, shown: null }, commands: [] };
    }
    case "cancel":
      return s.phase === "confirming" ? { state: closed(s), commands: [] } : none;
    case "send": {
      if (s.phase !== "confirming" || event.otherBusy === true || s.snapRevision !== s.revision) return none;
      const n = s.nextN;
      return { state: { ...s, phase: "checking", n, nextN: n + 1 }, commands: [{ type: "check", n, settings: s.settings }] };
    }
    case "checked": {
      if (s.phase !== "checking" || event.n !== s.n || s.snapRevision !== s.revision) return none;
      if (event.ok !== true) return ended(s, "unread", event.detail);
      const now = event.drafts.find((d) => d.id === s.snap.id);
      if (now === undefined || now.read !== s.snap.read) return ended(s, "changed", "");
      // Another act out (main.js keeps this from happening): nothing runs.
      if (event.otherBusy === true) return { state: { ...s, phase: "confirming", n: null }, commands: [] };
      return { state: { ...s, phase: "running" }, commands: [{ type: "run", n: s.n, settings: s.settings, id: s.snap.id }] };
    }
    case "done":
      if (s.phase !== "running" || event.n !== s.n) return none;
      return ended(s, event.ok === true ? "ok" : "failed", event.detail);
    case "read_start":
      return { state: { ...s, readOut: true }, commands: [] };
    case "read_end":
      if (s.readQueued) return { state: { ...s, readOut: false, readQueued: false }, commands: [{ type: "read" }] };
      return { state: { ...s, readOut: false }, commands: [] };
    case "waiting":
      if (s.phase !== "confirming" || (Array.isArray(event.ids) && event.ids.includes(s.snap.id))) return none;
      return { state: closed(s), commands: [] };
    case "settings_changed": {
      const open = s.phase === "confirming" || s.phase === "checking";
      return { state: { ...(open ? closed(s) : s), revision: s.revision + 1, shown: null, readQueued: false }, commands: [] };
    }
    default:
      return none;
  }
}

/**
 * What one range's card draws for the act: null, the button, the
 * confirmation, or the line while the check or the run is out.
 * @returns {null
 *   | {kind: "button", control: {id: string, words: string}}
 *   | {kind: "line", text: string}
 *   | {kind: "confirm", title: string, says: string, runs: string[], controls: {id: string, words: string}[]}}
 */
export function rangeEndDraw(state, id, lang, otherBusy = false) {
  const s = state && typeof state === "object" ? state : RANGE_END_START;
  const mine = s.snap !== null && s.snap.id === id;
  const W = wordsOf(mine ? s.snap.lang : lang);
  if (s.phase === "checking" && mine) return { kind: "line", text: W.checking(id) };
  if (s.phase === "running" && mine) return { kind: "line", text: W.running(id) };
  if (s.phase === "confirming" && mine) {
    return {
      kind: "confirm",
      title: W.title(id),
      says: W.says,
      runs: endTypedWords(id),
      controls: [
        { id: "range-end-cancel", words: W.cancel },
        { id: "range-end-send", words: W.send },
      ],
    };
  }
  if (rangeEndBusy(s) || otherBusy || !isRangeId(id)) return null;
  return { kind: "button", control: { id: `range-end:${id}`, words: W.button } };
}

/** The outcome line of the last act, or null. */
export function rangeEndShownText(shown) {
  if (!shown || typeof shown !== "object") return null;
  const W = wordsOf(shown.lang);
  if (shown.kind === "ok") return W.ok(shown.id);
  if (shown.kind === "changed") return W.changed(shown.id);
  if (shown.kind === "unread") return `${W.unread(shown.id)}${shown.detail}`;
  return `${W.failed}${shown.detail}`;
}
