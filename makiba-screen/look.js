// The screen's state looks (Issue #65): one colour, from herdr-app's
// theme() names, and one mark per state, the same in every part. Each
// part decides a row's state key from the model's own values with one of
// the functions below; the view draws the mark before the row's words in
// the state's colour. The words keep the colours they had.
//
// Plain JavaScript with no herdr-app import, so it runs under node.

/** Each state's theme() colour name and mark. */
export const STATE_LOOKS = Object.freeze({
  in_progress: Object.freeze({ color: "working", mark: "●" }),
  needs_you: Object.freeze({ color: "accent", mark: "◆" }),
  failed: Object.freeze({ color: "blocked", mark: "✕" }),
  unattended: Object.freeze({ color: "blocked", mark: "▲" }),
  ended: Object.freeze({ color: "muted", mark: "○" }),
  merged: Object.freeze({ color: "done", mark: "■" }),
  checks_passed: Object.freeze({ color: "done", mark: "✓" }),
  checks_failed: Object.freeze({ color: "blocked", mark: "✕" }),
  proposed: Object.freeze({ color: "idle", mark: "◇" }),
  paused: Object.freeze({ color: "idle", mark: "‖" }),
  in_review: Object.freeze({ color: "working", mark: "○" }),
  not_started: Object.freeze({ color: "muted", mark: "○" }),
});

function has(o, k) {
  return o !== null && typeof o === "object" && Object.prototype.hasOwnProperty.call(o, k);
}

function pick(table, key) {
  return typeof key === "string" && has(table, key) ? table[key] : null;
}

/** The look of a state key, or null for a key that is not a state. */
export function lookOf(key) {
  return pick(STATE_LOOKS, key);
}

/** The theme colour of a state key (the foreground when the theme lacks it). */
/** A state's colour in a theme (the screen's own, through screenTheme). */
export function stateColor(key, t) {
  const look = lookOf(key);
  return look === null ? null : t[look.color] ?? null;
}

export function markColor(key, t) {
  const look = lookOf(key);
  if (look === null) return t.foreground;
  return typeof t[look.color] === "string" ? t[look.color] : t.foreground;
}

/** A top-line segment (top.js): needs you, failed and unattended when above 0. */
export function topLook(key, tone) {
  if (key === "needs_you" && tone === "waiting") return "needs_you";
  if (key === "failed" && tone === "blocked") return "failed";
  if (key === "unattended" && tone === "blocked") return "unattended";
  return null;
}

const SECRETARY = Object.freeze({ waiting_input: "needs_you", no_secretary: "failed" });
/** The secretary's line (model.conv.state). */
export function secretaryLook(state) {
  return pick(SECRETARY, state);
}

const RANGE = Object.freeze({ active: "in_progress", ended: "ended", proposed: "proposed", paused: "paused", ended_open: "in_progress" });
/** A range (ranges[].status; ended_open: ended with tasks still open, cards.js, Issue #150). */
export function rangeLook(status) {
  return pick(RANGE, status);
}

const PLACE = Object.freeze({ waiting_person: "needs_you", in_work: "in_progress", review: "in_progress", landed: "merged" });
/** An Issue of a range (ranges[].items[].place). */
export function rangeItemLook(place) {
  return pick(PLACE, place);
}

/** A pull request (pull_requests[]: state, ci). */
export function prLook(state, ci) {
  if (state === "merged") return "merged";
  if (state === "closed") return "ended";
  if (state !== "open") return null;
  if (ci === "failed") return "checks_failed";
  if (ci === "passed") return "checks_passed";
  if (ci === "running") return "in_progress";
  return null;
}

const ONE_OFF = Object.freeze({ blocked: "failed", waiting: "needs_you" });
/** A one-off row by its tone (oneoff.js: blocked or waiting). */
export function oneOffLook(tone) {
  return pick(ONE_OFF, tone);
}

