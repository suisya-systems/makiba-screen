// The words of an answer: its confirmation (Issue #182), and its card's
// buttons, the line while it runs and the lines saying how it ended (#184).
//
// Plain JavaScript with no herdr-app import, so it runs under node (see
// tests/answer-confirm-words.test.js and tests/answer-card-words.test.js).
// They are makiba's, in the model's language: model.answers.confirm_words. A
// model without that object, from a makiba that does not send it, is drawn in
// the screen's English words.

// For each word: the screen's English, and what the model's text must hold.
const CONFIRM = Object.freeze({
  line_yes: ["Answer entry {id}: yes", "{id}"],
  line_no: ["Answer entry {id}: no", "{id}"],
  recommended_yes: ["Recommended: yes", ""],
  recommended_no: ["Recommended: no", ""],
  note: ["Note (optional)", ""],
  note_sent: ["Sent with the note: {text}", "{text}"],
  note_refused: ["This note cannot be sent. Use one line that does not start with “-”.", ""],
  cancel: ["Cancel", ""],
  send_yes: ["Send yes", ""],
  send_no: ["Send no", ""],
});

// The words drawn outside the confirmation, likewise: each is marked where it
// is drawn (wordMarks), not in the confirmation.
const OUTSIDE = Object.freeze({
  card_yes: ["Answer yes", ""],
  card_no: ["Answer no", ""],
  running: ["Answering entry {id}…", "{id}"],
  ok_yes: ["Answered entry {id}: yes.", "{id}"],
  ok_no: ["Answered entry {id}: no.", "{id}"],
  failed: ["Answer failed: {text}", "{text}"],
});

function isPlainObject(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

/**
 * A word with its {id} and {text} filled, in one pass: what is put in is taken
 * as it is, with no "$" pattern and no second replacement.
 */
export function fillWord(word, values) {
  return word.replace(/\{(id|text)\}/g, (found, key) => (Object.hasOwn(values, key) ? String(values[key]) : found));
}

/** The marks to draw with the words of `keys` (those outside the confirmation). */
export function wordMarks(read, keys) {
  if (read.whole !== null) return [read.whole];
  return keys.filter((k) => Object.hasOwn(read.outside, k)).map((k) => read.outside[k]);
}

/**
 * The words from a model, and a mark for each one that answers.confirm_words
 * does not give readably; a model without that object gives the screen's
 * English words and no mark. marks: the confirmation's; outside: the other
 * words', by key; whole: the object's own mark, or null.
 * @returns {{words: object, marks: string[], outside: object, whole: string|null}}
 */
export function readConfirmWords(model) {
  const a = isPlainObject(model) ? model.answers : undefined;
  const sent = isPlainObject(a) && Object.hasOwn(a, "confirm_words") ? a.confirm_words : undefined;
  const words = {};
  const marks = [];
  const outside = {};
  const whole = sent !== undefined && !isPlainObject(sent) ? "not readable: answers.confirm_words" : null;
  if (whole !== null) marks.push(whole);
  for (const [key, [english, needs]] of Object.entries({ ...CONFIRM, ...OUTSIDE })) {
    words[key] = english;
    if (!isPlainObject(sent)) continue;
    let mark = null;
    if (!Object.hasOwn(sent, key)) mark = `not in the model: answers.confirm_words.${key}`;
    else if (typeof sent[key] !== "string" || sent[key] === "" || !sent[key].includes(needs)) mark = `not readable: answers.confirm_words.${key}`;
    else words[key] = sent[key];
    if (mark === null) continue;
    if (Object.hasOwn(OUTSIDE, key)) outside[key] = mark;
    else marks.push(mark);
  }
  return { words, marks, outside, whole };
}

// The words of "Explain more" (Issue #243): makiba's answers.explain_words
// (makiba#2173, #2174), each marked where it is drawn.
const EXPLAIN = Object.freeze({
  control: ["Explain more", ""],
  confirm: ["Ask for more explanation of entry {id}", "{id}"],
  send: ["Ask for more", ""],
  running: ["Asking for more explanation of entry {id}…", "{id}"],
  ok: ["Asked for more explanation of entry {id}. It stays open until you answer.", "{id}"],
  waiting: ["Waiting for more explanation", ""],
  asked: ["You asked: {text}", "{text}"],
});

/**
 * The words of an answer's "Explain more", as readConfirmWords reads its own:
 * a model without answers.explain_words gives the screen's English words and
 * no mark; outside holds a mark for each word not given readably, by key.
 * @returns {{words: object, marks: string[], outside: object, whole: string|null}}
 */
export function readExplainWords(model) {
  const a = isPlainObject(model) ? model.answers : undefined;
  const sent = isPlainObject(a) && Object.hasOwn(a, "explain_words") ? a.explain_words : undefined;
  const words = {};
  const outside = {};
  const whole = sent !== undefined && !isPlainObject(sent) ? "not readable: answers.explain_words" : null;
  for (const [key, [english, needs]] of Object.entries(EXPLAIN)) {
    words[key] = english;
    if (!isPlainObject(sent)) continue;
    if (!Object.hasOwn(sent, key)) outside[key] = `not in the model: answers.explain_words.${key}`;
    else if (typeof sent[key] !== "string" || sent[key] === "" || !sent[key].includes(needs)) outside[key] = `not readable: answers.explain_words.${key}`;
    else words[key] = sent[key];
  }
  return { words, marks: whole === null ? [] : [whole], outside, whole };
}
