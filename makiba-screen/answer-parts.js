// The other parts of a pending entry on its answer card (the person's
// choice of option B, pending entry 1255): the secretary's recommendation
// and what yes and what no lead to on the card, the background and why
// behind one fold, and the outcome of the answer being sent in the
// confirmation.
//
// Plain JavaScript with no herdr-app import, so it runs under node (see
// tests/answer-card-parts.test.js). The texts are the entry's own: its
// plain object's where it sends one (answers.entries[].plain, Issue #238),
// else its top-level recommend, if_yes, if_no, background and why; the labels
// are makiba's, in the model's language: answers.card_words. A model without
// that object is drawn in the screen's English words, with no mark. A press
// of the fold changes only what the screen draws.

/** The parts on the card's face, in the order they are drawn. */
export const FACE = Object.freeze(["recommend", "if_yes", "if_no"]);

/** The parts behind the fold, in the order they are drawn. */
export const FOLDED = Object.freeze(["background", "why"]);

// For each word: the screen's English, and what the model's text must hold.
const WORDS = Object.freeze({
  recommend: ["Recommendation: {text}", "{text}"],
  if_yes: ["If yes: {text}", "{text}"],
  if_no: ["If no: {text}", "{text}"],
  background: ["Background: {text}", "{text}"],
  why: ["Why: {text}", "{text}"],
  more: ["Background and why", ""],
  // A shell step's copy button and its "after" line (Issue #246).
  copy: ["Copy", ""],
  after_entry: ["After entry {n}", "{n}"],
});

// The words a model may not send yet (makiba #2183): an absent one is drawn
// in the screen's English with no mark; one sent unreadably is still marked.
const QUIET = Object.freeze(["copy", "after_entry"]);

const ID = /^[1-9][0-9]{0,9}$/;
// A fold of the screen's own, as a range card's group is ("fold:"), but named
// by "answer", which range-card.js's fold ids (a range id) never are.
const FOLD = /^fold:answer:([1-9][0-9]{0,9})$/;

