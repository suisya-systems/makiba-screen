// The top line (Issue #26): the organization's name, "Needs you N",
// "Failed N" with "unattended N", and whether makibad is alive with the age
// of the read, drawn from the model's words (model.top.words), never from
// hard-coded English and never as raw `key: value` lines.
//
// Plain JavaScript with no herdr-app import, so it runs under node (see
// tests/top-line.test.js). main.js draws what readTop() returns, one
// element per segment, in the colour toneColor() names.
//
// Round 5 of makiba's docs/design/screen.md: the top line shows only the
// totals, so needs_you_in and failed_in are not read; heartbeat_age_s is
// already inside words.running.

/** The message drawn when the answer has no top. */
export const TOP_ABSENT = "top is absent from the answer";

function isPlainObject(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

function isText(v) {
  return typeof v === "string" && v !== "";
}

function above0(v) {
  return typeof v === "number" && v > 0;
}

function mark(key, path) {
  return { key, text: `not in the model: ${path}`, tone: "blocked", mark: true };
}

function word(words, key, tone) {
  const w = words ? words[key] : undefined;
  return isText(w) ? { key, text: w, tone, mark: false } : mark(key, `top.words.${key}`);
}

/**
 * The top line of model.top, in the order of section 2: organization,
 * needs you, failed (with unattended after it when there is any), running.
 * A word the model does not send (or that is not text) is a visible mark
 * naming it, in its place; the rest of the line is still drawn.
 * @returns {{ok: true, segments: {key: string, text: string, tone: string, mark: boolean}[]}
 *   | {ok: false, error: string}}
 */
export function readTop(model) {
  const top = isPlainObject(model) ? model.top : undefined;
  if (!isPlainObject(top)) return { ok: false, error: TOP_ABSENT };
  const words = isPlainObject(top.words) ? top.words : null;
  const segments = [];
  segments.push(
    isText(top.organization)
      ? { key: "organization", text: top.organization, tone: "plain", mark: false }
      : mark("organization", "top.organization"),
  );
  segments.push(word(words, "needs_you", above0(top.needs_you) ? "waiting" : "muted"));
  const failedTone = above0(top.failed) ? "blocked" : "muted";
  segments.push(word(words, "failed", failedTone));
  // Section 2.1: "unattended N" is shown only when N is above 0; the model
  // sends words.unattended only then.
  const hasUnattended = words !== null && Object.prototype.hasOwnProperty.call(words, "unattended");
  if (hasUnattended || above0(top.unattended)) segments.push(word(words, "unattended", failedTone));
  segments.push(word(words, "running", top.running === false ? "blocked" : "muted"));
  return { ok: true, segments };
}

const TONE_COLORS = Object.freeze({
  plain: "foreground",
  // herdr-app's theme() has no colour named "waiting"; accent stands for it.
  waiting: "accent",
  blocked: "blocked",
  muted: "muted",
});

/**
 * The index of the body among the root's children, as main.js render()
 * draws them: the panel's line when the panel is open, the header, the top
 * line when it is drawn (phase "ok"), the settings, then the body.
 */
export function rootBodyIndex(panelOpen, topShown) {
  return (panelOpen ? 1 : 0) + 1 + (topShown ? 1 : 0) + 1;
}

/** The herdr theme colour name of a segment's tone. */
export function toneColor(tone) {
  return Object.prototype.hasOwnProperty.call(TONE_COLORS, tone) ? TONE_COLORS[tone] : "muted";
}
