// The conversation panel (Issue #1): the secretary's terminal shown by
// herdr-app right below the screen's pane, opened only by the person. The
// secretary has no tab of its own: Open parks the secretary's own pane, if
// it has one, and keeps the terminal below the screen (terminal.keep, place
// down); Close parks it again, and it keeps running.
//
// Plain JavaScript with no herdr-app import, so it runs under node (see
// tests/conversation.test.js and tests/conversation-keep.test.js). The view
// (main.js) reads herdr-app's terminals() and panes(), runs the commands
// panelPlan() returns, and follows an open on its timer with openTick().
//
// Only the secretary's terminal is ever shown: its name comes from
// model.conv alone, and it must be the one terminal of that name on the
// machine the settings name. The screen plans only the layout commands in
// PANEL_COMMANDS, all on the secretary's terminal or its pane: never a
// kill, a pane close, a split, a send or keys. Nothing is typed into any
// terminal, and the frame handles no key of the panel: Escape and every
// other key go to the terminal (herdr-app's own).
import { SECRETARY_STATES } from "./frame.js";

/** The herdr-app commands the panel may run, and no other. */
export const PANEL_COMMANDS = Object.freeze(["terminal.park", "terminal.keep", "pane.focus", "pane.resize"]);

/** How tall the screen stays, in logical px, while the panel is Whole: its panel line stays reachable. */
export const KEEP_PX = 120;

/** The panel before the person opens it. */
export const PANEL_CLOSED = Object.freeze({ size: "closed", made: false });

/** How many timer ticks an open waits for each step, and the tick's period. */
export const OPEN_LOOKS = 8;
export const OPEN_LOOK_MS = 250;

const SIZES = ["half", "whole"];

// The panel's words: the key under model.conv.words and its record name.
const WORDS = Object.freeze({
  open: ["open", "conv.open"],
  close: ["close", "conv.close"],
  half: ["size_half", "conv.size_half"],
  whole: ["size_whole", "conv.size_whole"],
  inTerminal: ["in_terminal", "conv.in_terminal"],
});

