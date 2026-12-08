// The pull requests the person merges by hand on GitHub (Issue #129): one
// card per entry of model.hand_merges (makiba#1447), drawn after the answer
// cards.
//
// Plain JavaScript with no herdr-app import, so it runs under node (see
// tests/hand-merges.test.js). main.js draws what readHandMerges() returns;
// its pressControl hands a press to handMergeAction() and pr-open.js
// openPress(), so the page opened is built from the entry's repo and pr
// only: the model's `link` is never opened. A card is here only while the
// model lists its entry (makibad closes it on the merge).
//
// A field that cannot be read is a mark on the card; a card is never
// dropped. A makiba that sends no `hand_merges` draws no card.
import { prOpenAction, prPage } from "./pr-open.js";
import { readRow } from "./structure.js";

/** The screen's own words (the model sends none for these), approved with #129's and #143's designs. */
export const HAND_MERGE_WORDS = Object.freeze({
  en: Object.freeze({ ask: "Please merge by hand on GitHub", next: "Once merged, work goes on by itself." }),
  ja: Object.freeze({ ask: "GitHub で手動マージしてください", next: "マージすれば自動で次に進みます" }),
});

const ID = /^hand-merge-(open:.+#[0-9]+)(?::[1-9][0-9]*)?$/;

function isPlainObject(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

function isText(v) {
  return typeof v === "string" && v !== "";
}

/**
 * The language of a model's words, which it does not name: Japanese when
 * top.words.needs_you, made only of makiba's own words, holds kana or kanji.
 * @returns {"ja" | "en"}
 */
export function modelLanguage(model) {
  const words = isPlainObject(model) && isPlainObject(model.top) && isPlainObject(model.top.words) ? model.top.words : {};
  return isText(words.needs_you) && /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u.test(words.needs_you) ? "ja" : "en";
}

// A text field, or null with its mark; null itself is a mark unless allowed.
function text(e, k, at, marks, nullable) {
  if (!Object.hasOwn(e, k)) marks.push(`not in the model: ${at}.${k}`);
  else if (isText(e[k])) return e[k];
  else if (!(nullable && e[k] === null)) marks.push(`not readable: ${at}.${k}`);
  return null;
}

// makiba's sentence of what follows (makiba#1552), or null: a makiba that
// sends none, or null, is no mark.
function said(e, k, at, marks) {
  return Object.hasOwn(e, k) ? text(e, k, at, marks, true) : null;
}

function readCard(e, i, words) {
  const at = `hand_merges[${i}]`;
  const card = { title: words.ask, tag: null, age: null, state: null, reason: null, next: words.next, ifNo: null, open: null, marks: [] };
  if (!isPlainObject(e)) return { ...card, marks: [`not readable: ${at}`] };
  const marks = [];
  const title = text(e, "title", at, marks, true);
  const reason = text(e, "reason", at, marks, false);
  const ifYes = said(e, "if_yes_words", at, marks);
  const ifNo = said(e, "if_no_words", at, marks);
  const r = readRow(e, at);
  if (r === null) marks.push(`not in the model: ${at}.row`);
  else if (!r.ok) marks.push(r.mark);
  const row = r !== null && r.ok ? r : null;
  const page = prPage(e);
  const named = [...(page.ok ? [`${e.repo}#${e.pr}`] : []), ...(title !== null ? [title] : [])].join(" ");
  return {
    ...card,
    title: named === "" ? words.ask : `${words.ask}: ${named}`,
    state: row === null ? null : row.state,
    tag: row === null ? null : row.stateWords,
    age: row === null ? null : row.age,
    reason,
    next: ifYes ?? words.next,
    ifNo,
    open: page.ok ? `hand-merge-${page.id.slice("pr-".length)}` : null,
    marks: [...marks, ...(page.ok ? [] : page.why)],
  };
}

/**
 * The hand-merge cards of a model, in the model's order: the first line
 * (`title`), the row's state, tag words and age, the reason, the line that
 * says what follows, the Open control's id (or null) and the marks.
 * @returns {{ok: true, cards: object[]} | {ok: false, error: string}}
 */
export function readHandMerges(model) {
  if (!isPlainObject(model) || !Object.hasOwn(model, "hand_merges")) return { ok: true, cards: [] };
  if (!Array.isArray(model.hand_merges)) return { ok: false, error: "not readable: hand_merges" };
  const words = HAND_MERGE_WORDS[modelLanguage(model)];
  // Two entries of one pull request keep their controls apart by ":2", ":3", …
  const seen = new Map();
  const cards = model.hand_merges.map((e, i) => {
    const c = readCard(e, i, words);
    if (c.open === null) return c;
    const n = (seen.get(c.open) ?? 0) + 1;
    seen.set(c.open, n);
    return n === 1 ? c : { ...c, open: `${c.open}:${n}` };
  });
  return { ok: true, cards };
}

/** The press of a control id `hand-merge-open:<repo>#<pr>`: {repo, pr}, or null for any other id. */
export function handMergeAction(id) {
  const m = typeof id === "string" ? ID.exec(id) : null;
  return m === null ? null : prOpenAction(`pr-${m[1]}`);
}
