// Reading and checking the answer of `makiba screen model`.
//
// Plain JavaScript with no herdr-app import, so it runs under node (see
// tests/answer.test.js). The view (main.js) imports it.
//
// The screen is read-only: the verb it reads is `makiba screen model`, with a
// constant argument vector. The one exception (Issue #17, send.js) is a
// person's press that sends a fixed line with `makiba send secretary`,
// planned by planVerb below. No shell line is ever built.

/** The version of the model's shape this screen reads (makiba screen::INTERFACE). */
export const EXPECTED_INTERFACE = 2;

/**
 * The versions of `makiba screen model` the frame reads (Issue #261). Interface 3
 * only adds `blocked_by` to the ready rows; nothing is renamed or removed.
 * Dropping 2 is a later step, after the makiba that sends 3 is installed.
 */
export const ACCEPTED_INTERFACES = Object.freeze([2, 3]);

/** The accepted numbers as the screen words them. */
export const INTERFACE_WORDS = "2 or 3";

/** The verb's argument vector, after the makiba program. */
export const MODEL_ARGS = Object.freeze(["screen", "model"]);

/** The model's top-level keys (makiba docs/design/screen.md section 11). */
export const MODEL_PARTS = Object.freeze([
  "top",
  "answers",
  "band",
  "failures",
  "conv",
  "ranges",
  "others",
  "others_more",
  "ready",
  "one_off",
  "pull_requests",
  "views",
  "projects",
]);

/** How long one run may take before exec rejects, in milliseconds. */
export const RUN_TIMEOUT_MS = 20000;

/**
 * How long one read of the model may take, in milliseconds (Issue #252): a
 * read on a loaded machine took over 20 s and 1.3 s a minute later. A tick
 * never doubles a read that is out (createRefresher).
 */
export const MODEL_READ_TIMEOUT_MS = 60000;

const STDERR_CAP = 400;

