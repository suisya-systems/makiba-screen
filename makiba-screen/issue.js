// The Issue a card is about (Issue #117): `issue` {repo, number, title} on an
// entry of model.answers.entries or model.merges (makiba#1437), read here for
// cards.js and merges.js.
//
// Plain JavaScript with no herdr-app import, so it runs under node (see
// tests/card-issue.test.js). A field that cannot be read, or is not sent, is
// a mark, and then no part of the Issue is drawn. An entry with no `issue`
// draws nothing. Where makiba put a title in the person's words, it sends
// the English one as `original` (makiba#1532) on the entry, its `issue` or
// its `card`: then no title is written beside OWNER/NAME#N.
const REPO = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const isText = (v) => typeof v === "string" && v !== "";
const hasOriginal = (v) => isObject(v) && Object.hasOwn(v, "original") && v.original !== null;

/**
 * @returns {null | {ref: string|null, title: string|null, marks: string[]}}
 *   null when the entry has no `issue`; ref null exactly when there are marks.
 */
export function readIssue(entry, at) {
  if (!isObject(entry) || !Object.hasOwn(entry, "issue")) return null;
  const i = entry.issue;
  const bad = (marks) => ({ ref: null, title: null, marks });
  if (!isObject(i)) return bad([`not readable: ${at}.issue`]);
  const fields = { repo: (v) => v === null || (typeof v === "string" && REPO.test(v)), number: (v) => Number.isSafeInteger(v) && v > 0, title: (v) => v === null || isText(v) };
  const marks = [];
  for (const [k, ok] of Object.entries(fields)) {
    if (!Object.hasOwn(i, k)) marks.push(`not in the model: ${at}.issue.${k}`);
    else if (!ok(i[k])) marks.push(`not readable: ${at}.issue.${k}`);
  }
  if (marks.length > 0) return bad(marks);
  const title = [entry, i, entry.card].some(hasOriginal) ? null : i.title;
  return { ref: `${i.repo ?? ""}#${i.number}`, title, marks };
}

/**
 * The card's line for a readable Issue; `said`: the titles the card's bold
 * line already says, which are not written a second time.
 */
export function issueLine(issue, said) {
  const title = issue.title !== null && !said.includes(issue.title) ? [issue.title] : [];
  return [`Issue ${issue.ref}`, ...title].join(" · ");
}
