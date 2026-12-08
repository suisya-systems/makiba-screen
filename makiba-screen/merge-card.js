// The plain words of a merge entry's card (Issue #123): model.merges[].card
// (makiba#1469), read here for merges.js (what the card draws) and
// merge-approve.js (what the confirmation shows and is bound to).
//
// Plain JavaScript with no herdr-app import, so it runs under node (see
// tests/merge-card.test.js). Every word is makiba's, in the model's language.
// An entry without `card` (an older makiba), or whose id cannot name a fold,
// is drawn as before #123; so is one with a field that cannot be read, with
// a mark for each such field.

const ENTRY_ID = /^[1-9][0-9]{0,9}$/;

function isPlainObject(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

function isText(v) {
  return typeof v === "string" && v !== "";
}

/**
 * The card words of entry i of model.merges.
 * @param {unknown[]} merges the whole list (an id named twice has no fold)
 * @returns {{card: null | Readonly<{title: string|null, ask: string, gate: string,
 *   warnings: string|null, reason: string, ifYes?: string, ifNo?: string}>, marks: string[]}}
 */
export function readMergeCard(merges, i) {
  const e = merges[i];
  const marks = [];
  if (!isPlainObject(e) || !Object.hasOwn(e, "card")) return { card: null, marks };
  const at = `merges[${i}].card`;
  const c = e.card;
  if (!isPlainObject(c)) return { card: null, marks: [`not readable: ${at}`] };
  const some = Array.isArray(e.warnings) ? e.warnings.length > 0 : null;
  const field = (k, readable) => {
    if (!Object.hasOwn(c, k)) marks.push(`not in the model: ${at}.${k}`);
    else if (!readable(c[k])) marks.push(`not readable: ${at}.${k}`);
    return c[k];
  };
  const title = field("title", (v) => v === null || isText(v));
  const ask = field("ask_words", (v) => v === null || isText(v));
  const gate = field("gate_words", isText);
  // Null exactly when the entry has no warning: a count never hides a list.
  const warnings = field("warnings_words", (v) => (some === null ? v === null || isText(v) : some ? isText(v) : v === null));
  const reason = field("reason_words", isText);
  // Issue #168 (makiba#1552): what approving and refusing do, read in the
  // confirmation only. Not sent or null: nothing is said, and no mark.
  const follows = {};
  for (const [name, k] of [["ifYes", "if_yes_words"], ["ifNo", "if_no_words"]]) {
    if (!Object.hasOwn(c, k) || c[k] === null) continue;
    if (isText(c[k])) follows[name] = c[k];
    else marks.push(`not readable: ${at}.${k}`);
  }
  const usable =
    marks.length === 0 &&
    ask !== null &&
    some !== null &&
    Number.isInteger(e.id) &&
    ENTRY_ID.test(String(e.id)) &&
    merges.filter((x) => isPlainObject(x) && x.id === e.id).length === 1;
  return { card: usable ? Object.freeze({ title, ask, gate, warnings, reason, ...follows }) : null, marks };
}

/**
 * The warnings of an entry in the person's language (Issue #177, makiba#1603):
 * `warning_lines`, one for each of `warnings`. `lines` is null where they are
 * not used: not sent or null (no mark), or not one text per warning (a mark),
 * so that a short list never hides a warning.
 * @returns {{lines: readonly string[]|null, mark: boolean}}
 */
export function readWarningLines(e) {
  if (!isPlainObject(e) || !Object.hasOwn(e, "warning_lines") || e.warning_lines === null) return { lines: null, mark: false };
  const v = e.warning_lines;
  // Unreadable `warnings` has its own mark, and nothing to count against.
  if (!Array.isArray(e.warnings) || !e.warnings.every(isText)) return { lines: null, mark: false };
  const ok = Array.isArray(v) && v.length === e.warnings.length && v.every(isText);
  return ok ? { lines: Object.freeze([...v]), mark: false } : { lines: null, mark: true };
}

/** Whether two offers' cards (undefined: none) say the same. */
export function sameMergeCard(a, b) {
  if (a === undefined || b === undefined) return a === b;
  return ["title", "ask", "gate", "warnings", "reason", "ifYes", "ifNo"].every((k) => a[k] === b[k]);
}

/** The card's first line: what is asked, with the pull request's title. */
export function mergeAskLine(card) {
  return card.title === null ? card.ask : `${card.ask} ${card.title}`;
}

const FOLD = /^merge-fold:[1-9][0-9]{0,9}:(warnings|reason)$/;

/** The control ids of an entry's two folds; no range's group can have one (range-card.js foldId). */
export function mergeFolds(id) {
  return { warnings: `merge-fold:${id}:warnings`, reason: `merge-fold:${id}:reason` };
}

/** A pressed control's fold, or null when the id is not a merge card's fold. */
export function mergeFoldAction(id) {
  return typeof id === "string" && FOLD.test(id) ? { id } : null;
}