const VIEW_MARK = Object.freeze({ failed: "failed", needs_you: "needs_you" });
/** A view's mark tone (views.js: failed or needs_you). */
export function viewMarkLook(tone) {
  return pick(VIEW_MARK, tone);
}

/** A failure or a band row: unattended, else failed. */
export function failureLook(unattended) {
  return unattended === true ? "unattended" : "failed";
}

// A control's look by its id (Issue #126): solid for the act the screen
// recommends (at most one in a card), outlined in ink for a card's other
// acts, plain (null) for what only changes what the screen shows. What a
// control sends and its keys do not depend on its look.
const SOLID = /^(merge-approve:|range-approve:|setup-approve:|hand-merge-open:|(act-yes|merge-send|range-send|range-end-send|setup-send|restart-yes|update-send|resume-send|talk-send|setting-send)$)/;
const OUTLINED = /^((start|ask|fail|discuss|change|answer-yes|answer-no|answer-explain|resume-open|pr-open|mark-seen|setting-change|range-end):|task:[0-9]+:x?[0-9]+:pr-open:|((act|merge|range|range-end|setup|restart|update|resume|talk|setting)-cancel|(act|restart|merge)-dismiss|restart|update-open)$)/;
export function controlLook(id) {
  if (typeof id !== "string") return null;
  if (SOLID.test(id)) return "solid";
  return OUTLINED.test(id) ? "outlined" : null;
}

/**
 * A button's colours for a look (controlLook) in a theme (screenTheme):
 * padding, border width and colour, ground, text colour, and its hover
 * ("bg": the theme's hover ground; "opacity": dimmed). A solid or outlined
 * look in a theme without solid colours is drawn plain.
 */
export function buttonPaint(t, look, selected = false, cursor = false) {
  const inked = typeof t.solid === "string" && typeof t.solid_foreground === "string";
  const ground = t.background ?? t.surface;
  if (look === "solid" && inked) {
    return { px: 8, border: cursor ? 2 : 1, borderColor: cursor ? t.accent_ground : t.solid, bg: t.solid, text: t.solid_foreground, hover: "opacity" };
  }
  if (look === "outlined" && inked) {
    return { px: 8, border: cursor ? 2 : 1, borderColor: cursor ? t.accent : t.solid, bg: selected ? t.selected ?? t.hover : ground, text: t.foreground, hover: "bg" };
  }
  return { px: 8, border: cursor ? 2 : 1, borderColor: cursor ? t.accent : t.border, bg: selected ? t.selected ?? t.hover : ground, text: t.foreground, hover: "bg" };
}

/**
 * A text field's look in a theme (screenTheme), Issue #100's host check:
 * herdr-app's Input draws no frame of its own, so an empty field showed
 * nothing. A grey border, on a ground a step off the card's; while the field
 * holds the keyboard, the border is the ink and bolder, as a button's under
 * the keys' cursor. The padding gives up what the border takes, so the box
 * keeps its size.
 */
export function fieldPaint(t, focused = false) {
  const border = focused ? 2 : 1;
  return { px: 9 - border, py: 6 - border, border, borderColor: focused ? t.foreground : t.muted, bg: t.hover };
}

/**
 * The look of one of the two buttons that move the cost window's period
 * (Issue #274): both always stand in the same place, so the padding gives up
 * what the keys' border takes, and the one that cannot go further keeps the
 * size and is faint: grey words in a pale frame. The buttons above them take
 * the padding of the live one.
 */
export function pagerPaint(t, live, cursor = false) {
  const plain = buttonPaint(t, null, false, live && cursor);
  const box = { ...plain, px: 9 - plain.border, py: 5 - plain.border };
  return live ? box : { ...box, borderColor: t.hover, text: t.muted, hover: null };
}

