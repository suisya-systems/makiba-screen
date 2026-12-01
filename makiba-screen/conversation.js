// The conversation panel (Issue #1): the secretary's terminal shown by
// herdr-app in the panel's own pane, split below the screen's pane in the
// screen's tab, opened only by the person.
//
// Plain JavaScript with no herdr-app import, so it runs under node (see
// tests/conversation.test.js and tests/conversation-split.test.js). The view
// (main.js) reads herdr-app's terminals() and panes(), and runs the commands
// panelPlan() and showPlan() return.
//
// Only the secretary's terminal is ever shown: its name comes from
// model.conv alone, and it must be the one terminal of that name on the
// machine the settings name. The screen plans only the layout commands in
// PANEL_COMMANDS, on the screen's pane (split) and the panel's own pane
// (show, focus, zoom, close): the secretary's own pane is never focused,
// zoomed or closed, and there is never a kill, a park, a send or keys. Nothing is
// typed into any terminal, and the frame handles no key of the panel:
// Escape and every other key go to the terminal (herdr-app's own).
import { SECRETARY_STATES } from "./frame.js";

/** This mod's name, as herdr-app's panes() marks the screen's own pane. */
export const MOD_NAME = "makiba-screen";

/** The herdr-app commands the panel may run, and no other. */
export const PANEL_COMMANDS = Object.freeze(["pane.split", "terminal.show", "pane.focus", "pane.zoom", "pane.close"]);

/** The panel before the person opens it. */
export const PANEL_CLOSED = Object.freeze({ size: "closed", made: false });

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
 * The screen's own pane: the one panes() entry of this mod (terminal null,
 * mod "makiba-screen"), with its tab. None or several is refused: the panel
 * then splits nothing.
 * @returns {{ok: true, pane: string|number, tab: string|number} | {ok: false, error: string}}
 */
export function findPanelPane(entries) {
  if (!Array.isArray(entries)) return { ok: false, error: "herdr-app's panes are not a list" };
  const mine = entries.filter((e) => isPlainObject(e) && e.mod === MOD_NAME);
  if (mine.length !== 1) return { ok: false, error: `the screen's own pane is not one pane (${mine.length})` };
  const { pane, tab } = mine[0];
  if (!isId(pane) || !isId(tab)) return { ok: false, error: "the screen's own pane has no id or tab" };
  return { ok: true, pane, tab };
}

/**
 * The pane a split made: run() answers nothing, so it is the one pane in
 * the screen's tab listed after the split and not before. None or several
 * is refused: the panel then does nothing more.
 * @returns {{ok: true, pane: string|number} | {ok: false, error: string}}
 */
export function findNewPane(before, after, tab) {
  if (!Array.isArray(before) || !Array.isArray(after)) return { ok: false, error: "herdr-app's panes are not a list" };
  const old = new Set(before.filter(isPlainObject).map((e) => e.pane));
  const added = after.filter((e) => isPlainObject(e) && isId(e.pane) && !old.has(e.pane) && e.tab === tab);
  if (added.length !== 1) return { ok: false, error: `the panel's new pane is not one pane (${added.length})` };
  return { ok: true, pane: added[0].pane };
}

/** How many times the view looks for the split's new pane, and how long it waits between looks. */
export const SPLIT_LOOKS = 10;
export const SPLIT_LOOK_MS = 100;

/**
 * One look for the split's new pane. herdr-app applies a split after run()
 * returns, so the pane may not be listed yet: with none added, keep waiting
 * until `looks` reaches `max`, then give up. Several added is ambiguous:
 * give up at once.
 * @param {number} looks the looks made so far, this one included (1 for the first)
 * @returns {{state: "seen", pane: string|number} | {state: "wait"} | {state: "give_up", error: string}}
 */
export function lookForNewPane(before, after, tab, looks, max = SPLIT_LOOKS) {
  const got = findNewPane(before, after, tab);
  if (got.ok) return { state: "seen", pane: got.pane };
  if (Array.isArray(before) && Array.isArray(after)) {
    const old = new Set(before.filter(isPlainObject).map((e) => e.pane));
    const added = after.filter((e) => isPlainObject(e) && isId(e.pane) && !old.has(e.pane) && e.tab === tab);
    if (added.length > 1) return { state: "give_up", error: got.error };
  }
  if (looks < max) return { state: "wait" };
  return { state: "give_up", error: `${got.error} after ${looks} looks` };
}

/**
 * Look for the split's new pane until lookForNewPane says seen or give up,
 * waiting SPLIT_LOOK_MS between looks with the given timer, `after(ms,
 * callback)` (in herdr-app, cx.timer.after; a stand-in in the tests).
 * `stop()` true ends the wait at once (the settings changed).
 * @returns {Promise<{state: "seen", pane: string|number} | {state: "give_up", error: string} | {state: "stopped"}>}
 */
export async function waitForNewPane({ before, tab, listPanes, after, stop = () => false, max = SPLIT_LOOKS }) {
  if (typeof after !== "function") return { state: "give_up", error: "no timer to wait for the panel's new pane" };
  for (let looks = 1; ; looks++) {
    if (stop()) return { state: "stopped" };
    const seen = lookForNewPane(before, listPanes(), tab, looks, max);
    if (seen.state !== "wait") return seen;
    await new Promise((resolve) => after(SPLIT_LOOK_MS, () => resolve()));
  }
}

/** Whether a pane is listed by panes(); null when the list cannot be read. */
export function isPaneListed(entries, pane) {
  if (!Array.isArray(entries)) return null;
  return entries.some((e) => isPlainObject(e) && e.pane === pane);
}

/**
 * The panel's next state. Only open leaves closed: opening always gives the
 * half, in the panel's own pane, whether or not the secretary has a pane of
 * its own elsewhere. A Refresh (model) or a key never changes the panel;
 * gone (its pane is no longer listed: the person closed it with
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
 * `pane` is the panel's own pane (the one it made), `panelPane` the
 * screen's pane. Open splits below the screen's pane (the new pane is then
 * found by findNewPane and filled by showPlan); Half/Whole zoom and Close
 * removes the panel's own pane only. The secretary's own pane is never an
 * argument.
 * @returns {{name: string, args: object}[]}
 */
export function panelPlan({ before, after, event, address, pane, panelPane }) {
  if (!isAddress(address)) return [];
  const type = event && event.type;
  const hasPane = isId(pane);
  if (type === "open") {
    if (before.size === "closed" && after.size === "half" && isId(panelPane)) {
      return [{ name: "pane.split", args: { direction: "down", pane: panelPane } }];
    }
    return [];
  }
  if (type === "size") {
    // pane.zoom toggles the whole size.
    if (before.size !== after.size && before.size !== "closed" && after.size !== "closed" && hasPane) {
      return [{ name: "pane.zoom", args: { pane } }];
    }
    return [];
  }
  if (type === "close") {
    if (before.size !== "closed" && before.made && hasPane) return [{ name: "pane.close", args: { pane } }];
    return [];
  }
  return [];
}

/**
 * After the split: show the secretary's terminal in the panel's new pane
 * (in place of that pane's own shell; the secretary's own pane stays where
 * it is) and move the input to that pane by its id.
 * @returns {{name: string, args: object}[]}
 */
export function showPlan(address, pane) {
  if (!isAddress(address) || !isId(pane)) return [];
  return [
    { name: "terminal.show", args: { terminal: address, pane } },
    { name: "pane.focus", args: { pane } },
  ];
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
