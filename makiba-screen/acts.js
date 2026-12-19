// Answering a pending entry from the screen, on the person's press (Issue #95).
//
// Plain JavaScript with no herdr-app import, so it runs under node (see
// tests/acts.test.js). main.js draws what actControls gives in each answer
// card, feeds actReduce its events and runs the commands it gives through
// createActor, with herdr's exec.
//
// The owner widened the press-to-send exception (#95, slice 1) to one more
// constant argument vector: on the person's press of "Answer yes" or
// "Answer no" on an answer card, then of "Send yes" or "Send no" in the
// confirmation that opens in the card, the screen runs `makiba answer <id>
// yes|no` once: the makiba program through the prefix and on the machine of
// `makiba screen model` (answer.js planVerb), then the constant `answer`,
// the entry's id and the constant answer. Only an entry whose model line
// (answers.entries[].lines.yes or .no) is exactly that command is offered.
// No other argument (but the person's own note, answer-note.js, Issue #100),
// no shell line, no text from the model. One run at a
// time, never retried; nothing runs on render, refresh, timer or focus.
// After it ends, the outcome is shown and the model is read once (after a
// read already out, if there is one).
//
// Issue #243 adds a third constant answer, `explain` (makiba#2173): "Explain
// more" on the card, then "Ask for more" in its confirmation, runs `makiba
// answer <id> explain` (with the note when there is one), offered only where
// the entry's lines.explain is exactly that command. The entry stays open.
import { planVerb } from "./answer.js";
import { fillWord, readConfirmWords, readExplainWords } from "./answer-words.js";
import { readExplainState } from "./explain.js";
import { readResumes, resumeOffer } from "./resume.js";
import { exitDetail, rejectionDetail } from "./send.js";

/** The answers, in the order their buttons are drawn. */
export const ANSWERS = Object.freeze(["yes", "no", "explain"]);

/** The run's cap in ms. */
export const ACT_TIMEOUT_MS = 60000;

// The screen's English, drawn when the model sends no words (answer-words.js).
const ENGLISH = readConfirmWords(null).words;
const EXPLAIN_ENGLISH = readExplainWords(null).words;

/** The English words before a failure's detail. */
export const ACT_WORDS = Object.freeze({
  failed: fillWord(ENGLISH.failed, { text: "" }),
});

const ID = /^[1-9][0-9]{0,9}$/;

function isEntryId(v) {
  return Number.isInteger(v) && v > 0 && ID.test(String(v));
}

// yes or no: the answers the secretary can recommend (#99).
function isAnswer(v) {
  return v === "yes" || v === "no";
}

// An answer the screen sends: yes, no or explain (#243).
function isActAnswer(v) {
  return isAnswer(v) || v === "explain";
}

