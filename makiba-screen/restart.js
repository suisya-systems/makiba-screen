// The way to restart makiba, shown beside the binary_replaced fault (Issue #48).
//
// Plain JavaScript with no herdr-app import, so it runs under node (see
// tests/restart.test.js). main.js draws the hint under the band's row.
//
// The hint runs nothing. makiba refuses `makiba down` and `makiba up`
// from herdr-core's environment (HC_SCOPE is set), which is the only way the
// screen runs a program, so down and up are left to the person's login shell,
// as the owner decided: the hint is constant text built from no record, with
// no control. The Restart control of Issue #75 (below) runs the
// person-keyed `makiba restart` on the person's press.
import { planVerb } from "./answer.js";
import { exitDetail, rejectionDetail } from "./send.js";

/** The band row kind whose remedy is a restart: "runs a copy other than the one installed". */
export const RESTART_KIND = "binary_replaced";

/** What the screen shows under that row. */
export const RESTART_HINT = "To restart, type in your login shell: makiba down, then makiba up";

/**
 * The hint for a band row (frame.js readBand), or null: only a row whose own
 * kind is binary_replaced gets it.
 * @param {{kind?: string}|null|undefined} row
 * @returns {string|null}
 */
export function restartHint(row) {
  if (row === null || typeof row !== "object") return null;
  if (!Object.prototype.hasOwnProperty.call(row, "kind")) return null;
  return row.kind === RESTART_KIND ? RESTART_HINT : null;
}

// ---------------------------------------------------------------------------
// The Restart control (Issue #75): the owner widened the press-to-send
// exception to one more constant argument vector. On the person's press of
// "Restart" beside the hint, then of "Restart now" in the confirmation that
// opens in its place, the screen runs `makiba restart` (makiba#1228, which
// takes the person key and no argument) once: the makiba program through
// the prefix and on the machine of `makiba screen model` (answer.js
// planVerb), then the constant `restart`. No other argument, no shell line,
// no text from the model. One run at a time, never retried; nothing runs on
// render, refresh, timer or focus. After it ends, the screen reads the model
// once (after a read already out, if there is one).

/** The verb after the makiba program: the whole of what is run after it. */
export const RESTART_ARGS = Object.freeze(["restart"]);

/** The run's cap in ms: above makiba restart's own wait of 60 s (src/restart.rs). */
export const RESTART_TIMEOUT_MS = 120000;

/** The words of the control (the model sends none for a restart). */
export const RESTART_WORDS = Object.freeze({
  restart: "Restart",
  cancel: "Cancel",
  yes: "Restart now",
  // makiba's own help line for `makiba restart`.
  confirm: "Restart makibad onto the installed binary; the runs and terminals are kept.",
  running: "Restarting makibad…",
  // The success in words, never makiba's stdout (#118).
  ok: "Restarted makibad onto the installed binary.",
  failed: "Restart failed: ",
});

/**
 * Plan `makiba restart` from the settings of `makiba screen model`.
 * @returns {{ok: true, run: {program: string, args: string[], on: string|null}} | {ok: false, error: string}}
 */
export function planRestart(settings) {
  return planVerb(settings, [...RESTART_ARGS]);
}

/**
 * One run of `makiba restart` per call, never a retry.
 * @param {{exec: Function, settings: () => object, timeout?: number}} deps
 */
export function createRestarter({ exec, settings, timeout = RESTART_TIMEOUT_MS }) {
  return {
    /** @returns {Promise<{ok: boolean, detail: string}>} */
    async run() {
      const plan = planRestart(settings());
      if (!plan.ok) return { ok: false, detail: plan.error };
      const { run } = plan;
      const opts = { timeout };
      if (run.on !== null) opts.on = run.on;
      try {
        const result = await exec(run.program, run.args, opts);
        // makiba's stdout is never shown (#118): a success is said in
        // words (restartShownText), a failure by stderr's first line or the code.
        if (!!result && result.code === 0) return { ok: true, detail: "" };
        return { ok: false, detail: exitDetail({ code: result && result.code, stderr: result && result.stderr, stdout: "" }) };
      } catch (err) {
        return { ok: false, detail: rejectionDetail(err && typeof err.message === "string" ? err.message : String(err)) };
      }
    },
  };
}

const ACTIONS = Object.freeze({ restart: "press", "restart-cancel": "cancel", "restart-yes": "yes", "restart-dismiss": "dismiss" });

