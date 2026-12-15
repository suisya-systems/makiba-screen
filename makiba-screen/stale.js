// A model kept through failed reads (Issue #252).
//
// One slow read of `makiba screen model` no longer replaces the whole screen
// with the error page. While reads fail in a way that may pass when tried
// again (the run did not complete, or makiba exited non-zero), the screen
// keeps the last model it read and marks it with one quiet line: it is drawn
// as stale, never as current (G2). The error page shows once STALE_TRIES
// reads in a row have failed, and at once when no model was read yet or the
// failure cannot change by waiting (an answer that cannot be read, settings
// that cannot be run). A read that succeeds ends the streak.
//
// Plain JavaScript with no herdr-app import, tested under node
// (tests/stale-read.test.js). main.js applyRead keeps the memory.

/** Failed reads in a row before the error page shows. */
export const STALE_TRIES = 3;

/** No failed read since the last one that succeeded. */
export const STALE_START = Object.freeze({ fails: 0, since: null });

/** Whether a failed read of this kind (answer.js) keeps the last model. */
export function staleHeld(kind) {
  return kind === "rejected" || kind === "exit";
}

/**
 * One read into the memory of failed reads in a row.
 * @param {{fails: number, since: number|null}} memory
 * @param {{answer: {ok: boolean, kind?: string, message?: string}}} out the read's result
 * @param {number} at the read's end, in ms (Date.now())
 * @param {boolean} hasModel whether a model was read before and can be kept
 * @returns {{memory: {fails: number, since: number|null}, show: "ok"|"stale"|"error", stale?: {fails: number, since: number, message: string}}}
 */
export function staleRead(memory, out, at, hasModel) {
  const m = memory && typeof memory === "object" ? memory : STALE_START;
  const answer = out && out.answer && typeof out.answer === "object" ? out.answer : { ok: false };
  if (answer.ok === true) return { memory: STALE_START, show: "ok" };
  const fails = (Number.isInteger(m.fails) && m.fails > 0 ? m.fails : 0) + 1;
  const since = fails > 1 && typeof m.since === "number" ? m.since : at;
  const next = { fails, since };
  if (!hasModel || !staleHeld(answer.kind) || fails >= STALE_TRIES) return { memory: next, show: "error" };
  const message = typeof answer.message === "string" ? answer.message : "";
  return { memory: next, show: "stale", stale: { fails, since, message } };
}

const two = (n) => String(n).padStart(2, "0");

/** The local clock time of ms as HH:MM:SS. */
export function clockTime(ms) {
  const d = new Date(ms);
  return `${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`;
}

/** The quiet line drawn under the header while a kept model is shown. */
export function staleWords(stale) {
  const s = stale && typeof stale === "object" ? stale : { fails: 0, since: 0, message: "" };
  const tail = s.message ? ` · ${s.message}` : "";
  return `Could not refresh since ${clockTime(s.since)} · showing the last read · failed reads: ${s.fails} of ${STALE_TRIES}, then the error page${tail}`;
}
