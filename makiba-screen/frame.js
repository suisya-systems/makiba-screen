// Reading the organization band and the secretary's line of
// `makiba screen model` at interface 2 and 3 (Issues #2, #261).
//
// Plain JavaScript with no herdr-app import, so it runs under node (see
// tests/frame.test.js). The view (main.js) draws what frameView() returns.
//
// Every text comes already worded from the model, in the person's language;
// it is drawn as given. Only "and N more", the unattended count and the age
// are this screen's own words. A part the screen cannot read is an error,
// never read as "no fault" or as an ordinary secretary. The band rows'
// controls (lines to type) are not drawn.
import { summarize } from "./answer.js";
import { readConversation } from "./conversation.js";
import { readTop } from "./top.js";

/** The secretary's line states makiba writes (model.conv.state). */
export const SECRETARY_STATES = Object.freeze(["ordinary", "waiting_input", "no_secretary"]);

/** The parts this module draws; the others stay placeholders. */
export const DRAWN_PARTS = Object.freeze(["band", "conv"]);

function isPlainObject(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

function isCount(v) {
  return Number.isInteger(v) && v >= 0;
}

function isTextOrNull(v) {
  return v === null || typeof v === "string";
}

/** A short age: 42 s, 30 min, 5 h, 3 d. */
export function ageText(seconds) {
  if (!isCount(seconds)) return null;
  if (seconds < 60) return `${seconds} s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)} min`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} h`;
  return `${Math.floor(seconds / 86400)} d`;
}

function readRow(r, i) {
  if (!isPlainObject(r)) return { ok: false, error: `band row ${i + 1} is not an object` };
  if (typeof r.words !== "string") return { ok: false, error: `band row ${i + 1} has no words` };
  if (!Array.isArray(r.who_words) || !r.who_words.every((w) => typeof w === "string")) {
    return { ok: false, error: `band row ${i + 1} has no who_words` };
  }
  if (typeof r.unattended !== "boolean") return { ok: false, error: `band row ${i + 1} has no unattended flag` };
  if (r.age_s !== null && r.age_s !== undefined && !isCount(r.age_s)) {
    return { ok: false, error: `band row ${i + 1} has an age that is not a count of seconds` };
  }
  const ageS = isCount(r.age_s) ? r.age_s : null;
  const age = ageText(ageS);
  const text = [r.words, ...r.who_words, ...(age === null ? [] : [age])].join(" · ");
  return {
    ok: true,
    row: {
      kind: typeof r.kind === "string" ? r.kind : "",
      words: r.words,
      whoWords: [...r.who_words],
      unattended: r.unattended,
      ageS,
      text,
    },
  };
}

/**
 * The organization's own band (model.band).
 * @returns {{ok: true, hidden: true}
 *   | {ok: true, hidden: false, heading: string, rows: object[], more: number, moreUnattended: number, moreWords: string|null}
 *   | {ok: false, error: string}}
 */
export function readBand(model) {
  const b = isPlainObject(model) ? model.band : undefined;
  if (!isPlainObject(b)) return { ok: false, error: "the band is absent from the answer" };
  if (
    !Array.isArray(b.rows) ||
    !Array.isArray(b.shown) ||
    !isCount(b.more) ||
    !isCount(b.more_unattended) ||
    typeof b.heading_words !== "string"
  ) {
    return { ok: false, error: "the band does not have rows, shown, more, more_unattended and heading_words" };
  }
  // The counts must agree before anything is hidden or cut: shown is the head
  // of rows and more counts the rest (makiba screen.rs), so a band that
  // contradicts itself is unreadable, never "no fault".
  if (
    b.shown.length > b.rows.length ||
    b.more !== b.rows.length - b.shown.length ||
    b.more_unattended > b.more
  ) {
    return { ok: false, error: "the band's rows, shown and more do not agree" };
  }
  if (b.rows.length === 0) return { ok: true, hidden: true };
  if (b.shown.length === 0) return { ok: false, error: "the band has faults but shows none" };
  const rows = [];
  for (let i = 0; i < b.shown.length; i++) {
    const got = readRow(b.shown[i], i);
    if (!got.ok) return got;
    rows.push(got.row);
  }
  return {
    ok: true,
    hidden: false,
    heading: b.heading_words,
    rows,
    more: b.more,
    moreUnattended: b.more_unattended,
    moreWords: moreWords(b.more, b.more_unattended),
  };
}

/**
 * The fold line under a cut list ("and N more", with how many of them are
 * unattended), or null when nothing is cut. Shared by the band and the
 * failures band (failures.js).
 * @returns {string|null}
 */
export function moreWords(more, moreUnattended) {
  if (!isCount(more) || more === 0) return null;
  return `and ${more} more${isCount(moreUnattended) && moreUnattended > 0 ? `, ${moreUnattended} unattended` : ""}`;
}

/**
 * The secretary's line (model.conv).
 * @returns {{ok: true, state: string, attention: boolean, label: string, stateWords: string,
 *   where: string|null, withSecretary: string|null, ageS: number|null, text: string}
 *   | {ok: false, error: string}}
 */
export function readSecretaryLine(model) {
  const c = isPlainObject(model) ? model.conv : undefined;
  if (!isPlainObject(c)) return { ok: false, error: "the secretary's line is absent from the answer" };
  if (!SECRETARY_STATES.includes(c.state)) {
    return { ok: false, error: `unknown secretary state ${JSON.stringify(c.state ?? null)}` };
  }
  const w = c.words;
  if (
    !isPlainObject(w) ||
    typeof w.secretary !== "string" ||
    typeof w.state !== "string" ||
    !isTextOrNull(w.where ?? null) ||
    !isTextOrNull(w.with_secretary ?? null)
  ) {
    return { ok: false, error: "the secretary's line has no words" };
  }
  const where = w.where ?? null;
  const withSecretary = w.with_secretary ?? null;
  const text = [`${w.secretary}: ${w.state}`, where, withSecretary].filter((p) => p !== null).join(" · ");
  return {
    ok: true,
    state: c.state,
    attention: c.state !== "ordinary",
    label: w.secretary,
    stateWords: w.state,
    where,
    withSecretary,
    ageS: isCount(c.age_s) ? c.age_s : null,
    text,
  };
}

/**
 * What the frame draws from a readAnswer() result: an error with nothing of
 * the model, or the band, the secretary's line, the conversation (the
 * secretary's terminal for the panel, conversation.js), the top line (top.js) and
 * the parts (band and conv drawn, the others placeholders).
 */
export function frameView(answer) {
  if (!answer || answer.ok !== true) {
    const message = answer && typeof answer.message === "string" ? answer.message : "no answer";
    return { error: message };
  }
  const model = answer.model;
  const sum = summarize(model);
  return {
    band: readBand(model),
    secretary: readSecretaryLine(model),
    conversation: readConversation(model),
    top: readTop(model),
    parts: sum.parts.map((p) => ({ ...p, drawn: DRAWN_PARTS.includes(p.name) })),
  };
}