/** The reducer event of a drawn restart control's id, or null. */
export function restartAction(id) {
  if (typeof id !== "string" || !Object.prototype.hasOwnProperty.call(ACTIONS, id)) return null;
  return { type: ACTIONS[id] };
}

/** The restart memory before any press (screen memory, lost on restart). */
export const RESTART_START = Object.freeze({
  phase: "idle",
  nextId: 1,
  runId: null,
  revision: 0,
  runRevision: null,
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
 * The restart memory. Events:
 * - press: idle -> confirming (the last outcome is dropped);
 * - cancel: confirming -> idle;
 * - yes: confirming -> running, with the one command {type: "run", id};
 * - done {id, ok, detail}: the run ended: idle; from the same settings, the
 *   outcome is shown and the model is read once: {type: "read"} now, or
 *   when the read already out ends;
 * - read_start / read_end: a read of the model went out / came back;
 * - read {hasRow}: a read was drawn; with no binary_replaced row, a
 *   confirmation closes;
 * - seen {ok, hasRow}: a read of the same settings came back and is drawn
 *   or unchanged from the drawing: a success outcome ends once a readable
 *   read that started after the read the run owes draws no binary_replaced
 *   row (#121); a failure stays;
 * - settings_changed: the confirmation, the outcome and a read still owed
 *   are dropped; a run out shows nothing when it ends.
 * @returns {{state: object, commands: ({type: "run", id: number}|{type: "read"})[]}}
 */
export function restartReduce(state, event) {
  const s = state || RESTART_START;
  const none = { state: s, commands: [] };
  if (!event || typeof event !== "object") return none;
  switch (event.type) {
    case "press":
      return s.phase === "idle" ? { state: { ...s, phase: "confirming", ...NO_SHOWN }, commands: [] } : none;
    case "cancel":
      return s.phase === "confirming" ? { state: { ...s, phase: "idle" }, commands: [] } : none;
    case "yes": {
      if (s.phase !== "confirming") return none;
      const id = s.nextId;
      return {
        state: { ...s, phase: "running", nextId: id + 1, runId: id, runRevision: s.revision },
        commands: [{ type: "run", id }],
      };
    }
    case "done": {
      if (s.phase !== "running" || event.id !== s.runId) return none;
      const ended = { ...s, phase: "idle", runId: null, runRevision: null };
      if (s.runRevision !== s.revision) return { state: ended, commands: [] };
      const shown = { ok: event.ok === true, detail: typeof event.detail === "string" ? event.detail : "" };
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
      if (!sh || sh.ok !== true || s.shownLater !== true || event.ok !== true || event.hasRow !== false) return none;
      return { state: { ...s, ...NO_SHOWN }, commands: [] };
    }
    case "read":
      return s.phase === "confirming" && event.hasRow !== true ? { state: { ...s, phase: "idle" }, commands: [] } : none;
    case "settings_changed":
      return {
        state: { ...s, phase: s.phase === "confirming" ? "idle" : s.phase, revision: s.revision + 1, ...NO_SHOWN, readQueued: false },
        commands: [],
      };
    default:
      return none;
  }
}

/**
 * What is drawn under the binary_replaced row for a restart state: a line
 * of text (or null) and the controls, in the order the keys meet them.
 * @returns {{text: string|null, controls: {id: string, words: string}[]}}
 */
export function restartControls(state) {
  const phase = state && typeof state === "object" ? state.phase : "idle";
  if (phase === "confirming") {
    return {
      text: RESTART_WORDS.confirm,
      controls: [
        { id: "restart-cancel", words: RESTART_WORDS.cancel },
        { id: "restart-yes", words: RESTART_WORDS.yes },
      ],
    };
  }
  if (phase === "running") return { text: RESTART_WORDS.running, controls: [] };
  return { text: null, controls: [{ id: "restart", words: RESTART_WORDS.restart }] };
}

/** The outcome line of the last run, or null: a success in words, a failure with its detail. */
export function restartShownText(shown) {
  if (!shown || typeof shown !== "object") return null;
  if (shown.ok === true) return RESTART_WORDS.ok;
  return `${RESTART_WORDS.failed}${typeof shown.detail === "string" ? shown.detail : ""}`;
}

/** Whether a band (frame.js readBand) draws a binary_replaced row. */
export function bandHasRestartRow(band) {
  return !!band && band.ok === true && band.hidden !== true && Array.isArray(band.rows) && band.rows.some((r) => restartHint(r) !== null);
}
