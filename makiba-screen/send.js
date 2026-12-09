// Sending a fixed line to the secretary on the person's press (Issue #17).
//
// Plain JavaScript with no herdr-app import, so it runs under node (see
// tests/send.test.js). main.js feeds sendReduce its events and runs the
// commands it gives through createSender, with herdr's exec.
//
// The screen's one exception to read-only, decided by the owner: a press by
// the person on act.ask_look, answer.discuss, range.change or the ready
// part's "Ask to start" runs `makiba send secretary <message>` once. The
// message is a fixed template holding one checked token (cards.js
// formatMessage), checked again here against the four templates before it is
// run. The argument vector is the makiba program (through the prefix and on
// the machine the person set, as `makiba screen model` is run), the
// constants `send` and `secretary`, and the message as one argument: no
// shell line, no other verb, recipient or option. answer.discuss and
// range.change carry the person's own text after their template (Issue
// #137), written in a field the press opens (talk.js). Nothing is sent without a
// press: not on render, refresh, timer or focus.
import { planVerb, RUN_TIMEOUT_MS } from "./answer.js";
import { discussMessage, changeMessage } from "./cards.js";
import { readyMessage } from "./ready.js";
import { failMessage } from "./failures.js";

/** The verb and recipient, after the makiba program; the message follows. */
export const SEND_ARGS = Object.freeze(["send", "secretary"]);

/** The record names shown where the model gives no word for a send's result. */
export const SEND_WORDS = Object.freeze({
  sentText: "conv.sent_text",
  sendFailed: "conv.send_failed",
});

// The four templates, whole string (cards.js formatMessage builds them).
const MESSAGES = [
  /^Please look at [a-z][a-z0-9]*(?:-[a-z0-9]+)*\.$/,
  /^Please take up [A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+#[1-9][0-9]{0,9}\.$/,
  /^Question [1-9][0-9]{0,9}:$/,
  /^About approved work #[1-9][0-9]{0,9}:$/,
];
const MESSAGE_CAP = 160;

// Issue #137: the two templates that carry the person's own text.
const BODY_TEMPLATES = [/^Question [1-9][0-9]{0,9}:$/, /^About approved work #[1-9][0-9]{0,9}:$/];
/** The longest text the person may send, in characters. */
export const BODY_CAP = 2000;

/** The person's text as one line: line breaks and control characters become spaces. */
export function cleanBody(text) {
  return typeof text === "string" ? text.replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g, " ").trim() : "";
}

/** A message of one of those two templates and the person's text, or null. */
export function bodyMessage(template, text) {
  const body = cleanBody(text);
  if (typeof template !== "string" || !BODY_TEMPLATES.some((re) => re.test(template))) return null;
  return body === "" || body.length > BODY_CAP ? null : Object.freeze({ template, body });
}

/** A message as the one argument sent (a fixed template, or a template and the person's text), or null. */
export function messageText(m) {
  if (isSendMessage(m)) return m;
  const got = m !== null && typeof m === "object" ? bodyMessage(m.template, m.body) : null;
  return got === null ? null : `${got.template} ${got.body}`;
}

// The person's text goes only where no shell reads it: no prefix, or
// exactly wsl.exe, options that take a value, then -e or --exec.
export function shellFree(prefix) {
  const p = prefix ?? [];
  if (!Array.isArray(p)) return false;
  if (p.length === 0) return true;
  if (!/(?:^|[\\/])wsl(?:\.exe)?$/i.test(p[0]) || !["-e", "--exec"].includes(p[p.length - 1])) return false;
  const options = p.slice(1, -1);
  return options.length % 2 === 0 && options.every((x, i) => i % 2 === 1 || ["-d", "--distribution", "-u", "--user", "--cd"].includes(x));
}

/** Whether a message is exactly one of the four fixed templates with its token. */
export function isSendMessage(m) {
  return typeof m === "string" && m.length <= MESSAGE_CAP && MESSAGES.some((re) => re.test(m));
}

/**
 * The message a drawn control's press sends (an action of cards.js
 * controlAction), or null: ask (a band row's index), start (a ready row's
 * index), discuss (a card's entry id), change (a range's id) or fail (a
 * failures row's index: its act.ask_look, Issue #27, failures.js).
 * @param {{cards: object, ready: object}} shown what main.js drew
 * @returns {string|null}
 */
export function pressMessage({ cards, ready } = {}, action) {
  if (!action || typeof action !== "object") return null;
  let message = null;
  if (action.kind === "ask") {
    const list = cards && Array.isArray(cards.messages) ? cards.messages : [];
    message = Number.isInteger(action.n) ? list[action.n] ?? null : null;
  } else if (action.kind === "start") message = readyMessage(ready, action.n);
  else if (action.kind === "discuss") message = discussMessage(cards && cards.answers, action.n);
  else if (action.kind === "change") message = changeMessage(cards && cards.ranges, action.n);
  else if (action.kind === "fail") message = failMessage(cards && cards.failures, action.n);
  return isSendMessage(message) ? message : null;
}

/**
 * Plan `makiba send secretary <message>` from the settings: refused unless
 * the message is one of the four templates.
 * @returns {{ok: true, run: {program: string, args: string[], on: string|null}} | {ok: false, error: string}}
 */
export function planSend(settings, message) {
  const text = messageText(message);
  if (text === null) return { ok: false, error: "not a message the screen sends" };
  if (typeof message !== "string" && !shellFree(settings && settings.prefix)) {
    return { ok: false, error: "your own text is sent only with an empty prefix or wsl.exe -e" };
  }
  return planVerb(settings, [...SEND_ARGS, text]);
}

/**
 * One send per call, never a retry.
 * @param {{exec: Function, settings: () => object, timeout?: number}} deps
 */
export function createSender({ exec, settings, timeout = RUN_TIMEOUT_MS }) {
  return {
    /** @returns {Promise<{ok: boolean, message: string|null, refused?: boolean, error?: string}>} */
    async send(message) {
      const plan = planSend(settings(), message);
      if (!plan.ok) return { ok: false, refused: true, message: messageText(message), error: plan.error, detail: plan.error };
      const { run } = plan;
      const opts = { timeout };
      if (run.on !== null) opts.on = run.on;
      try {
        const result = await exec(run.program, run.args, opts);
        const ok = !!result && result.code === 0;
        return ok ? { ok, message: messageText(message) } : { ok, message: messageText(message), detail: exitDetail(result) };
      } catch (err) {
        const error = err && typeof err.message === "string" ? err.message : String(err);
        return { ok: false, message: messageText(message), error, detail: rejectionDetail(error) };
      }
    },
  };
}

/** The longest failure detail shown, in characters. */
export const DETAIL_CAP = 200;

// The first line of a text with something on it, as one line of plain text
// (control characters dropped), cut to DETAIL_CAP; null when there is none.
function firstLine(text) {
  if (typeof text !== "string") return null;
  const line = text
    .split(/\r\n|[\n\r\u000b\u000c\u0085\u2028\u2029]/)
    .map((l) => l.replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g, " ").trim())
    .find((l) => l !== "");
  if (line === undefined) return null;
  return line.length > DETAIL_CAP ? `${line.slice(0, DETAIL_CAP)}…` : line;
}