function isPlainObject(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

/** The model's line an offered answer must carry, word for word. */
export function answerLine(id, answer) {
  return `makiba answer ${id} ${answer}`;
}

/**
 * Which answers each entry of the model offers (model.answers.entries): an
 * answer is offered only when the entry's id is a number and its line is
 * exactly `makiba answer <id> <answer>`. An unreadable entry offers nothing.
 * With it, the answer the secretary recommends (recommended_answer), null
 * when it is neither "yes" nor "no" (#99): it marks a button, and never
 * decides what is offered or sent. explain (#243): whether "Explain more"
 * is offered; waiting: whether the entry waits for that explanation
 * (explain.js readExplainState).
 * @returns {{id: number, yes: boolean, no: boolean, explain: boolean, waiting: boolean, recommended: "yes"|"no"|null}[]}
 */
export function readAnswerActs(model) {
  const a = isPlainObject(model) ? model.answers : undefined;
  const entries = isPlainObject(a) && Array.isArray(a.entries) ? a.entries : [];
  const out = [];
  const resumes = readResumes(model);
  for (const e of entries) {
    if (!isPlainObject(e) || !isEntryId(e.id)) continue;
    if (out.some((x) => x.id === e.id)) continue;
    const lines = isPlainObject(e.lines) ? e.lines : {};
    const waiting = readExplainState(e).waiting;
    // Issue #183: an entry that offers resume offers no yes or no.
    if (resumeOffer(resumes, e.id) !== null) {
      out.push({ id: e.id, yes: false, no: false, explain: false, waiting, recommended: null });
      continue;
    }
    out.push({
      id: e.id,
      yes: lines.yes === answerLine(e.id, "yes"),
      no: lines.no === answerLine(e.id, "no"),
      explain: Object.hasOwn(lines, "explain") && lines.explain === answerLine(e.id, "explain"),
      waiting,
      recommended: isAnswer(e.recommended_answer) ? e.recommended_answer : null,
    });
  }
  return out;
}

/**
 * readAnswerActs of a model whose answers list can be read, or null when
 * it cannot (no answers.entries array): an unreadable list says nothing
 * about which entries are gone (#121, the `seen` event).
 * @returns {{id: number, yes: boolean, no: boolean}[]|null}
 */
export function readAnswerList(model) {
  const a = isPlainObject(model) ? model.answers : undefined;
  if (!isPlainObject(a) || !Array.isArray(a.entries)) return null;
  return readAnswerActs(model);
}

/** The offer of one entry ({yes, no, explain}), or null when the model lists no such entry. */
export function answerOffer(acts, id) {
  if (!Array.isArray(acts)) return null;
  const o = acts.find((x) => isPlainObject(x) && x.id === id);
  return o ? { yes: o.yes === true, no: o.no === true, explain: o.explain === true } : null;
}

/** The answer the model recommends for one entry, or null (#99). */
export function answerRecommended(acts, id) {
  if (!Array.isArray(acts)) return null;
  const o = acts.find((x) => isPlainObject(x) && x.id === id);
  return o && isAnswer(o.recommended) ? o.recommended : null;
}

/**
 * The look of an answer card's control: "solid" for the recommended
 * answer's button (#99), so the card's one filled button is the act the
 * secretary recommends; null for every other control, whose look is look.js
 * controlLook's.
 */
export function answerCardLook(id, acts) {
  const a = actAction(id);
  return a !== null && a.type === "press" && answerRecommended(acts, a.id) === a.answer ? "solid" : null;
}

/** Whether args is exactly ["answer", "<id>", "yes"|"no"|"explain"]: the only vector the screen runs here. */
export function isAnswerVector(args) {
  return Array.isArray(args) && args.length === 3 && args[0] === "answer" && typeof args[1] === "string" && ID.test(args[1]) && isActAnswer(args[2]);
}

/**
 * The verb's arguments after the makiba program for an offered answer, or
 * null: built from constants and the checked id only.
 * @returns {string[]|null}
 */
export function answerVector(acts, id, answer) {
  if (!isEntryId(id) || !isActAnswer(answer)) return null;
  const offer = answerOffer(acts, id);
  if (offer === null || offer[answer] !== true) return null;
  const args = ["answer", String(id), answer];
  return isAnswerVector(args) ? args : null;
}

/**
 * Plan `makiba answer <id> yes|no` from the settings of `makiba screen model`.
 * @returns {{ok: true, run: {program: string, args: string[], on: string|null}} | {ok: false, error: string}}
 */
export function planAnswer(settings, args) {
  if (!isAnswerVector(args)) return { ok: false, error: "not an answer the screen runs" };
  return planVerb(settings, [...args]);
}

/**
 * One run of `makiba answer` per call, never a retry.
 * @param {{exec: Function, settings: () => object, timeout?: number, plan?: Function}} deps
 *   plan: the gate and plan of one vector (planAnswer, or answer-note.js's).
 */
export function createActor({ exec, settings, timeout = ACT_TIMEOUT_MS, plan: planOf = planAnswer }) {
  return {
    /** @returns {Promise<{ok: boolean, detail: string}>} */
    async run(args) {
      const plan = planOf(settings(), args);
      if (!plan.ok) return { ok: false, detail: plan.error };
      const { run } = plan;
      const opts = { timeout };
      if (run.on !== null) opts.on = run.on;
      try {
        const result = await exec(run.program, run.args, opts);
        // makiba's stdout is never shown (#118): a success is said in
        // words (actShownText), a failure by stderr's first line or the code.
        if (!!result && result.code === 0) return { ok: true, detail: "" };
        return { ok: false, detail: exitDetail({ code: result && result.code, stderr: result && result.stderr, stdout: "" }) };
      } catch (err) {
        return { ok: false, detail: rejectionDetail(err && typeof err.message === "string" ? err.message : String(err)) };
      }
    },
  };
}

const PRESS = /^answer-(yes|no|explain):([1-9][0-9]{0,9})$/;

/** The reducer event of a drawn act control's id, or null. */
export function actAction(id) {
  if (typeof id !== "string") return null;
  if (id === "act-cancel") return { type: "cancel" };
  if (id === "act-yes") return { type: "yes" };
  if (id === "act-dismiss") return { type: "dismiss" };
  const m = PRESS.exec(id);
  return m ? { type: "press", id: Number(m[2]), answer: m[1] } : null;
}

/** The act memory before any press (screen memory, lost on restart). */
export const ACT_START = Object.freeze({
  phase: "idle",
  id: null,
  answer: null,
  args: null,
  nextId: 1,
  runId: null,
  revision: 0,
  runRevision: null,
  shown: null,
  // Issue #121: read ends still owed before the read the run owes is over,
  // and whether a read started after it (see the `seen` event).
  shownWait: 0,
  shownLater: false,
  readOut: false,
  readQueued: false,
});

// No outcome shown, and nothing counted toward its end.
const NO_SHOWN = Object.freeze({ shown: null, shownWait: 0, shownLater: false });

/**
 * The act memory. Events:
 * - press {id, answer, args}: idle or confirming -> confirming that answer
 *   (the last outcome is dropped), only with the vector answerVector gave;
 * - cancel: confirming -> idle;
 * - yes {note}: confirming -> running, with the one command {type: "run", id,
 *   args}, and the note (#100) when there is one;
 * - done {id, ok, detail}: the run ended: idle; from the same settings, the
 *   outcome ({ok, detail, id, answer}: the answered entry's id and the
 *   answer sent) is shown and the
 *   model is read once: {type: "read"} now, or when the read already out
 *   ends;
 * - read_start / read_end: a read of the model went out / came back;
 * - read {acts}: a read was drawn; a confirmation whose answer the model no
 *   longer offers closes;
 * - seen {acts}: a read of the same settings came back and is drawn or
 *   unchanged from the drawing (acts null when unreadable): a success
 *   outcome ends once a read that started after the read the run owes
 *   lists no entry with the answered id (#121); a failure stays;
 * - settings_changed: the confirmation, the outcome and a read still owed
 *   are dropped; a run out shows nothing when it ends.
 * @returns {{state: object, commands: ({type: "run", id: number, args: string[]}|{type: "read"})[]}}
 */
export function actReduce(state, event) {
  const s = state || ACT_START;
  const none = { state: s, commands: [] };
  if (!event || typeof event !== "object") return none;
  switch (event.type) {
    case "press":
      if (s.phase === "running" || !isEntryId(event.id) || !isActAnswer(event.answer) || !isAnswerVector(event.args)) return none;
      if (event.args[1] !== String(event.id) || event.args[2] !== event.answer) return none;
      return { state: { ...s, phase: "confirming", id: event.id, answer: event.answer, args: [...event.args], ...NO_SHOWN }, commands: [] };
    case "cancel":
      return s.phase === "confirming" ? { state: { ...s, phase: "idle", id: null, answer: null, args: null }, commands: [] } : none;
    case "yes": {
      if (s.phase !== "confirming" || !isAnswerVector(s.args)) return none;
      const runId = s.nextId;
      return {
        state: { ...s, phase: "running", nextId: runId + 1, runId, runRevision: s.revision },
        commands: [{ type: "run", id: runId, args: [...s.args], ...(typeof event.note === "string" ? { note: event.note } : {}), ...(typeof event.control === "string" ? { control: event.control } : {}) }],
      };
    }
    case "done": {
      if (s.phase !== "running" || event.id !== s.runId) return none;
      const ended = { ...s, phase: "idle", id: null, answer: null, args: null, runId: null, runRevision: null };
      if (s.runRevision !== s.revision) return { state: ended, commands: [] };
      // The answered entry's id too: the outcome is drawn in its card (#95);
      // and the answer sent, which a success line says (#118).
      const shown = { ok: event.ok === true, detail: typeof event.detail === "string" ? event.detail : "", id: s.id, answer: s.answer };
      // #121: with a read out, that read ends first, then the owed one.
      if (s.readOut) return { state: { ...ended, shown, shownWait: 2, shownLater: false, readQueued: true }, commands: [] };
      return { state: { ...ended, shown, shownWait: 1, shownLater: false }, commands: [{ type: "read" }] };
    }
    case "dismiss":
      // Issue #125: the person puts a failure line away; nothing runs.
      return s.shown !== null && s.shown.ok !== true ? { state: { ...s, ...NO_SHOWN }, commands: [] } : none;
    case "read_start":
      return { state: { ...s, readOut: true, shownLater: s.shownLater || (s.shown !== null && s.shownWait === 0) }, commands: [] };
    case "read_end": {
      const shownWait = Math.max(0, s.shownWait - 1);
      if (s.readQueued) return { state: { ...s, readOut: false, readQueued: false, shownWait }, commands: [{ type: "read" }] };
      return { state: { ...s, readOut: false, shownWait }, commands: [] };
    }
    case "seen": {
      const sh = s.shown;
      if (!sh || sh.ok !== true || s.shownLater !== true || !Array.isArray(event.acts)) return none;
      // #243: an entry that waits for the explanation asked for says so on
      // its own card, so the outcome ends while it is still listed.
      const listed = event.acts.find((x) => isPlainObject(x) && x.id === sh.id);
      if (listed !== undefined && !(sh.answer === "explain" && listed.waiting === true)) return none;
      return { state: { ...s, ...NO_SHOWN }, commands: [] };
    }
    case "read":
      if (s.phase !== "confirming") return none;
      if (answerVector(event.acts, s.id, s.answer) !== null) return none;
      return { state: { ...s, phase: "idle", id: null, answer: null, args: null }, commands: [] };
    case "settings_changed":
      return {
        state: {
          ...s,
          phase: s.phase === "confirming" ? "idle" : s.phase,
          id: s.phase === "confirming" ? null : s.id,
          answer: s.phase === "confirming" ? null : s.answer,
          args: s.phase === "confirming" ? null : s.args,
          revision: s.revision + 1,
          ...NO_SHOWN,
          readQueued: false,
        },
        commands: [],
      };
    default:
      return none;
  }
}

/**
 * What one answer card draws for its entry, under the question: the
 * confirmation (its line and Cancel, then Send), the running line, or the
 * offered buttons; nothing for an entry that offers no answer.
 * @param {object} state the act memory
 * @param {number} id the card's entry id
 * @param {{yes: boolean, no: boolean}|null} offer answerOffer's
 * @param {"yes"|"no"|null} recommended answerRecommended's (#99): the
 *   confirmation says it
 * @param {object} explainWords answer-words.js readExplainWords's words (#243)
 * @returns {{text: string|null, recommended?: string|null, controls: {id: string, words: string}[]}}
 */
export function actControls(state, id, offer, recommended = null, words = ENGLISH, explainWords = EXPLAIN_ENGLISH) {
  const s = state && typeof state === "object" ? state : ACT_START;
  const explain = s.answer === "explain";
  if (s.phase === "confirming" && s.id === id) {
    return {
      text: explain ? fillWord(explainWords.confirm, { id }) : words[`line_${s.answer}`].split("{id}").join(String(id)),
      // #243: a recommendation is of yes or no; asking for more is not one.
      recommended: !explain && isAnswer(recommended) ? words[`recommended_${recommended}`] : null,
      controls: [
        { id: "act-cancel", words: words.cancel },
        { id: "act-yes", words: explain ? explainWords.send : words[`send_${s.answer}`] },
      ],
    };
  }
  if (s.phase === "running" && s.id === id) return { text: fillWord(explain ? explainWords.running : words.running, { id }), controls: [] };
  if (s.phase === "running" || !offer || !isEntryId(id)) return { text: null, controls: [] };
  return {
    text: null,
    controls: ANSWERS.filter((a) => offer[a] === true).map((a) => ({ id: `answer-${a}:${id}`, words: a === "explain" ? explainWords.control : words[`card_${a}`] })),
  };
}

/**
 * Where the answers part draws the last outcome, besides the foot: "card"
 * in the card of the entry answered, when that card is drawn; "top" once
 * at the top of the part when it is not (a real answer removes the entry at
 * the one read after, or the filter hides its card); null with no outcome.
 * @param {object|null} shown the act memory's outcome
 * @param {number[]} drawnIds the ids of the answer cards drawn
 * @returns {"card"|"top"|null}
 */
export function actShownPlace(shown, drawnIds) {
  if (!shown || typeof shown !== "object") return null;
  return Array.isArray(drawnIds) && drawnIds.includes(shown.id) ? "card" : "top";
}

/** Whether the word that says how a run ended is of the explain words (#243): a success of "explain". */
export function actShownExplained(shown) {
  return shown.ok === true && shown.answer === "explain";
}

/** The key of the word that says how a run ended (in the explain words when actShownExplained). */
export function actShownKey(shown) {
  if (actShownExplained(shown)) return "ok";
  return shown.ok === true ? `ok_${shown.answer}` : "failed";
}

/**
 * The outcome line of the last run, or null: a success in words from what the
 * screen sent, never makiba's stdout (#118), a failure with its detail.
 */
export function actShownText(shown, words = ENGLISH, explainWords = EXPLAIN_ENGLISH) {
  if (!shown || typeof shown !== "object") return null;
  const from = actShownExplained(shown) ? explainWords : words;
  return fillWord(from[actShownKey(shown)], { id: shown.id, text: typeof shown.detail === "string" ? shown.detail : "" });
}