function isPlainObject(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

/**
 * The card's words from a model, and a mark for each one that
 * answers.card_words does not give readably (by key); whole: the object's
 * own mark, or null. A model without the object gives English and no mark.
 * @returns {{words: object, marks: object, whole: string|null}}
 */
export function readCardWords(model) {
  const a = isPlainObject(model) ? model.answers : undefined;
  const sent = isPlainObject(a) && Object.hasOwn(a, "card_words") ? a.card_words : undefined;
  const whole = sent !== undefined && !isPlainObject(sent) ? "not readable: answers.card_words" : null;
  const words = {};
  const marks = {};
  for (const [key, [english, needs]] of Object.entries(WORDS)) {
    words[key] = english;
    if (!isPlainObject(sent)) continue;
    if (!Object.hasOwn(sent, key)) {
      if (!QUIET.includes(key)) marks[key] = `not in the model: answers.card_words.${key}`;
    }
    else if (typeof sent[key] !== "string" || sent[key] === "" || !sent[key].includes(needs)) marks[key] = `not readable: answers.card_words.${key}`;
    else words[key] = sent[key];
  }
  return { words, marks, whole };
}

/**
 * Where an entry's parts are read from (Issue #238, makiba Issue 2148): its
 * `plain` object, in the person's conversation language, when it sends one;
 * else the entry's own top-level fields (the question as asked, its
 * background in English). A `plain` that is neither an object nor null is
 * marked, and the entry is read as one without it.
 * @returns {{from: object, path: string, mark: string|null}}
 */
export function partsSource(entry, path) {
  const plain = isPlainObject(entry) && Object.hasOwn(entry, "plain") ? entry.plain : null;
  if (isPlainObject(plain)) return { from: plain, path: `${path}.plain`, mark: null };
  return { from: isPlainObject(entry) ? entry : {}, path, mark: plain === null ? null : `not readable: ${path}.plain` };
}

/** The question of an entry: plain's when the entry sends plain, else its own. */
export function entryQuestion(entry) {
  const { from } = partsSource(entry, "");
  return typeof from.question === "string" && from.question !== "" ? from.question : entry.question;
}

/**
 * The parts of the entry with this id (model.answers.entries), read from
 * partsSource: a text for each part sent as one, null for a part not sent,
 * null or empty (so a plain background that is null draws no background
 * part, never the top-level one); a mark for a part sent as anything else.
 * @returns {{parts: {recommend: string|null, if_yes: string|null, if_no: string|null,
 *   background: string|null, why: string|null}, marks: string[]}}
 */
export function readAnswerParts(model, id) {
  const a = isPlainObject(model) ? model.answers : undefined;
  const entries = isPlainObject(a) && Array.isArray(a.entries) ? a.entries : [];
  const k = entries.findIndex((e) => isPlainObject(e) && e.id === id);
  const parts = {};
  const marks = [];
  const src = k < 0 ? null : partsSource(entries[k], `answers.entries[${k}]`);
  if (src !== null && src.mark !== null) marks.push(src.mark);
  // The question itself is drawn from cards.js (entryQuestion); one that
  // plain sends as anything but text is marked here, beside the other parts.
  const q = src !== null && src.from !== entries[k] ? src.from.question : undefined;
  if (q !== undefined && q !== null && typeof q !== "string") marks.push(`not readable: ${src.path}.question`);
  for (const key of [...FACE, ...FOLDED]) {
    parts[key] = null;
    if (src === null) continue;
    const v = src.from[key];
    if (!Object.hasOwn(src.from, key) || v === null || v === "") continue;
    if (typeof v === "string") parts[key] = v;
    else marks.push(`not readable: ${src.path}.${key}`);
  }
  return { parts, marks };
}

/** A word with its {text} filled, in one pass: the text is placed as it is. */
export function partLine(word, text) {
  return word.split("{text}").join(text);
}

/** The keys of `keys` whose part is sent. */
export function sentKeys(parts, keys) {
  return keys.filter((key) => typeof parts[key] === "string");
}

/** The fold's control id for an entry, or null when the id cannot name one. */
export function answerFoldId(id) {
  return Number.isInteger(id) && ID.test(String(id)) ? `fold:answer:${id}` : null;
}

/** A pressed control's fold, or null when the id is not an answer card's fold. */
export function answerFoldAction(id) {
  return typeof id === "string" && FOLD.test(id) ? { id } : null;
}

// A shell step's copy button (Issue #246): the screen's own, named by
// "copy:answer" and the entry's id.
const COPY = /^copy:answer:([1-9][0-9]{0,9})$/;

/**
 * The step in the person's own shell of the entry with this id (Issue #246,
 * makiba #2176): null when the entry is not listed or its `shell` is null or
 * not an object; else its command (null unless text, so no line and no copy
 * button are drawn) and the entry it comes after (null unless a positive
 * whole number). The command is drawn as makiba sends it, never rebuilt.
 * @returns {{command: string|null, after: number|null}|null}
 */
export function readShell(model, id) {
  const a = isPlainObject(model) ? model.answers : undefined;
  const entries = isPlainObject(a) && Array.isArray(a.entries) ? a.entries : [];
  const e = entries.find((x) => isPlainObject(x) && x.id === id);
  if (e === undefined || !isPlainObject(e.shell)) return null;
  const { command, after } = e.shell;
  return {
    command: typeof command === "string" && command !== "" ? command : null,
    after: Number.isInteger(after) && after > 0 ? after : null,
  };
}

/**
 * A command as the elements it is drawn in: each word, and each run of spaces
 * as the same number of no-break spaces, so a wrap never swallows a space and
 * the elements' joined text is the command with U+00A0 for each space.
 */
export function commandElements(command) {
  // Each hyphen is its own element too: the monospace font joins "--" into one
  // ligature that swallows a cell, and shaping stops at an element's end.
  return command.split(/( +|-)/).filter((x) => x !== "").map((x) => (x[0] === " " ? " ".repeat(x.length) : x));
}

/**
 * The words that name the step an entry comes after: that entry's own
 * command when it is a listed shell step with one, else its question; null
 * when the entry is not listed (that step is done) or has neither.
 */
export function readAfterStep(model, id) {
  const a = isPlainObject(model) ? model.answers : undefined;
  const entries = isPlainObject(a) && Array.isArray(a.entries) ? a.entries : [];
  const e = entries.find((x) => isPlainObject(x) && x.id === id);
  if (e === undefined) return null;
  const shell = readShell(model, id);
  if (shell !== null && shell.command !== null) return shell.command;
  const q = entryQuestion(e);
  return typeof q === "string" && q !== "" ? q : null;
}

/** The copy button's control id for an entry, or null when the id cannot name one. */
export function copyId(id) {
  return Number.isInteger(id) && ID.test(String(id)) ? `copy:answer:${id}` : null;
}

/** A pressed control's entry when it is a copy button, or null. */
export function copyAction(id) {
  const m = typeof id === "string" ? COPY.exec(id) : null;
  return m === null ? null : { entry: Number(m[1]) };
}

/** The after line's words: the word with its {n} filled, in one pass. */
export function afterLine(word, n) {
  return word.split("{n}").join(String(n));
}

/** The marks of the words drawn: the object's own mark, else each key's. */
export function cardWordMarks(read, keys) {
  if (read.whole !== null) return [read.whole];
  return keys.filter((k) => Object.hasOwn(read.marks, k)).map((k) => read.marks[k]);
}

/** The key of the part the confirmation of `answer` shows. */
export function outcomeKey(answer) {
  return answer === "yes" ? "if_yes" : answer === "no" ? "if_no" : null;
}
