// Answer cards, range rows and the lines to type (Issue #6).
//
// Plain JavaScript with no herdr-app import, so it runs under node (see
// tests/cards.test.js). main.js draws what cardsView() returns and keeps the
// screen's two memories (Sent and Discussing) with the functions below.
//
// The screen is read-only: a press on "Ask the secretary to look" or "Ask to
// start" only shows a fixed `makiba send secretary` line to type, built here
// from a constant template and one checked token (a task id or
// OWNER/NAME#N), never from the model's text. "Discuss it first" and "Ask to
// change it" open the conversation panel through conversation.js's open
// event; nothing is typed into any terminal.
//
// The model carries no word for these controls yet: each is shown by its
// record name, as the panel shows conv.open (makiba screen.md 11).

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
    cards.push({
      id: e.id,
      heading: e.heading,
      question: e.question,
      taskId: typeof e.task_id === "string" ? e.task_id : null,
    });
  }
  return { ok: true, cards, withSecretary: isCount(a.with_secretary) ? a.with_secretary : null };
}

/** How many Issues a range row shows before "N more" (Issue #16). */
export const RANGE_ITEMS_SHOWN = 5;

// One Issue of a range: ref · title · words as the model gives them, or,
// when one of the three is not text, a mark that names what is missing
// (its ref when that is readable, else its place in the list), so one
// unreadable Issue never hides the range or the other Issues.
function readItem(it, k) {
  const fields = isPlainObject(it) ? it : {};
  const missing = ["ref", "title", "words"].filter((f) => typeof fields[f] !== "string");
  if (missing.length === 0) {
    return { ref: it.ref, title: it.title, words: it.words, text: [it.ref, it.title, it.words].join(" · "), unreadable: false };
  }
  const ref = typeof fields.ref === "string" ? fields.ref : null;
  const name = ref ?? `item ${k + 1}`;
  return { ref, title: null, words: null, text: `${name} · unreadable: no ${missing.join(", ")}`, unreadable: true };
}

// The Issues of one range (g.items, in the model's order): the first few,
// and how many are left.
function readItems(g) {
  if (!Array.isArray(g.items)) return { error: `range ${g.id} has no items` };
  const items = g.items.slice(0, RANGE_ITEMS_SHOWN).map(readItem);
  const more = g.items.length - items.length;
  return { items, more, moreWords: more > 0 ? `${more} more` : null };
}

/**
 * The range rows (model.ranges): one row each; an ended range offers no change.
 * Each row names its project and the first Issues inside it (Issue #16).
 * @returns {{ok: true, rows: {id: number, heading: string, status: string, text: string, change: boolean,
 *     project: string, items: {ref: string|null, title: string|null, words: string|null, text: string,
 *     unreadable: boolean}[], more: number,
 *     moreWords: string|null}[]}
 *   | {ok: false, error: string}}
 */
export function readRanges(model) {
  const r = isPlainObject(model) ? model.ranges : undefined;
  if (!Array.isArray(r)) return { ok: false, error: "the ranges are absent from the answer" };
  const rows = [];
  const seen = new Set();
  for (let i = 0; i < r.length; i++) {
    const g = r[i];
    if (!isPlainObject(g) || !isCount(g.id)) return { ok: false, error: `range ${i + 1} has no id` };
    if (typeof g.heading !== "string" || typeof g.status !== "string" || typeof g.status_words !== "string") {
      return { ok: false, error: `range ${g.id} has no heading or status` };
    }
    if (g.budget_words !== null && g.budget_words !== undefined && typeof g.budget_words !== "string") {
      return { ok: false, error: `range ${g.id} has budget words that are not text` };
    }
    if (seen.has(g.id)) return { ok: false, error: `range ${g.id} is listed twice` };
    seen.add(g.id);
    if (typeof g.project !== "string" || g.project === "") return { ok: false, error: `range ${g.id} has no project` };
    const issues = readItems(g);
    if (issues.error) return { ok: false, error: issues.error };
    const text = [g.heading, g.status_words, ...(typeof g.budget_words === "string" ? [g.budget_words] : [])].join(" · ");
    rows.push({
      id: g.id,
      heading: g.heading,
      status: g.status,
      text,
      change: g.status !== "ended",
      project: g.project,
      items: issues.items,
      more: issues.more,
      moreWords: issues.moreWords,
    });
  }
  return { ok: true, rows };
}

function isTaskId(v) {
  return typeof v === "string" && v.length <= TOKEN_CAP && TASK_ID.test(v);
}

function isRepo(v) {
  return typeof v === "string" && v.length <= TOKEN_CAP && REPO.test(v);
}

// The one place a line is formatted: the token is checked again here.
function formatLine(verb, token) {
  if (verb === "look" && isTaskId(token)) return `makiba send secretary 'Please look at ${token}.'`;
  if (verb === "take") {
    const i = token.lastIndexOf("#");
    const repo = token.slice(0, i);
    const n = token.slice(i + 1);
    if (i > 0 && isRepo(repo) && /^[1-9][0-9]{0,9}$/.test(n)) return `makiba send secretary 'Please take up ${repo}#${n}.'`;
  }
  return null;
}

/**
 * The line "Ask the secretary to look" shows for a band row: only a row
 * that carries the act.ask_look control and a task id gets one.
 * @returns {string|null}
 */
export function askLookLine(row) {
  if (!isPlainObject(row) || !Array.isArray(row.controls)) return null;
  if (!row.controls.some((c) => isPlainObject(c) && c.key === "act.ask_look")) return null;
  if (!isTaskId(row.task_id)) return null;
  return formatLine("look", row.task_id);
}

/**
 * The line "Ask to start" shows for a row of model.ready.rows: OWNER/NAME#N
 * from the row's repo and issue, only when the row offers a line.
 * @returns {string|null}
 */
export function readyAskLine(row) {
  if (!isPlainObject(row) || !Array.isArray(row.lines) || row.lines.length === 0) return null;
  if (!isRepo(row.repo) || !Number.isInteger(row.issue) || row.issue <= 0) return null;
  return formatLine("take", `${row.repo}#${row.issue}`);
}

/** One line (or null) per shown band row, in the band's order. */
export function bandAsks(model) {
  const b = isPlainObject(model) && isPlainObject(model.band) ? model.band : null;
  if (!b || !Array.isArray(b.shown)) return [];
  return b.shown.map((row) => askLookLine(row));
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
 * the band rows' lines and the secretary's terminal state.
 */
export function cardsView(model) {
  return {
    answers: readAnswers(model),
    ranges: readRanges(model),
    asks: bandAsks(model),
    conv: readConvState(model),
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
export function secretaryText(line, sent) {
  if (!line || line.ok !== true) return null;
  if (!sent) return line.text;
  const word = sent.stage === "sent" ? CARD_WORDS.sent : CARD_WORDS.sentOnly;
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

const PANEL_IDS = ["open", "half", "whole", "close"];

/**
 * What a drawn control's id does: a panel control, a discuss of an answer,
 * a change of a range, an ask of a band row (its index), or an "Ask to
 * start" of a ready row (its index, ready.js).
 * @returns {{kind: "panel", id: string} | {kind: "discuss"|"change"|"ask"|"start", n: number} | null}
 */
export function controlAction(id) {
  if (typeof id !== "string") return null;
  if (PANEL_IDS.includes(id)) return { kind: "panel", id };
  const m = /^(discuss|change|ask|start):(0|[1-9][0-9]{0,9})$/.exec(id);
  if (!m) return null;
  return { kind: m[1], n: Number(m[2]) };
}
