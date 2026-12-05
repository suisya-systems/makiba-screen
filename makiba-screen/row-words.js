// Today's words a row drawn from the model does not say (Issue #89,
// follow-up of #65). A row (structure.js readRow) draws a title, a detail
// and a state tag in place of today's line of its entry; the words of that
// line the row does not carry (a failure's words and who words, a ready
// row's also words, ...) stay in one line under the row, read here from the
// entry's own fields so that a row from any makiba loses nothing.
//
// Plain JavaScript with no herdr-app import, so it runs under node (see
// tests/row-words.test.js).

// A text in the form of a reader's mark ("not in the model: …",
// "unreadable: …", "not readable: …"): never a kept word. Only the start
// is matched, so model words that merely contain such a phrase ("Also
// fixes unreadable output") are kept.
const MARK = /^(not in the model|unreadable|not readable):/;

function isObject(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

function isText(v) {
  return typeof v === "string" && v !== "";
}

// An own field of a record, or undefined.
function field(e, k) {
  return isObject(e) && Object.prototype.hasOwnProperty.call(e, k) ? e[k] : undefined;
}

function fields(e, ...keys) {
  return isObject(e) ? keys.map((k) => field(e, k)) : [];
}

/**
 * Each part's pieces of today's line, in today's order, from the entry the
 * row was read from. A piece may be any value; unsaid() keeps only text.
 */
export const ROW_PIECES = Object.freeze({
  // failures.js: ref · title, then words · who_words.
  failures: (e) => {
    const who = field(e, "who_words");
    return isObject(e) ? [...fields(e, "ref", "title", "words"), ...(Array.isArray(who) ? who : [])] : [];
  },
  // ready.js: ref · title · size_words · also_words.
  ready: (e) => fields(e, "ref", "title", "size_words", "also_words"),
  // prs.js: ref · title, then words (· merged_by on a merged one).
  pull_requests: (e) => (isObject(e) ? [...fields(e, "ref", "title", "words"), ...(field(e, "state") === "merged" ? [field(e, "merged_by")] : [])] : []),
  // oneoff.js: ref · title · task_id, then words.
  one_off: (e) => fields(e, "ref", "title", "task_id", "words"),
  // cards.js: the answer card's heading.
  answers: (e) => fields(e, "heading"),
  // cards.js: the selected range's heading · status_words · budget_words
  // (its total_words stay with main.js rowTotals).
  range: (e) => fields(e, "heading", "status_words", "budget_words"),
  // others.js: another range's heading · project · status_words · budget_words.
  other_range: (e) => fields(e, "heading", "project", "status_words", "budget_words"),
  // cards.js: a range's Issue, ref · title · words.
  range_item: (e) => fields(e, "ref", "title", "words"),
  // frame.js: the secretary's line, its label, state, where and with_secretary words.
  secretary: (conv) => fields(field(conv, "words"), "secretary", "state", "where", "with_secretary"),
});

/**
 * The pieces a row does not already say, joined with " · ", or null when
 * none is left. A piece is said by the row when it is its title, one
 * " · " piece of its detail, its state words ignoring case, or one " · "
 * piece of a line already drawn under the row (`drawn`: main.js keeps a
 * line of today's text that holds a reader's mark whole, its diagnostics());
 * a piece that is not text, or is in the form of a reader's mark, is never kept.
 * @param {{title: string, detail: string|null, stateWords: string|null}} row
 * @param {unknown[]} pieces
 * @param {string[]} [drawn]
 * @returns {string|null}
 */
export function unsaid(row, pieces, drawn = []) {
  if (!isObject(row) || !Array.isArray(pieces)) return null;
  const detail = isText(row.detail) ? row.detail.split(" · ") : [];
  const already = Array.isArray(drawn) ? drawn.filter(isText).flatMap((l) => l.split(" · ")) : [];
  const tag = isText(row.stateWords) ? row.stateWords.toLowerCase() : null;
  const kept = pieces.filter(
    (p) =>
      isText(p) && !MARK.test(p) && p !== row.title && !detail.includes(p) && !already.includes(p) && !(tag !== null && p.toLowerCase() === tag),
  );
  return kept.length > 0 ? kept.join(" · ") : null;
}
