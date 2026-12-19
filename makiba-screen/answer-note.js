// The optional note of an answer (Issue #100): what the person typed in the
// confirmation's one-line field, and the one addition it makes to the
// arguments of `makiba answer <id> yes|no` (acts.js): exactly `--note` and
// the text, as one argument, never through a shell and never split.
//
// Plain JavaScript with no herdr-app import, so it runs under node (see
// tests/answer-note.test.js).
import { isAnswerVector } from "./acts.js";
import { planVerb } from "./answer.js";
import { readConfirmWords } from "./answer-words.js";

// The screen's English, drawn when the model sends no words (answer-words.js).
const ENGLISH = readConfirmWords(null).words;

/** The English words of the line under the field, approved with #100's design: before the note, and the refusal. */
export const NOTE_WORDS = Object.freeze({
  sent: ENGLISH.note_sent.replace("{text}", ""),
  refused: ENGLISH.note_refused,
});

// Line breaks and every other control character.
const CONTROL = /[\p{Cc}\p{Zl}\p{Zp}]/u;

/** Whether text is a note the screen sends: not blank, one line, not read as an option by makiba. */
export function isNoteText(text) {
  return typeof text === "string" && text.trim() !== "" && !text.startsWith("-") && !CONTROL.test(text);
}

/**
 * What the field's text means: no note (empty or only spaces), the note sent
 * (the text without the spaces around it), or a text that is not sent.
 * @returns {{kind: "none"} | {kind: "note", text: string} | {kind: "refused"}}
 */
export function readNote(raw) {
  // Only spaces are taken off the ends: a line break is refused, not dropped.
  const text = typeof raw === "string" ? raw.replace(/^\p{Zs}+|\p{Zs}+$/gu, "") : "";
  if (text === "") return { kind: "none" };
  return isNoteText(text) ? { kind: "note", text } : { kind: "refused" };
}

/** The line under the field: what Send sends with the answer, or why it does not; null with no note. */
export function noteLine(note, words = ENGLISH) {
  // The person's text is placed as it is: no "$" pattern of replace().
  if (note.kind === "note") return { text: words.note_sent.split("{text}").join(note.text), refused: false };
  return note.kind === "refused" ? { text: words.note_refused, refused: true } : null;
}

/** #95's vector, with the note as its one addition; a run with no note is #95's, unchanged. */
export function notedVector(args, text) {
  return text === undefined ? [...args] : [...args, "--note", text];
}

/** Whether args is #95's vector, or it and exactly `--note` and one note text. */
export function isNotedVector(args) {
  if (isAnswerVector(args)) return true;
  return Array.isArray(args) && args.length === 5 && isAnswerVector(args.slice(0, 3)) && args[3] === "--note" && isNoteText(args[4]);
}

// The controls that run an answer (Issue #259): the Send button of the
// confirmation, clicked, or Enter or Space pressed on it. Never a default.
const ANSWER_CONTROL = /^(button|key:(enter|space)):act-yes$/;

/** Whether control names one press that can run an answer. */
export function isAnswerControl(control) {
  return typeof control === "string" && ANSWER_CONTROL.test(control);
}

/** The name of the key a press came by: `space` for both of its spellings. */
export function keyControlName(key) {
  return key === " " ? "space" : key;
}

/** The line's `--via screen --control <C>` after #95's vector (and its note), or null when C is not a press that runs an answer. */
export function viaVector(args, control) {
  return isAnswerControl(control) ? [...args, "--via", "screen", "--control", control] : null;
}

/** Whether args is a noted vector (#100) followed by exactly `--via screen --control <C>`. */
export function isViaVector(args) {
  const n = Array.isArray(args) ? args.length : 0;
  return n >= 7 && args[n - 4] === "--via" && args[n - 3] === "screen" && args[n - 2] === "--control" && isAnswerControl(args[n - 1]) && isNotedVector(args.slice(0, n - 4));
}

/** acts.js planAnswer, for an answer with or without a note, always with its via and control (#259). */
export function planNotedAnswer(settings, args) {
  if (!isViaVector(args)) return { ok: false, error: "not an answer the screen runs" };
  return planVerb(settings, [...args]);
}

// The note kept when sending its answer failed (the owner's change of #100's
// design): {id, answer, text} or null, screen memory only. It comes back
// into the field only for the same answer of the same entry; a settings
// change drops it.

/** The kept note after a run ended: of a failure, the note it carried; a run of its entry otherwise drops it. */
export function keptAfter(kept, { id, answer, note, ok }) {
  if (ok !== true && typeof note === "string") return { id, answer, text: note };
  return kept !== null && kept.id === id ? null : kept;
}

/** The text a confirmation opens with: the kept note of that entry and answer, or none. */
export function keptFor(kept, id, answer) {
  return kept !== null && kept.id === id && kept.answer === answer ? kept.text : "";
}

/** The kept note after a read: dropped once its entry is not listed (acts.js readAnswerList; null, unreadable, keeps it). */
export function keptSeen(kept, acts) {
  if (kept === null || !Array.isArray(acts)) return kept;
  return acts.some((x) => x.id === kept.id) ? kept : null;
}
