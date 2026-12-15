// The conversation panel (Issue #1): the secretary's terminal shown by
// herdr-app right below the screen's pane, opened only by the person. The
// secretary has no tab of its own: Open parks the secretary's own pane, if
// it has one, and keeps the terminal below the screen (terminal.keep, place
// down); Close parks it again, and it keeps running.
//
// Plain JavaScript with no herdr-app import, so it runs under node (see
// tests/conversation.test.js, tests/conversation-keep.test.js and
// tests/conversation-reducer.test.js). The panel's whole view state is
// panelReduce() (Issue #8); the view (main.js) only reads herdr-app's
// terminals(), panes() and its size, feeds them in as events with the ends
// of the commands it runs, and runs the commands panelReduce() returns.
//
// Only the secretary's terminal is ever shown: its name comes from
// model.conv alone, and it must be the one terminal of that name on the
// machine the settings name. The screen plans only the layout commands in
// PANEL_COMMANDS, all on the secretary's terminal or its pane: never a
// kill, a pane close, a split, a send or keys. Nothing is typed into any
// terminal, and the frame handles no key of the panel: Escape and every
// other key go to the terminal (herdr-app's own).
import { SECRETARY_STATES } from "./frame.js";
import { modelLanguage } from "./hand-merges.js";

/** The herdr-app commands the panel may run, and no other. */
export const PANEL_COMMANDS = Object.freeze(["terminal.park", "terminal.keep", "pane.focus", "pane.resize"]);

/** How tall the screen stays, in logical px, while the panel is Whole: its panel line stays reachable. */
export const KEEP_PX = 120;

/** The panel before the person opens it. */
export const PANEL_CLOSED = Object.freeze({ size: "closed", made: false });

/** How many timer ticks an open waits for each step, and the tick's period. */
export const OPEN_LOOKS = 8;
export const OPEN_LOOK_MS = 250;

const SIZES = ["quarter", "half", "whole"];

/**
 * The panel opened beside the screen (Issue #205): its size is "beside",
 * the half keep leaves; it has no Quarter, Half or Whole, only Close.
 */
export const BESIDE = "beside";

/**
 * The press of a card's open (Issue #244: "Discuss it first" and "Ask to
 * change it" after their send). It is Open, except that a secretary's pane
 * already in the screen's tab, which the panel does not hold, is only
 * focused: the placement the person chose is kept.
 */
export const CARD_OPEN = "card_open";

/** The screen's own words for Open beside (the model sends none for it). */
export const BESIDE_WORDS = Object.freeze({ en: "Open beside", ja: "横に開く" });

const NOT_FOCUSED = "the screen is not focused";

/** The screen's own mod name: its pane in panes() carries it as `mod`. */
export const SCREEN_MOD = "makiba-screen";

// The panel's words: the key under model.conv.words and its record name.
const WORDS = Object.freeze({
  open: ["open", "conv.open"],
  close: ["close", "conv.close"],
  quarter: ["size_quarter", "conv.size_quarter"],
  half: ["size_half", "conv.size_half"],
  whole: ["size_whole", "conv.size_whole"],
  inTerminal: ["in_terminal", "conv.in_terminal"],
});

// The words of a press or an open that failed, under model.conv.words
// (Issue #132). One the model does not carry leaves the line's own text.
const FAILED_WORDS = Object.freeze(["open_failed", "press_failed", "size_max", "several"]);

/** The panel's failure words from model.conv.words: the ones it carries. */
export function readFailedWords(model) {
  const c = isPlainObject(model) ? model.conv : undefined;
  const given = isPlainObject(c) && isPlainObject(c.words) ? c.words : {};
  return Object.fromEntries(FAILED_WORDS.filter((k) => isName(given[k])).map((k) => [k, given[k]]));
}

/** A failure as drawn: the model's word of its kind, else its own text. */
export function failedText(error, word, words) {
  return words && isName(word) && Object.hasOwn(words, word) ? words[word] : error;
}

/** The record names of the panel's words, for a line drawn with no readable conversation. */
export const PANEL_WORDS = Object.freeze(
  Object.fromEntries([...Object.entries(WORDS).map(([field, [, record]]) => [field, record]), ["where", null]]),
);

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
    lang: modelLanguage(model),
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
 * A terminal among herdr-app's terminals() on one machine: the one entry of
 * that name on that machine (null: this computer). Several, a list that is
 * not one, or a match without an address is refused: nothing is shown. The
 * panel looks on every machine (findSecretary below).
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

