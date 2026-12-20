// Answer cards, range rows and the lines to type (Issue #6).
//
// Plain JavaScript with no herdr-app import, so it runs under node (see
// tests/cards.test.js). main.js draws what cardsView() returns and keeps the
// screen's two memories (Sent and Discussing) with the functions below.
//
// The screen is read-only, except that a press by the person on "Ask the
// secretary to look", "Discuss it first", "Ask to change it" or "Ask to
// start" sends one fixed message with `makiba send secretary` (Issue #17,
// send.js). Each message is built here from a constant template and one
// checked token (a task id, OWNER/NAME#N or a number), never from the
// model's text. "Discuss it first" and "Ask to change it" also open the
// conversation panel through conversation.js's open event; nothing is typed
// into any terminal.
//
// Where the model carries no word for these controls, each is shown by its
// record name, as the panel shows conv.open (makiba screen.md 11).
import { entryQuestion } from "./answer-parts.js";
import { readFailures } from "./failures.js";
import { readIssue } from "./issue.js";
import { readHeld, readItem, readRangeCard } from "./range-card.js";
import { endedWithOpenTasks } from "./range-label.js";

/** The model parts this module draws (frame.js draws band and conv). */
export const DRAWN_PARTS = Object.freeze(["answers", "ranges"]);

/** The record names shown for the controls and marks the model has no word for. */
export const CARD_WORDS = Object.freeze({
  discuss: "answer.discuss",
  discussing: "answer.discussing",
  change: "range.change",
  askLook: "act.ask_look",
  readyAsk: "ready.ask",
  sentOnly: "conv.sent_only",
  sent: "conv.sent",
});

const TASK_ID = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
const REPO = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const TOKEN_CAP = 64;