function isPlainObject(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

function isName(v) {
  return typeof v === "string" && v !== "";
}

/**
 * The conversation from model.conv. A word the model does not carry is
 * shown by its record name (makiba screen.md 11).
 * @returns {{ok: true, name: string|null, state: string, termState: string|null,
 *   words: {open: string, close: string, half: string, whole: string, inTerminal: string, where: string|null}}
 *   | {ok: false, error: string}}
 */
export function readConversation(model) {
  const c = isPlainObject(model) ? model.conv : undefined;
  if (!isPlainObject(c)) return { ok: false, error: "the secretary's line is absent from the answer" };
  if (!SECRETARY_STATES.includes(c.state)) {
    return { ok: false, error: `unknown secretary state ${JSON.stringify(c.state ?? null)}` };
  }
  const given = isPlainObject(c.words) ? c.words : {};
  const words = {};
  for (const [field, [key, record]] of Object.entries(WORDS)) {
    words[field] = typeof given[key] === "string" ? given[key] : record;
  }
  words.where = typeof given.where === "string" ? given.where : null;
  return {
    ok: true,
    name: c.state !== "no_secretary" && isName(c.name) ? c.name : null,
    state: c.state,
    termState: typeof c.term_state === "string" ? c.term_state : null,
    words,
  };
}

/** The machine of a herdr address: "wsl/t1h9" is on wsl, a bare id on this computer (null). */
export function machineOf(address) {
  const i = address.indexOf("/");
  return i < 0 ? null : address.slice(0, i);
}

function isAddress(v) {
  if (!isName(v)) return false;
  const i = v.indexOf("/");
  return i < 0 || (i > 0 && i < v.length - 1);
}

/**
 * The secretary's terminal among herdr-app's terminals(): the one entry of
 * that name on that machine (null: this computer). Several, a list that is
 * not one, or a match without an address is refused: nothing is shown.
 * @returns {{ok: true, found: true, address: string} | {ok: true, found: false} | {ok: false, error: string}}
 */
export function findTerminal(entries, name, on) {
  if (!Array.isArray(entries)) return { ok: false, error: "herdr-app's terminals are not a list" };
  if (!isName(name)) return { ok: true, found: false };
  const named = entries.filter((e) => isPlainObject(e) && e.name === name);
  if (named.some((e) => !isAddress(e.address))) {
    return { ok: false, error: `a terminal named ${name} has no address` };
  }
  const here = named.filter((e) => machineOf(e.address) === (on ?? null));
  if (here.length > 1) return { ok: false, error: `several terminals are named ${name}` };
  if (here.length === 0) return { ok: true, found: false };
  return { ok: true, found: true, address: here[0].address };
}

function isId(v) {
  return isName(v) || Number.isInteger(v);
}

/**
 * The pane that shows a terminal, among herdr-app's panes(): null when the
 * terminal has none. Several, or a list that is not one, is refused. The
 * panel no longer acts on the secretary's own pane; this stays as a reading.
 * @returns {{ok: true, pane: string|number|null} | {ok: false, error: string}}
 */
export function findPane(entries, address) {
  if (!Array.isArray(entries)) return { ok: false, error: "herdr-app's panes are not a list" };
  const shown = entries.filter((e) => isPlainObject(e) && e.terminal === address);
  if (shown.length > 1) return { ok: false, error: "the secretary's terminal is in several panes" };
  if (shown.length === 0) return { ok: true, pane: null };
  const pane = shown[0].pane;
  if (!isId(pane)) return { ok: false, error: "the secretary's pane has no id" };
  return { ok: true, pane };
}

/**
 * The panel's next state. Only open leaves closed: opening always gives the
 * half, whether or not the secretary had a pane of its own. A Refresh
 * (model) or a key never changes the panel; gone (the secretary's pane
 * below the screen is no longer listed: the person closed or moved it with
 * herdr-app's own controls) closes.
 * @param {{size: string, made: boolean}} state
 * @param {{type: string, paneListed?: boolean, size?: string}} event
 */
export function panelStep(state, event) {
  const s = state && typeof state.size === "string" ? state : PANEL_CLOSED;
  const type = event && event.type;
  if (type === "open") {
    if (s.size !== "closed") return s;
    return { size: "half", made: true };
  }
  if (type === "size") {
    if (s.size === "closed" || !s.made || !SIZES.includes(event.size)) return s;
    return { ...s, size: event.size };
  }
  if (type === "close" || type === "gone") return PANEL_CLOSED;
  return s;
}

/**
 * The herdr-app commands for one press: names from PANEL_COMMANDS only.
 * `pane` is the secretary's pane: on open its own pane, if it has one (then
 * open parks it first, and the view keeps the terminal once the pane is
 * gone, see openTick); on Half/Whole the pane below the screen, resized by
 * sizePlan with the screen's height and what Whole moved. Close parks
 * the terminal: its pane goes, it keeps running.
 * @returns {{name: string, args: object}[]}
 */
export function panelPlan({ before, after, event, address, pane, screenHeight, moved }) {
  if (!isAddress(address)) return [];
  const type = event && event.type;
  const hasPane = isId(pane);
  if (type === "open") {
    if (before.size === "closed" && after.size === "half") {
      return hasPane ? [{ name: "terminal.park", args: { terminal: address } }] : keepPlan(address);
    }
    return [];
  }
  if (type === "size") return sizePlan({ from: before.size, to: after.size, pane, screenHeight, moved }).steps;
  if (type === "close") {
    if (before.size !== "closed" && before.made) return [{ name: "terminal.park", args: { terminal: address } }];
    return [];
  }
  return [];
}

/**
 * Half and Whole move the border between the screen and the secretary's
 * pane below it (pane.resize moves the nearest border along that axis by
 * px, as a drag would). Whole moves it up by the screen's height less
 * KEEP_PX, so the screen and its panel line stay on screen; Half moves it
 * back down by what Whole moved. A zoom is never used: it hides the screen.
 * @param {{from: string, to: string, pane: string|number|null, screenHeight: number|null, moved: number}} a
 * @returns {{ok: boolean, steps: {name: string, args: object}[], moved: number, error?: string}}
 */
export function sizePlan({ from, to, pane, screenHeight, moved }) {
  const was = Number.isInteger(moved) && moved > 0 ? moved : 0;
  if (from === to || from === "closed" || to === "closed" || !isId(pane)) return { ok: true, steps: [], moved: was };
  if (to === "half") {
    if (was === 0) return { ok: true, steps: [], moved: 0 };
    return { ok: true, steps: [{ name: "pane.resize", args: { direction: "down", pane, px: was } }], moved: 0 };
  }
  if (!(typeof screenHeight === "number" && Number.isFinite(screenHeight) && screenHeight > 0)) {
    return { ok: false, steps: [], moved: was, error: "the screen's height is not known yet" };
  }
  const px = Math.floor(screenHeight) - KEEP_PX;
  if (px <= 0) return { ok: false, steps: [], moved: was, error: "the screen is already small" };
  return { ok: true, steps: [{ name: "pane.resize", args: { direction: "up", pane, px } }], moved: was + px };
}

/** Keep the secretary's terminal right below the screen's pane. */
export function keepPlan(address) {
  if (!isAddress(address)) return [];
  return [{ name: "terminal.keep", args: { terminal: address, place: "down" } }];
}

/** Move the input to the secretary's pane below the screen, by its id. */
export function focusPlan(pane) {
  if (!isId(pane)) return [];
  return [{ name: "pane.focus", args: { pane } }];
}

/**
 * One timer tick of an open. herdr-app finishes terminal.park and
 * terminal.keep in the background, so the view follows them on its
 * cx.timer.every tick (a stand-in timer in the tests). `wait` is
 * {address, stage: "parking" | "keeping", looks, revision} or null;
 * `revision` is the view's settings revision now (a change stops the open).
 * - parking: once the secretary's own pane is gone, state "keep" (the view
 *   runs keepPlan) and the wait goes on as keeping;
 * - keeping: once a pane shows the terminal, state "seen" with that pane;
 * - each stage gives up after `max` looks; an unreadable list only waits;
 *   several panes of the terminal give up at once.
 */
export function openTick(wait, panesNow, revision, max = OPEN_LOOKS) {
  if (!wait) return { wait: null, state: "idle" };
  if (wait.revision !== revision) return { wait: null, state: "stopped" };
  const looks = wait.looks + 1;
  const got = findPane(panesNow, wait.address);
  if (!got.ok && Array.isArray(panesNow)) return { wait: null, state: "give_up", error: got.error };
  if (got.ok && wait.stage === "parking" && got.pane === null) {
    return { wait: { ...wait, stage: "keeping", looks: 0 }, state: "keep" };
  }
  if (got.ok && wait.stage === "keeping" && got.pane !== null) return { wait: null, state: "seen", pane: got.pane };
  if (looks < max) return { wait: { ...wait, looks }, state: "wait" };
  const what = wait.stage === "parking" ? "the secretary's own pane did not go" : "the secretary's pane did not appear";
  return { wait: null, state: "give_up", error: `${what} after ${looks} looks` };
}

/**
 * What the secretary's line draws for the panel: the open control, the
 * sizes and Close, or, with no terminal to show, where the conversation is.
 * @returns {{kind: "none"|"in_terminal"|"closed"|"open", text?: string,
 *   controls: {id: string, label: string, selected: boolean}[]}}
 */
export function panelLine({ conversation, terminal, state, available }) {
  if (!conversation || conversation.ok !== true) return { kind: "none", controls: [] };
  const w = conversation.words;
  if (!available || !terminal || terminal.ok !== true || terminal.found !== true) {
    return {
      kind: "in_terminal",
      text: [w.inTerminal, w.where].filter((p) => p !== null).join(" · "),
      controls: [],
    };
  }
  const size = state && typeof state.size === "string" ? state.size : "closed";
  if (size === "closed") return { kind: "closed", controls: [{ id: "open", label: w.open, selected: false }] };
  return {
    kind: "open",
    controls: [
      { id: "half", label: w.half, selected: size === "half" },
      { id: "whole", label: w.whole, selected: size === "whole" },
      { id: "close", label: w.close, selected: false },
    ],
  };
}