/**
 * The secretary's terminal for the panel, among herdr-app's terminals() of
 * every machine (herdr.d.ts: "Every core terminal", addresses carrying the
 * machine): the one terminal of that name, whatever machine the screen reads
 * and sends on. The secretary lives in the makiba core, which is not the
 * person's own environment the screen runs makiba in. Several terminals of
 * that name (on one machine or on several) are refused, naming where they
 * are: herdr-app gives nothing that tells makiba's core apart.
 * @returns {{ok: true, found: false} | {ok: true, found: true, address: string} | {ok: false, error: string}}
 */
export function findSecretary(entries, name) {
  if (!Array.isArray(entries)) return { ok: false, error: "herdr-app's terminals are not a list" };
  if (!isName(name)) return { ok: true, found: false };
  const named = entries.filter((e) => isPlainObject(e) && e.name === name);
  if (named.some((e) => !isAddress(e.address))) {
    return { ok: false, error: `a terminal named ${name} has no address` };
  }
  if (named.length === 0) return { ok: true, found: false };
  if (named.length > 1) {
    const where = named.map((e) => machineOf(e.address) ?? "this computer").join(", ");
    return { ok: false, several: true, error: `several terminals are named ${name} (on ${where})` };
  }
  return { ok: true, found: true, address: named[0].address };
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
 * The panel's next state. Only open leaves closed: opening aims at the
 * quarter (Issue #120), whether or not the secretary had a pane of its own;
 * the reducer shows Half until the open's resize ran. A Refresh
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
    return { size: event.place === "right" ? BESIDE : "quarter", made: true };
  }
  if (type === "size") {
    if (s.size === "closed" || s.size === BESIDE || !s.made || !SIZES.includes(event.size)) return s;
    return { ...s, size: event.size };
  }
  if (type === "close" || type === "gone") return PANEL_CLOSED;
  return s;
}

/**
 * The herdr-app commands for one press: names from PANEL_COMMANDS only.
 * `pane` is the secretary's pane: on open its own pane, if it has one (then
 * open parks it first, and the view keeps the terminal once the pane is
 * gone, see openTick); on Quarter/Half/Whole the pane below the screen,
 * resized by sizePlan with the screen's height and the border's offset. Close parks
 * the terminal: its pane goes, it keeps running.
 * @returns {{name: string, args: object}[]}
 */
