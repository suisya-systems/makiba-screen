// The screen's own re-read of `makiba screen model` (Issue #101) and the
// in-place read it shares with the read after an act (Issue #104).
//
// While the screen is open, a timer (main.js, cx.timer.every) asks
// tickWants once every REREAD_MS whether to read. A tick only reads: it
// never sends, restarts, answers or opens anything (G1). It reads only while
// a model or a read error is shown, no read is out, no act is open,
// running or owed its read, and the window is not hidden. A read held back
// by an act or a hidden window is made up as soon as that ends (Issue #220,
// main.js readMissed).
//
// The read after a tick and the read after an act are drawn in place: the
// last drawing stays while the read is out (no "Loading…"), and the new
// answer is drawn only when it differs from the one drawn (readKey) and no
// act opened, ran or became owed a read while it was out (inPlaceApply). The
// keys' cursor stays on the same control across that redraw (keepCursor,
// settleAim). Plain JavaScript with no herdr-app import, tested under node.

/** The interval between two ticks, in ms (15 s: Issue #220; not measured). */
export const REREAD_MS = 15000;

/** The interval of the cursor's settle timer, in ms (see settleAim). */
export const SETTLE_MS = 250;

// An act memory (restart.js, acts.js, a later act's) at rest: no
// confirmation, no run, no read owed.
function actIdle(s) {
  if (s === null || s === undefined) return true;
  if (typeof s !== "object") return false;
  return (s.phase === undefined || s.phase === "idle") && s.readQueued !== true;
}

/**
 * Whether an act is open, running or owed its read, or a send is out.
 * snapshot: {restart, act, sendsOut, others}: the restart and answer act
 * memories, the number of sends out, and the memories of any further act
 * (a range or merge approval) in `others`.
 */
export function actsBusy(snapshot) {
  const s = snapshot && typeof snapshot === "object" ? snapshot : {};
  if (!actIdle(s.restart) || !actIdle(s.act)) return true;
  if (typeof s.sendsOut === "number" && s.sendsOut > 0) return true;
  if (s.sendsOut !== undefined && typeof s.sendsOut !== "number") return true;
  const others = Array.isArray(s.others) ? s.others : [];
  return others.some((o) => !actIdle(o));
}

/**
 * One tick's decision. snapshot: {checking, phase, reading, restart, act,
 * sendsOut, others}. Reads only when a model ("ok") or a read error
 * ("error") is shown, under herdr-app (not its check), with no read out and
 * no act busy (actsBusy). Never "changed": the settings changed and the
 * screen asks for Refresh, so a tick never reads with settings the person
 * has not confirmed.
 * @returns {{read: true} | {read: false, why: string}}
 */
export function tickWants(snapshot) {
  const s = snapshot && typeof snapshot === "object" ? snapshot : {};
  if (s.checking !== false) return { read: false, why: "checking" };
  if (s.phase !== "ok" && s.phase !== "error") return { read: false, why: `phase ${String(s.phase)}` };
  if (s.reading !== false) return { read: false, why: "a read is out" };
  if (actsBusy(s)) return { read: false, why: "an act is open, running or owed its read" };
  if (s.visible === false) return { read: false, why: "the window is hidden" };
  return { read: true };
}

/**
 * What a read gave, as one string: two reads with the same answer (the same
 * model, interface, error and run line) give the same key. The model's keys
 * keep the order makiba wrote them in.
 * @param {{ran: string|null, answer: {ok: boolean, model?: object, interface?: number, message?: string}}} out
 */
export function readKey(out) {
  const o = out && typeof out === "object" ? out : {};
  const a = o.answer && typeof o.answer === "object" ? o.answer : {};
  const ran = o.ran === undefined ? null : o.ran;
  // Issue #264: the interface too, since the not-ready list reads it.
  if (a.ok === true) return JSON.stringify(["ok", a.model === undefined ? null : a.model, ran, a.interface === undefined ? null : a.interface]);
  return JSON.stringify(["error", a.message === undefined ? null : a.message, ran]);
}

/**
 * Whether an in-place read is drawn: not when its answer is the one drawn
 * (nothing changes, nothing is redrawn), and not when an act was busy at its
 * end, taken before the read's end is counted into the act memories (so a
 * read owed by an act that ended meanwhile still counts): a model from
 * before the act is never drawn after it, and a confirmation is never
 * closed by a re-read. A dropped read is read-only; the owed read or the
 * next tick reads again.
 * @param {string|null} shownKey the readKey of the answer drawn
 * @param {object} out the read's result
 * @param {boolean} busy actsBusy at the read's end
 * @returns {{apply: boolean, why: string}}
 */
export function inPlaceApply(shownKey, out, busy) {
  if (busy !== false) return { apply: false, why: "an act is open, running or owed its read" };
  if (shownKey !== null && shownKey !== undefined && readKey(out) === shownKey) return { apply: false, why: "unchanged" };
  return { apply: true, why: "changed" };
}

/**
 * The aim that keeps the keys' cursor on its control across a changed
 * redraw: the drawn control under the cursor, by id, and its index as the
 * fallback. null when no control is drawn.
 * @param {{id: string, inList?: boolean}[]} controls the controls drawn last
 * @param {number} cursor
 */
export function keepCursor(controls, cursor) {
  if (!Array.isArray(controls) || controls.length === 0 || !Number.isInteger(cursor)) return null;
  const at = cursor >= 0 && cursor < controls.length ? cursor : 0;
  const c = controls[at];
  if (!c || typeof c.id !== "string") return null;
  return { id: c.id, inList: c.inList === true, at };
}

/**
 * At the end of a render, an aim still pending was not drawn. A kept aim
 * (keepCursor, with `at`) puts the cursor at its index, within the controls
 * drawn, and asks for one more render (settle) so the border is painted on
 * that control; any other aim (a pick's) goes to the first control, as
 * before.
 * @param {object|null} aim
 * @param {number} count the number of controls drawn
 * @returns {{cursor: number, settle: boolean}}
 */
export function settleAim(aim, count) {
  const n = Number.isInteger(count) && count > 0 ? count : 0;
  if (!aim || typeof aim !== "object" || !Number.isInteger(aim.at)) return { cursor: 0, settle: false };
  if (n === 0) return { cursor: 0, settle: false };
  return { cursor: Math.min(Math.max(aim.at, 0), n - 1), settle: true };
}