function isPlainObject(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

function isCount(v) {
  return Number.isInteger(v) && v >= 0;
}

/**
 * The answer cards (model.answers.entries, the escalated entries).
 * @returns {{ok: true, cards: {id: number, heading: string, question: string, taskId: string|null}[], withSecretary: number|null}
 *   | {ok: false, error: string}}
 */
export function readAnswers(model) {
  const a = isPlainObject(model) ? model.answers : undefined;
  if (!isPlainObject(a)) return { ok: false, error: "the answers are absent from the answer" };
  if (!Array.isArray(a.entries)) return { ok: false, error: "the answers have no entries" };
  const cards = [];
  const seen = new Set();
  for (let i = 0; i < a.entries.length; i++) {
    const e = a.entries[i];
    if (!isPlainObject(e) || !isCount(e.id)) return { ok: false, error: `answer ${i + 1} has no id` };
    if (typeof e.heading !== "string" || typeof e.question !== "string") {
      return { ok: false, error: `answer ${i + 1} has no heading or question` };
    }
    if (seen.has(e.id)) return { ok: false, error: `answer ${e.id} is listed twice` };
    seen.add(e.id);
    const issue = readIssue(e, `answers.entries[${i}]`);
    cards.push({
      ...(issue === null ? {} : { issue }),
      id: e.id,
      heading: e.heading,
      // Issue #238: plain's question, in the person's language, when sent.
      question: entryQuestion(e),
      taskId: typeof e.task_id === "string" ? e.task_id : null,
    });
  }
  return { ok: true, cards, withSecretary: isCount(a.with_secretary) ? a.with_secretary : null };
}

/**
 * How many Issues readRanges keeps in a row's `items` before `more` (Issue
 * #16). Since Issue #106 the card draws neither: it draws the open tasks and
 * the model's groups (range-card.js, the row's `card`).
 */
export const RANGE_ITEMS_SHOWN = 5;

// The Issues of one range (g.items, in the model's order): the first few,
// and how many are left.
function readItems(g) {
  if (!Array.isArray(g.items)) return { error: `range ${g.id} has no items` };
  const items = g.items.slice(0, RANGE_ITEMS_SHOWN).map(readItem);
  const more = g.items.length - items.length;
  return { items, more, moreWords: more > 0 ? `${more} more` : null };
}

/**
 * A range's total of tasks (makiba#1216), drawn right after its budget words
 * wherever they are drawn (Issues #73, #83): [text] when text, nothing when
 * null or absent, a mark when the own key holds anything else. others.js and
 * range-pick.js mark an absent one where the model sends others_words.
 * @returns {string[]}
 */
export function totalWordsOf(g) {
  if (!isPlainObject(g) || !Object.prototype.hasOwnProperty.call(g, "total_words") || g.total_words === null) return [];
  return [typeof g.total_words === "string" ? g.total_words : `unreadable: total_words = ${JSON.stringify(g.total_words)}`];
}

/**
 * The range rows (model.ranges): one row each; an ended range offers no change.
 * Each row names its project and the first Issues inside it (Issue #16).
 * The button's words are the model's (ranges[].change.words), else the
 * record name.
 * @returns {{ok: true, rows: {id: number, heading: string, status: string, text: string, change: boolean,
 *     changeWords: string,
 *     project: string, items: {ref: string|null, title: string|null, words: string|null, text: string,
 *     unreadable: boolean}[], more: number,
 *     moreWords: string|null, card: object}[]}  (card: range-card.js readRangeCard)
 *   | {ok: false, error: string}}
 * Issue #265: with the answer's interface `iface`, each card also reads its
 * held rows (range-card.js readHeld), and `held` lists the held rows of no
 * range in ranges[], each a mark with its lines; without it, no held row
 * is read.
 */
export function readRanges(model, iface) {
  const r = isPlainObject(model) ? model.ranges : undefined;
  if (!Array.isArray(r)) return { ok: false, error: "the ranges are absent from the answer" };
  const held = readHeld(model, iface, r.filter((g) => isPlainObject(g) && isCount(g.id)).map((g) => g.id));
  const rows = [];
  const seen = new Set();
  for (let i = 0; i < r.length; i++) {
    const g = r[i];
    if (!isPlainObject(g) || !isCount(g.id)) return { ok: false, error: `range ${i + 1} has no id` };
    if (typeof g.heading !== "string" || typeof g.status !== "string") {
      return { ok: false, error: `range ${g.id} has no heading or status` };
    }
    // A range without readable status_words is still drawn, with a mark
    // naming the key in the words' place (#59), so no other range is dropped.
    let statusWords = g.status_words;
    if (typeof statusWords !== "string") {
      statusWords = statusWords === undefined ? "not in the model: status_words" : `unreadable: status_words = ${JSON.stringify(statusWords)}`;
    }
    if (g.budget_words !== null && g.budget_words !== undefined && typeof g.budget_words !== "string") {
      return { ok: false, error: `range ${g.id} has budget words that are not text` };
    }
    const totalWords = totalWordsOf(g);
    if (seen.has(g.id)) return { ok: false, error: `range ${g.id} is listed twice` };
    seen.add(g.id);
    if (typeof g.project !== "string" || g.project === "") return { ok: false, error: `range ${g.id} has no project` };
    const issues = readItems(g);
    if (issues.error) return { ok: false, error: issues.error };
    const text = [g.heading, statusWords, ...(typeof g.budget_words === "string" ? [g.budget_words] : []), ...totalWords].join(" · ");
    rows.push({
      id: g.id,
      heading: g.heading,
      // Issue #150: for the row's mark only (look.js rangeLook).
      status: endedWithOpenTasks(g) ? "ended_open" : g.status,
      statusWords,
      text,
      change: g.status !== "ended",
      // Issue #65: the range's Issues as places, for its bar.
      cells: isPlainObject(g.band) && Array.isArray(g.band.cells) ? g.band.cells.filter((c) => typeof c === "string") : null,
      changeWords: controlWords(g.change, "range.change") ?? CARD_WORDS.change,
      project: g.project,
      items: issues.items,
      more: issues.more,
      moreWords: issues.moreWords,
      // Issue #106: what the card draws below its open-tasks line.
      card: readRangeCard(g, held?.byRange.get(g.id)),
    });
  }
  return held === null ? { ok: true, rows } : { ok: true, rows, held: held.loose };
}

export function isTaskId(v) {
  return typeof v === "string" && v.length <= TOKEN_CAP && TASK_ID.test(v);
}

function isRepo(v) {
  return typeof v === "string" && v.length <= TOKEN_CAP && REPO.test(v);
}

const NUMBER = /^[1-9][0-9]{0,9}$/;

function isNumberToken(v) {
  return typeof v === "string" && NUMBER.test(v);
}

/**
 * The one place a message to the secretary is formatted (Issue #17): a
 * fixed template and one token, checked again here; null when the token
 * fails its check. No text of the model ever enters a message.
 *   look:     "Please look at {task id}."
 *   take:     "Please take up {OWNER/NAME}#{N}."
 *   question: "Question {n}:"              (answer.discuss)
 *   range:    "About approved work #{n}:"  (range.change)
 * @returns {string|null}
 */
export function formatMessage(kind, token) {
  if (kind === "look" && isTaskId(token)) return `Please look at ${token}.`;
  if (kind === "take" && typeof token === "string") {
    const i = token.lastIndexOf("#");
    const repo = token.slice(0, i);
    const n = token.slice(i + 1);
    if (i > 0 && isRepo(repo) && isNumberToken(n)) return `Please take up ${repo}#${n}.`;
  }
  const n = Number.isInteger(token) ? String(token) : null;
  if (kind === "question" && isNumberToken(n)) return `Question ${n}:`;
  if (kind === "range" && isNumberToken(n)) return `About approved work #${n}:`;
  return null;
}

// The shell form of a message (the lines the model and older screens show).
function formatLine(kind, token) {
  const message = formatMessage(kind, token);
  return message === null ? null : `makiba send secretary '${message}'`;
}

function askLookToken(row) {
  if (!isPlainObject(row) || !Array.isArray(row.controls)) return null;
  if (!row.controls.some((c) => isPlainObject(c) && c.key === "act.ask_look")) return null;
  return isTaskId(row.task_id) ? row.task_id : null;
}

function readyAskToken(row) {
  if (!isPlainObject(row) || !Array.isArray(row.lines) || row.lines.length === 0) return null;
  if (!isRepo(row.repo) || !Number.isInteger(row.issue) || row.issue <= 0) return null;
  return `${row.repo}#${row.issue}`;
}

/**
 * The line "Ask the secretary to look" stands for on a band row: only a row
 * that carries the act.ask_look control and a task id gets one.
 * @returns {string|null}
 */
export function askLookLine(row) {
  const token = askLookToken(row);
  return token === null ? null : formatLine("look", token);
}

/** The message "Ask the secretary to look" sends for a band row, or null. */
export function askLookMessage(row) {
  const token = askLookToken(row);
  return token === null ? null : formatMessage("look", token);
}

/**
 * The line "Ask to start" stands for on a row of model.ready.rows:
 * OWNER/NAME#N from the row's repo and issue, only when the row offers a line.
 * @returns {string|null}
 */
export function readyAskLine(row) {
  const token = readyAskToken(row);
  return token === null ? null : formatLine("take", token);
}

/** The message "Ask to start" sends for a ready row, or null. */
export function readyAskMessage(row) {
  const token = readyAskToken(row);
  return token === null ? null : formatMessage("take", token);
}

function bandShown(model) {
  const b = isPlainObject(model) && isPlainObject(model.band) ? model.band : null;
  return b && Array.isArray(b.shown) ? b.shown : [];
}

/** One line (or null) per shown band row, in the band's order. */
export function bandAsks(model) {
  return bandShown(model).map((row) => askLookLine(row));
}

/** One message (or null) per shown band row, in the band's order. */
export function bandMessages(model) {
  return bandShown(model).map((row) => askLookMessage(row));
}

/**
 * The words of "Ask the secretary to look" per shown band row, in the
 * band's order (Issue #22): the words of the row's first act.ask_look
 * control that carries text words (band.shown[].controls[].words), else
 * the record name. An unreadable control entry is passed over, never
 * hiding a readable one or the row. The words are only a label: the
 * message sent is askLookMessage's, never built from them.
 * @returns {string[]}
 */
export function bandLookWords(model) {
  return bandShown(model).map((row) => {
    const controls = isPlainObject(row) && Array.isArray(row.controls) ? row.controls : [];
    for (const c of controls) {
      const w = controlWords(c, "act.ask_look");
      if (w !== null) return w;
    }
    return CARD_WORDS.askLook;
  });
}

/** The message "Discuss it first" sends for a drawn card (its pending entry's number), or null. */
export function discussMessage(answers, id) {
  if (!answers || answers.ok !== true || !answers.cards.some((c) => c.id === id)) return null;
  return formatMessage("question", id);
}

/** The message "Ask to change it" sends for a drawn range that has not ended, or null. */
export function changeMessage(ranges, id) {
  if (!ranges || ranges.ok !== true || !ranges.rows.some((r) => r.id === id && r.change === true)) return null;
  return formatMessage("range", id);
}

// A control's words, when the model gives it with that key and text words.
function controlWords(c, key) {
  return isPlainObject(c) && c.key === key && typeof c.words === "string" && c.words !== "" ? c.words : null;
}

function wordOf(obj, field) {
  return isPlainObject(obj) && typeof obj[field] === "string" && obj[field] !== "" ? obj[field] : null;
}

/**
 * The model's words for the cards and the send (makiba #1175):
 * answers.words.{discuss, discussing} and conv.words.{sent_only, sent,
 * sent_text, send_failed}. A word the model does not give is its record name
 * (sentText and sendFailed: null, for send.js, which then shows the record
 * name with the message). An unreadable word never hides the rest.
 * @returns {{discuss: string, discussing: string, sentOnly: string, sent: string,
 *   sentText: string|null, sendFailed: string|null}}
 */
export function readCardWords(model) {
  const a = isPlainObject(model) && isPlainObject(model.answers) ? model.answers.words : undefined;
  const c = isPlainObject(model) && isPlainObject(model.conv) ? model.conv.words : undefined;
  return {
    discuss: wordOf(a, "discuss") ?? CARD_WORDS.discuss,
    discussing: wordOf(a, "discussing") ?? CARD_WORDS.discussing,
    sentOnly: wordOf(c, "sent_only") ?? CARD_WORDS.sentOnly,
    sent: wordOf(c, "sent") ?? CARD_WORDS.sent,
    sentText: wordOf(c, "sent_text"),
    sendFailed: wordOf(c, "send_failed"),
  };
}

/** The secretary's terminal state as the Sent memory reads it (model.conv). */
export function readConvState(model) {
  const c = isPlainObject(model) ? model.conv : undefined;
  if (!isPlainObject(c)) return null;
  // No secretary is a reading of its own (its terminal fields are null), not an unreadable one.
  if (c.state === "no_secretary") return { absent: true, name: null, termState: null, since: null };
  if (typeof c.term_state !== "string" || typeof c.since !== "string") return null;
  return {
    name: typeof c.name === "string" && c.name !== "" ? c.name : null,
    termState: c.term_state,
    since: c.since,
  };
}

/**
 * What main.js draws and keeps from one model: the cards, the range rows,
 * the band rows' lines and the secretary's terminal state. `iface`: the
 * answer's interface, for the range cards' held rows (Issue #265).
 */
export function cardsView(model, iface) {
  return {
    answers: readAnswers(model),
    ranges: readRanges(model, iface),
    asks: bandAsks(model),
    messages: bandMessages(model),
    lookWords: bandLookWords(model),
    conv: readConvState(model),
    words: readCardWords(model),
    failures: readFailures(model, askLookMessage),
  };
}

/**
 * Sent (screen memory): after a press that shows a line to send, the
 * secretary's line shows conv.sent_only until a read shows the terminal
 * working, then conv.sent, then the ordinary line once the terminal's state
 * moved on (its since changed) and it is not working. No clock is used:
 * since is compared with its value at the send, or at the working read.
 * @param {{name: string|null, termState: string, since: string}|null} conv
 */
export function sentStart(conv) {
  return {
    stage: "sent_only",
    name: conv && conv.absent !== true ? conv.name : null,
    since: conv && conv.absent !== true ? conv.since : null,
  };
}

/** The Sent memory after a read; a read of no secretary, or of another, ends it. */
export function sentAfterRead(sent, conv) {
  if (!sent) return null;
  if (!conv) return sent;
  if (conv.absent === true) return null;
  if (sent.name !== null && conv.name !== sent.name) return null;
  if (conv.termState === "working") return { stage: "sent", name: sent.name ?? conv.name, since: conv.since };
  if (conv.since !== sent.since) return null;
  return sent;
}

/**
 * The secretary's line text with Sent: the state words give way to
 * conv.sent_only or conv.sent; with no Sent, the line as frame.js made it.
 */
export function secretaryText(line, sent, words) {
  if (!line || line.ok !== true) return null;
  if (!sent) return line.text;
  const w = isPlainObject(words) ? words : {};
  const word = sent.stage === "sent" ? w.sent ?? CARD_WORDS.sent : w.sentOnly ?? CARD_WORDS.sentOnly;
  return [`${line.label}: ${word}`, line.where, line.withSecretary].filter((p) => p !== null).join(" · ");
}

/**
 * Discussing (screen memory): a card pressed "Discuss it first" is marked
 * only when the panel is then open or opening, and keeps the mark while its
 * entry is listed (still escalated) and the panel is held.
 * @param {number[]} ids
 * @param {{entryIds?: number[]|null, panelHeld: boolean}} a
 */
export function discussingAfter(ids, { entryIds, panelHeld }) {
  if (!Array.isArray(ids) || panelHeld !== true) return [];
  if (!Array.isArray(entryIds)) return [...ids];
  return ids.filter((id) => entryIds.includes(id));
}

/** The mark after a discuss press: added only when the panel is held after it. */
export function markDiscussing(ids, id, panelHeld) {
  const kept = discussingAfter(ids, { entryIds: null, panelHeld });
  if (panelHeld !== true || !isCount(id) || kept.includes(id)) return kept;
  return [...kept, id];
}

const PANEL_IDS = ["open", "open_beside", "quarter", "half", "whole", "close"];

/**
 * What a drawn control's id does: a panel control, a discuss of an answer,
 * a change of a range, an ask of a band row (its index), or an "Ask to
 * start" of a ready row (its index, ready.js), or an ask of a failures row
 * (its index, failures.js), or a pick of another range's line or the
 * opening of "and N more ranges" (Issue #57, range-pick.js; they send nothing).
 * @returns {{kind: "panel", id: string} | {kind: "more"}
 *   | {kind: "discuss"|"change"|"ask"|"start"|"fail"|"pick", n: number} | null}
 */
export function controlAction(id) {
  if (typeof id !== "string") return null;
  if (PANEL_IDS.includes(id)) return { kind: "panel", id };
  if (id === "ranges-more") return { kind: "more" };
  const m = /^(discuss|change|ask|start|fail|pick):(0|[1-9][0-9]{0,9})$/.exec(id);
  if (!m) return null;
  return { kind: m[1], n: Number(m[2]) };
}