function isPlainObject(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

/**
 * Read the prefix field: empty text is no prefix, otherwise a JSON array of
 * non-empty strings such as ["wsl.exe", "-e"].
 * @returns {{ok: true, prefix: string[]} | {ok: false, error: string}}
 */
export function parsePrefix(text) {
  const t = typeof text === "string" ? text.trim() : "";
  if (t === "") return { ok: true, prefix: [] };
  let v;
  try {
    v = JSON.parse(t);
  } catch {
    return { ok: false, error: 'the prefix is not a JSON array, for example ["wsl.exe", "-e"]' };
  }
  if (!Array.isArray(v) || !v.every((s) => typeof s === "string" && s !== "")) {
    return { ok: false, error: "the prefix must be a JSON array of non-empty strings" };
  }
  return { ok: true, prefix: v };
}

/**
 * Plan the run of `makiba screen model` from the settings.
 * @param {{program: string, on: string|null, prefix: string[]}} settings
 * @returns {{ok: true, run: {program: string, args: string[], on: string|null}} | {ok: false, error: string}}
 */
export function planRun(settings) {
  return planVerb(settings, MODEL_ARGS);
}

/**
 * Plan a run of the makiba program with the given verb arguments, through
 * the prefix and on the machine the person set (the way to the base).
 * @param {{program: string, on: string|null, prefix: string[]}} settings
 * @param {string[]} verbArgs the arguments after the makiba program
 * @returns {{ok: true, run: {program: string, args: string[], on: string|null}} | {ok: false, error: string}}
 */
export function planVerb(settings, verbArgs) {
  const s = settings || {};
  const program = typeof s.program === "string" ? s.program.trim() : "";
  if (program === "") {
    return { ok: false, error: "the makiba program is not set (give its absolute path)" };
  }
  if (!program.startsWith("/")) {
    return { ok: false, error: `the makiba program must be an absolute path, not ${JSON.stringify(program)}` };
  }
  const prefix = s.prefix === undefined ? [] : s.prefix;
  if (!Array.isArray(prefix) || !prefix.every((p) => typeof p === "string" && p !== "")) {
    return { ok: false, error: "the prefix must be an array of non-empty strings" };
  }
  const on = s.on === undefined || s.on === null ? null : s.on;
  if (on !== null && (typeof on !== "string" || on === "")) {
    return { ok: false, error: "the machine must be a non-empty name or this computer" };
  }
  if (!Array.isArray(verbArgs) || !verbArgs.every((a) => typeof a === "string" && a !== "")) {
    return { ok: false, error: "the verb arguments must be non-empty strings" };
  }
  if (prefix.length === 0) {
    return { ok: true, run: { program, args: [...verbArgs], on } };
  }
  return {
    ok: true,
    run: { program: prefix[0], args: [...prefix.slice(1), program, ...verbArgs], on },
  };
}

function shown(word) {
  return /[\s"'\\]/.test(word) || word === "" ? JSON.stringify(word) : word;
}

/** The text shown as what was run. Display only: it is never executed. */
export function describeRun(run) {
  const line = [run.program, ...run.args].map(shown).join(" ");
  return run.on ? `on ${run.on}: ${line}` : line;
}

function cut(text, cap) {
  return text.length > cap ? `${text.slice(0, cap)}…` : text;
}

/**
 * Read what exec resolved to.
 * @param {{code: number, stdout: string, stderr: string}} result
 * @returns {{ok: true, interface: number, model: object} | {ok: false, kind: string, message: string}}
 */
export function readAnswer(result) {
  const r = result || {};
  if (r.code !== 0) {
    const err = typeof r.stderr === "string" ? r.stderr.trim() : "";
    const tail = err === "" ? "" : `: ${cut(err, STDERR_CAP)}`;
    return { ok: false, kind: "exit", message: `exit ${r.code}${tail}` };
  }
  let value;
  try {
    value = JSON.parse(typeof r.stdout === "string" ? r.stdout : "");
  } catch {
    return { ok: false, kind: "not_json", message: "the answer is not JSON" };
  }
  if (!isPlainObject(value) || typeof value.interface !== "number") {
    return { ok: false, kind: "shape", message: "the answer has no interface number" };
  }
  if (!ACCEPTED_INTERFACES.includes(value.interface)) {
    return {
      ok: false,
      kind: "interface",
      message: `interface ${value.interface}, this screen reads ${INTERFACE_WORDS}`,
    };
  }
  if (!isPlainObject(value.model)) {
    return { ok: false, kind: "shape", message: "the answer has no model object" };
  }
  return { ok: true, interface: value.interface, model: value.model };
}

/** Read a rejected exec (the program cannot start, the machine is unreachable, a timeout). */
export function readRejection(err) {
  const message = err && typeof err.message === "string" ? err.message : String(err);
  return { ok: false, kind: "rejected", message: `the run did not complete: ${message}` };
}

/**
 * Whether the answer has a `top`, and the other parts with whether each is
 * present (the frame draws the ones nothing else draws as placeholders).
 * The top line itself is read by top.js (Issue #26).
 */
export function summarize(model) {
  const parts = MODEL_PARTS.filter((p) => p !== "top").map((name) => ({
    name,
    present: Object.prototype.hasOwnProperty.call(model, name),
  }));
  return { topPresent: isPlainObject(model.top), parts };
}

/**
 * One run per refresh(), never a retry; a refresh() while a run is in flight
 * returns that run's promise and starts nothing.
 * @param {{exec: Function, settings: () => object, timeout?: number}} deps
 */
export function createRefresher({ exec, settings, timeout = MODEL_READ_TIMEOUT_MS }) {
  let inFlight = null;
  async function once() {
    const plan = planRun(settings());
    if (!plan.ok) {
      return { ran: null, answer: { ok: false, kind: "settings", message: plan.error } };
    }
    const { run } = plan;
    const ran = describeRun(run);
    const opts = { timeout };
    if (run.on !== null) opts.on = run.on;
    try {
      const result = await exec(run.program, run.args, opts);
      return { ran, answer: readAnswer(result) };
    } catch (err) {
      return { ran, answer: readRejection(err) };
    }
  }
  return {
    refresh() {
      if (inFlight) return inFlight;
      inFlight = once().finally(() => {
        inFlight = null;
      });
      return inFlight;
    },
    get running() {
      return inFlight !== null;
    },
  };
}

/** The localStorage key of this mod's settings. */
export const SETTINGS_KEY = "makiba-screen.settings.v1";

/**
 * Read the kept settings; anything missing or unreadable gives the defaults.
 * @param {{getItem: Function}|undefined} storage
 */
export function loadSettings(storage) {
  const defaults = { program: "", on: null, prefixText: "" };
  try {
    const raw = storage && storage.getItem(SETTINGS_KEY);
    if (!raw) return defaults;
    const v = JSON.parse(raw);
    if (!isPlainObject(v)) return defaults;
    return {
      program: typeof v.program === "string" ? v.program : "",
      on: typeof v.on === "string" && v.on !== "" ? v.on : null,
      prefixText: typeof v.prefixText === "string" ? v.prefixText : "",
    };
  } catch {
    return defaults;
  }
}

/** Keep the settings; a storage that throws is ignored (returns false). */
export function saveSettings(storage, settings) {
  try {
    storage.setItem(
      SETTINGS_KEY,
      JSON.stringify({ program: settings.program, on: settings.on, prefixText: settings.prefixText }),
    );
    return true;
  } catch {
    return false;
  }
}
