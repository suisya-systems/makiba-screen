// The conversation panel (Issue #1): the secretary's terminal shown by
// herdr-app in a pane at the foot of the centre, opened only by the person.
//
// Plain JavaScript with no herdr-app import, so it runs under node (see
// tests/conversation.test.js). The view (main.js) reads herdr-app's
// terminals() and panes(), and runs the commands panelPlan() returns.
//
// Only the secretary's terminal is ever shown: its name comes from
// model.conv alone, and it must be the one terminal of that name on the
// machine the settings name. The screen plans only the layout commands in
// PANEL_COMMANDS: never a kill, a pane close, a send or keys. Nothing is
// typed into any terminal, and the frame handles no key of the panel:
// Escape and every other key go to the terminal (herdr-app's own).
import { SECRETARY_STATES } from "./frame.js";

/** The herdr-app commands the panel may run, and no other. */
export const PANEL_COMMANDS = Object.freeze(["terminal.keep", "pane.focus", "pane.zoom", "terminal.park"]);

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

/**
 * The pane that shows a terminal, among herdr-app's panes(): null when the
 * terminal has none. Several, or a list that is not one, is refused.
 * @returns {{ok: true, pane: string|number|null} | {ok: false, error: string}}
 */
export function findPane(entries, address) {
  if (!Array.isArray(entries)) return { ok: false, error: "herdr-app's panes are not a list" };
  const shown = entries.filter((e) => isPlainObject(e) && e.terminal === address);
  if (shown.length > 1) return { ok: false, error: "the secretary's terminal is in several panes" };
  if (shown.length === 0) return { ok: true, pane: null };
  const pane = shown[0].pane;
  if (!(isName(pane) || Number.isInteger(pane))) return { ok: false, error: "the secretary's pane has no id" };
  return { ok: true, pane };
}

/**
 * The panel's next state. Only open leaves closed, and only when the panel
 * makes the pane (no pane listed yet): opening always gives the half. With
 * the secretary's pane already on screen, open only moves the input to it.
 * A Refresh (model) or a key never changes the panel; gone (the pane is no
 * longer listed: the person closed it with herdr-app's own controls) closes.
 * @param {{size: string, made: boolean}} state
 * @param {{type: string, paneListed?: boolean, size?: string}} event
 */
export function panelStep(state, event) {
  const s = state && typeof state.size === "string" ? state : PANEL_CLOSED;
  const type = event && event.type;
  if (type === "open") {
    if (s.size !== "closed" || event.paneListed) return s;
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
 * @returns {{name: string, args: object}[]}
 */
export function panelPlan({ before, after, event, address, pane }) {
  if (!isAddress(address)) return [];
  const type = event && event.type;
  const hasPane = pane !== null && pane !== undefined;
  if (type === "open") {
    if (before.size === "closed" && after.size === "half") {
      return [
        { name: "terminal.keep", args: { terminal: address, place: "down" } },
        { name: "pane.focus", args: { terminal: address } },
      ];
    }
    if (before.size === "closed" && after.size === "closed" && hasPane) {
      return [{ name: "pane.focus", args: { pane } }];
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
    // Only a pane the panel made is parked; the terminal keeps running.
    if (before.size !== "closed" && before.made) return [{ name: "terminal.park", args: { terminal: address } }];
    return [];
  }
  return [];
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
