// The settings a person may change (Issue #197; makiba#1729): model.settings,
// what Send runs, and the memory of a change.
//
// Plain JavaScript with no herdr-app import, so it runs under node (see
// tests/settings.test.js). The dialog is a second copy of this mod
// (settings-view.js draws it); the screen that opened it keeps the memory,
// runs what settingsReduce gives through createSettingRunner, and reads.
//
// Only the person's Send runs anything, once, never retried, through the
// program, prefix and machine of `makiba screen model`:
// - a choice: `config set <key> <value> [--project <slug>]`, only when the
//   model's line is exactly that;
// - a typed value: `screen confirm --control <C> --typed <text>`, then, only
//   when its line is exactly `config set` of that key, text and project,
//   those words. The text is one argument; no shell reads it (send.js
//   shellFree).
import { planVerb } from "./answer.js";
import { modelLanguage } from "./hand-merges.js";
import { readCheck } from "./merge-approve.js";
import { exitDetail, rejectionDetail, shellFree } from "./send.js";
import { SETUP_WORDS } from "./setup.js";

/** A run's cap in ms (as acts.js ACT_TIMEOUT_MS). */
export const SETTING_TIMEOUT_MS = 60000;
/** The longest typed value, in characters. */
export const SETTING_TEXT_CAP = 2000;

const WORD_KEYS = Object.freeze(["open", "close", "main", "rest", "organization", "change", "cancel", "send"]);
const KINDS = Object.freeze(["choice", "list", "path", "number"]);
const KEY = /^[a-z][a-z0-9_]*$/;
const VALUE = /^[A-Za-z0-9._][A-Za-z0-9._-]*$/;
const SLUG = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

/** The screen's own words, while the model's are not read. */
export const SETTINGS_WORDS = Object.freeze({ open: "Settings", close: "Close" });