// The screen's ground (Issue #65, the owner's review of the
// first screenshots): one clear step darker than the cards (theme
// `background`) in both themes. herdr-app's `canvas` in paper is nearly
// the cards' white, so the ground is derived from `background` itself:
// mixed toward black by GROUND_LIGHT (12 %) in a light theme and
// GROUND_DARK (50 %) in a dark one (round 3: a clearer step) (light or dark judged from the colour's own luminance). A
// colour that is not #rrggbb or #rrggbbaa falls back to `chrome`, then
// `canvas`.
export const GROUND_LIGHT = 0.12;
export const GROUND_DARK = 0.5;

function rgb(hex) {
  const m = typeof hex === "string" ? /^#([0-9a-fA-F]{6})([0-9a-fA-F]{2})?$/.exec(hex) : null;
  if (m === null) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function toHex(c) {
  return `#${c.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0")).join("")}`;
}

/** Whether a #rrggbb colour is light (relative luminance above one half). */
export function isLight(hex) {
  const c = rgb(hex);
  if (c === null) return null;
  const [r, g, b] = c.map((v) => v / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.5;
}

/** The ground's colour for a theme's colours (see above). */
export function groundColor(t) {
  // The screen's own neutral ground (round 6), when screenTheme gave one.
  if (typeof t.ground === "string") return t.ground;
  const c = rgb(t.background);
  if (c === null) return t.chrome ?? t.canvas ?? t.surface;
  const k = isLight(t.background) ? GROUND_LIGHT : GROUND_DARK;
  return toHex(c.map((v) => v * (1 - k)));
}

// The screen's own colours (owner's notes on rev. 4, pending 451): only
// two colours carry meaning, "your turn" (a yellow-green ground with black
// text) and failed (red); in progress and merged are the ink (black in a
// light theme, near-white in a dark one); ended, proposed and paused are
// grey. They are not taken from the herdr-app theme (like groundColor),
// and each has a light and a dark value, picked by the theme's own
// background. `accent` stays the text colour of "your turn" (a darker
// yellow-green where it is drawn as text or a mark), `accent_ground` its
// filled ground; `detail` is the small monospace detail line.
export const SCREEN_LIGHT = Object.freeze({
  accent: "#4d7c0f",
  accent_ground: "#d4f36b",
  accent_foreground: "#0a0a0a",
  blocked: "#dc2626",
  working: "#171717",
  done: "#171717",
  idle: "#a3a3a3",
  muted: "#8a8a8a",
  detail: "#3a3a37",
  ground: "#dcdcda",
  background: "#ffffff",
  border: "#d0d0cd",
  hover: "#f0f0ee",
  selected: "#ebebe8",
  solid: "#171717",
  solid_foreground: "#fafafa",
});
export const SCREEN_DARK = Object.freeze({
  accent: "#bef264",
  accent_ground: "#c5f04a",
  accent_foreground: "#0a0a0a",
  blocked: "#f87171",
  working: "#f5f5f5",
  done: "#f5f5f5",
  idle: "#8a8a8a",
  muted: "#8f8f8f",
  detail: "#d6d6d6",
  ground: "#0d0d0d",
  background: "#2a2a2a",
  border: "#454545",
  hover: "#363636",
  selected: "#3d3d3d",
  solid: "#f5f5f5",
  solid_foreground: "#0a0a0a",
});

// The colours of the cost bars (Issue #274): who used it, no state; never the
// "your turn" green or the failed red. Neighbours of a bar stay apart for a
// colour-blind reader, and every colour has its name beside it.
const COST_LIGHT = Object.freeze({ worker: "#257de0", secretary: "#f47230", reviews: "#6a4ce2", rest: "#a3a3a3" });
const COST_DARK = Object.freeze({ worker: "#338ced", secretary: "#e76624", reviews: "#9887ef", rest: "#7a7a7a" });

/** The colour of a part of a cost bar in a theme. */
export function costColor(part, t) {
  return pick(isLight(t.background) === false ? COST_DARK : COST_LIGHT, part);
}

/** The theme's colours with the screen's own meaning colours put over them. */
export function screenTheme(t) {
  const own = isLight(t.background) === false ? SCREEN_DARK : SCREEN_LIGHT;
  return Object.freeze({ ...t, ...own });
}
