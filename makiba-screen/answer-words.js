// The words of an answer's confirmation (Issue #182).
//
// Plain JavaScript with no herdr-app import, so it runs under node (see
// tests/answer-confirm-words.test.js). They are makiba's, in the model's
// language: model.answers.confirm_words. A model without that object, from a
// makiba that does not send it, is drawn in the screen's English words.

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

function isPlainObject(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

/**
 * The confirmation's words from a model, and a mark for each one that
 * answers.confirm_words does not give readably; a model without that object
 * gives the screen's English words and no mark.
 * @returns {{words: object, marks: string[]}}
 */
export function readConfirmWords(model) {
  const a = isPlainObject(model) ? model.answers : undefined;
  const sent = isPlainObject(a) && Object.hasOwn(a, "confirm_words") ? a.confirm_words : undefined;
  const words = {};
  const marks = [];
  if (sent !== undefined && !isPlainObject(sent)) marks.push("not readable: answers.confirm_words");
  for (const [key, [english, needs]] of Object.entries(CONFIRM)) {
    words[key] = english;
    if (!isPlainObject(sent)) continue;
    if (!Object.hasOwn(sent, key)) marks.push(`not in the model: answers.confirm_words.${key}`);
    else if (typeof sent[key] !== "string" || sent[key] === "" || !sent[key].includes(needs)) marks.push(`not readable: answers.confirm_words.${key}`);
    else words[key] = sent[key];
  }
  return { words, marks };
}