function isPlainObject(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

function isText(v) {
  return typeof v === "string" && v !== "";
}

const bad = (at) => `not readable: ${at}`;

// ---- The screens that opened a dialog (module code is shared by the mod's copies).

const screens = new Map();
let lastToken = 0;

/** The token of a screen, for the dialog's props. */
export function screenToken(screen) {
  for (const [token, s] of screens) if (s === screen) return token;
  lastToken += 1;
  const token = `screen-${lastToken}`;
  screens.set(token, screen);
  return token;
}

/** The screen of a token, or null. */
export function screenOf(token) {
  return screens.get(token) ?? null;
}

/** A screen that closes is found no more. */
export function dropScreen(screen) {
  for (const [token, s] of screens) if (s === screen) screens.delete(token);
}

/**
 * How one view wakes a loop of another's: herdr-app refuses a task owned by
 * a view that is not running, so each view awaits its own waker in a task of
 * its own. A wake with nobody waiting is kept for the next wait.
 */
export function createWaker() {
  let due = false;
  let resume = null;
  return {
    wake() {
      due = true;
      resume?.();
    },
    async wait() {
      if (!due) await new Promise((r) => (resume = r));
      due = false;
      resume = null;
    },
  };
}

// ---- Reading.

function configArgs(key, value, project) {
  return ["config", "set", key, value, ...(project === null ? [] : ["--project", project])];
}

// Whether it loosens, with the words to say; null when that cannot be told.
function loosening(o) {
  if (o.loosens === false) return { words: null };
  return o.loosens === true && isText(o.confirm_words) ? { words: o.confirm_words } : null;
}

function readChoice(c, key, project, at, marks) {
  if (!isPlainObject(c) || !isText(c.words) || typeof c.now !== "boolean" || !isText(c.value) || !Number.isInteger(c.number)) {
    marks.push(bad(at));
    return null;
  }
  const warn = loosening(c);
  if (warn === null) marks.push(bad(`${at}.confirm_words`));
  let args = null;
  if (warn !== null && c.line !== null) {
    if (KEY.test(key) && VALUE.test(c.value)) args = configArgs(key, c.value, project);
    if (args === null || c.line !== ["makiba", ...args].join(" ")) {
      args = null;
      marks.push(bad(`${at}.line`));
    }
  }
  return { value: c.value, label: `${c.number}. ${c.words}`, now: c.now, warn: warn === null ? null : warn.words, args };
}

function readEntry(e, project, at) {
  if (!isPlainObject(e) || !isText(e.key) || !isText(e.name) || !KINDS.includes(e.kind)) return { id: null, marks: [bad(at)] };
  const marks = [];
  const text = (k) => {
    if (isText(e[k])) return e[k];
    marks.push(bad(`${at}.${k}`));
    return null;
  };
  const out = {
    id: `${project ?? ""}/${e.key}`,
    key: e.key,
    project,
    name: e.name,
    does: text("does"),
    kind: e.kind,
    value: typeof e.value === "string" || Number.isInteger(e.value) ? String(e.value) : "",
    valueWords: text("value_words"),
    hint: isText(e.hint_words) ? e.hint_words : null,
    warn: null,
    typed: false,
    choices: [],
    marks,
  };
  if (e.kind === "choice") {
    if (Array.isArray(e.choices)) out.choices = e.choices.map((c, i) => readChoice(c, e.key, project, `${at}.choices[${i}]`, marks)).filter((c) => c !== null);
    else marks.push(bad(`${at}.choices`));
    return out;
  }
  const warn = loosening(e);
  if (warn === null) marks.push(bad(`${at}.confirm_words`));
  else out.warn = warn.words;
  if (e.confirm === null) return out;
  const c = e.confirm;
  if (!isPlainObject(c) || c.act !== "setting" || c.key !== e.key || !KEY.test(e.key) || c.project !== project) marks.push(bad(`${at}.confirm`));
  else out.typed = warn !== null;
  return out;
}

/**
 * model.settings as it is drawn; null when the model sends none (an older
 * makiba). Not `ok`: only its mark can be drawn.
 */
export function readSettings(model) {
  if (!isPlainObject(model) || !Object.hasOwn(model, "settings")) return null;
  const s = model.settings;
  const no = (k) => ({ ok: false, mark: bad(`settings${k}`) });
  if (!isPlainObject(s)) return no("");
  if (!isPlainObject(s.words)) return no(".words");
  const missing = WORD_KEYS.find((k) => !isText(s.words[k]));
  if (missing !== undefined) return no(`.words.${missing}`);
  if (!Array.isArray(s.groups)) return no(".groups");
  const words = Object.fromEntries(WORD_KEYS.map((k) => [k, s.words[k]]));
  const ids = new Set();
  const groups = s.groups.map((g, i) => {
    const at = `settings.groups[${i}]`;
    if (!isPlainObject(g) || !(g.project === null || (isText(g.project) && SLUG.test(g.project)))) {
      return { name: isPlainObject(g) && isText(g.project) ? g.project : "", main: [{ id: null, marks: [bad(`${at}${isPlainObject(g) ? ".project" : ""}`)] }], rest: [] };
    }
    const list = (k) => {
      if (!Array.isArray(g[k])) return [{ id: null, marks: [bad(`${at}.${k}`)] }];
      return g[k].map((e, n) => {
        const got = readEntry(e, g.project, `${at}.${k}[${n}]`);
        if (got.id === null) return got;
        if (ids.has(got.id)) return { id: null, marks: [bad(`${at}.${k}[${n}].key`)] };
        ids.add(got.id);
        return got;
      });
    };
    return { name: g.project ?? words.organization, main: list("main"), rest: list("rest") };
  });
  return { ok: true, lang: modelLanguage(model), words, groups };
}

/** The entry of an id in readSettings' result, or null. */
export function findEntry(read, id) {
  if (!read || read.ok !== true || !isText(id)) return null;
  for (const g of read.groups) for (const e of [...g.main, ...g.rest]) if (e.id === id) return e;
  return null;
}

// ---- The vectors.

/** The words of a POSIX shell line of bare words and '…' quotes, or null for anything else. */
export function lineWords(line) {
  if (typeof line !== "string") return null;
  const words = line.match(/(?:[A-Za-z0-9_./:,=@%+-]|\\'|'[^']*')+|\S/g);
  if (words === null || words.some((w) => !/^(?:[A-Za-z0-9_./:,=@%+-]|\\'|'[^']*')+$/.test(w)) || words.join(" ") !== line) return null;
  return words.map((w) => w.replace(/'([^']*)'|\\'/g, (m, inner) => (m === "\\'" ? "'" : inner)));
}

/** Whether a typed value may be sent to the check at all. */
export function textAllowed(text) {
  return typeof text === "string" && text.length <= SETTING_TEXT_CAP && !text.startsWith("-") && !/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/.test(text);
}

/** The check's arguments after the makiba program. */
export function settingCheckVector(entry, text) {
  const control = { key: entry.key, confirm: { act: "setting", key: entry.key, project: entry.project } };
  return ["screen", "confirm", "--control", JSON.stringify(control), "--typed", text];
}

/** The run's arguments after the makiba program, from the checked line, or null. */
export function settingVector(line, entry, text) {
  const args = configArgs(entry.key, text, entry.project);
  const words = lineWords(line);
  return words !== null && JSON.stringify(words) === JSON.stringify(["makiba", ...args]) ? args : null;
}

// answer.js planVerb refuses an empty argument; an empty typed value is one
// (it clears a list), so it plans the two fixed words and the rest follows.
function planSetting(settings, args) {
  const fixed = args[0] === "config" ? args[1] === "set" : args[0] === "screen" && args[1] === "confirm";
  if (!fixed || !args.every((a) => typeof a === "string")) return { ok: false, error: "not a line the screen runs" };
  const plan = planVerb(settings, args.slice(0, 2));
  return plan.ok ? { ok: true, run: { ...plan.run, args: [...plan.run.args, ...args.slice(2)] } } : plan;
}

/** The two runs, each once per call, never a retry, with the settings copied at Send. */
export function createSettingRunner({ exec, timeout = SETTING_TIMEOUT_MS }) {
  const go = async (settings, args) => {
    const plan = planSetting(settings, args);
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
      const got = await go(settings, args);
      return got.rejected === undefined ? readCheck(got.result) : { ok: false, detail: got.rejected };
    },
    /** @returns {Promise<{ok: boolean, detail: string}>} */
    async run(settings, args) {
      const got = await go(settings, args);
      if (got.rejected !== undefined) return { ok: false, detail: got.rejected };
      const r = got.result;
      if (!!r && r.code === 0) return { ok: true, detail: "" };
      return { ok: false, detail: exitDetail({ code: r && r.code, stderr: r && r.stderr, stdout: "" }) };
    },
  };
}

