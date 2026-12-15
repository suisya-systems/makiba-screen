// Whether an answer entry waits for more explanation (Issue #243): the read
// surface of makiba#2174, answers.entries[].explain, is null for an entry
// that takes none, else {asked, explained, waiting}: the newest request, the
// newest explanation, and whether the request has had no explanation after
// it yet.
//
// Plain JavaScript with no herdr-app import, so it runs under node (see
// tests/answer-explain.test.js). acts.js (the outcome's end) and main.js (the
// card's waiting line) read it through this one function, so the two never
// disagree.

/** The mark of an `explain` that cannot be read. */
export const EXPLAIN_MARK = "not readable: answers.entries[].explain";

function isPlainObject(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

const NONE = Object.freeze({ waiting: false, note: null, mark: null });
const UNREADABLE = Object.freeze({ waiting: false, note: null, mark: EXPLAIN_MARK });

/**
 * One entry's explain state. Absent or null: not waiting, no mark (a model
 * from a makiba without it, or an entry that takes none). Anything else that
 * is not {waiting: boolean, asked: null | {note: null | string}}: not
 * waiting, with the mark.
 * @returns {{waiting: boolean, note: string|null, mark: string|null}}
 */
export function readExplainState(entry) {
  if (!isPlainObject(entry) || !Object.hasOwn(entry, "explain") || entry.explain === null) return NONE;
  const x = entry.explain;
  if (!isPlainObject(x) || typeof x.waiting !== "boolean") return UNREADABLE;
  const asked = Object.hasOwn(x, "asked") ? x.asked : null;
  if (asked !== null && !isPlainObject(asked)) return UNREADABLE;
  const note = asked !== null && Object.hasOwn(asked, "note") ? asked.note : null;
  if (note !== null && typeof note !== "string") return UNREADABLE;
  return { waiting: x.waiting, note: typeof note === "string" && note.trim() !== "" ? note : null, mark: null };
}

/** readExplainState of the model's answer entry with that id; not waiting when none is listed. */
export function readExplainWaiting(model, id) {
  const a = isPlainObject(model) ? model.answers : undefined;
  const entries = isPlainObject(a) && Array.isArray(a.entries) ? a.entries : [];
  const e = entries.find((x) => isPlainObject(x) && x.id === id);
  return e === undefined ? NONE : readExplainState(e);
}