/**
 * Why a send that ran did not go through: the first line of what makiba
 * returned (stderr, else stdout), else the exit code.
 * @param {{code?: number, stdout?: string, stderr?: string}|null|undefined} result
 * @returns {string}
 */
export function exitDetail(result) {
  const r = result && typeof result === "object" ? result : {};
  return firstLine(r.stderr) ?? firstLine(r.stdout) ?? `exit ${Number.isInteger(r.code) ? r.code : "unknown"}`;
}

/**
 * Why a send did not run to its end (the program could not start, the
 * machine was unreachable, the run timed out): the first line of exec's
 * rejection.
 * @returns {string}
 */
export function rejectionDetail(error) {
  const line = firstLine(typeof error === "string" ? error : "");
  return `the run did not complete${line === null ? "" : `: ${line}`}`;
}

/**
 * The one line shown under a failed send: what makiba or exec said, or null
 * (a send that went through, or no detail).
 */
export function sendDetailText(shown) {
  if (!shown || shown.ok === true) return null;
  return typeof shown.detail === "string" ? firstLine(shown.detail) : null;
}

/** The send memory before any press. */
export const SEND_START = Object.freeze({ nextId: 1, last: null, revision: 0, out: Object.freeze([]), shown: null });

/**
 * The send memory (screen memory, lost on restart). Events:
 * - press {message, conv}: one command {id, message} per press whose
 *   message is one of the templates (none otherwise); a press while another
 *   is out sends its own.
 * - done {id, ok, detail?}: only the latest press's result, from the same
 *   settings, is shown ({ok, message}, with the failure's detail when it
 *   has one); on ok, `sent` is the secretary's reading at
 *   that press, for cards.js sentStart.
 * - settings_changed: what is shown is dropped, and so is any result of a
 *   press made before it.
 * @returns {{state: object, commands: {id: number, message: string}[], sent?: object|null}}
 */
export function sendReduce(state, event) {
  const s = state || SEND_START;
  if (!event || typeof event !== "object") return { state: s, commands: [] };
  if (event.type === "press") {
    const text = messageText(event.message);
    if (text === null) return { state: s, commands: [] };
    const id = s.nextId;
    const entry = { id, message: text, conv: event.conv ?? null, revision: s.revision };
    return {
      state: { ...s, nextId: id + 1, last: id, out: [...s.out, entry] },
      commands: [{ id, message: event.message }],
    };
  }
  if (event.type === "done") {
    const entry = s.out.find((e) => e.id === event.id);
    if (!entry) return { state: s, commands: [] };
    const out = s.out.filter((e) => e.id !== event.id);
    if (entry.id !== s.last || entry.revision !== s.revision) return { state: { ...s, out }, commands: [] };
    const ok = event.ok === true;
    const shown = { ok, message: entry.message };
    if (!ok && typeof event.detail === "string") shown.detail = event.detail;
    const next = { ...s, out, shown };
    return ok ? { state: next, commands: [], sent: entry.conv } : { state: next, commands: [] };
  }
  if (event.type === "settings_changed") {
    return { state: { ...s, revision: s.revision + 1, shown: null }, commands: [] };
  }
  return { state: s, commands: [] };
}

// A word of the model with "{text}" in it, filled with the message; else
// the record name and the message.
function fill(template, record, message) {
  if (typeof template === "string" && template.split("{text}").length === 2) return template.replace("{text}", () => message);
  return `${record}: ${message}`;
}

/**
 * What is shown under the secretary's line after a send: the model's
 * conv.sent_text or conv.send_failed word filled with the message, or the
 * record name with the message where the model gives no word.
 * @param {{ok: boolean, message: string}|null} shown
 * @param {{sentText?: string|null, sendFailed?: string|null}|null} words
 * @returns {string|null}
 */
export function sendShownText(shown, words) {
  if (!shown || typeof shown.message !== "string") return null;
  const w = words && typeof words === "object" ? words : {};
  return shown.ok === true
    ? fill(w.sentText, SEND_WORDS.sentText, shown.message)
    : fill(w.sendFailed, SEND_WORDS.sendFailed, shown.message);
}