export function panelPlan({ before, after, event, address, pane, screenHeight, moved }) {
  if (!isAddress(address)) return [];
  const type = event && event.type;
  const hasPane = isId(pane);
  if (type === "open") {
    if (before.size === "closed" && (after.size === "quarter" || after.size === BESIDE)) {
      const place = after.size === BESIDE ? "right" : "down";
      return hasPane ? [{ name: "terminal.park", args: { terminal: address } }] : keepPlan(address, place);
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

const SCREEN_SMALL = "the screen is already small";

/**
 * Quarter, Half and Whole move the border between the screen and the
 * secretary's pane below it (pane.resize moves the nearest border along that
 * axis by px, as a drag would). `moved` is the border's offset from where
 * terminal.keep left it (the half): up is positive (Whole), down negative
 * (Quarter, -quarter), Half 0. Whole moves it up by the screen's height less
 * KEEP_PX, so the screen and its panel line stay on screen; Half and Quarter
 * move it to their offset from where it is (Issue #120). A zoom is never
 * used: it hides the screen.
 * @param {{from: string, to: string, pane: string|number|null, screenHeight: number|null, moved: number, quarter?: number|null}} a
 * @returns {{ok: boolean, steps: {name: string, args: object}[], moved: number, error?: string}}
 */
export function sizePlan({ from, to, pane, screenHeight, moved, quarter }) {
  const was = Number.isInteger(moved) ? moved : 0;
  if (from === to || from === "closed" || to === "closed" || !isId(pane)) return { ok: true, steps: [], moved: was };
  if (to === "half" || to === "quarter") {
    if (to === "quarter" && !(Number.isInteger(quarter) && quarter > 0)) {
      return { ok: false, steps: [], moved: was, error: "the screen's height is not known yet" };
    }
    const target = to === "half" ? 0 : -quarter;
    const delta = target - was;
    if (delta === 0) return { ok: true, steps: [], moved: target };
    const direction = delta < 0 ? "down" : "up";
    return { ok: true, steps: [{ name: "pane.resize", args: { direction, pane, px: Math.abs(delta) } }], moved: target };
  }
  if (!(typeof screenHeight === "number" && Number.isFinite(screenHeight) && screenHeight > 0)) {
    return { ok: false, steps: [], moved: was, error: "the screen's height is not known yet" };
  }
  const px = Math.floor(screenHeight) - KEEP_PX;
  if (px <= 0) return { ok: false, steps: [], moved: was, error: SCREEN_SMALL };
  return { ok: true, steps: [{ name: "pane.resize", args: { direction: "up", pane, px } }], moved: was + px };
}

/**
 * Keep the secretary's terminal right below the screen's pane, or beside
 * it with place "right" (Issue #205; herdr-app keeps it by the focused pane).
 */
export function keepPlan(address, place = "down") {
  if (!isAddress(address)) return [];
  return [{ name: "terminal.keep", args: { terminal: address, place: place === "right" ? "right" : "down" } }];
}

/** The screen's own pane among herdr-app's panes(): the one pane whose mod is the screen, else null. */
export function screenPane(entries) {
  if (!Array.isArray(entries)) return null;
  const own = entries.filter((e) => isPlainObject(e) && e.mod === SCREEN_MOD);
  return own.length === 1 && isId(own[0].pane) ? own[0].pane : null;
}

/**
 * Whether a keep beside may run now (Issue #205): herdr-app keeps the
 * terminal by the focused pane, so only while that pane is the screen's.
 * `focusedPane` is herdr-app's focused().pane, read just before.
 */
export function besideFocused(focusedPane, entries) {
  const own = screenPane(entries);
  return own !== null && isId(focusedPane) && focusedPane === own;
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
export function panelLine({ conversation, terminal, state, available, words, failedWords }) {
  // The closed line's Open beside is the screen's own word (Issue #205).
  const size = state && typeof state.size === "string" ? state.size : "closed";
  const readable = conversation && conversation.ok === true;
  // An open panel keeps its controls while its pane is on screen, whatever
  // the model or terminals() say (Issue #9).
  if (size !== "closed" && available) {
    const w = readable ? conversation.words : isPlainObject(words) ? { ...PANEL_WORDS, ...words } : PANEL_WORDS;
    return openLine(w, size);
  }
  if (!readable) return { kind: "none", controls: [] };
  const w = conversation.words;
  if (!available || !terminal || terminal.ok !== true || terminal.found !== true) {
    // A name on several terminals is said: the person can close the others.
    // A list that could not be read leaves the line alone (Issue #132).
    const error = available && terminal && terminal.several === true ? failedText(terminal.error, "several", failedWords) : null;
    return {
      kind: "in_terminal",
      text: [w.inTerminal, w.where].filter((p) => p !== null).join(" · "),
      error,
      controls: [],
    };
  }
  if (size === "closed") {
    const beside = BESIDE_WORDS[conversation.lang] ?? BESIDE_WORDS.en;
    return {
      kind: "closed",
      controls: [
        { id: "open", label: w.open, selected: false },
        { id: "open_beside", label: beside, selected: false },
      ],
    };
  }
  return openLine(w, size);
}

function openLine(w, size) {
  if (size === BESIDE) return { kind: "open", controls: [{ id: "close", label: w.close, selected: false }] };
  return {
    kind: "open",
    controls: [
      { id: "quarter", label: w.quarter, selected: size === "quarter" },
      { id: "half", label: w.half, selected: size === "half" },
      { id: "whole", label: w.whole, selected: size === "whole" },
      { id: "close", label: w.close, selected: false },
    ],
  };
}


const LINE_IDS = Object.freeze(["open", "open_beside", ...SIZES, "close"]);

/**
 * Where the keys' cursor goes when the panel opens or closes (Issue #164):
 * from a button of the panel's line to Quarter (the size Open opens at), or
 * to Open once closed, else the first control; from any other control
 * nowhere: it stays on it, although the line's buttons shift the others.
 * @param {string} before the panel's size
 * @param {string} after
 * @param {object|null} aim the cursor's control (reread.js keepCursor)
 */
export function panelAim(before, after, aim) {
  if ((before === "closed") === (after === "closed")) return null;
  if (!aim || !LINE_IDS.includes(aim.id)) return aim ?? null;
  return { id: after === "closed" ? "open" : after === BESIDE ? "close" : "quarter", inList: false, at: 0 };
}

/** Whether a control is the panel's size chosen now. */
export function chosenSize(id, size) {
  return SIZES.includes(id) && id === size;
}

/**
 * What a key does on the panel line (Issue #9): the keyboard's cursor moves
 * among the line's controls and Enter or Space presses the one under it.
 * `key` is the key's name as herdr-app gives it ("left", "enter", ...).
 * @param {{controls: {id: string}[], cursor: number, key: string}} a
 * @returns {{cursor: number, press: string|null}}
 */
export function panelKey({ controls, cursor, key }) {
  const n = Array.isArray(controls) ? controls.length : 0;
  if (n === 0) return { cursor: 0, press: null };
  const at = Number.isInteger(cursor) && cursor >= 0 && cursor < n ? cursor : 0;
  const k = typeof key === "string" ? key.toLowerCase() : "";
  if (k === "left" || k === "h") return { cursor: (at + n - 1) % n, press: null };
  if (k === "right" || k === "l" || k === "tab") return { cursor: (at + 1) % n, press: null };
  if (k === "enter" || k === "space" || k === " ") return { cursor: at, press: controls[at].id };
  return { cursor: at, press: null };
}

/**
 * What a key does on the screen (Issue #12). The screen's root holds the
 * keyboard handle; a key reaches it also when it was typed in the program or
 * prefix field (it bubbles up), so only a key the root itself holds
 * (`focused`) acts. Tab is left to the window's Tab order, which moves the
 * keyboard between the screen and the two fields. Otherwise it is panelKey;
 * `handled` says the key moved the cursor or pressed a control.
 * @param {{focused: boolean, controls: {id: string}[], cursor: number, key: string}} a
 * @returns {{cursor: number, press: string|null, handled: boolean}}
 */
export function screenKey({ focused, controls, cursor, key }) {
  const n = Array.isArray(controls) ? controls.length : 0;
  const at = Number.isInteger(cursor) && cursor >= 0 && cursor < n ? cursor : 0;
  const k = typeof key === "string" ? key.toLowerCase() : "";
  if (focused !== true || n === 0 || k === "tab") return { cursor: at, press: null, handled: false };
  const got = panelKey({ controls, cursor: at, key: k });
  const handled = got.press !== null || PANEL_MOVE_KEYS.includes(k);
  return { cursor: got.cursor, press: got.press, handled };
}

const PANEL_MOVE_KEYS = Object.freeze(["left", "right", "h", "l"]);

/**
 * What Tab (or Shift-Tab, `back`) does on the screen (follow-up of Issue
 * #12). The window's own Tab order spans all of herdr-app, so it would carry
 * the keyboard to tab stops the screen does not draw; the screen takes Tab
 * itself instead. While the screen's root holds the keyboard (`focused`),
 * Tab moves the cursor among the controls drawn now and only those; from one
 * of the screen's fields, Tab brings the keyboard back to the screen
 * (`focusScreen`). Nothing is pressed.
 * @param {{focused: boolean, controls: {id: string}[], cursor: number, back: boolean}} a
 * @returns {{cursor: number, focusScreen: boolean}}
 */
export function tabKey({ focused, controls, cursor, back }) {
  const n = Array.isArray(controls) ? controls.length : 0;
  const at = Number.isInteger(cursor) && cursor >= 0 && cursor < n ? cursor : 0;
  if (focused !== true) return { cursor: at, focusScreen: true };
  if (n === 0) return { cursor: 0, focusScreen: false };
  return { cursor: back === true ? (at + n - 1) % n : (at + 1) % n, focusScreen: false };
}

/** The screen's key context and its Tab actions (main.js binds them once). */
export const SCREEN_KEY_CONTEXT = "MakibaScreen";
export const TAB_NEXT = "makiba_screen::TabNext";
export const TAB_PREV = "makiba_screen::TabPrev";
export const TAB_BINDINGS = Object.freeze([
  Object.freeze({ keystroke: "tab", action: TAB_NEXT, context: SCREEN_KEY_CONTEXT }),
  Object.freeze({ keystroke: "shift-tab", action: TAB_PREV, context: SCREEN_KEY_CONTEXT }),
]);

/**
 * The screen's own tab: the tab of the one listed pane whose mod is the
 * screen. null when it cannot be told (none, several, or no list).
 */
export function screenTab(entries) {
  if (!Array.isArray(entries)) return null;
  const own = entries.filter((e) => isPlainObject(e) && e.mod === SCREEN_MOD);
  if (own.length !== 1 || !isName(own[0].tab)) return null;
  return own[0].tab;
}

// The screen's tab for a card's open (Issue #244): the one screen pane's
// tab, else, with several copies of the screen listed, the tab of the
// focused pane when that pane is a screen (a card's Send is pressed in it);
// null when it cannot be told.
function cardScreenTab(entries, focusedPane) {
  const one = screenTab(entries);
  if (one !== null || !Array.isArray(entries) || !isId(focusedPane)) return one;
  const e = entries.find((p) => isPlainObject(p) && p.pane === focusedPane);
  return e && e.mod === SCREEN_MOD && isName(e.tab) ? e.tab : null;
}

function tabOf(entries, pane) {
  if (!Array.isArray(entries)) return null;
  const e = entries.find((p) => isPlainObject(p) && p.pane === pane);
  return e && isName(e.tab) ? e.tab : null;
}

/**
 * The panel's view state before anything happens (Issue #8): the reducer
 * panelReduce() below owns all of it, so node tests reach the whole
 * lifecycle. main.js keeps only the herdr-facing calls and feeds their
 * results in as events.
 * - panel: {size, made}, PANEL_CLOSED until an open is seen;
 * - owned: {address, pane} of the pane below the screen the open made, and
 *   ownedTab its tab (Issue #9: the panel acts on that pane in that tab only);
 * - moved: the border's offset from the half (px; up positive: Whole; down
 *   negative: Quarter), for the other sizes to move it back;
 * - base: the anchor's offset: the border's offset when the last size was
 *   pressed, before its resize (the open's sizing: 0 at the half);
 * - quarter: how far below the half Quarter sits (px), measured by the open
 *   (Issue #120) or at a press that leaves Half; null until known;
 * - heightBefore / heightNow: the anchor's screen height (when the last size
 *   was pressed) and the last height reported since; a press counts the
 *   border's offset as base + (heightBefore - heightNow), so a drag by the
 *   person at any size is counted;
 * - error: the last failure of a press, shown on the panel line;
 * - errorWord: that failure's kind, one of FAILED_WORDS (failedText draws it);
 * - busy: a press or an open is under way (further presses do nothing);
 * - wait: the open being followed on the timer (openTick's wait);
 * - pending: the commands whose completion still counts, by id;
 * - revision: the settings revision (a change stops commands not yet run).
 */
export const PANEL_START = Object.freeze({
  panel: PANEL_CLOSED,
  owned: null,
  ownedTab: null,
  moved: 0,
  base: 0,
  quarter: null,
  heightBefore: null,
  heightNow: null,
  error: null,
  errorWord: null,
  busy: false,
  wait: null,
  pending: Object.freeze([]),
  revision: 0,
  nextId: 1,
});

// A failure of a press or an open, with its kind.
function failure(state, error, errorWord) {
  return { ...state, error, errorWord };
}

function refused(message) {
  return `herdr-app refused: ${typeof message === "string" ? message : String(message)}`;
}

// Whether the open panel's pane is still the panel's: the secretary's
// terminal the open kept, in the same pane, in the same tab, and that tab
// the screen's when the screen's tab can be told. true, false, or null when
// the panes list cannot be read (then nothing is concluded).
function ownListed(state, panesNow) {
  if (!state.owned) return false;
  const got = findPane(panesNow, state.owned.address);
  if (!got.ok) return Array.isArray(panesNow) ? false : null;
  if (got.pane !== state.owned.pane) return false;
  const tab = tabOf(panesNow, got.pane);
  if (state.ownedTab !== null && tab !== state.ownedTab) return false;
  const screen = screenTab(panesNow);
  return screen === null || tab === screen;
}

// The panel's pane is no longer the panel's: closed, with no command run.
function disown(state) {
  return {
    ...state,
    panel: panelStep(state.panel, { type: "gone" }),
    owned: null,
    ownedTab: null,
    moved: 0,
    base: 0,
    quarter: null,
    heightBefore: null,
    heightNow: null,
  };
}

// busy follows what is still out: an open's wait or a counted command.
function settle(state) {
  return { ...state, busy: state.wait !== null || state.pending.length > 0 };
}

// A command of an open: its first park or keep, or a later keep or focus.
function ofOpen(entry) {
  return entry.kind === "follow" || (entry.kind === "press" && entry.op.type === "open");
}

function openUnderWay(state) {
  return state.wait !== null || state.pending.some(ofOpen);
}

// Ends an open under way: its wait and every command of it go, so their
// late ends do nothing. An open panel, and a press on it, are left alone.
function stopOpen(state) {
  return settle({ ...state, wait: null, pending: state.pending.filter((p) => !ofOpen(p)) });
}

// One run command, counted as pending (its completion counts).
function issue(state, steps, revision, entry) {
  const id = state.nextId;
  const command = { type: "run", id, steps, revision };
  return { state: { ...state, nextId: id + 1, pending: [...state.pending, { id, ...entry }] }, command };
}

// The screen's height now, for a size's anchor: the last one reported since
// the anchor (screen_size), else the press's, else null (not known).
function anchorHeight(state, h) {
  if (typeof state.heightNow === "number") return state.heightNow;
  return typeof h === "number" && Number.isFinite(h) && h > 0 ? h : null;
}

function press(state, event) {
  const none = { state, commands: [] };
  if (state.busy) return none;
  const before = state.panel;
  const id = event.id;
  // A card's open (Issue #244): an open that keeps the placement the person chose.
  const card = id === CARD_OPEN;
  const step =
    id === "open" || card ? { type: "open" } : id === "open_beside" ? { type: "open", place: "right" } : id === "close" ? { type: "close" } : { type: "size", size: id };
  // Beside has no sizes (Issue #205).
  if (step.type === "size" && before.size === BESIDE) return none;
  const after = panelStep(before, step);
  let address;
  let pane;
  if (before.size !== "closed") {
    // An open panel acts on its own pane and terminal, whatever the model or
    // terminals() say now (Issue #9).
    const listed = ownListed(state, event.panes);
    if (listed === null) return { state: failure(state, "herdr-app's panes could not be read", "press_failed"), commands: [] };
    if (!listed) return { state: { ...disown(state), error: null }, commands: [] };
    address = state.owned.address;
    pane = state.owned.pane;
  } else {
    if (step.type !== "open") return none;
    const terminal = findSecretary(event.terminals, event.name);
    if (!terminal.ok || terminal.found !== true) return none;
    address = terminal.address;
    const own = findPane(event.panes, address);
    if (!own.ok) return { state: failure(state, own.error, "open_failed"), commands: [] };
    pane = own.pane;
    // A card's open with the secretary's pane already in the screen's tab
    // (Issue #244): herdr-app gives no way to read which side it is on, so
    // it is not parked and kept again, only focused: it stays where the
    // person put it, beside or below. When the screen's tab cannot be told
    // (several copies of the screen, none focused), the pane is left alone.
    if (card && pane !== null) {
      const screen = cardScreenTab(event.panes, event.focusedPane);
      if (screen === null) return { state: { ...state, error: null }, commands: [] };
      if (tabOf(event.panes, pane) === screen) {
        const out = issue({ ...state, error: null }, focusPlan(pane), state.revision, { kind: "card_focus" });
        return { state: settle(out.state), commands: [out.command] };
      }
    }
    // A keep beside at once only while the screen is focused (Issue #205).
    if (step.place === "right" && pane === null && !besideFocused(event.focusedPane, event.panes)) {
      return { state: failure(state, NOT_FOCUSED, "open_failed"), commands: [] };
    }
  }
  let sized = null;
  let quarter = state.quarter;
  let offset = state.moved;
  if (step.type === "size") {
    let moved = state.moved;
    // The border's offset now: from the last size's anchor (its offset and
    // the screen's height when it was pressed), by how far the screen's
    // height moved since, so a drag by the person at any size is counted.
    const dragged = typeof state.heightBefore === "number" && typeof state.heightNow === "number";
    if (dragged) moved = state.base + Math.floor(state.heightBefore - state.heightNow);
    offset = moved;
    // A quarter not yet known is learned when a press leaves Half: half the screen's height.
    const h = event.screenHeight;
    if (quarter === null && before.size === "half" && typeof h === "number" && Number.isFinite(h) && h > 0) {
      quarter = Math.floor(h / 2);
    }
    sized = sizePlan({ from: before.size, to: after.size, pane, screenHeight: h, moved, quarter });
    if (!sized.ok) return { state: failure(state, sized.error, sized.error === SCREEN_SMALL ? "size_max" : "press_failed"), commands: [] };
    // After a drag while Whole past the size's place (the screen already
    // taller than it): nothing to move, the drag is not fought (Issue #1's rule).
    if (dragged && before.size === "whole" && sized.steps.length === 1 && sized.steps[0].args.direction === "up") {
      sized = { ok: true, steps: [], moved };
    }
    if (sized.steps.length === 0) {
      const at = anchorHeight(state, h);
      return {
        state: { ...state, panel: after, moved: sized.moved, base: sized.moved, heightBefore: at, heightNow: null, error: null },
        commands: [],
      };
    }
  }
  const steps = sized ? sized.steps : panelPlan({ before, after, event: step, address, pane });
  if (steps.length === 0) return none;
  // A size's anchor: the offset before its resize and the screen's height then.
  const height = sized ? anchorHeight(state, event.screenHeight) : null;
  const op = { type: step.type, after, address, pane, moved: sized ? sized.moved : null, base: offset, quarter, height, place: step.place === "right" ? "right" : "down" };
  const out = issue({ ...state, error: null }, steps, state.revision, { kind: "press", op });
  return { state: settle(out.state), commands: [out.command] };
}

function completed(state, event, failed) {
  const entry = state.pending.find((p) => p.id === event.id);
  // A completion from before a drop, or of a command no longer counted: nothing.
  if (!entry) return { state, commands: [] };
  let s = { ...state, pending: state.pending.filter((p) => p.id !== event.id) };
  if (entry.kind === "press") {
    const op = entry.op;
    if (failed) {
      // A size that was measured stays known, also when its resize was refused.
      if (op.type === "size" && Number.isInteger(op.quarter)) s = { ...s, quarter: op.quarter };
      return { state: settle(failure(s, refused(event.message), op.type === "open" ? "open_failed" : "press_failed")), commands: [] };
    }
    if (op.type === "open") {
      const stage = op.pane === null ? "keeping" : "parking";
      s = { ...s, wait: { address: op.address, stage, looks: 0, revision: s.revision, after: op.after, place: op.place }, moved: 0 };
      return { state: settle(s), commands: [] };
    }
    s = { ...s, panel: op.after };
    if (op.type === "size") {
      s.moved = op.moved;
      s.quarter = op.quarter;
      // The size's anchor: its offset before the resize and the screen's height then.
      s.base = op.base;
      s.heightBefore = op.height;
      s.heightNow = null;
    }
    if (op.after.size === "closed") {
      s = { ...s, owned: null, ownedTab: null, moved: 0, base: 0, quarter: null, heightBefore: null, heightNow: null };
    }
    return { state: settle(s), commands: [] };
  }
  // A step of an open followed on the timer (keep or focus): a refusal ends
  // the open; after the focus's the panel is open all the same.
  if (failed) return { state: failure(stopOpen(s), refused(event.message), s.panel.size === "closed" ? "open_failed" : "press_failed"), commands: [] };
  return { state: settle(s), commands: [] };
}

function skipped(state, event) {
  if (!state.pending.some((p) => p.id === event.id)) return { state, commands: [] };
  return { state: settle({ ...state, pending: state.pending.filter((p) => p.id !== event.id) }), commands: [] };
}

// The open's last stage (Issue #120): the kept pane is at the half; one tick
// later the screen's height S is read (after any park and the split), and
// the border moves down by S / 2, so the panel is a quarter of the height.
// The resize is a size command of the open panel, not a step of the open:
// no stop drops it once issued, and its end is counted like Half's.
function sizingTick(state, event, max = OPEN_LOOKS) {
  const w = state.wait;
  if (w.revision !== state.revision) return { state: stopOpen(state), commands: [] };
  const listed = ownListed(state, event.panes);
  if (listed === false) return { state: stopOpen(state), commands: [] };
  const h = event.screenHeight;
  const q = typeof h === "number" && Number.isFinite(h) && h > 0 ? Math.floor(h / 2) : 0;
  if (listed === true && q > 0) {
    const after = { size: "quarter", made: true };
    const op = { type: "size", after, address: w.address, pane: w.pane, moved: -q, base: 0, quarter: q, height: h };
    const steps = [{ name: "pane.resize", args: { direction: "down", pane: w.pane, px: q } }];
    const out = issue({ ...state, wait: null }, steps, w.revision, { kind: "press", op });
    return { state: settle(out.state), commands: [out.command] };
  }
  const looks = w.looks + 1;
  if (looks < max) return { state: { ...state, wait: { ...w, looks } }, commands: [] };
  return { state: failure(stopOpen(state), "the screen's height is not known yet", "press_failed"), commands: [] };
}

// An open beside whose keep waits for the screen to be focused (Issue
// #205): it keeps once focused() is the screen's pane, else looks again,
// up to `max` looks.
function besideTick(state, event, max = OPEN_LOOKS) {
  const w = state.wait;
  if (w.revision !== state.revision) return { state: stopOpen(state), commands: [] };
  if (besideFocused(event.focusedPane, event.panes)) {
    const out = issue({ ...state, wait: { ...w, stage: "keeping", looks: 0 } }, keepPlan(w.address, "right"), w.revision, { kind: "follow" });
    return { state: settle(out.state), commands: [out.command] };
  }
  const looks = w.looks + 1;
  if (looks < max) return { state: { ...state, wait: { ...w, looks } }, commands: [] };
  return { state: failure(stopOpen(state), `the screen was not focused after ${looks} looks`, "open_failed"), commands: [] };
}

function tick(state, event) {
  const w = state.wait;
  if (!w) return { state, commands: [] };
  if (w.stage === "sizing") return sizingTick(state, event);
  if (w.stage === "keeping_beside") return besideTick(state, event);
  const got = openTick(w, event.panes, state.revision);
  let s = { ...state, wait: got.wait };
  if (got.state === "wait") return { state: s, commands: [] };
  if (got.state === "keep") {
    if (w.place === "right") return besideTick({ ...s, wait: { ...got.wait, stage: "keeping_beside", looks: 0 } }, event);
    const out = issue(s, keepPlan(w.address), w.revision, { kind: "follow" });
    return { state: settle(out.state), commands: [out.command] };
  }
  if (got.state === "seen") {
    const tab = tabOf(event.panes, got.pane);
    const screen = screenTab(event.panes);
    if (screen !== null && tab !== screen) {
      return { state: failure(stopOpen(s), "the secretary's pane is not in the screen's tab", "open_failed"), commands: [] };
    }
    // Beside (Issue #205): the kept pane keeps its half; no sizing.
    if (w.place === "right") {
      s = {
        ...s,
        wait: null,
        panel: { size: BESIDE, made: true },
        owned: { address: w.address, pane: got.pane },
        ownedTab: tab,
        moved: 0,
        base: 0,
        quarter: null,
        heightBefore: null,
        heightNow: null,
      };
      const out = issue(s, focusPlan(got.pane), w.revision, { kind: "follow" });
      return { state: settle(out.state), commands: [out.command] };
    }
    // The kept pane has the half; the open goes on to size it (sizingTick).
    s = {
      ...s,
      wait: { address: w.address, pane: got.pane, stage: "sizing", looks: 0, revision: w.revision },
      panel: { size: "half", made: true },
      owned: { address: w.address, pane: got.pane },
      ownedTab: tab,
      moved: 0,
      base: 0,
      quarter: null,
      heightBefore: null,
      heightNow: null,
    };
    const out = issue(s, focusPlan(got.pane), w.revision, { kind: "follow" });
    return { state: settle(out.state), commands: [out.command] };
  }
  // Given up or stopped: the open ends, with every command of it.
  s = stopOpen(s);
  if (got.state === "give_up") s = failure(s, got.error, "open_failed");
  return { state: s, commands: [] };
}

// A new read: an open under way whose secretary is no longer the one it
// opens stops; then an open panel whose pane is no longer its own closes.
function refreshed(state, event) {
  let s = state;
  const c = event.conversation;
  if (openUnderWay(s) && isPlainObject(c) && Array.isArray(c.terminals)) {
    const opening = s.wait ? s.wait.address : s.pending.find(ofOpen).op?.address;
    const t = findSecretary(c.terminals, c.name);
    if (!t.ok || t.found !== true || t.address !== opening) s = stopOpen(s);
  }
  if (s.panel.size === "closed" || s.busy) return { state: s, commands: [] };
  return { state: ownListed(s, event.panes) === false ? disown(s) : s, commands: [] };
}

function screenSize(state, event) {
  const h = event.height;
  if (state.panel.size === "closed" || state.panel.size === BESIDE || !(typeof h === "number" && Number.isFinite(h) && h > 0)) return { state, commands: [] };
  return { state: { ...state, heightNow: h }, commands: [] };
}

/**
 * The panel's view state machine (Issues #8 and #9): (state, event) ->
 * {state, commands}. Pure: it never calls herdr-app; the view reads
 * terminals(), panes() and its size and passes them in, and runs the
 * commands, each {type: "run", id, steps, revision} with steps from
 * PANEL_COMMANDS only. Once the open has seen the panel's pane, the panel
 * stays open, with its controls, while panes() lists that pane (same
 * terminal, pane and tab), whatever the model or terminals() say.
 * Events:
 * - press {id: "open"|"open_beside"|"quarter"|"half"|"whole"|"close", name, on, terminals, panes, screenHeight, focusedPane}:
 *   name is the secretary's name from the shown model (null: nothing shown);
 *   only open reads name and terminals, the others act on the panel's pane;
 * - tick {panes, screenHeight, focusedPane}: one look of the timer while an open waits
 *   (the open's sizing stage reads the height);
 * - refresh_ok {panes, conversation?: {name, on, terminals}}: a new read; an
 *   open under way whose secretary is not at its address stops, an open
 *   panel whose pane is gone closes;
 * - refresh_failed: nothing current to read: an open under way stops;
 * - settings_changed: the revision moves on, and an open under way stops;
 * - screen_size {height}: the screen's height (zoom 1), followed while open;
 * - command_done {id} / command_failed {id, message} / command_skipped {id}:
 *   a run command ended or was not run; one not pending changes nothing.
 */
export function panelReduce(state, event) {
  const s = state && typeof state === "object" && state.panel ? state : PANEL_START;
  const type = event && event.type;
  if (type === "press") return press(s, event);
  if (type === "tick") return tick(s, event);
  if (type === "command_done") return completed(s, event, false);
  if (type === "command_failed") return completed(s, event, true);
  if (type === "command_skipped") return skipped(s, event);
  if (type === "refresh_ok") return refreshed(s, event);
  if (type === "refresh_failed") return { state: { ...stopOpen(s), error: null }, commands: [] };
  if (type === "settings_changed") return { state: { ...stopOpen({ ...s, revision: s.revision + 1 }), error: null }, commands: [] };
  if (type === "screen_size") return screenSize(s, event);
  return { state: s, commands: [] };
}

/**
 * Whether the panel is held (Issue #6): open, or an open under way (its wait
 * or a pending command of it). A card's "Discussing" mark lasts only while it is.
 */
export function panelHeld(state) {
  if (!state || typeof state !== "object" || !state.panel) return false;
  if (state.panel.size !== "closed") return true;
  return state.wait != null || (Array.isArray(state.pending) && state.pending.some(ofOpen));
}

/**
 * Whether the view runs a command now: only one still pending (a drop or a
 * give-up removes the commands of an open) and planned at the current
 * settings revision. The view feeds command_skipped for one it does not run.
 */
export function commandWanted(state, command) {
  if (!command || command.type !== "run" || !state || !Array.isArray(state.pending)) return false;
  return command.revision === state.revision && state.pending.some((p) => p.id === command.id);
}
