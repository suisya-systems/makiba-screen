// The other parts of a pending entry on its answer card (the person's
// choice of option B, pending entry 1255): the secretary's recommendation
// and what yes and what no lead to on the card, the background and why
// behind one fold, and the outcome of the answer being sent in the
// confirmation.
//
// Plain JavaScript with no herdr-app import, so it runs under node (see
// tests/answer-card-parts.test.js). The texts are the entry's own
// (answers.entries[].recommend, if_yes, if_no, background, why); the labels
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
});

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
    if (!Object.hasOwn(sent, key)) marks[key] = `not in the model: answers.card_words.${key}`;
    else if (typeof sent[key] !== "string" || sent[key] === "" || !sent[key].includes(needs)) marks[key] = `not readable: answers.card_words.${key}`;
    else words[key] = sent[key];
  }
  return { words, marks, whole };
}

/**
 * The parts of the entry with this id (model.answers.entries): a text for
 * each part sent as one, null for a part not sent, null or empty; a mark for
 * a part sent as anything else.
 * @returns {{parts: {recommend: string|null, if_yes: string|null, if_no: string|null,
 *   background: string|null, why: string|null}, marks: string[]}}
 */
export function readAnswerParts(model, id) {
  const a = isPlainObject(model) ? model.answers : undefined;
  const entries = isPlainObject(a) && Array.isArray(a.entries) ? a.entries : [];
  const k = entries.findIndex((e) => isPlainObject(e) && e.id === id);
  const parts = {};
  const marks = [];
  for (const key of [...FACE, ...FOLDED]) {
    parts[key] = null;
    if (k < 0) continue;
    const v = entries[k][key];
    if (!Object.hasOwn(entries[k], key) || v === null || v === "") continue;
    if (typeof v === "string") parts[key] = v;
    else marks.push(`not readable: answers.entries[${k}].${key}`);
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

/** The marks of the words drawn: the object's own mark, else each key's. */
export function cardWordMarks(read, keys) {
  if (read.whole !== null) return [read.whole];
  return keys.filter((k) => Object.hasOwn(read.marks, k)).map((k) => read.marks[k]);
}

/** The key of the part the confirmation of `answer` shows. */
export function outcomeKey(answer) {
  return answer === "yes" ? "if_yes" : answer === "no" ? "if_no" : null;
}