// ---- The memory, kept by the screen.

/**
 * phase idle, editing (a confirmation is open), checking or running. `edit`:
 * the entry as shown and the choice's value (null: a typed one). `failed`:
 * the last failure, of an entry as shown.
 */
export const SETTINGS_START = Object.freeze({ phase: "idle", edit: null, sent: null, failed: null, n: 0, revision: 0, readOut: false, readQueued: false });

/** Whether a check or a run is out. */
export function settingsBusy(state) {
  return state.phase === "checking" || state.phase === "running";
}

/** The memory as reread.js reads an act's: an open confirmation holds no read back. */
export function settingsHold(state) {
  return { phase: settingsBusy(state) ? state.phase : "idle", readQueued: state.readQueued };
}

/** Whether a read that ends now started after the last run ended, so it is taken. */
export function settingsTakes(state) {
  return !settingsBusy(state) && !state.readQueued;
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Events: open {id, choice, read}, cancel, send {text, read, settings, held},
 * checked {n, ok, line, detail}, done {n, ok, detail}, read_start, read_end,
 * read {read}, settings_changed.
 * @returns {{state: object, commands: object[]}}
 */
export function settingsReduce(state, event) {
  const s = state || SETTINGS_START;
  const none = { state: s, commands: [] };
  const rest = { ...s, phase: "idle", edit: null, sent: null };
  const failed = (entry, text) => ({ entry, text });
  // A run ended: one read follows it, after the one that is out, if any.
  const owed = (next) => (s.readOut ? { state: { ...next, readQueued: true }, commands: [] } : { state: next, commands: [{ type: "read" }] });
  switch (event?.type) {
    case "open": {
      if (settingsBusy(s)) return none;
      const entry = findEntry(event.read, event.id);
      if (entry === null) return none;
      if (event.choice === null) {
        if (!entry.typed) return none;
      } else {
        const c = entry.choices.find((x) => x.value === event.choice);
        if (c === undefined || c.now || c.args === null) return none;
      }
      return { state: { ...rest, phase: "editing", edit: { entry, choice: event.choice }, failed: null }, commands: [] };
    }
    case "cancel":
      return s.phase === "editing" ? { state: rest, commands: [] } : none;
    case "send": {
      if (s.phase !== "editing" || event.held === true) return none;
      const { entry, choice } = s.edit;
      if (!same(findEntry(event.read, entry.id), entry)) return { state: rest, commands: [] };
      const sent = { entry, text: null, settings: event.settings, lang: event.read.lang, revision: s.revision };
      const n = s.n + 1;
      if (choice !== null) {
        const args = [...entry.choices.find((x) => x.value === choice).args];
        return { state: { ...s, phase: "running", edit: null, sent, n }, commands: [{ type: "run", n, settings: event.settings, args }] };
      }
      const W = SETUP_WORDS[event.read.lang];
      if (!textAllowed(event.text)) return { state: { ...rest, failed: failed(entry, W.gone) }, commands: [] };
      if (!shellFree(event.settings?.prefix)) return { state: { ...rest, failed: failed(entry, "your own text is sent only with an empty prefix or wsl.exe -e") }, commands: [] };
      return {
        state: { ...s, phase: "checking", edit: null, sent: { ...sent, text: event.text }, n },
        commands: [{ type: "check", n, settings: event.settings, args: settingCheckVector(entry, event.text) }],
      };
    }
    case "checked": {
      if (s.phase !== "checking" || event.n !== s.n) return none;
      const { entry, text, settings, lang, revision } = s.sent;
      if (revision !== s.revision) return { state: rest, commands: [] };
      const W = SETUP_WORDS[lang];
      if (event.ok !== true) return owed({ ...rest, failed: failed(entry, `${W.checkFailed}${event.detail ?? ""}`) });
      const args = settingVector(event.line, entry, text);
      if (args === null) return owed({ ...rest, failed: failed(entry, W.gone) });
      return { state: { ...s, phase: "running" }, commands: [{ type: "run", n: s.n, settings, args }] };
    }
    case "done": {
      if (s.phase !== "running" || event.n !== s.n) return none;
      if (s.sent.revision !== s.revision) return { state: rest, commands: [] };
      return owed(event.ok === true ? rest : { ...rest, failed: failed(s.sent.entry, String(event.detail ?? "")) });
    }
    case "read_start":
      return { state: { ...s, readOut: true }, commands: [] };
    case "read_end":
      return { state: { ...s, readOut: false, readQueued: false }, commands: s.readQueued ? [{ type: "read" }] : [] };
    case "read": {
      const now = (entry) => findEntry(event.read, entry.id);
      const gone = s.phase === "editing" && !same(now(s.edit.entry), s.edit.entry);
      // A failure leaves once a read shows its setting another way.
      const over = s.failed !== null && now(s.failed.entry) !== null && !same(now(s.failed.entry), s.failed.entry);
      if (!gone && !over) return none;
      return { state: { ...(gone ? rest : s), failed: over ? null : s.failed }, commands: [] };
    }
    case "settings_changed":
      return { state: { ...(s.phase === "editing" ? rest : s), failed: null, readQueued: false, revision: s.revision + 1 }, commands: [] };
    default:
      return none;
  }
}

// ---- The dialog's controls.

/** The event of a setting's control id, or null. */
export function settingAction(id) {
  if (id === "setting-cancel") return { type: "cancel" };
  if (id === "setting-send") return { type: "send" };
  if (typeof id !== "string") return null;
  if (id.startsWith("setting-change:")) return { type: "open", id: id.slice("setting-change:".length), choice: null };
  const m = /^setting-choice:([^:]+):(.+)$/.exec(id);
  return m === null ? null : { type: "open", id: m[2], choice: m[1] };
}

export function changeId(entry) {
  return `setting-change:${entry.id}`;
}

export function choiceId(entry, choice) {
  return `setting-choice:${choice.value}:${entry.id}`;
}

/**
 * What an entry draws now. `controls`: whether it draws its own; `confirm`:
 * its open confirmation; `note`: a check that is out, or the last failure.
 */
export function settingDraw(state, entry, held) {
  const s = state;
  const open = s.phase === "editing" && s.edit.entry.id === entry.id;
  let confirm = null;
  if (open) {
    const choice = entry.choices.find((c) => c.value === s.edit.choice) ?? null;
    confirm = { choice: s.edit.choice, words: choice === null ? null : choice.label, hint: choice === null ? entry.hint : null, warn: choice === null ? entry.warn : choice.warn, send: held !== true };
  }
  let note = null;
  if (s.phase === "checking" && s.sent.entry.id === entry.id) note = { text: SETUP_WORDS[s.sent.lang].checking, failed: false };
  else if (s.failed !== null && s.failed.entry.id === entry.id) note = { text: s.failed.text, failed: true };
  return { controls: !settingsBusy(s), confirm, note };
}
