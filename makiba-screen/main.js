// makiba screen: the frame base (Issue #3), the organization band and the
// secretary's line (Issue #2).
//
// A read-only herdr-app view. On open and on Refresh it runs
// `makiba screen model` once (no overlap, no retry) with the program, machine
// and prefix the person set (and, while open, once every 15 s in place:
// Issues #101, #220, reread.js), checks the interface, and draws the band of the
// whole organization, the secretary's line, the top line under the header
// (Issue #26, top.js: the model's words, never raw `key: value` lines) and
// the other model parts as placeholders. Its one exception to read-only (Issue #17,
// send.js): a press by the person on one of four controls sends a fixed
// line with `makiba send secretary`. It runs no other makiba verb that
// changes state, never builds a shell line and never types into a terminal.
// The reading and checking of the answer is in answer.js and frame.js.
//
// The conversation panel (Issue #1): on the person's press only, it runs
// herdr-app's layout commands (conversation.js PANEL_COMMANDS: terminal.park,
// terminal.keep, pane.focus, pane.resize) to show the secretary's terminal
// right below the screen's pane; the secretary has no tab of its own. Close
// parks it (it keeps running). Nothing opens the panel by itself, and the
// frame handles no key of that pane. Once open, the panel keeps Quarter,
// Half, Whole and Close while its pane is on screen, whatever a Refresh says
// (Issue #9; it opens at Quarter, Issue #120).
// The keyboard (Issue #12): the screen's root holds the focus handle and is a
// tab stop, so herdr-app's pane.go onto the screen ("focusable" in mod.json)
// and Tab from the program or prefix field both reach it. While the root
// itself holds the keyboard, Left/Right choose a control of the panel line
// and Enter presses it (conversation.js screenKey); a key typed in a field
// presses nothing. Tab stays on the screen (conversation.js tabKey): the
// window's Tab order spans all of herdr-app, so the screen binds Tab in its
// own key context and moves the cursor among the controls it draws.
// Answer cards and range rows (Issue #6, read in cards.js): "Discuss it
// first" and "Ask to change it" open the panel through its open event.
// The ready part (Issue #15, read in ready.js): in one column, more than six
// rows scroll in their own box of fixed height, which follows the keys'
// cursor (ScrollHandle). In columns (Issue
// #66, reveal.js) the rows are direct children of their column, which
// follows the cursor instead.
// Sending (Issue #17, send.js): a press of "Ask the secretary to look",
// "Discuss it first", "Ask to change it" or "Ask to start" sends its fixed
// message once with `makiba send secretary`; what was sent, or that it was
// not, is shown under the secretary's line.
// The failures band (Issue #27, read in failures.js, drawn by
// failures-view.js) is drawn under the organization band; its
// act.ask_look sends as the band's does.
// The views band (Issue #31, read in views.js, drawn by views-view.js): each
// view's count and its failed or needs-you mark; the entries are not controls,
// but the issues entry's two lines open their lists in place (Issue #107,
// issue-lists.js): the screen's own state, it sends nothing.
// The Task history view (Issue #70, history.js): in columns the sidebar's
// Task history entry shows the task ids of the model; the person's press of
// one runs the read verb `makiba screen history --task <id>` once (and once
// more on Refresh while it is shown). It changes nothing and sends nothing.
// The project filter (Issue #69, project-filter.js): in columns the sidebar's
// project entries filter the parts that carry a project to one repository;
// the screen's own state, it sends nothing and runs no verb.
import { View, div } from "gpui-kit";
import { v_flex, h_flex, TextView, InputState, Input, ScrollHandle } from "gpui-base";
import * as gpuiBase from "gpui-base";
import * as herdr from "herdr";
import { exec, machines, theme as hostTheme, checking, run, terminals, panes, settings, nextCommand } from "herdr";
import {
  INTERFACE_WORDS,
  parsePrefix,
  createRefresher,
  loadSettings,
  saveSettings,
} from "./answer.js";
import { frameView } from "./frame.js";
import {
  PANEL_COMMANDS,
  PANEL_START,
  findSecretary,
  OPEN_LOOK_MS,
  panelAim,
  panelReduce,
  besideFocused,
  chosenSize,
  commandWanted,
  panelLine,
  readFailedWords,
  failedText,
  screenKey,
  panelHeld,
  tabKey,
  SCREEN_KEY_CONTEXT,
  TAB_NEXT,
  TAB_PREV,
  TAB_BINDINGS,
} from "./conversation.js";
import {
  DRAWN_PARTS as CARD_PARTS,
  sentStart,
  sentAfterRead,
  secretaryText,
  discussingAfter,
  markDiscussing,
  controlAction,
  readAnswers,
  readRanges,
  discussMessage,
  changeMessage,
  totalWordsOf,
} from "./cards.js";
import { READY_PARTS, readyRowAt } from "./ready.js";
import { OTHERS_PARTS } from "./others.js";
import { ONE_OFF_PARTS } from "./oneoff.js";
import { renderOneOff } from "./oneoff-view.js";
import { FAILURES_PARTS } from "./failures.js";
import { renderFailures } from "./failures-view.js";
import { PROJECT_PARTS, readProjects } from "./projects.js";
import { SEEN_START, UNSEEN_FIRST, allAction, allId, createMarker, openAction, openId, openTarget, readPhase, readUnseen, seenAction, seenButton, seenId, seenReduce } from "./phase.js";
import { span as projectSpan } from "./projects-view.js";
import { STALE_START, staleRead, staleWords } from "./stale.js";
import { TALK_START, talkAction, talkDraw, talkReduce } from "./talk.js";
import { pressMessage, createSender, sendReduce, sendShownText, sendDetailText, SEND_START } from "./send.js";
import { toneColor, BODY_SCROLL_INDEX } from "./top.js";
import { PR_PARTS } from "./prs.js";
import { renderPullRequests } from "./prs-view.js";
import { prOpenAction, openPress, taskPage, PR_OPEN_WORDS } from "./pr-open.js";
import { VIEWS_PARTS, readViews } from "./views.js";
import { viewsElement as drawViews } from "./views-view.js";
import { issueListAction } from "./issue-lists.js";
import { PICK_START, pickReduce, rangeList, rangeListRowAt, shownSelected, pickAim, drawCursor } from "./range-pick.js";
import { foldAction, foldToggle } from "./range-card.js";
import { layoutMode, layoutRegions, partShown, BUILD_ORDER, SIDEBAR_PX, WATCH_PX } from "./layout.js";
import {
  restartHint,
  createRestarter,
  restartAction,
  restartReduce,
  restartControls,
  restartShownText,
  bandHasRestartRow,
  RESTART_START,
} from "./restart.js";
import { UPDATE_START, behindWords, buildWords, createUpdateRunner, readUpdate, updateAction, updateBusy, updateDraw, updateReduce, updateStatus, updateTypedWords } from "./update.js";
import { RESUME_START, createResumeRunner, readResumes, resumeAction, resumeBusy, resumeDraw, resumeMark, resumeOffer, resumeReduce, resumeShownPlace, resumeShownText, resumeTypedWords } from "./resume.js";
import { isAnswerControl, keptAfter, keptFor, keptSeen, keyControlName, noteLine, notedVector, planNotedAnswer, readNote, viaVector } from "./answer-note.js";
import { ACT_START, actAction, actControls, actReduce, actShownExplained, actShownKey, actShownPlace, actShownText, answerCardLook, answerOffer, answerRecommended, answerVector, createActor, readAnswerActs, readAnswerList } from "./acts.js";
import { fillWord, readConfirmWords, readExplainWords, wordMarks } from "./answer-words.js";
import { readExplainWaiting } from "./explain.js";
import { FACE, FOLDED, afterLine, commandElements, readAfterStep, answerFoldAction, answerFoldId, cardWordMarks, copyAction, copyId, outcomeKey, partLine, readAnswerParts, readCardWords, readShell, sentKeys } from "./answer-parts.js";
import { issueLine } from "./issue.js";
import { SETTINGS_START, SETTINGS_WORDS, createSettingRunner, createWaker, dropScreen, readSettings, screenToken, settingsBusy, settingsHold, settingsReduce, settingsTakes } from "./settings.js";
import { SettingsDialog } from "./settings-view.js";
import { readSummary, summaryAction, summaryId, summaryLabel } from "./summary.js";
import {
  RANGE_APPROVE_START,
  createRangeApprover,
  rangeApproveAction,
  rangeApproveBusy,
  rangeApproveDraw,
  rangeApproveReduce,
  rangeMark,
  rangeOffer,
  rangeShownPlace,
  rangeShownText,
  rangeTypedWords,
  readRangeApprovals,
} from "./range-approve.js";
import { issueOpenAction, issueOpenUrl, readWaitingRanges, repoOf } from "./range-waiting.js";
import { readReport, reportIssueUrl } from "./range-report.js";
import { RANGE_END_START, createRangeEnder, rangeEndAction, rangeEndBusy, rangeEndDraw, rangeEndReduce, rangeEndShownText, readDrafts } from "./range-end.js";
import { handMergeAction, modelLanguage, readHandMerges } from "./hand-merges.js";
import { mergeFoldAction, mergeFolds } from "./merge-card.js";
import { SETUP_START, SETUP_WORDS, createSetupRunner, readSetups, setupAction, setupBusy, setupDraw, setupFields, setupOffer, setupReduce, setupRepos, setupShownPlace, setupShownText } from "./setup.js";
import {
  MERGE_APPROVE_START,
  createMergeApprover,
  mergeApproveAction,
  mergeApproveBusy,
  mergeApproveDraw,
  mergeApproveReduce,
  mergeCardAct,
  mergeEntryIds,
  mergeOffer,
  mergeShownPlace,
  mergeShownText,
  mergeTypedWords,
  readMergeApprovals,
} from "./merge-approve.js";
import { CENTRE_START, centreReduce, sidebarAction, selectRegions, rangeEntries, viewEntries } from "./sidebar.js";
import { toneColor as viewToneColor } from "./views.js";
import { ENDED_OPEN_WORDS, labelledRange } from "./range-label.js";
import { readLine, readHeading, readTiles, readUpdated, tagLook, entryRows, itemRows, convRow, headingCount } from "./structure.js";
import { ROW_PIECES, unsaid } from "./row-words.js";
import { DISMISS_WORD, dismissWord } from "./outcome.js";
import { screenTheme, groundColor, lookOf, markColor, topLook, secretaryLook, rangeLook, rangeItemLook, failureLook, controlLook, buttonPaint, fieldPaint } from "./look.js";
import { INDENT, SPACE, barCell, card, chosenBar, pressable, roundLabel } from "./parts.js";
import { actionRow, labelRow } from "./card-actions.js";
import { CONFIRM_SPACE, confirmGroups, confirmUnderRule } from "./confirm-space.js";
import { HISTORY_START, historyReduce, historyAction, historyOpen, historyOpenId, historyTasks, historyView, createHistoryReader } from "./history.js";
import {
  FILTER_START,
  filterReduce,
  projectAction,
  projectSlugAt,
  activeSlug,
  shownParts,
  projectEntries,
  filterStateText,
  wholeOrgLabel,
} from "./project-filter.js";
import { MENU_ID, chosenRow, menuBoxed, menuKey, menuReveal } from "./project-menu.js";
import { columnChildren, readyBoxed, readyReveal, readyShown, READY_ALL_ID } from "./reveal.js";
import { rangeListBoxed, rangeListReveal, questionBoxed, sendBoxed } from "./boxes.js";
import { moreBelow, CENTRE_END_MS, MORE_BELOW_ID, MORE_BELOW_WORDS } from "./more-below.js";
import { REREAD_MS, SETTLE_MS, tickWants, actsBusy, readKey, inPlaceApply, keepCursor, settleAim } from "./reread.js";
import { TAB_NAME, tabsToName } from "./tab-name.js";
import { COST_PARTS, costWords, taskCostLine } from "./cost.js";
import { CostWindow } from "./cost-view.js";

// The Tab bindings go into the app's keymap once per load of the mod, not
// once per copy of the screen (they apply only under SCREEN_KEY_CONTEXT).
let tabKeysBound = false;

// Whether this herdr-app gives the panel's commands: without them the line
// says where the conversation is and the rest of the screen works as before.
function panelAvailable() {
  return typeof run === "function" && typeof terminals === "function" && typeof panes === "function";
}

// The only place the panel reaches herdr-app's layout. Each step is checked
// against PANEL_COMMANDS again; nothing else is run, nothing is typed.
async function runPanel(steps) {
  for (const step of steps) {
    if (!PANEL_COMMANDS.includes(step.name)) throw new Error(`not a panel command: ${step.name}`);
    // herdr-app keeps a terminal beside the focused pane: a keep beside runs
    // only while that pane is still the screen's (Issue #205).
    if (step.name === "terminal.keep" && step.args && step.args.place === "right" && !besideFocused(focusedPane(), listPanes())) {
      throw new Error("the screen is not focused");
    }
    // Before the secretary's terminal joins the screen's tab (Issue #217).
    if (step.name === "terminal.keep") nameScreenTabs();
    await run(step.name, step.args);
  }
}

// Names each tab of the screen's own that nobody named (Issue #217,
// tab-name.js). Where herdr-app refuses, the tab stays unnamed and nothing
// else changes.
function nameScreenTabs() {
  try {
    const spaces = typeof herdr.spaces === "function" ? herdr.spaces() : null;
    for (const id of tabsToName(listPanes(), spaces)) run("tab.rename", { id, name: TAB_NAME });
  } catch {
    // The panel and the screen work without the name.
  }
}

// The focused pane (herdr-app's focused().pane), or null when it cannot be read.
function focusedPane() {
  try {
    const f = typeof herdr.focused === "function" ? herdr.focused() : null;
    return f && f.pane != null ? f.pane : null;
  } catch {
    return null;
  }
}

// The person's app zoom: size reports are window px, divided by it to give
// the px of zoom 1 that pane.resize and KEEP_PX use.
function appZoom() {
  try {
    const z = Number(settings().zoom);
    return Number.isFinite(z) && z > 0 ? z : 1;
  } catch {
    return 1;
  }
}

function listTerminals() {
  try {
    return terminals();
  } catch {
    return undefined;
  }
}

function listPanes() {
  try {
    return panes();
  } catch {
    return undefined;
  }
}

// The key's name from on_key_down's event (gpui-kit's KeyEvent.key, e.g.
// "enter", "left", "tab").
function keyName(e) {
  return e && typeof e.key === "string" ? e.key : "";
}

function storage() {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

// Text from the verb's answer is shown as text, not read as markdown.
function plain(text) {
  return String(text).replace(/[\\`*_{}\[\]()#+\-.!|<>~]/g, (c) => `\\${c}`);
}

// "this computer" first, then herdr's machines, as the probe lists them.
function machineList() {
  let list = [];
  try {
    const got = machines();
    if (Array.isArray(got)) list = got.filter((m) => m && typeof m.name === "string" && m.name !== "");
  } catch {
    list = [];
  }
  return [{ name: null, layout: "ready" }, ...list];
}

// How often the screen looks for what its open Settings dialog asks (#197), in ms.
const DIALOG_LOOK_MS = 50;

// Issue #65: herdr-app ships Geist Mono (AGENTS.md, fonts).
const MONO = "Geist Mono";
// A monospace line drawn character by character (Issue #136): the least width of a
// character's cell, and the gap between two words, two cells.
const CELL_PX = 9;
const GAP_WORDS = 2 * CELL_PX;

// Issue #87: the cells a history bar draws beside the model's words for more.
const HISTORY_CELLS = 16;

// A heading's weight (body text is at the regular 400).
const HEADING_WEIGHT = 600;

// The parts' own drawers, kept under these names so renderBody can route
// them through drawn() (Issue #65).
const drawFailures = renderFailures;
const drawOneOff = renderOneOff;
const drawPullRequests = renderPullRequests;

// herdr's theme() with the screen's own meaning colours over it (look.js).
// A render asks for it several times per row, and herdr-app interrupts a
// render that runs too long, so it is worked out once per render (Issue
// #186): drawTheme holds it only while render() runs.
let drawing = false;
let drawTheme = null;
function theme() {
  if (!drawing) return screenTheme(hostTheme());
  return (drawTheme ??= screenTheme(hostTheme()));
}

// A scrolling area with a bar of a mode of its own (gpui-kit.d.ts,
// ScrollbarMode): "always" stays in view while there is more than fits
// (Issue #134), where a bar that overflow_y_scrollbar() paints follows the
// theme and may hide at rest. The centre pane asks for "hover", shown only
// while it is scrolled or hovered, and says that more lies below with a
// marker of its own (Issue #229, more-below.js). The bar finds the area by
// its id, which must scroll by overflow_y_scroll() (gpui-kit.d.ts,
// Scrollbar). Scrollbar is read from the module's namespace, so a host
// without it still draws the area.
function scrollWithBar(id, area, mode = "always") {
  const bar = gpuiBase.Scrollbar;
  return v_flex()
    .relative()
    .flex_1()
    .min_h_0()
    .child(area)
    .when(bar !== undefined, (el) => el.child(bar.vertical(id).absolute().inset_0().mode(mode)));
}

// The parts of the one column (Issue #65, round 3: each part a card on the
// ground, as in columns): child(x) stands x in a card of its own; child(x,
// OWN_BOXES) adds x as it is, for the parts that draw their own boxes or
// stand on the ground in columns too (renderColumns columnBox: answers,
// failures, placeholders; the band, which has its own bordered box;
// the foot's card of the secretary, send and panel lines). `when` hands the
// stack itself to its branch; `el` is the element built.
const OWN_BOXES = true;
function cardStack(el, t) {
  const stack = {
    child(x, own = false) {
      el = el.child(own ? x : card(v_flex(), t).child(x));
      return stack;
    },
    when(c, f) {
      if (c) f(stack);
      return stack;
    },
    get el() {
      return el;
    },
  };
  return stack;
}

// The readers' marks of what they cannot read ("not in the model: …",
// "unreadable: …") ride inside the words a row replaces; a row keeps each
// such line under it (Issue #65), so no mark goes unsaid.
const DIAGNOSTIC = /not in the model|unreadable|not readable/;
function diagnostics(...texts) {
  return texts.filter((x) => typeof x === "string" && DIAGNOSTIC.test(x));
}

// A range's total of tasks (Issues #73, #83) beside a row drawn from the
// model: its readable total_words, when the row's detail does not already
// say them (an absent or unreadable one reaches the row as a mark, through
// diagnostics of the range's text).
function rowTotals(g, row) {
  return totalWordsOf(g).filter((w) => !DIAGNOSTIC.test(w) && !(typeof row.detail === "string" && row.detail.includes(w)));
}

// The colour of one Issue cell of a range's bar (ranges[].band.cells).
function cellColor(place, t) {
  const key = rangeItemLook(place);
  if (key !== null) return markColor(key, t);
  return t.input ?? t.border;
}

export default class MakibaScreen extends View {
  init(_props, cx) {
    // Issue #197: the copy in the Settings dialog's overlay only draws the
    // dialog of the screen that opened it; it reads and runs nothing itself.
    const given = typeof herdr.props === "function" ? herdr.props() : null;
    if (given && typeof given.settings === "string") {
      this.dialog = new SettingsDialog(this, given, { div, v_flex, h_flex, InputState, theme, machineList, scrollWithBar, props: herdr.props, closeOverlay: herdr.closeOverlay }, cx);
      return;
    }
    // Issue #274: likewise the copy in the cost window's overlay.
    if (given && typeof given.cost === "string") {
      this.dialog = new CostWindow(this, given, { div, v_flex, h_flex, theme, scrollWithBar, zoom: appZoom, props: herdr.props, closeOverlay: herdr.closeOverlay }, cx);
      return;
    }
    // The open cost windows (Issue #274, costRedraw).
    this.costWindows = [];
    // The settings (settings.js): the last read of them and its words, the
    // memory, the one runner (run only from settingsRun), the open dialogs,
    // and whether this copy has closed.
    this.settingsRead = null;
    this.settingsWords = null;
    this.settingsState = SETTINGS_START;
    this.settingRunner = createSettingRunner({ exec });
    this.dialogs = [];
    this.closed = false;
    // What the dialog asked for, done in the screen's own task (dialogLoop).
    this.dialogAsks = [];
    this.dialogWaker = createWaker();
    this.dialogLooping = false;
    this.settings = loadSettings(storage());
    this.programInput = InputState.new({ placeholder: "/absolute/path/to/makiba", value: this.settings.program });
    this.prefixInput = InputState.new({ placeholder: '["wsl.exe", "-e"] or empty', value: this.settings.prefixText });
    this.programInput.on("change", (_e, cx) => this.keepFields(cx));
    this.prefixInput.on("change", (_e, cx) => this.keepFields(cx));
    this.runSettings = { program: this.settings.program, on: this.settings.on, prefix: [] };
    this.refresher = createRefresher({ exec, settings: () => this.runSettings });
    // The one sender of the screen (send.js): run only from sendPressed.
    this.sender = createSender({ exec, settings: () => this.runSettings });
    // The one marker (Issue #193, phase.js): run only from seenRun.
    this.marker = createMarker({ exec, settings: () => this.runSettings });
    this.seenState = SEEN_START;
    // The projects whose unseen rows are all drawn (screen memory).
    this.unseenAll = [];
    // The one restarter (Issue #75, restart.js): run only from restartRun.
    this.restarter = createRestarter({ exec, settings: () => this.runSettings });
    // The one actor (Issue #95, acts.js): `makiba answer`, run only from actRun.
    this.actor = createActor({ exec, settings: () => this.runSettings, plan: planNotedAnswer });
    // The one range approver (Issue #96, range-approve.js): `makiba screen
    // confirm`, then `makiba range approve … --yes`, run only from
    // rangeRun, with the settings copied at the press. The typed id's field.
    this.rangeApprover = createRangeApprover({ exec });
    // Turning down a proposed range (Issue #213, range-end.js): run only from endRun.
    this.rangeEnder = createRangeEnder({ exec });
    this.rangeInput = InputState.new({ placeholder: "" });
    // Whether the id field holds the keyboard, from its own focus and blur:
    // the root takes the keyboard back only from it, never from a settings
    // field the person is typing in.
    this.rangeHasKeys = false;
    this.rangeInput.on("focus", (_e, cx) => {
      this.rangeHasKeys = true;
      cx.notify();
    });
    this.rangeInput.on("blur", (_e, cx) => {
      this.rangeHasKeys = false;
      cx.notify();
    });
    // The one merge approver (Issue #103, merge-approve.js): `makiba screen
    // confirm`, then `makiba merge approve <id> --yes`, run only from
    // mergeRun, with the settings copied at the press; its typed id's field,
    // made after the range's, and whether that field holds the keyboard.
    this.mergeApprover = createMergeApprover({ exec });
    this.mergeInput = InputState.new({ placeholder: "" });
    this.mergeHasKeys = false;
    this.mergeInput.on("focus", (_e, cx) => {
      this.mergeHasKeys = true;
      cx.notify();
    });
    this.mergeInput.on("blur", (_e, cx) => {
      this.mergeHasKeys = false;
      cx.notify();
    });
    // The one registrar (Issue #112, setup.js): `makiba screen confirm`, then
    // `makiba setup … --yes`, run only from setupRun.
    this.setupRunner = createSetupRunner({ exec });
    // The answer's optional note (Issue #100, answer-note.js): its field, the
    // text in it, whether it holds the keyboard, and the note kept of an
    // answer that failed.
    this.noteInput = InputState.new({ placeholder: "" });
    this.noteText = "";
    this.noteHasKeys = false;
    this.noteKept = null;
    // Issue #259: how the press now handled came ("button" or "key:..."), or null.
    this.pressHow = null;
    this.noteInput.on("change", (_e, cx) => {
      this.noteText = String(this.noteInput.value() ?? "");
      cx.notify();
    });
    this.noteInput.on("focus", (_e, cx) => {
      this.noteHasKeys = true;
      cx.notify();
    });
    this.noteInput.on("blur", (_e, cx) => {
      this.noteHasKeys = false;
      cx.notify();
    });
    // Issues #136 and #140: typing redraws, so the line the id runs comes and goes; it runs nothing.
    this.rangeInput.on("change", (_e, cx) => cx.notify());
    this.mergeInput.on("change", (_e, cx) => cx.notify());
    // Writing to the secretary (Issue #137, talk.js): the field's text, and whether the field holds the keyboard.
    this.talkState = TALK_START;
    this.talkDrawn = false; // whether the last render drew the field
    this.talkInput = InputState.new({ placeholder: "" });
    this.talkHasKeys = false;
    this.talkInput.on("focus", (_e, cx) => {
      this.talkHasKeys = true;
      cx.notify();
    });
    this.talkInput.on("blur", (_e, cx) => {
      this.talkHasKeys = false;
      cx.notify();
    });
    // The update (Issue #111, update.js): `makiba screen confirm`, then
    // `makiba upgrade --version <v>`, run only from updateRun; its typed
    // version's field (made last) and whether it holds the keyboard.
    this.updateRunner = createUpdateRunner({ exec });
    this.updateState = UPDATE_START;
    this.updateInput = InputState.new({ placeholder: "" });
    this.updateHasKeys = false;
    this.updateInput.on("focus", (_e, cx) => {
      this.updateHasKeys = true;
      cx.notify();
    });
    this.updateInput.on("blur", (_e, cx) => {
      this.updateHasKeys = false;
      cx.notify();
    });
    this.updateInput.on("change", (_e, cx) => cx.notify());
    // Resuming a paused range (Issue #183, resume.js): `makiba screen
    // confirm`, then `makiba range resume <n> --yes`, run only from
    // resumeRun; its typed number's field and whether it holds the keyboard.
    this.resumeRunner = createResumeRunner({ exec });
    this.resumeState = RESUME_START;
    this.resumeInput = InputState.new({ placeholder: "" });
    this.resumeHasKeys = false;
    this.resumeInput.on("focus", (_e, cx) => {
      this.resumeHasKeys = true;
      cx.notify();
    });
    this.resumeInput.on("blur", (_e, cx) => {
      this.resumeHasKeys = false;
      cx.notify();
    });
    this.resumeInput.on("change", (_e, cx) => cx.notify());
    // The Task history view (Issue #70): the read of one task's history, run
    // only from historyEvent, and the view's own state (history.js).
    this.historyReader = createHistoryReader({ exec, settings: () => this.runSettings });
    this.history = HISTORY_START;
    // A row's "Show its history" (Issue #207): in one column the id of the
    // pressed control, whose history is drawn under its row; in columns a
    // press asks the next render to bring the history part into view.
    this.historyAt = null;
    this.revealHistory = false;
    this.state = { phase: "idle" };
    // Issue #252 (stale.js): the failed reads in a row, and the last state
    // read with a model, kept and drawn as stale while reads fail.
    this.stale = STALE_START;
    this.lastShown = null;
    // The panel's whole state (conversation.js panelReduce): closed until the
    // person opens it; what the open made, how far Whole moved the border,
    // the last failure, the open being followed and the commands still out.
    this.panelState = PANEL_START;
    // The screen's height at zoom 1 (the root's on_size_change over the app zoom), for Whole.
    this.screenHeight = null;
    // The screen's width at zoom 1 (Issue #58, layout.js layoutMode): null
    // until the first layout, which draws today's one column.
    this.screenWidth = null;
    // The layout of the last render ("one", "two" or "three").
    this.layout = "one";
    // Whether the last render drew the centre's marker of more below (Issue
    // #229); a tick of CENTRE_END_MS compares it with the centre's handle.
    this.centreMoreDrawn = false;
    if (!checking()) cx.timer.every(CENTRE_END_MS, (cx) => this.followCentreEnd(cx));
    // herdr-app mods have no setTimeout: an open is followed on one
    // cx.timer.every, which reads nothing while no open waits.
    if (!checking()) cx.timer.every(OPEN_LOOK_MS, (cx) => this.followOpen(cx));
    // Issue #101 (reread.js): while open, the screen re-reads the model in
    // place once every REREAD_MS, when tickWants allows; a tick only reads.
    // The readKey of the answer drawn: an in-place read of the same answer
    // redraws nothing.
    this.shownKey = null;
    if (!checking()) cx.timer.every(REREAD_MS, (cx) => this.tick(cx));
    // After a changed in-place redraw whose cursor control went (settleAim),
    // one more render paints the cursor's border; this timer does nothing
    // otherwise (a mod has no setTimeout).
    this.cursorSettle = false;
    // Issue #220: a re-read held back by an act or a hidden window, made up
    // as soon as that ends.
    this.readHeld = false;
    if (!checking())
      cx.timer.every(SETTLE_MS, (cx) => {
        this.readMissed(cx);
        if (!this.cursorSettle) return;
        this.cursorSettle = false;
        cx.notify();
      });
    // Counts settings changes: a run started before a change is not drawn after it.
    this.revision = 0;
    // The panel's words from the last readable conversation: an open panel
    // keeps its controls while the model cannot be read (Issue #9).
    this.panelWords = null;
    // Its failure words (Issue #132), kept the same way.
    this.panelFailedWords = null;
    // The keyboard (Issue #12): herdr-app's pane.go onto the screen sends
    // "focus" ("focusable" in mod.json); the root, always drawn, holds it.
    this.focus = cx.focus_handle();
    this.keyCursor = 0;
    // Every control drawn last, in draw order, for the root's keys (Issue
    // #6: the panel line, the band's asks, the cards and the range rows).
    this.lineControls = [];
    // Screen memories (Issue #6, lost on restart): the sends and what was
    // sent (send.js sendReduce, Issue #17), Sent (cards.js sentStart) and the
    // cards marked Discussing.
    this.sendState = SEND_START;
    this.sent = null;
    // The Restart control's memory (restart.js restartReduce, Issue #75).
    this.restartState = RESTART_START;
    // Issue #125: the Dismiss word of the last model read; kept beside a read error.
    this.dismissWords = DISMISS_WORD;
    // The answer act's memory (acts.js actReduce, Issue #95).
    this.actState = ACT_START;
    // The answer's words of the last model read (Issue #184), kept for an
    // outcome line drawn while no model is shown.
    this.answerWords = readConfirmWords(null);
    // Likewise the words of "Explain more" (Issue #243).
    this.explainWords = readExplainWords(null);
    // The range approval's memory (range-approve.js rangeApproveReduce, Issue #96).
    this.rangeState = RANGE_APPROVE_START;
    // The turn-down's memory (range-end.js rangeEndReduce, Issue #213).
    this.endState = RANGE_END_START;
    // The merge approval's memory (merge-approve.js mergeApproveReduce, Issue #103).
    this.mergeState = MERGE_APPROVE_START;
    // The registration's memory (setup.js setupReduce, Issue #112).
    this.setupState = SETUP_START;
    // The part drawn in today's form while drawn() runs it (Issue #65), or null.
    this.todayOf = null;
    this.discussing = [];
    // The ready rows' box and the body's scrolling area scroll from code
    // (Issue #15): the keys' cursor on a ready button reveals its row, and an
    // "Ask to start" press reveals the top of the body, where the line to
    // type is shown.
    this.readyScroll = ScrollHandle.new();
    this.bodyScroll = ScrollHandle.new();
    // The screen's own choice of range (Issue #57, range-pick.js): sends
    // nothing; the full list of ranges scrolls in its own box.
    this.pick = PICK_START;
    // The range shown as selected at the last pick: it stays among the lines.
    this.pickPrev = null;
    // The groups of a range card opened in place (Issue #106, range-card.js
    // foldToggle): the screen's own state; it sends nothing.
    this.rangeFolds = [];
    // The issues entry's lists opened in place (Issue #107, issue-lists.js):
    // the screen's own state; it sends nothing. A Refresh keeps it.
    this.issueLists = [];
    // The summaries opened in place (Issue #167, summary.js): the screen's
    // own state; it sends nothing. A Refresh keeps it. The two maps are of
    // the folds drawn at the last render.
    this.summaryFolds = [];
    // The answer cards' "Background and why" folds opened in place
    // (answer-parts.js): the screen's own state; it sends nothing.
    this.answerFolds = [];
    this.summaryDrawn = new Map();
    this.readyFolds = new Map();
    // Whether every ready row is drawn (Issue #186, reveal.js readyShown): the
    // screen's own state; it sends nothing. A Refresh keeps it.
    this.readyAll = false;
    // The control the keys' cursor goes to once a pick's controls are drawn (pickAim).
    this.cursorAim = null;
    this.rangeListScroll = ScrollHandle.new();
    // The full list's lines drawn at the last render (Issue #74): the box is
    // asked for a line only while they stand in it (boxes.js rangeListReveal).
    this.rangeListShown = [];
    // What the centre shows in columns (Issue #63, sidebar.js): the range
    // by default, or a view the sidebar selected. The screen's own state:
    // it sends nothing.
    this.centre = CENTRE_START;
    // The project filter (Issue #69, project-filter.js): one repository or
    // all, set from the project dropdown. The screen's own state: it sends
    // nothing.
    this.filter = FILTER_START;
    // The dropdown (Issue #108): whether its list is open, whether the last
    // render drew it, whether the pointer is over its control, and the
    // handle of a long list's box.
    this.menuOpen = false;
    this.menuDrawn = false;
    this.menuHover = false;
    this.menuScroll = ScrollHandle.new();
    // In columns (Issue #58) the watch column scrolls on its own.
    this.watchScroll = ScrollHandle.new();
    // The area that reveals the keys' cursor on a ready button (Issue #66,
    // reveal.js readyReveal): the rows' box in one column, else the column
    // that holds the ready rows (bodyScroll is the centre column's handle).
    this.revealHandle = { box: this.readyScroll, watch: this.watchScroll, centre: this.bodyScroll };
    // Where the ready rows were drawn at the last render, for readyReveal.
    this.readyPlace = { mode: "one" };
    if (!checking() && !tabKeysBound) {
      tabKeysBound = true;
      try {
        cx.bind_keys(TAB_BINDINGS.map((b) => ({ ...b })));
      } catch {
        // Without the bindings Tab follows the window's order, as before.
      }
    }
    if (!checking()) {
      cx.spawn(async (cx) => {
        for (;;) {
          let command;
          try {
            command = await nextCommand();
          } catch {
            return;
          }
          if (command === "focus") {
            this.focus.focus();
            cx.notify();
          }
        }
      });
    }
    if (!checking()) nameScreenTabs();
    this.refresh(cx);
  }

  // This copy goes (Issue #197): the dialog's leaves its screen; a screen's
  // dialogs close with it.
  async close() {
    if (this.dialog) {
      this.dialog.close();
      return;
    }
    this.closed = true;
    this.dialogWaker?.wake();
    dropScreen(this);
    for (const d of [...(this.dialogs ?? []), ...(this.costWindows ?? [])]) herdr.closeOverlay(d.overlay);
  }

  // The cost button (Issue #274): the window opens over the screen; nothing
  // is run. The same key replaces an open one in its place.
  openCost() {
    if (checking()) return;
    const width = layoutMode(this.screenWidth) === "one" ? 640 : 1040;
    herdr.openOverlay({ mod: "makiba-screen", kind: "window", key: "makiba-cost", width, height: 0.8, props: { cost: screenToken(this) } });
  }

  // The cost windows draw this screen's state: they are woken when a read
  // is drawn and when what was read is dropped (Refresh, other settings).
  costRedraw() {
    for (const w of this.costWindows) w.waker.wake();
  }

  // The Settings button (Issue #197): the dialog opens; nothing is run.
  openSettings(cx) {
    if (checking()) return;
    this.dialogLoop(cx);
    herdr.openOverlay({ mod: "makiba-screen", kind: "dialog", modal: true, width: 640, height: 0.8, props: { settings: screenToken(this) } });
  }

  // A press in the dialog: done by dialogLoop.
  dialogAsk(f) {
    this.dialogAsks.push(f);
    this.dialogWaker.wake();
  }

  // The screen's one task that does what its dialogs ask, from the press of
  // Settings until the dialog has gone. It looks every DIALOG_LOOK_MS and is
  // never woken by the dialog: what starts in a task while another view's
  // call runs it is that view's, and ends with it, so a run would be lost
  // with the dialog. (The stand-in of the test of #197 has no sleep: there
  // the dialog wakes it.)
  dialogLoop(cx) {
    this.dialogSeen = false;
    if (this.dialogLooping) return;
    this.dialogLooping = true;
    cx.spawn(async (cx) => {
      try {
        for (;;) {
          if (typeof cx.sleep === "function") await cx.sleep(DIALOG_LOOK_MS);
          else await this.dialogWaker.wait();
          if (this.closed) return;
          if (this.dialogs.length > 0) this.dialogSeen = true;
          for (const f of this.dialogAsks.splice(0)) f(cx);
          if (this.dialogSeen && this.dialogs.length === 0) return;
        }
      } finally {
        // An ask that threw ends the task; the next open starts it again.
        this.dialogLooping = false;
      }
    });
  }

  // The open dialogs are views of their own: each redraws itself in its own task.
  dialogsRedraw() {
    for (const d of this.dialogs) d.waker.wake();
  }

  // A press in the dialog, or a check's or run's end, into the settings'
  // memory (settings.js), then the commands it gives.
  settingsEvent(event, cx) {
    if (this.closed) return;
    const out = settingsReduce(this.settingsState, { ...event, read: this.settingsRead, settings: this.runSettings, held: this.seenHeld() });
    this.settingsState = out.state;
    this.settingsRun(out.commands, cx);
    this.dialogsRedraw();
    cx.notify();
  }

  // A dialog closed: its open confirmation goes, after the presses made
  // before it that still wait for dialogLoop; a run goes on.
  dialogLeft() {
    if (this.dialogAsks.length === 0) this.settingsLeft();
    else this.dialogAsk(() => this.settingsLeft());
  }

  settingsLeft() {
    this.settingsState = settingsReduce(this.settingsState, { type: "cancel" }).state;
  }

  // The only place the screen changes a setting (Issue #197): commands of
  // settingsReduce, which gives one only after the person's Send; never
  // during herdr-app's check.
  settingsRun(commands, cx) {
    if (checking()) return;
    for (const command of commands) {
      if (command.type === "read") this.readInPlace(cx);
      else if (command.type === "check") {
        cx.spawn(async (cx) => {
          const got = await this.settingRunner.check(command.settings, command.args);
          this.settingsEvent({ type: "checked", n: command.n, ...got }, cx);
        });
      } else if (command.type === "run") {
        cx.spawn(async (cx) => {
          const got = await this.settingRunner.run(command.settings, command.args);
          this.settingsEvent({ type: "done", n: command.n, ...got }, cx);
        });
      }
    }
  }

  // The end of a read of the model, drawn or not: the settings in it, unless
  // it is of an older program or began before the last run ended.
  settingsReadEnd(out, current) {
    if (current && settingsTakes(this.settingsState)) {
      this.settingsRead = out.answer.ok ? readSettings(out.answer.model) : null;
      if (this.settingsRead?.ok) this.settingsWords = this.settingsRead.words;
      this.settingsState = settingsReduce(this.settingsState, { type: "read", read: this.settingsRead }).state;
      this.dialogsRedraw();
    }
    const ended = settingsReduce(this.settingsState, { type: "read_end" });
    this.settingsState = ended.state;
    return ended;
  }

  // What was read is no longer shown as current: Refresh, or new settings.
  settingsDropped() {
    this.settingsRead = null;
    this.settingsLeft();
    this.dialogsRedraw();
    this.costRedraw();
  }

  // Typing in the dialog's program or prefix field (Issue #197), as typing
  // in the screen's own: its inputs hold the text Refresh reads.
  connectionTyped(which, text, cx) {
    const input = which === "program" ? this.programInput : this.prefixInput;
    if (String(input.value() ?? "") === text) return;
    input.set_value(text);
    this.keepFields(cx);
  }

  keepFields(cx) {
    this.settings = {
      program: String(this.programInput.value() ?? ""),
      on: this.settings.on,
      prefixText: String(this.prefixInput.value() ?? ""),
    };
    this.settingsChanged(cx);
  }

  // What is shown was read with the old settings: drop it, and drop a run still out.
  settingsChanged(cx) {
    saveSettings(storage(), this.settings);
    this.revision += 1;
    this.state = { phase: "changed" };
    this.shownKey = null;
    // A model read with the old settings is never kept as stale (#252).
    this.stale = STALE_START;
    this.lastShown = null;
    // The memories belong to what the old settings read.
    this.sendState = sendReduce(this.sendState, { type: "settings_changed" }).state;
    this.restartState = restartReduce(this.restartState, { type: "settings_changed" }).state;
    this.actState = actReduce(this.actState, { type: "settings_changed" }).state;
    this.noteKept = null;
    this.answerWords = readConfirmWords(null);
    this.explainWords = readExplainWords(null);
    this.noteKeysBack();
    const rangeChanged = rangeApproveReduce(this.rangeState, { type: "settings_changed" });
    this.rangeState = rangeChanged.state;
    this.rangeRun(rangeChanged.commands, cx);
    this.endState = rangeEndReduce(this.endState, { type: "settings_changed" }).state;
    const mergeChanged = mergeApproveReduce(this.mergeState, { type: "settings_changed" });
    this.mergeState = mergeChanged.state;
    this.mergeRun(mergeChanged.commands, cx);
    this.setupState = setupReduce(this.setupState, { type: "settings_changed" }).state;
    this.updateEvent({ type: "settings_changed" }, cx);
    this.resumeEvent({ type: "settings_changed" }, cx);
    this.talkEvent({ type: "settings_changed" });
    this.seenState = seenReduce(this.seenState, { type: "settings_changed" }).state;
    this.settingsState = settingsReduce(this.settingsState, { type: "settings_changed" }).state;
    this.settingsDropped();
    this.unseenAll = [];
    this.sent = null;
    this.discussing = [];
    this.pick = pickReduce(this.pick, { type: "settings_changed" });
    this.pickPrev = null;
    this.centre = centreReduce(this.centre, { type: "settings_changed" });
    this.issueLists = [];
    this.summaryFolds = [];
    this.answerFolds = [];
    this.readyAll = false;
    this.history = historyReduce(this.history, { type: "settings_changed" }).state;
    this.historyAt = null;
    this.filter = filterReduce(this.filter, { type: "settings_changed" });
    this.menuOpen = false;
    this.dispatch({ type: "settings_changed" }, cx);
    cx.notify();
  }

  // Read the fields and run the verb once; a run already out is not doubled.
  refresh(cx) {
    if (checking()) {
      this.state = { phase: "checking" };
      this.dispatch({ type: "refresh_failed" }, cx);
      cx.notify();
      return;
    }
    if (this.refresher.running) return;
    this.settingsDropped();
    const program = String(this.programInput.value() ?? "").trim();
    const prefix = parsePrefix(String(this.prefixInput.value() ?? ""));
    if (!prefix.ok) {
      this.state = { phase: "error", message: prefix.error, ran: null };
      this.shownKey = null;
      this.dispatch({ type: "refresh_failed" }, cx);
      cx.notify();
      return;
    }
    this.runSettings = { program, on: this.settings.on, prefix: prefix.prefix };
    // Drop what was shown before: nothing old is drawn as current while a run is out.
    // The panel's state is kept through a Refresh (a read never opens or
    // closes it); its controls are hidden while the run is out.
    this.state = { phase: "loading" };
    // A task's history shown now is read once more beside the model (#70).
    // this.layout is the last render's: "one" while no model was shown (a
    // failed read) or on a narrow screen, where no history view is drawn,
    // only a history under its row (historyAt, #207). With neither the task
    // is dropped, not read, also one kept from a row before the screen was
    // widened: no history is read unseen, and none read before is shown
    // again as current after the next read.
    const under = this.layout === "one" && this.historyAt !== null;
    const view = this.layout !== "one" && this.centre.kind === "history";
    if (!under) this.historyAt = null;
    this.historyEvent({ type: view || under ? "refresh" : "leave" }, cx);
    cx.notify();
    const revision = this.revision;
    if (!actsBusy(this.rereadSnapshot())) this.readHeld = false;
    // Issue #75: a read out holds back the read owed after a restart.
    this.restartState = restartReduce(this.restartState, { type: "read_start" }).state;
    // Issue #95: and the read owed after an answer.
    this.actState = actReduce(this.actState, { type: "read_start" }).state;
    // Issue #96: and the read owed after a range approval.
    this.rangeState = rangeApproveReduce(this.rangeState, { type: "read_start" }).state;
    // Issue #103: and the read owed after a merge approval.
    this.mergeState = mergeApproveReduce(this.mergeState, { type: "read_start" }).state;
    this.setupState = setupReduce(this.setupState, { type: "read_start" }).state;
    this.updateState = updateReduce(this.updateState, { type: "read_start" }).state;
    this.resumeState = resumeReduce(this.resumeState, { type: "read_start" }).state;
    this.seenState = seenReduce(this.seenState, { type: "read_start" }).state;
    this.settingsState = settingsReduce(this.settingsState, { type: "read_start" }).state;
    this.endState = rangeEndReduce(this.endState, { type: "read_start" }).state;
    cx.spawn(async (cx) => {
      const out = await this.refresher.refresh();
      const endEnded = rangeEndReduce(this.endState, { type: "read_end" });
      this.endState = endEnded.state;
      const updateEnded = updateReduce(this.updateState, { type: "read_end" });
      this.updateState = updateEnded.state;
      if (revision !== this.revision) this.updateRun(updateEnded.commands, cx);
      const resumeEnded = resumeReduce(this.resumeState, { type: "read_end" });
      this.resumeState = resumeEnded.state;
      if (revision !== this.revision) this.resumeRun(resumeEnded.commands, cx);
      const seenEnded = seenReduce(this.seenState, { type: "read_end" });
      this.seenState = seenEnded.state;
      if (revision !== this.revision) this.seenRun(seenEnded.commands, cx);
      const settingsEnded = this.settingsReadEnd(out, revision === this.revision);
      if (revision !== this.revision) this.settingsRun(settingsEnded.commands, cx);
      // The read's end is counted even for a read of older settings; the
      // read it releases runs once this one is drawn.
      const ended = restartReduce(this.restartState, { type: "read_end" });
      this.restartState = ended.state;
      const actEnded = actReduce(this.actState, { type: "read_end" });
      this.actState = actEnded.state;
      const rangeEnded = rangeApproveReduce(this.rangeState, { type: "read_end" });
      this.rangeState = rangeEnded.state;
      const mergeEnded = mergeApproveReduce(this.mergeState, { type: "read_end" });
      this.mergeState = mergeEnded.state;
      const setupEnded = setupReduce(this.setupState, { type: "read_end" });
      this.setupState = setupEnded.state;
      if (revision !== this.revision) this.setupRun(setupEnded.commands, cx);
      if (revision !== this.revision) this.mergeRun(mergeEnded.commands, cx);
      if (revision !== this.revision) this.rangeRun(rangeEnded.commands, cx);
      if (revision !== this.revision) this.actRun(actEnded.commands, cx);
      if (revision !== this.revision) return this.restartRun(ended.commands, cx);
      const rangeRead = this.applyRead(out, cx);
      const mergeRead = this.mergeRead(out);
      this.outcomeSeen(out, cx);
      cx.notify();
      this.restartRun(ended.commands, cx);
      this.actRun(actEnded.commands, cx);
      this.rangeRun([...rangeEnded.commands, ...rangeRead], cx);
      this.mergeRun([...mergeEnded.commands, ...mergeRead], cx);
      this.setupRun(setupEnded.commands, cx);
      this.updateRun(updateEnded.commands, cx);
      this.resumeRun(resumeEnded.commands, cx);
      this.seenRun(seenEnded.commands, cx);
      this.settingsRun(settingsEnded.commands, cx);
      this.endRun(endEnded.commands, cx);
    });
  }

  // Issue #101: one tick of the re-read timer. It only reads (readInPlace),
  // and only when tickWants allows: never while the settings changed, a read
  // is out, or an act is open, running or owed its read.
  tick(cx) {
    const s = this.rereadSnapshot();
    if (tickWants(s).read) this.readInPlace(cx);
    else if (actsBusy(s) || s.visible === false) this.readHeld = true;
  }

  // Issue #220: looked at every SETTLE_MS, so every way an act or a
  // confirmation closes is seen here and none is listed. A read that starts
  // with no act busy (the one an act owes) makes up what was held.
  readMissed(cx) {
    const s = this.rereadSnapshot();
    if (actsBusy(s)) this.readHeld = true;
    else if (this.readHeld && tickWants(s).read) this.readInPlace(cx);
  }

  // What tickWants and inPlaceApply read: the phase, the read out, and every
  // act memory (a later act adds its memory to `others`).
  rereadSnapshot() {
    return {
      checking: checking(),
      visible: herdr.window?.()?.visible,
      phase: this.state.phase,
      reading: this.refresher.running,
      restart: this.restartState,
      act: this.actState,
      sendsOut: Array.isArray(this.sendState.out) ? this.sendState.out.length : 0,
      // The range approval (Issue #96) and the merge approval (Issue #103):
      // confirming, checking, running or owed its read.
      // The field of #137 holds reads back only while it is drawn: a failed
      // read, another view or a filter hides it, and it comes back with its
      // text. A message out counts in sendsOut.
      others: [this.rangeState, this.endState, this.mergeState,this.setupState, this.updateState, this.resumeState, this.seenState, settingsHold(this.settingsState), ...(this.talkDrawn ? [this.talkState] : [])],
    };
  }

  // Issues #101 and #104: read the model once, in place. The last drawing
  // stays while the read is out (no "Loading…", no history read); the answer
  // is drawn only when it differs from the one drawn and no act became busy
  // meanwhile (reread.js inPlaceApply), with the keys' cursor kept on its
  // control. A read already out is not doubled. Run by a tick and by the
  // read an act owes (actRun, restartRun).
  readInPlace(cx) {
    if (checking()) return;
    if (this.refresher.running) return;
    const program = String(this.programInput.value() ?? "").trim();
    const prefix = parsePrefix(String(this.prefixInput.value() ?? ""));
    // A prefix that cannot be read is shown by Refresh; nothing is run here.
    if (!prefix.ok) return;
    this.runSettings = { program, on: this.settings.on, prefix: prefix.prefix };
    const revision = this.revision;
    if (!actsBusy(this.rereadSnapshot())) this.readHeld = false;
    this.restartState = restartReduce(this.restartState, { type: "read_start" }).state;
    this.actState = actReduce(this.actState, { type: "read_start" }).state;
    this.rangeState = rangeApproveReduce(this.rangeState, { type: "read_start" }).state;
    this.mergeState = mergeApproveReduce(this.mergeState, { type: "read_start" }).state;
    this.setupState = setupReduce(this.setupState, { type: "read_start" }).state;
    this.updateState = updateReduce(this.updateState, { type: "read_start" }).state;
    this.resumeState = resumeReduce(this.resumeState, { type: "read_start" }).state;
    this.seenState = seenReduce(this.seenState, { type: "read_start" }).state;
    this.settingsState = settingsReduce(this.settingsState, { type: "read_start" }).state;
    this.endState = rangeEndReduce(this.endState, { type: "read_start" }).state;
    cx.spawn(async (cx) => {
      const out = await this.refresher.refresh();
      // Taken before the read's end is counted: a read owed by an act that
      // ended while this one was out still counts as busy.
      const busy = actsBusy(this.rereadSnapshot());
      // Dropped below for a busy act: made up once nothing is busy (#220).
      if (busy) this.readHeld = true;
      const endEnded = rangeEndReduce(this.endState, { type: "read_end" });
      this.endState = endEnded.state;
      const updateEnded = updateReduce(this.updateState, { type: "read_end" });
      this.updateState = updateEnded.state;
      if (revision !== this.revision) this.updateRun(updateEnded.commands, cx);
      const resumeEnded = resumeReduce(this.resumeState, { type: "read_end" });
      this.resumeState = resumeEnded.state;
      if (revision !== this.revision) this.resumeRun(resumeEnded.commands, cx);
      const seenEnded = seenReduce(this.seenState, { type: "read_end" });
      this.seenState = seenEnded.state;
      if (revision !== this.revision) this.seenRun(seenEnded.commands, cx);
      const settingsEnded = this.settingsReadEnd(out, revision === this.revision);
      if (revision !== this.revision) this.settingsRun(settingsEnded.commands, cx);
      const ended = restartReduce(this.restartState, { type: "read_end" });
      this.restartState = ended.state;
      const actEnded = actReduce(this.actState, { type: "read_end" });
      this.actState = actEnded.state;
      const rangeEnded = rangeApproveReduce(this.rangeState, { type: "read_end" });
      this.rangeState = rangeEnded.state;
      const mergeEnded = mergeApproveReduce(this.mergeState, { type: "read_end" });
      this.mergeState = mergeEnded.state;
      const setupEnded = setupReduce(this.setupState, { type: "read_end" });
      this.setupState = setupEnded.state;
      if (revision !== this.revision) this.setupRun(setupEnded.commands, cx);
      if (revision !== this.revision) this.mergeRun(mergeEnded.commands, cx);
      if (revision !== this.revision) this.rangeRun(rangeEnded.commands, cx);
      if (revision !== this.revision) this.actRun(actEnded.commands, cx);
      if (revision !== this.revision) return this.restartRun(ended.commands, cx);
      let rangeRead = [];
      let mergeRead = [];
      if (inPlaceApply(this.shownKey, out, busy).apply) {
        if (this.cursorAim === null) this.cursorAim = keepCursor(this.lineControls, this.keyCursor);
        rangeRead = this.applyRead(out, cx);
        mergeRead = this.mergeRead(out);
        cx.notify();
      }
      // Issue #121: a read drawn or unchanged from the drawing may end a
      // success line; one held back by a busy act ends nothing.
      if (!busy) this.outcomeSeen(out, cx);
      this.restartRun(ended.commands, cx);
      this.actRun(actEnded.commands, cx);
      this.rangeRun([...rangeEnded.commands, ...rangeRead], cx);
      this.mergeRun([...mergeEnded.commands, ...mergeRead], cx);
      this.setupRun(setupEnded.commands, cx);
      this.updateRun(updateEnded.commands, cx);
      this.resumeRun(resumeEnded.commands, cx);
      this.seenRun(seenEnded.commands, cx);
      this.settingsRun(settingsEnded.commands, cx);
      this.endRun(endEnded.commands, cx);
    });
  }

  // Draw what one read of the model gave (Refresh and readInPlace): the
  // state, the pick and filter, the panel's refresh event, the memories, and
  // the restart and act confirmations' read events.
  applyRead(out, cx) {
    // Issue #252 (stale.js): a failed read that may pass when tried again
    // keeps the last model, drawn as stale, until STALE_TRIES in a row. While
    // stale no key is kept, so the next in-place read is always applied: a
    // success ends the line even with the same model, a failure is counted.
    const kept = staleRead(this.stale, out, Date.now(), this.lastShown !== null);
    this.stale = kept.memory;
    this.shownKey = kept.show === "stale" ? null : readKey(out);
    if (out.answer.ok) this.dismissWords = dismissWord(out.answer.model);
    this.state = out.answer.ok
      ? {
          phase: "ok",
          view: frameView(out.answer),
          // The answer cards of the whole model, for the screen's memories
          // (a card the filter hides keeps its Discussing mark).
          allAnswers: readAnswers(out.answer.model),
          // Which answers each entry offers to the act (Issue #95, acts.js).
          acts: readAnswerActs(out.answer.model),
          // The words of an answer's confirmation (Issue #182).
          confirm: readConfirmWords(out.answer.model),
          // The words of "Explain more" (Issue #243).
          explain: readExplainWords(out.answer.model),
          // Which ranges offer Approve, and the marks (Issue #96, range-approve.js).
          rangeApprovals: readRangeApprovals(out.answer.model),
          // The proposed ranges and the read each was proposed at (Issue #213).
          drafts: readDrafts(out.answer.model),
          // Which merge entries offer Approve, and the marks (Issue #103, merge-approve.js).
          mergeApprovals: readMergeApprovals(out.answer.model),
          // The registration proposals (Issue #112): of the whole model, shown
          // under every project filter (a new repository has no entry there).
          setups: readSetups(out.answer.model),
          // The update offered to the act (Issue #111, update.js).
          update: readUpdate(out.answer.model),
          // The answer cards that offer resume, and the marks (Issue #183, resume.js).
          resumes: readResumes(out.answer.model),
          // Issue #264: the answer's interface goes to the not-ready list.
          views: readViews(out.answer.model, out.answer.interface),
          projects: readProjects(out.answer.model),
          // Each project's landings not marked seen (Issue #193, phase.js).
          unseen: readUnseen(out.answer.model),
          model: out.answer.model,
          // From the same read as model, so a stale read keeps both (#264).
          interface: out.answer.interface,
          ran: out.ran,
        }
      : kept.show === "stale"
        ? { ...this.lastShown, stale: kept.stale }
        : { phase: "error", message: out.answer.message, ran: out.ran };
    this.costRedraw();
    // The person's pick (Issue #57) holds while its range is in the model,
    // the filter (Issue #69) while its project is; then the parts are read
    // for both (derive): the cards, the range band (Issue #28) from the
    // same range rows the change control's send reads, ready, one-off and
    // pull requests.
    if (out.answer.ok) {
      this.answerWords = this.state.confirm;
      this.explainWords = this.state.explain;
      this.pick = pickReduce(this.pick, { type: "read", model: out.answer.model });
      this.filter = filterReduce(this.filter, { type: "read", model: out.answer.model });
      this.derive();
      this.lastShown = this.state;
    } else if (kept.show === "stale") this.derive();
    else this.endState = rangeEndReduce(this.endState, { type: "waiting", ids: [] }).state;
    // On a new read, an open under way whose secretary is no longer the
    // one it opens stops, and an open panel whose pane is no longer listed
    // (closed or moved with herdr-app's own controls) is closed.
    if (out.answer.ok) {
      const conv = this.state.view.conversation;
      if (conv && conv.ok === true) {
        this.panelWords = conv.words;
        this.panelFailedWords = readFailedWords(this.state.model);
      }
      const event = { type: "refresh_ok", panes: listPanes() };
      if (panelAvailable()) {
        event.conversation = {
          name: conv && conv.ok === true ? conv.name : null,
          on: this.runSettings.on,
          terminals: listTerminals(),
        };
      }
      this.dispatch(event, cx);
      // Sent follows the secretary's terminal; a card no longer listed
      // (no longer escalated) loses its Discussing mark.
      const cards = this.state.cards;
      this.sent = sentAfterRead(this.sent, cards.conv);
      this.discussing = discussingAfter(this.discussing, {
        entryIds: this.state.allAnswers.ok ? this.state.allAnswers.cards.map((c) => c.id) : null,
        panelHeld: panelHeld(this.panelState),
      });
    } else {
      this.dispatch({ type: "refresh_failed" }, cx);
    }
    // The field closes once its question or its range is gone (#137).
    if (out.answer.ok) {
      const live = { discuss: readAnswers(out.answer.model), change: readRanges(out.answer.model) };
      this.talkEvent({ type: "read", live: (x) => (x.kind === "discuss" ? discussMessage(live.discuss, x.n) : changeMessage(live.change, x.n)) !== null });
    }
    // A confirmation closes once no binary_replaced row is drawn (#75).
    const hasRow = out.answer.ok && bandHasRestartRow(this.state.view.band);
    this.restartState = restartReduce(this.restartState, { type: "read", hasRow }).state;
    // A confirmation whose answer the model no longer offers closes (#95).
    this.actState = actReduce(this.actState, { type: "read", acts: out.answer.ok ? this.state.acts : [] }).state;
    this.noteKeysBack();
    // A registration whose proposal changed or went is dropped (#112).
    this.setupState = setupReduce(this.setupState, { type: "read", read: out.answer.ok ? this.state.setups : null }).state;
    // An update confirmation whose offer changed or went closes (#111).
    this.updateEvent({ type: "read", offer: out.answer.ok ? this.state.update.offer : null }, cx);
    // A resume confirmation whose offer changed or went closes (#183).
    this.resumeEvent({ type: "read", read: out.answer.ok ? this.state.resumes : null }, cx);
    // A range confirmation whose range no longer offers the same closes
    // (#96); its commands (the keyboard back to the root) are the caller's
    // to run, after its own read_end commands.
    const rangeRead = rangeApproveReduce(this.rangeState, { type: "read", read: out.answer.ok ? this.state.rangeApprovals : null });
    this.rangeState = rangeRead.state;
    return rangeRead.commands;
  }

  // Issue #121: a read of the current settings, drawn or unchanged from the
  // drawing, into the answer, restart and merge approval memories: a success
  // line ends once a read that started after the read its run owed no longer
  // lists the act (acts.js, restart.js, merge-approve.js `seen`); a failure
  // line stays. Nothing is sent or run. An unchanged read asks no redraw of
  // its own, so a line ended here asks for one.
  outcomeSeen(out, cx) {
    const ok = out.answer.ok === true;
    const before = [this.actState.shown, this.restartState.shown, this.mergeState.shown, this.setupState.shown];
    // An unreadable answers list or band says nothing about what is gone.
    this.actState = actReduce(this.actState, { type: "seen", acts: ok ? readAnswerList(out.answer.model) : null }).state;
    this.noteKept = keptSeen(this.noteKept, ok ? readAnswerList(out.answer.model) : null);
    const band = ok ? frameView(out.answer).band : null;
    const bandRead = band !== null && band.ok === true;
    this.restartState = restartReduce(this.restartState, { type: "seen", ok: bandRead, hasRow: bandRead && bandHasRestartRow(band) }).state;
    this.mergeState = mergeApproveReduce(this.mergeState, { type: "seen", ids: ok ? mergeEntryIds(out.answer.model) : null }).state;
    this.setupState = setupReduce(this.setupState, { type: "seen", repos: ok ? setupRepos(out.answer.model) : null }).state;
    const after = [this.actState.shown, this.restartState.shown, this.mergeState.shown, this.setupState.shown];
    const updated = this.updateState.shown;
    this.updateState = updateReduce(this.updateState, {
      type: "seen",
      ok,
      offer: ok ? readUpdate(out.answer.model).offer : null,
      build: ok ? buildWords(out.answer.model) : null,
    }).state;
    const resumed = this.resumeState.shown;
    const listed = ok ? readAnswerList(out.answer.model) : null;
    this.resumeState = resumeReduce(this.resumeState, { type: "seen", ids: listed === null ? null : listed.map((x) => x.id) }).state;
    const marked = this.seenState;
    this.seenState = seenReduce(this.seenState, { type: "seen", unseen: ok ? readUnseen(out.answer.model) : null }).state;
    if (before.some((x, i) => x !== after[i]) || updated !== this.updateState.shown || resumed !== this.resumeState.shown || marked !== this.seenState) cx.notify();
  }

  // After applyRead (Issue #103): a merge confirmation whose entry no longer
  // offers the same closes; its commands are the caller's to run.
  mergeRead(out) {
    const got = mergeApproveReduce(this.mergeState, { type: "read", read: out.answer.ok ? this.state.mergeApprovals : null });
    this.mergeState = got.state;
    return got.commands;
  }

  // A press of an answer act's control (Issue #95, acts.js): the event into
  // the act memory, then the commands it gives. A confirmation opens with
  // the keys' cursor on Cancel, so a doubled Enter cancels.
  actEvent(event, cx) {
    // Issue #213: likewise with a turn-down.
    if ((event.type === "yes" || event.type === "press") && rangeEndBusy(this.endState)) return;
    if (event.type === "press") this.endCancel();
    // Issue #96: one act at a time. No answer runs while a range check or
    // approval is out; an answer confirmation closes a range one.
    if (event.type === "yes" && rangeApproveBusy(this.rangeState)) return;
    if (event.type === "press" && rangeApproveBusy(this.rangeState)) return;
    if (event.type === "press" && this.rangeState.phase === "confirming") this.rangeEvent({ type: "cancel" }, cx);
    // Issue #103: likewise with a merge check or approval.
    if ((event.type === "yes" || event.type === "press") && mergeApproveBusy(this.mergeState)) return;
    if (event.type === "press" && this.mergeState.phase === "confirming") this.mergeEvent({ type: "cancel" }, cx);
    // Issue #112: likewise with a registration.
    if ((event.type === "yes" || event.type === "press") && setupBusy(this.setupState)) return;
    if (event.type === "press") this.setupCancel();
    // Issue #111: likewise with an update.
    if ((event.type === "yes" || event.type === "press") && updateBusy(this.updateState)) return;
    if (event.type === "press") this.updateCancel(cx);
    // Issue #183: likewise with a resume.
    if ((event.type === "yes" || event.type === "press") && resumeBusy(this.resumeState)) return;
    if (event.type === "press") this.resumeCancel(cx);
    // Issue #180: nor while Restart runs.
    if ((event.type === "yes" || event.type === "press") && this.restartState.phase === "running") return;
    this.outcomeCursor(event);
    const out = actReduce(this.actState, event);
    const opened = out.state.phase === "confirming" && (this.actState.phase !== "confirming" || this.actState.id !== out.state.id || this.actState.answer !== out.state.answer);
    this.actState = out.state;
    if (opened) {
      this.talkEvent({ type: "leave", text: String(this.talkInput.value() ?? "") });
      this.cursorAim = { id: "act-cancel", inList: false };
      // Issue #100: a confirmation opens with no note, or with the one kept
      // when this very answer failed.
      this.noteText = keptFor(this.noteKept, out.state.id, out.state.answer);
      this.noteInput.set_value(this.noteText);
    }
    this.noteKeysBack();
    this.actRun(out.commands, cx);
    cx.notify();
  }

  // Issue #100: the root takes the keyboard back from the note's field (only
  // while that field holds it) once no answer confirmation draws it, and
  // never from a range's or a merge's id field that was just given it.
  noteKeysBack() {
    if (!this.noteHasKeys || this.actState.phase === "confirming") return;
    this.noteHasKeys = false;
    if (!this.rangeHasKeys && !this.mergeHasKeys && !this.updateHasKeys && !this.resumeHasKeys) this.focus.focus();
  }

  // A press of the update's control (Issue #111, update.js), a check's or a
  // run's end, or a read: the event into its memory, then the commands it
  // gives. An answer, an approval, a registration or a restart that is out
  // holds it back; its confirmation closes theirs.
  updateEvent(event, cx) {
    const otherBusy =
      this.actState.phase === "running" || rangeApproveBusy(this.rangeState) || rangeEndBusy(this.endState) || mergeApproveBusy(this.mergeState) || setupBusy(this.setupState) || this.restartState.phase === "running" || resumeBusy(this.resumeState) || settingsBusy(this.settingsState);
    if (event.type === "press" && !otherBusy) {
      this.endCancel();
      this.resumeCancel(cx);
      if (this.actState.phase === "confirming") this.actState = actReduce(this.actState, { type: "cancel" }).state;
      if (this.rangeState.phase === "confirming") this.rangeEvent({ type: "cancel" }, cx);
      if (this.mergeState.phase === "confirming") this.mergeEvent({ type: "cancel" }, cx);
      if (this.restartState.phase === "confirming") this.restartState = restartReduce(this.restartState, { type: "cancel" }).state;
      this.setupCancel();
      this.talkEvent({ type: "leave", text: String(this.talkInput.value() ?? "") });
      this.noteKeysBack();
    }
    const out = updateReduce(this.updateState, { ...event, otherBusy });
    this.updateState = out.state;
    this.updateRun(out.commands, cx);
    this.dialogsRedraw();
    cx.notify();
  }

  // Another act's press closes an open update confirmation.
  updateCancel(cx) {
    if (this.updateState.phase === "confirming") this.updateEvent({ type: "cancel" }, cx);
  }

  // The only place the screen runs `makiba upgrade` (Issue #111), and its
  // `makiba screen confirm`: commands of updateReduce, which gives a check
  // only after the person's press of the update, then of its send, and the
  // run only after that check gave the snapshot's line; never during
  // herdr-app's check.
  updateRun(commands, cx) {
    for (const command of commands) {
      if (command.type === "focus_input") {
        if (command.clear) this.updateInput.set_value("");
        this.updateInput.focus();
        this.updateHasKeys = true;
        this.cursorAim = { id: "update-cancel", inList: false };
      } else if (command.type === "focus_root") {
        if (this.updateHasKeys) {
          this.updateHasKeys = false;
          this.focus.focus();
        }
      } else if (checking()) {
        continue;
      } else if (command.type === "read") {
        this.readInPlace(cx);
      } else if (command.type === "check") {
        cx.spawn(async (cx) => {
          const got = await this.updateRunner.check(command.settings, command.args);
          this.updateEvent({ type: "checked", n: command.n, ...got }, cx);
        });
      } else if (command.type === "run") {
        cx.spawn(async (cx) => {
          const result = await this.updateRunner.run(command.settings, command.args);
          this.updateEvent({ type: "done", n: command.n, ok: result.ok === true, detail: result.detail }, cx);
        });
      }
    }
  }

  // A press of the resume's control (Issue #183, resume.js), a check's or a
  // run's end, or a read: the event into its memory, then the commands it
  // gives. An answer, an approval, a registration, an update or a restart
  // that is out holds it back; its confirmation closes theirs.
  resumeEvent(event, cx) {
    const otherBusy =
      this.actState.phase === "running" || rangeApproveBusy(this.rangeState) || rangeEndBusy(this.endState) || mergeApproveBusy(this.mergeState) || setupBusy(this.setupState) || updateBusy(this.updateState) || this.restartState.phase === "running";
    if (event.type === "press" && !otherBusy) {
      this.endCancel();
      if (this.actState.phase === "confirming") this.actState = actReduce(this.actState, { type: "cancel" }).state;
      if (this.rangeState.phase === "confirming") this.rangeEvent({ type: "cancel" }, cx);
      if (this.mergeState.phase === "confirming") this.mergeEvent({ type: "cancel" }, cx);
      if (this.restartState.phase === "confirming") this.restartState = restartReduce(this.restartState, { type: "cancel" }).state;
      this.setupCancel();
      this.updateCancel(cx);
      this.talkEvent({ type: "leave", text: String(this.talkInput.value() ?? "") });
      this.noteKeysBack();
    }
    const out = resumeReduce(this.resumeState, { ...event, otherBusy });
    this.resumeState = out.state;
    this.resumeRun(out.commands, cx);
    cx.notify();
  }

  // Another act's press closes an open resume confirmation.
  resumeCancel(cx) {
    if (this.resumeState.phase === "confirming") this.resumeEvent({ type: "cancel" }, cx);
  }

  // The only place the screen runs `makiba range resume` (Issue #183), and
  // its `makiba screen confirm`: commands of resumeReduce, which gives a
  // check only after the person's press of the button, then of its send, and
  // the run only after that check gave the snapshot's line; never during
  // herdr-app's check.
  resumeRun(commands, cx) {
    for (const command of commands) {
      if (command.type === "focus_input") {
        if (command.clear) this.resumeInput.set_value("");
        this.resumeInput.focus();
        this.resumeHasKeys = true;
        this.cursorAim = { id: "resume-cancel", inList: false };
      } else if (command.type === "focus_root") {
        if (this.resumeHasKeys) {
          this.resumeHasKeys = false;
          this.focus.focus();
        }
      } else if (checking()) {
        continue;
      } else if (command.type === "read") {
        this.readInPlace(cx);
      } else if (command.type === "check") {
        cx.spawn(async (cx) => {
          const got = await this.resumeRunner.check(command.settings, command.args);
          this.resumeEvent({ type: "checked", n: command.n, ...got }, cx);
        });
      } else if (command.type === "run") {
        cx.spawn(async (cx) => {
          const result = await this.resumeRunner.run(command.settings, command.args);
          this.resumeEvent({ type: "done", n: command.n, ok: result.ok === true, detail: result.detail }, cx);
        });
      }
    }
  }

  // The only place the screen runs `makiba answer` (Issue #95): a command of
  // actReduce, which gives one only after the person's press of Answer yes
  // or no, then of Send; never during herdr-app's check. Its end shows the
  // outcome and reads the model once, in place (the `read` command, #104).
  actRun(commands, cx) {
    if (checking()) return;
    for (const command of commands) {
      if (command.type === "read") this.readInPlace(cx);
      else if (command.type === "run") {
        cx.spawn(async (cx) => {
          const revision = this.revision;
          // Issue #259: the line names the screen and the control pressed;
          // with no such control (null) the planner refuses and nothing runs.
          const result = await this.actor.run(viaVector(notedVector(command.args, command.note), command.control));
          // Issue #100: the note of a failed answer is kept, unless the settings changed meanwhile.
          if (revision === this.revision) {
            const { id, answer } = this.actState;
            this.noteKept = keptAfter(this.noteKept, { id, answer, note: command.note, ok: result.ok === true });
          }
          this.actEvent({ type: "done", id: command.id, ok: result.ok === true, detail: result.detail }, cx);
        });
      }
    }
  }

  // A press of a range approval's control (Issue #96, range-approve.js), a
  // check's or a run's end, or a read: the event into the range memory,
  // then the commands it gives. An answer run out (#95) holds the act back;
  // a range confirmation closes an answer one.
  rangeEvent(event, cx) {
    // Issue #103: a merge check or approval out holds it back too, and a
    // range confirmation closes a merge one. Issue #180: a running Restart
    // holds it back too.
    const otherBusy = this.actState.phase === "running" || rangeEndBusy(this.endState) || mergeApproveBusy(this.mergeState) || setupBusy(this.setupState) || updateBusy(this.updateState) || resumeBusy(this.resumeState) || this.restartState.phase === "running";
    if (event.type === "press" && !otherBusy) this.endCancel();
    if (event.type === "press" && !otherBusy) this.resumeCancel(cx);
    if (event.type === "press" && !otherBusy) this.setupCancel();
    if (event.type === "press" && !otherBusy) this.updateCancel(cx);
    if (event.type === "press" && this.actState.phase === "confirming") this.actState = actReduce(this.actState, { type: "cancel" }).state;
    if (event.type === "press" && !otherBusy && this.mergeState.phase === "confirming") this.mergeEvent({ type: "cancel" }, cx);
    const out = rangeApproveReduce(this.rangeState, { ...event, otherBusy });
    this.rangeState = out.state;
    this.rangeRun(out.commands, cx);
    this.noteKeysBack();
    cx.notify();
  }

  // A press of a turn-down's control (Issue #213, range-end.js), or a check's
  // or a run's end: the event into its memory, then the commands it gives.
  // Another act out holds it back; its confirmation closes theirs. Where a
  // press removes its own control, the keys' cursor goes to one that sends
  // nothing.
  endEvent(event, cx) {
    const otherBusy = this.actState.phase === "running" || rangeApproveBusy(this.rangeState) || mergeApproveBusy(this.mergeState) || setupBusy(this.setupState) || updateBusy(this.updateState) || resumeBusy(this.resumeState) || this.restartState.phase === "running";
    if (event.type === "press" && !otherBusy) {
      this.resumeCancel(cx);
      this.setupCancel();
      this.updateCancel(cx);
      if (this.actState.phase === "confirming") this.actState = actReduce(this.actState, { type: "cancel" }).state;
      if (this.rangeState.phase === "confirming") this.rangeEvent({ type: "cancel" }, cx);
      if (this.mergeState.phase === "confirming") this.mergeEvent({ type: "cancel" }, cx);
      if (this.restartState.phase === "confirming") this.restartState = restartReduce(this.restartState, { type: "cancel" }).state;
      this.talkEvent({ type: "leave", text: String(this.talkInput.value() ?? "") });
      this.noteKeysBack();
    }
    // Issue #164: a run's end takes controls away with no press.
    if ((event.type === "checked" || event.type === "done") && this.cursorAim === null) this.cursorAim = keepCursor(this.lineControls, this.keyCursor);
    const was = this.endState;
    const out = rangeEndReduce(was, { ...event, otherBusy });
    this.endState = out.state;
    if (out.state !== was) {
      if (event.type === "press") this.cursorAim = { id: "range-end-cancel", inList: false };
      else if (event.type === "cancel") this.cursorAim = { id: `range-end:${was.snap.id}`, inList: false };
      else if (event.type === "send") this.cursorAim = { id: MENU_ID, inList: false };
    }
    this.endRun(out.commands, cx);
    cx.notify();
  }

  // Another act's press closes an open turn-down confirmation.
  endCancel() {
    this.endState = rangeEndReduce(this.endState, { type: "cancel" }).state;
  }

  // The only place the screen runs `makiba range end` (Issue #213): commands of
  // rangeEndReduce, which gives a check only after the person's press of the
  // turn-down, then of its send, and the run only after that read still had
  // the range as shown; never during herdr-app's check.
  endRun(commands, cx) {
    if (checking()) return;
    for (const command of commands) {
      if (command.type === "read") this.readInPlace(cx);
      else if (command.type === "check") {
        cx.spawn(async (cx) => {
          const got = await this.rangeEnder.check(command.settings);
          this.endEvent({ type: "checked", n: command.n, ...got }, cx);
        });
      } else if (command.type === "run") {
        cx.spawn(async (cx) => {
          const result = await this.rangeEnder.run(command.settings, command.id);
          this.endEvent({ type: "done", n: command.n, ok: result.ok === true, detail: result.detail }, cx);
        });
      }
    }
  }

  // A press of a merge approval's control (Issue #103, merge-approve.js), a
  // check's or a run's end, or a read: the event into the merge memory, then
  // the commands it gives. An answer run or a range check or approval out
  // holds the act back; a merge confirmation closes an answer or a range one.
  mergeEvent(event, cx) {
    // Issue #180: a running Restart holds it back too.
    const otherBusy = this.actState.phase === "running" || rangeApproveBusy(this.rangeState) || rangeEndBusy(this.endState) || setupBusy(this.setupState) || updateBusy(this.updateState) || resumeBusy(this.resumeState) || this.restartState.phase === "running";
    if (event.type === "press" && !otherBusy) this.endCancel();
    if (event.type === "press" && !otherBusy) this.setupCancel();
    if (event.type === "press" && !otherBusy) this.updateCancel(cx);
    if (event.type === "press" && !otherBusy) this.resumeCancel(cx);
    if (event.type === "press" && !otherBusy && this.actState.phase === "confirming") this.actState = actReduce(this.actState, { type: "cancel" }).state;
    if (event.type === "press" && !otherBusy && this.rangeState.phase === "confirming") this.rangeEvent({ type: "cancel" }, cx);
    this.outcomeCursor(event);
    const out = mergeApproveReduce(this.mergeState, { ...event, otherBusy });
    this.mergeState = out.state;
    this.mergeRun(out.commands, cx);
    this.noteKeysBack();
    cx.notify();
  }

  // A press of a registration's control (Issue #112, setup.js), a check's or
  // a run's end: the event into its memory, then the commands it gives. An
  // answer, a range or merge approval or a restart that is out holds it back;
  // its confirmation closes theirs, with the keys' cursor on Cancel.
  setupEvent(event, cx) {
    const otherBusy = this.actState.phase === "running" || rangeApproveBusy(this.rangeState) || rangeEndBusy(this.endState) || mergeApproveBusy(this.mergeState) || this.restartState.phase === "running" || updateBusy(this.updateState) || resumeBusy(this.resumeState);
    if (event.type === "press" && !otherBusy) {
      this.endCancel();
      this.updateCancel(cx);
      this.resumeCancel(cx);
      if (this.actState.phase === "confirming") this.actState = actReduce(this.actState, { type: "cancel" }).state;
      if (this.rangeState.phase === "confirming") this.rangeEvent({ type: "cancel" }, cx);
      if (this.mergeState.phase === "confirming") this.mergeEvent({ type: "cancel" }, cx);
      if (this.restartState.phase === "confirming") this.restartState = restartReduce(this.restartState, { type: "cancel" }).state;
      this.talkEvent({ type: "leave", text: String(this.talkInput.value() ?? "") });
    }
    const out = setupReduce(this.setupState, { ...event, otherBusy });
    this.setupState = out.state;
    if (event.type === "press" && out.state.phase === "confirming") this.cursorAim = { id: "setup-cancel", inList: false };
    this.setupRun(out.commands, cx);
    this.noteKeysBack();
    cx.notify();
  }

  // Another act's press closes an open registration confirmation.
  setupCancel() {
    this.setupState = setupReduce(this.setupState, { type: "cancel" }).state;
  }

  // The only place the screen runs `makiba setup` (Issue #112), and its
  // `makiba screen confirm`: commands of setupReduce, which gives a check only
  // after the person's press of Approve, then of Register, and the run only
  // after that check gave the snapshot's line; never during herdr-app's check.
  setupRun(commands, cx) {
    if (checking()) return;
    for (const command of commands) {
      if (command.type === "read") this.readInPlace(cx);
      else if (command.type === "check") {
        cx.spawn(async (cx) => {
          const got = await this.setupRunner.check(command.settings, command.args);
          this.setupEvent({ type: "checked", n: command.n, ...got }, cx);
        });
      } else if (command.type === "run") {
        cx.spawn(async (cx) => {
          const result = await this.setupRunner.run(command.settings, command.args);
          this.setupEvent({ type: "done", n: command.n, ok: result.ok === true, detail: result.detail }, cx);
        });
      }
    }
  }

  // The only place the screen runs `makiba merge approve` (Issue #103), and
  // its `makiba screen confirm`: commands of mergeApproveReduce, which gives
  // a check only after the person's press of Approve, then of Send approval,
  // and the run only after that check gave the snapshot's line; never during
  // herdr-app's check. Each runs with the settings copied at the press. The
  // keyboard moves as in rangeRun, with the merge's own id field.
  mergeRun(commands, cx) {
    for (const command of commands) {
      if (command.type === "focus_input") {
        if (command.clear) this.mergeInput.set_value("");
        this.mergeInput.focus();
        this.mergeHasKeys = true;
        this.cursorAim = { id: "merge-cancel", inList: false };
      } else if (command.type === "focus_root") {
        if (this.mergeHasKeys) {
          this.mergeHasKeys = false;
          this.focus.focus();
        }
      } else if (checking()) {
        continue;
      } else if (command.type === "read") {
        this.readInPlace(cx);
      } else if (command.type === "check") {
        cx.spawn(async (cx) => {
          const got = await this.mergeApprover.check(command.settings, command.args);
          this.mergeEvent({ type: "checked", n: command.n, ...got }, cx);
        });
      } else if (command.type === "run") {
        cx.spawn(async (cx) => {
          const result = await this.mergeApprover.run(command.settings, command.args);
          this.mergeEvent({ type: "done", n: command.n, ok: result.ok === true, detail: result.detail }, cx);
        });
      }
    }
  }

  // The only place the screen runs `makiba screen confirm` and `makiba range
  // approve` (Issue #96): commands of rangeApproveReduce, which gives a check
  // only after the person's press of Approve, then of Send approval, and the
  // run only after that check gave the snapshot's line; never during
  // herdr-app's check. Each runs with the settings copied at the press.
  // The keyboard: the id field gets it at the press and after a refused
  // check (its text cleared only at the press); the root gets it back from
  // the id field (only while the field holds it) when the confirmation
  // closes or the check goes out. The keys' cursor waits on Cancel.
  rangeRun(commands, cx) {
    for (const command of commands) {
      if (command.type === "focus_input") {
        if (command.clear) this.rangeInput.set_value("");
        this.rangeInput.focus();
        this.rangeHasKeys = true;
        this.cursorAim = { id: "range-cancel", inList: false };
      } else if (command.type === "focus_root") {
        if (this.rangeHasKeys) {
          this.rangeHasKeys = false;
          this.focus.focus();
        }
      } else if (checking()) {
        continue;
      } else if (command.type === "read") {
        // In place (Issue #104), as after an answer or a restart.
        this.readInPlace(cx);
      } else if (command.type === "check") {
        cx.spawn(async (cx) => {
          const got = await this.rangeApprover.check(command.settings, command.args);
          this.rangeEvent({ type: "checked", n: command.n, ...got }, cx);
        });
      } else if (command.type === "run") {
        cx.spawn(async (cx) => {
          const result = await this.rangeApprover.run(command.settings, command.args);
          this.rangeEvent({ type: "done", n: command.n, ok: result.ok === true, detail: result.detail }, cx);
        });
      }
    }
  }

  // A press of "mark seen" (Issue #193, phase.js): the shown entry's own
  // control, offered while no restart or update is out.
  pressSeen(slug, cx) {
    const s = this.state;
    const entry = s.phase === "ok" ? s.unseen.find((u) => u.project === slug) : undefined;
    const button = entry === undefined ? null : seenButton(this.seenState, entry, this.seenHeld());
    if (button === null) return;
    const out = seenReduce(this.seenState, { type: "press", project: slug, button });
    this.seenState = out.state;
    // The press removes its control: the cursor goes to the project menu,
    // which sends nothing.
    this.cursorAim = { id: MENU_ID, inList: false };
    this.seenRun(out.commands, cx);
    cx.notify();
  }

  seenHeld() {
    return this.restartState.phase === "running" || updateBusy(this.updateState);
  }

  // The only place the screen runs the mark (Issue #193): a command of
  // seenReduce, given only on the person's press; never during herdr-app's check.
  seenRun(commands, cx) {
    if (checking()) return;
    for (const command of commands) {
      if (command.type === "read") this.readInPlace(cx);
      else if (command.type === "run") {
        cx.spawn(async (cx) => {
          const result = await this.marker.run(command.args);
          const out = seenReduce(this.seenState, { type: "done", ok: result.ok === true, detail: result.detail });
          this.seenState = out.state;
          this.seenRun(out.commands, cx);
          cx.notify();
        });
      }
    }
  }

  // One card per project with landings not marked seen (Issue #193), after
  // the other cards, under the project filter.
  unseenCards() {
    const s = this.state;
    if (s.phase !== "ok") return [];
    const t = theme();
    const failed = this.seenState.failed;
    return s.unseen
      .map((u, i) => [u, i])
      .filter(([u]) => s.slug === null || u.project === null || u.project === s.slug)
      .map(([u, i]) => {
        const button = seenButton(this.seenState, u, this.seenHeld());
        // Rows are folded only where the control that unfolds them can be
        // drawn; without it every row is drawn.
        const folds = u.rows.length > UNSEEN_FIRST && u.project !== null && u.words !== null;
        const all = this.unseenAll.includes(u.project);
        return card(v_flex(), t)
          .gap(SPACE.rows)
          .children(u.about === null ? [] : [this.line(u.about, t.muted)])
          .child(
            h_flex()
              .gap(SPACE.label)
              .flex_wrap()
              .children(u.project === null ? [] : [div().font_weight(600).child(u.project)])
              .children(u.phaseWords === null ? [] : [this.line(u.phaseWords, t.muted)]),
          )
          .children(u.words === null ? [] : [this.line(u.words, t.foreground)])
          .children((folds && !all ? u.rows.slice(0, UNSEEN_FIRST) : u.rows).map((r, k) => this.unseenRow(r, i, k, t)))
          .children(folds ? [h_flex().child(this.control(allId(u.project), u.words, all))] : [])
          .children(u.marks.map((x) => this.line(x, t.blocked)))
          .children(this.footer(button === null ? [] : [this.control(seenId(u.project), button.words, false)]))
          .children(failed !== null && failed.project === u.project ? [this.line(failed.detail, t.blocked)] : []);
      });
  }

  // One landing of an unseen card (Issues #193, #202): its ref, as a control
  // that opens its pull request where the model sends a usable address, and
  // its title; then each file, as a control that opens its diff likewise,
  // with its reason; then the paths no file names, as before (all of them
  // for an older makiba, which sends no files).
  unseenRow(r, i, k, t) {
    const code = (text) => div().min_w(0).font_family(MONO).text_size(13).text_color(t.detail).child(text);
    const named = new Set(r.files.map((f) => f.path));
    const rest = r.paths.filter((p) => !named.has(p));
    return v_flex()
      .gap(SPACE.lines)
      .children(
        r.title === null && r.prTitle === null
          ? []
          : [
              h_flex()
                .gap(SPACE.label)
                .flex_wrap()
                .children(r.title === null ? [] : [r.url === null ? this.line(r.title, t.foreground) : this.control(openId(i, k, null, r.url), r.title, false)])
                .children(r.prTitle === null ? [] : [this.line(r.prTitle, t.foreground)]),
            ],
      )
      .children(
        r.files.map((f, j) =>
          h_flex()
            .gap(SPACE.label)
            .flex_wrap()
            .child(f.url === null ? code(f.path) : this.control(openId(i, k, j, f.url), f.path, false))
            .children(f.why === null ? [] : [this.line(f.why, t.muted)]),
        ),
      )
      .children(rest.length === 0 ? [] : [code(rest.join(" · "))]);
  }

  // A press of a restart control (Issue #75, restart.js): the event into
  // the restart memory, then the commands it gives.
  restartEvent(event, cx) {
    // Issue #112: no restart while a registration is checked or run.
    if ((event.type === "press" || event.type === "yes") && setupBusy(this.setupState)) return;
    if (event.type === "press") this.setupCancel();
    // Issue #111: nor while an update is checked or run.
    if ((event.type === "press" || event.type === "yes") && updateBusy(this.updateState)) return;
    if (event.type === "press") this.updateCancel(cx);
    // Issue #183: nor while a resume is checked or run.
    if ((event.type === "press" || event.type === "yes") && resumeBusy(this.resumeState)) return;
    if (event.type === "press") this.resumeCancel(cx);
    // Issue #197: nor while a setting is checked or sent.
    if ((event.type === "press" || event.type === "yes") && settingsBusy(this.settingsState)) return;
    // Issue #213: nor while a turn-down is checked or run.
    if ((event.type === "press" || event.type === "yes") && rangeEndBusy(this.endState)) return;
    if (event.type === "press") this.endCancel();
    this.outcomeCursor(event);
    const out = restartReduce(this.restartState, event);
    const started = out.state.phase === "running" && this.restartState.phase !== "running";
    this.restartState = out.state;
    // Issue #180: as a Restart goes out, an open answer or approval
    // confirmation closes, so no Send stands that would do nothing.
    if (started) {
      if (this.actState.phase === "confirming") this.actState = actReduce(this.actState, { type: "cancel" }).state;
      if (this.rangeState.phase === "confirming") this.rangeEvent({ type: "cancel" }, cx);
      if (this.mergeState.phase === "confirming") this.mergeEvent({ type: "cancel" }, cx);
      this.noteKeysBack();
    }
    this.restartRun(out.commands, cx);
    this.dialogsRedraw();
    cx.notify();
  }

  // The only place the screen runs `makiba restart` (Issue #75): a command
  // of restartReduce, which gives one only after the person's press of
  // Restart, then of Restart now; never during herdr-app's check. Its end
  // shows the outcome and reads the model once, in place (the `read`
  // command, #104).
  restartRun(commands, cx) {
    if (checking()) return;
    for (const command of commands) {
      if (command.type === "read") this.readInPlace(cx);
      else if (command.type === "run") {
        cx.spawn(async (cx) => {
          const result = await this.restarter.run();
          this.restartEvent({ type: "done", id: command.id, ok: result.ok === true, detail: result.detail }, cx);
        });
      }
    }
  }

  // One event into the Task history view's state (history.js historyReduce),
  // then the read it gives, if any, is run once; its end is fed back with its
  // sequence number, so only the read it belongs to takes it. A read started
  // before a settings change is not fed back. Never during herdr-app's check.
  historyEvent(event, cx) {
    const out = historyReduce(this.history, event);
    this.history = out.state;
    const want = out.run;
    if (want === null || checking()) return;
    const revision = this.revision;
    cx.spawn(async (cx) => {
      const got = await this.historyReader.read(want.task);
      if (revision !== this.revision) return;
      this.history = historyReduce(this.history, { type: "done", seq: want.seq, answer: got.answer }).state;
      cx.notify();
    });
  }

  // One event into the panel's state machine (conversation.js panelReduce),
  // then the commands it gives are run.
  dispatch(event, cx) {
    const before = this.panelState.panel.size;
    const out = panelReduce(this.panelState, event);
    this.panelState = out.state;
    // Issue #164: the panel opening or closing moves the line's buttons.
    const aim = panelAim(before, out.state.panel.size, this.cursorAim ?? keepCursor(this.lineControls, this.keyCursor));
    if (aim !== null) this.cursorAim = aim;
    // A closed panel (closed, gone, given up) ends every Discussing mark.
    this.discussing = discussingAfter(this.discussing, { entryIds: null, panelHeld: panelHeld(this.panelState) });
    for (const command of out.commands) this.runCommand(command, cx);
  }

  // Runs one command of the panel and feeds its end back in, with its id: a
  // command no longer pending or planned before a settings change is not
  // run (and said so), and the end of one from before a drop changes
  // nothing (panelReduce).
  runCommand(command, cx) {
    cx.spawn(async (cx) => {
      if (!commandWanted(this.panelState, command)) {
        this.dispatch({ type: "command_skipped", id: command.id }, cx);
        cx.notify();
        return;
      }
      let done;
      try {
        await runPanel(command.steps);
        done = { type: "command_done", id: command.id };
      } catch (err) {
        done = { type: "command_failed", id: command.id, message: err && typeof err.message === "string" ? err.message : String(err) };
      }
      this.dispatch(done, cx);
      cx.notify();
    });
  }

  // Whether a model with a readable conversation is shown, and the secretary's name in it.
  shownConversation() {
    const s = this.state;
    if (s.phase !== "ok" || !s.view.conversation || s.view.conversation.ok !== true) return null;
    return s.view.conversation;
  }

  // The secretary's terminal for the panel line, from the shown model and herdr-app.
  panelTerminal() {
    const s = this.state;
    if (s.phase !== "ok" || !s.view.conversation || s.view.conversation.ok !== true) return null;
    if (!panelAvailable()) return { ok: true, found: false };
    return findSecretary(listTerminals(), s.view.conversation.name);
  }

  // The person's press on the panel line: open, half, whole or close. What
  // it runs is decided by panelReduce (Open parks the secretary's own pane,
  // if any, then keeps the terminal below the screen and focuses it; Half and
  // Whole move the border by pane.resize; Close parks the terminal). Open
  // beside keeps it right of the screen instead, at the half (Issue #205).
  // An open panel acts on its own pane: it needs no shown conversation.
  pressPanel(id, cx) {
    if (checking() || !panelAvailable()) return;
    const conversation = this.shownConversation();
    if (conversation === null && this.panelState.panel.size === "closed") return;
    this.dispatch(
      {
        type: "press",
        id,
        name: conversation === null ? null : conversation.name,
        on: this.runSettings.on,
        terminals: listTerminals(),
        panes: listPanes(),
        screenHeight: this.screenHeight,
        focusedPane: focusedPane(),
        // A card's open tells the screen's tab by the pane focused at its
        // Send press, not at the send's end (Issue #244, sendPressed).
        ...(id === "card_open" && this.sendFocus !== undefined ? { focusedPane: this.sendFocus } : {}),
      },
      cx,
    );
    cx.notify();
  }

  // A press and the way it came (Issue #259): "button" for a click, or
  // "key:<enter|space>" for a key on the cursor. The run of an answer names
  // it; a press by any other call (pressHow null) runs no answer.
  // pressControl takes pressHow at once and clears it.
  pressBy(id, how, cx) {
    this.pressHow = how;
    this.pressControl(id, cx);
    this.pressHow = null;
  }

  // Any drawn control's press, by mouse or key (cards.js controlAction).
  // Discuss and change open the panel through its open event (it opens at
  // a quarter; an open panel keeps its size); a card is marked Discussing only
  // when the panel is open or opening after the press. Then ask, start,
  // discuss and change send their fixed message (send.js pressMessage) once.
  pressControl(id, cx) {
    // Issue #259: how this press came, for the one that runs an answer.
    const how = this.pressHow;
    this.pressHow = null;
    // A summary's fold (Issue #167): the screen's own state; nothing is sent.
    if (summaryAction(id) !== null) {
      this.summaryFolds = foldToggle(this.summaryFolds, id);
      cx.notify();
      return;
    }
    // An answer card's "Background and why": the screen's own state; nothing is sent.
    if (answerFoldAction(id) !== null) {
      this.answerFolds = foldToggle(this.answerFolds, id);
      cx.notify();
      return;
    }
    // A shell step's Copy (Issue #246): the command the shown model sends
    // goes on the clipboard; nothing is run or sent.
    const copy = copyAction(id);
    if (copy !== null) {
      const shell = readShell(this.state.shownModel, copy.entry);
      if (shell !== null && shell.command !== null) cx.write_to_clipboard(shell.command);
      return;
    }
    // The project dropdown (Issue #108): the screen's own state only.
    if (id === MENU_ID) {
      this.menuEvent(!this.menuOpen);
      cx.notify();
      return;
    }
    // Any other press closes the open list.
    if (projectAction(id) === null) this.menuOpen = false;
    // A project's other unseen rows (Issue #193): the screen's own state.
    const more = allAction(id);
    if (more !== null) {
      this.unseenAll = this.unseenAll.includes(more) ? this.unseenAll.filter((x) => x !== more) : [...this.unseenAll, more];
      cx.notify();
      return;
    }
    // Mark seen (Issue #193).
    if (seenAction(id) !== null) {
      this.pressSeen(seenAction(id), cx);
      return;
    }
    // A landing's pull request or a file's diff on an unseen card (Issue
    // #202): the address the shown model holds at the pressed place, only
    // while it is still the one drawn, opened by gpui-kit's open_url; nothing
    // is sent and no verb is run.
    const unseenOpen = openAction(id);
    if (unseenOpen !== null) {
      const url = openTarget(unseenOpen, this.state.phase === "ok" ? this.state.unseen : null);
      if (url !== null) cx.open_url(url);
      return;
    }
    // Open on GitHub on a pull request row (Issue #109) or on a range's open
    // task (Issue #122): the pull request's row is found again in the model
    // and its page opened by gpui-kit's open_url; nothing is sent and no verb
    // is run.
    const opened = prOpenAction(id);
    if (opened !== null) {
      const s = this.state;
      const rows = s.phase === "ok" && s.model && Array.isArray(s.model.pull_requests) ? s.model.pull_requests : [];
      openPress(opened, rows, (url) => cx.open_url(url));
      return;
    }
    // An Issue's number in a waiting range's statement (Issue #218) or in a
    // range's report (Issue #221): its page, built again from the shown
    // model, by gpui-kit's open_url; nothing is sent and no verb is run.
    const issueOpen = issueOpenAction(id);
    if (issueOpen !== null) {
      const shown = this.state.phase === "ok" ? this.state.shownModel : null;
      const url = issueOpenUrl(shown, issueOpen) ?? reportIssueUrl(shown, issueOpen);
      if (url !== null) cx.open_url(url);
      return;
    }
    // Open on GitHub on a hand-merge card (Issue #129): the same, from the
    // shown model's hand_merges.
    const byHand = handMergeAction(id);
    if (byHand !== null) {
      const s = this.state;
      openPress(byHand, s.phase === "ok" && s.shownModel ? s.shownModel.hand_merges : null, (url) => cx.open_url(url));
      return;
    }
    // A project entry (Issue #69): the screen's own state only.
    const project = projectAction(id);
    if (project !== null) {
      this.pressProject(id, project, cx);
      return;
    }
    // A sidebar entry (Issue #63): the screen's own state only.
    const side = sidebarAction(id);
    if (side !== null) {
      this.pressSide(side, cx);
      return;
    }
    // A task of the Task history view (Issue #70): reads its history, sends nothing.
    const hist = historyAction(id);
    if (hist !== null) {
      this.historyEvent({ type: "press", task: hist.task }, cx);
      cx.notify();
      return;
    }
    // "Show its history" on a row (Issue #207): the same read, sends nothing.
    const past = historyOpen(id);
    if (past !== null) {
      this.pressHistory(id, past.task, cx);
      return;
    }
    // Restart, Cancel or Restart now beside the binary_replaced row (Issue
    // #75): only Restart now, after Restart, runs `makiba restart`.
    const restart = restartAction(id);
    if (restart !== null) {
      this.restartEvent(restart, cx);
      return;
    }
    // Answer yes or no on an answer card, Cancel or Send in its confirmation
    // (Issue #95): only Send, after Answer, runs `makiba answer`.
    const act = actAction(id);
    if (act !== null) {
      if (act.type === "press") {
        const s = this.state;
        const args = s.phase === "ok" ? answerVector(s.acts, act.id, act.answer) : null;
        if (args === null) return;
        this.actEvent({ ...act, args }, cx);
      } else if (act.type === "yes") {
        // Issue #259: the run needs a press of its own, by the button or a
        // key, and names it; a call that came by neither runs nothing.
        const control = how === null ? null : `${how}:act-yes`;
        if (!isAnswerControl(control)) return;
        // Issue #100: the note as the field holds it now; one that cannot be
        // sent runs nothing (the confirmation says why).
        this.noteText = String(this.noteInput.value() ?? "");
        const note = readNote(this.noteText);
        if (note.kind === "refused") cx.notify();
        else this.actEvent(note.kind === "note" ? { ...act, control, note: note.text } : { ...act, control }, cx);
      } else this.actEvent(act, cx);
      return;
    }
    // Approve exactly this on a proposed range, Cancel or Send approval in
    // its confirmation (Issue #96): only Send approval, after Approve, runs
    // `makiba screen confirm`, and only its line runs `makiba range approve`.
    const ranged = rangeApproveAction(id);
    if (ranged !== null) {
      const s = this.state;
      if (ranged.type === "press") {
        const offer = s.phase === "ok" ? rangeOffer(s.rangeApprovals, ranged.id) : null;
        if (offer === null) return;
        this.rangeEvent({ type: "press", offer, settings: this.runSettings }, cx);
      } else if (ranged.type === "send") {
        this.rangeEvent({ type: "send", typed: String(this.rangeInput.value() ?? "") }, cx);
      } else this.rangeEvent(ranged, cx);
      return;
    }
    // Turn it down on a proposed range's card, Cancel or Turn down now in its
    // confirmation (Issue #213): only Turn down now, after Turn it down, reads
    // the model again and, with the range as shown, runs `makiba range end`.
    const turned = rangeEndAction(id);
    if (turned !== null) {
      const s = this.state;
      if (turned.type === "press") {
        const draft = s.phase === "ok" && s.drafts !== null ? s.drafts.find((d) => d.id === turned.id) : undefined;
        if (draft === undefined) return;
        this.endEvent({ type: "press", id: draft.id, read: draft.read, lang: modelLanguage(s.model), settings: this.runSettings }, cx);
      } else this.endEvent(turned, cx);
      return;
    }
    // Approve exactly this on a merge card, Cancel or Send approval in its
    // confirmation (Issue #103): only Send approval, after Approve, runs
    // `makiba screen confirm`, and only its line runs `makiba merge approve`.
    const merged = mergeApproveAction(id);
    if (merged !== null) {
      const s = this.state;
      if (merged.type === "press") {
        const offer = s.phase === "ok" ? mergeOffer(s.mergeApprovals, merged.id) : null;
        if (offer === null) return;
        this.mergeEvent({ type: "press", offer, settings: this.runSettings }, cx);
      } else if (merged.type === "send") {
        this.mergeEvent({ type: "send", typed: String(this.mergeInput.value() ?? "") }, cx);
      } else this.mergeEvent(merged, cx);
      return;
    }
    // Approve on a registration proposal, Cancel or Register in its
    // confirmation (Issue #112): only Register, after Approve, runs `makiba
    // screen confirm`, and only its line runs `makiba setup`.
    const setup = setupAction(id);
    if (setup !== null) {
      const s = this.state;
      if (setup.type === "press") {
        const offer = s.phase === "ok" ? setupOffer(s.setups, setup.repo) : null;
        if (offer === null) return;
        this.setupEvent({ type: "press", offer, settings: this.runSettings }, cx);
      } else this.setupEvent(setup, cx);
      return;
    }
    // The update, Cancel or its send in its confirmation (Issue #111): only
    // the send, after the update's button, runs `makiba screen confirm`, and
    // only its line runs `makiba upgrade`.
    const updating = updateAction(id);
    if (updating !== null) {
      const s = this.state;
      if (updating.type === "press") {
        const offer = s.phase === "ok" ? s.update.offer : null;
        if (offer === null) return;
        this.updateEvent({ type: "press", offer, settings: this.runSettings }, cx);
      } else if (updating.type === "send") {
        this.updateEvent({ type: "send", typed: String(this.updateInput.value() ?? "") }, cx);
      } else this.updateEvent(updating, cx);
      return;
    }
    // Resume on a paused range's answer card, Cancel or its send in the
    // confirmation (Issue #183): only the send, after the button, runs
    // `makiba screen confirm`, and only its line runs `makiba range resume`.
    const resuming = resumeAction(id);
    if (resuming !== null) {
      const s = this.state;
      if (resuming.type === "press") {
        const offer = s.phase === "ok" ? resumeOffer(s.resumes, resuming.entry) : null;
        if (offer === null) return;
        this.resumeEvent({ type: "press", offer, settings: this.runSettings }, cx);
      } else if (resuming.type === "send") {
        this.resumeEvent({ type: "send", typed: String(this.resumeInput.value() ?? "") }, cx);
      } else this.resumeEvent(resuming, cx);
      return;
    }
    // A group of the range card (Issue #106): opens or folds its Issues in
    // place; the screen's own state only, nothing is sent.
    // So does a merge card's fold (Issue #123).
    const fold = foldAction(id) ?? mergeFoldAction(id);
    if (fold !== null) {
      this.rangeFolds = foldToggle(this.rangeFolds, fold.id);
      cx.notify();
      return;
    }
    // The ready part's control (Issue #186): draws the rest of its rows, or
    // folds them; the screen's own state only, nothing is sent. The keys'
    // cursor stays on it where it moves to.
    if (id === READY_ALL_ID) {
      this.readyAll = !this.readyAll;
      this.cursorAim = { id, inList: false };
      cx.notify();
      return;
    }
    // A line of the issues entry (Issue #107): opens or folds its list in
    // place; the screen's own state only, nothing is sent.
    const list = issueListAction(id);
    if (list !== null) {
      this.issueLists = foldToggle(this.issueLists, list.id);
      cx.notify();
      return;
    }
    // Cancel under "Discuss it first" or "Ask to change it" (Issue #137).
    const talk = talkAction(id);
    if (talk === "cancel") {
      this.talkEvent({ type: "cancel" });
      cx.notify();
      return;
    }
    const action = talk === "send" ? this.talkState.target : controlAction(id);
    if (action === null) return;
    // A pick of a range line, or "and N more ranges" (Issue #57): the
    // screen's own state only; nothing is sent and no verb is run.
    if (action.kind === "pick" || action.kind === "more") {
      const event = action.kind === "pick" ? { type: "pick", id: action.n } : { type: "open_list" };
      if (action.kind === "pick" && this.state.phase === "ok") this.pickPrev = shownSelected(this.state.others);
      this.pick = pickReduce(this.pick, event);
      this.repick();
      const s = this.state;
      const list = action.kind === "more" && s.phase === "ok" ? rangeList(s.shownModel, s.cards.ranges, s.others) : [];
      this.cursorAim = s.phase === "ok" ? pickAim(action.kind, s.others, list, this.pickPrev) : null;
      if (this.cursorAim === null) this.keyCursor = 0;
      // Issue #74: only a boxed list has a scroll area of its own to ask.
      if (action.kind === "more" && rangeListBoxed(list)) this.rangeListScroll.scroll_to_item(0);
      cx.notify();
      return;
    }
    if (action.kind === "panel") {
      // Issue #164: the keys' cursor goes to the pressed button.
      this.cursorAim = { id: action.id, inList: false };
      this.pressPanel(action.id, cx);
      cx.notify();
      return;
    }
    // Discuss and change only open their field (Issue #137).
    if (talk === null && (action.kind === "discuss" || action.kind === "change")) {
      this.talkOpen(action, cx);
      cx.notify();
      return;
    }
    const s = this.state;
    if (s.phase === "ok") {
      let message = pressMessage({ cards: s.cards, ready: s.ready }, action);
      // The field's Send: the template with the person's text, or nothing.
      if (talk === "send") message = this.talkEvent({ type: "send", template: message, text: String(this.talkInput.value() ?? "") }).message;
      if (message !== null) this.sendPressed(message, cx);
      if (action.kind === "start") this.revealBody();
    }
    cx.notify();
  }

  // A press of a sidebar entry (Issue #63, sidebar.js): a range entry picks
  // its range as a press of its line in the band does (#57) and puts the
  // centre back on the range; a view entry shows that view in the centre.
  // Nothing is sent and no verb is run. The keys' cursor stays on the
  // pressed entry, although the centre's controls change.
  pressSide(side, cx) {
    const s = this.state;
    // Leaving the Task history view drops its task and answer (#70).
    if (side.kind !== "history") this.history = historyReduce(this.history, { type: "leave" }).state;
    this.historyAt = null;
    if (side.kind === "range" && side.id === null) {
      // The marked line of a range list that cannot be read: the range band (its error) again.
      this.centre = centreReduce(this.centre, { type: "range" });
      this.cursorAim = { id: "side-ranges", inList: false };
    } else if (side.kind === "range") {
      if (s.phase === "ok") this.pickPrev = shownSelected(s.others);
      this.pick = pickReduce(this.pick, { type: "pick", id: side.id });
      this.repick();
      this.centre = centreReduce(this.centre, { type: "range" });
      this.cursorAim = { id: `side-range:${side.id}`, inList: false };
    } else if (side.kind === "history") {
      this.centre = centreReduce(this.centre, { type: "history" });
      this.cursorAim = { id: "side-history", inList: false };
    } else {
      this.centre = centreReduce(this.centre, { type: "view", key: side.key });
      this.cursorAim = { id: `side-view:${side.key}`, inList: false };
    }
    cx.notify();
  }

  // A press of a row's "Show its history" (Issue #207). In columns the centre
  // shows the Task history view with that task chosen and the keys' cursor on
  // it. One column has no such view: the history stands under the row, and a
  // second press folds it.
  pressHistory(id, task, cx) {
    if (this.layout !== "one") {
      this.historyAt = null;
      this.centre = centreReduce(this.centre, { type: "history" });
      this.cursorAim = { id: `hist:${task}`, inList: false };
      this.revealHistory = true;
      this.historyEvent({ type: "press", task }, cx);
    } else if (this.historyAt === id && this.history.task === task) {
      this.historyAt = null;
      this.historyEvent({ type: "leave" }, cx);
    } else {
      this.historyAt = id;
      this.historyEvent({ type: "press", task }, cx);
    }
    cx.notify();
  }

  // The control a row's history words are drawn as (Issue #207); the words as
  // a quiet label where the row names no task the verb can be asked for.
  historyButton(place, task, words) {
    const id = historyOpenId(place, task);
    // A row with no task id gives null, which would read as the id "null".
    if (typeof task !== "string" || historyOpen(id) === null) return div().flex_none().text_color(theme().muted).child(String(words));
    const open = this.layout === "one" ? this.historyAt === id && this.history.task === task : this.centre.kind === "history" && this.history.task === task;
    return this.control(id, words, open);
  }

  // What stands under a row for its history control: in one column the
  // pressed task's history, else nothing.
  historyUnder(place, task) {
    if (this.layout !== "one" || this.historyAt !== historyOpenId(place, task) || this.history.task !== task) return [];
    return this.historyLines(historyView(this.history, [task], theme()));
  }

  // A press of a project entry (Issue #69, project-filter.js): All, or one
  // project of the shown projects part. Nothing is sent and no verb is run;
  // the centre's selection stays. The keys' cursor stays on the entry.
  pressProject(id, action, cx) {
    const s = this.state;
    if (action.kind === "all") this.filter = filterReduce(this.filter, { type: "all" });
    else {
      const slug = s.phase === "ok" ? projectSlugAt(s.projects, action.n) : null;
      if (slug === null) return;
      this.filter = filterReduce(this.filter, { type: "project", slug });
    }
    this.derive();
    // From the open list, the choice closes it and the cursor goes back to the control.
    const fromMenu = this.menuOpen;
    this.menuOpen = false;
    this.cursorAim = { id: fromMenu ? MENU_ID : id, inList: false };
    cx.notify();
  }

  // Open or close the project list (Issue #108): the keys' cursor goes to
  // the current choice, or back to the control.
  menuEvent(open) {
    this.menuOpen = open;
    const rows = open ? projectEntries(this.state.projects, this.filter) : [];
    const row = chosenRow(rows);
    this.cursorAim = { id: row === null ? MENU_ID : row.id, inList: false };
    if (row !== null) this.menuShow(row.id);
  }

  // The entry `id` of a list in its box is scrolled into view.
  menuShow(id) {
    const at = menuReveal(projectEntries(this.state.projects, this.filter), id);
    if (at !== null) this.menuScroll.scroll_to_item(at);
  }

  // The range band for the person's pick (Issue #57): the shown model with
  // the picked range selected (range-pick.js pickedModel), or as it is.
  repick() {
    this.derive();
  }

  // The parts drawn and pressed (project-filter.js shownParts): the pick
  // (Issue #57) on the whole model, then the filter (Issue #69) at every
  // width, then every reader on that copy. Drawing and the
  // presses read the same parts, so an index names the drawn row.
  derive() {
    const s = this.state;
    if (s.phase !== "ok") return;
    const slug = activeSlug(this.filter);
    // Issue #265: the interface read with the model goes to the range cards.
    const parts = shownParts(s.model, { slug, pickId: this.pick.id, pickPrev: this.pickPrev, iface: s.interface });
    s.cards = parts.cards;
    s.ready = parts.ready;
    s.oneOff = parts.oneOff;
    s.prs = parts.prs;
    s.others = parts.others;
    // The pending merges (Issue #97, merges.js), filtered as the answers.
    s.merges = parts.merges;
    // What the cards drawn offer to the merge approval (Issue #103), by their shown index.
    s.mergeShown = readMergeApprovals(parts.model);
    // The ranges that wait for the person's approval (Issue #131), filtered as the ranges.
    s.waiting = readWaitingRanges(parts.model);
    // Issue #213: a turn-down's confirmation closes with its card.
    this.endState = rangeEndReduce(this.endState, { type: "waiting", ids: s.waiting.map((w) => w.id) }).state;
    // The pull requests to merge by hand (Issue #129), filtered as the answers.
    s.handMerges = readHandMerges(parts.model);
    s.unfiltered = parts.unfiltered;
    s.shownModel = parts.model;
    s.slug = parts.slug;
  }

  // One event into the field's memory (Issue #137, talk.js). The root takes
  // the keyboard back from the field once it is no longer drawn.
  talkEvent(event) {
    const out = talkReduce(this.talkState, event);
    this.talkState = out.state;
    if (out.state.phase !== "confirming" && this.talkHasKeys) {
      this.talkHasKeys = false;
      this.focus.focus();
    }
    return out;
  }

  // A press of "Discuss it first" or "Ask to change it" (Issue #137): the
  // field opens under it and takes the keyboard; nothing is sent. It and an
  // answer's confirmation close each other: one filled button in a card (#126).
  talkOpen(target, cx) {
    this.resumeCancel(cx);
    if (this.actState.phase === "confirming") {
      this.actState = actReduce(this.actState, { type: "cancel" }).state;
      this.noteKeysBack();
    }
    const out = this.talkEvent({ type: "open", target: { kind: target.kind, n: target.n }, text: String(this.talkInput.value() ?? "") });
    if (out.state.phase !== "confirming") return;
    if (out.fill !== null) this.talkInput.set_value(out.fill);
    this.talkInput.focus();
    this.talkHasKeys = true;
    this.cursorAim = { id: "talk-send", inList: false };
  }

  // The message the person wrote went out (Issue #137): the panel opens, as
  // Open does, and a card is marked Discussing while the panel is held. A
  // secretary's pane already beside or below the screen keeps its place and
  // is only focused (Issue #244, conversation.js CARD_OPEN).
  talkSent(action, cx) {
    this.pressPanel("card_open", cx);
    if (action.kind === "discuss") this.discussing = markDiscussing(this.discussing, action.n, panelHeld(this.panelState));
  }

  // The field under a control (Issue #137, talkDraw): the message's
  // beginning, the field, a note, Cancel and Send; or the line while out. `above`: the gap its
  // parent leaves.
  talkLines(kind, n, above = SPACE.rows) {
    const t = theme();
    const d = talkDraw(this.talkState, kind, n, modelLanguage(this.state.model));
    if (d === null) return [];
    if (d.kind === "line") return [this.line(d.text, t.muted)];
    this.talkDrawn = true;
    const s = this.state;
    return [
      confirmUnderRule(v_flex, t.border, above, [
        [
          this.line(pressMessage({ cards: s.cards, ready: s.ready }, { kind, n }) ?? "", t.muted),
          this.field("field-talk", this.talkInput, this.talkHasKeys),
          ...(d.note !== null ? [this.line(d.note, t.blocked)] : []),
        ],
        this.confirmButtons(d.controls.map((c) => this.control(c.id, c.words, false))),
      ]),
    ];
  }

  // The only place the screen sends (Issue #17), called only from
  // pressControl: one `makiba send secretary <message>` per press, never
  // during herdr-app's check. Its result is shown under the secretary's line;
  // a send that went through starts Sent from the reading at the press.
  sendPressed(message, cx) {
    if (checking()) return;
    const s = this.state;
    const conv = s.phase === "ok" ? s.cards.conv : null;
    const out = sendReduce(this.sendState, { type: "press", message, conv });
    this.sendState = out.state;
    const talk = typeof message === "string" ? null : this.talkState.n;
    // The pane focused at the press: the screen the Send was pressed in.
    const at = focusedPane();
    for (const command of out.commands) {
      cx.spawn(async (cx) => {
        const result = await this.sender.send(command.message);
        const done = sendReduce(this.sendState, { type: "done", id: command.id, ok: result.ok === true, detail: result.detail });
        this.sendState = done.state;
        if (done.sent !== undefined) this.sent = sentStart(done.sent);
        const wrote = talk === null ? null : this.talkEvent({ type: "done", n: talk, ok: result.ok === true }).sent;
        if (wrote !== null) {
          this.sendFocus = at;
          try {
            this.talkSent(wrote, cx);
          } finally {
            this.sendFocus = undefined;
          }
        }
        cx.notify();
      });
    }
  }

  // A control the root's keys reach: drawn in order, with the bold border
  // on the one under the cursor while the screen holds the keyboard.
  control(id, label, selected, inList = false) {
    const i = this.lineControls.length;
    this.lineControls.push({ id, label, inList });
    // The border is on the control the keys act on: render() keeps
    // keyCursor inside the controls drawn (see the end of render); after a
    // pick it is the aimed range control (range-pick.js drawCursor).
    const at = drawCursor({ cursor: this.keyCursor, aim: this.cursorAim }, i, { id, inList });
    this.keyCursor = at.cursor;
    this.cursorAim = at.aim;
    const cursor = this.focus.is_focused() && at.border;
    // A range's line drawn as a control (#57, "pick:") may wrap; every other
    // control keeps its label's width (#58 host check).
    // A sidebar entry (#63) wraps too, in the sidebar's narrow column.
    // An unseen card's ref or file (#202) wraps too, so a long one stays in the card.
    const wrap = id.startsWith("pick:") || id.startsWith("side-") || id.startsWith("unseen-pr:") || id.startsWith("unseen-file:");
    // Issue #126: a card's actions are outlined, its one primary act solid
    // (look.js controlLook); an answer card's is its recommended answer
    // (Issue #99, acts.js answerCardLook), but while the card's "Discuss it
    // first" field is open, whose Send is the filled one (Issue #137).
    const open = this.talkState.target;
    const talking = open !== null && open.kind === "discuss" && actAction(id)?.id === open.n;
    const own = talking ? null : answerCardLook(id, this.state.acts);
    const small = summaryAction(id) !== null ? "small" : null;
    return this.button(`control-${id}`, label, (cx) => this.pressBy(id, "button", cx), selected, cursor, wrap, small ?? own ?? controlLook(id), chosenSize(id, this.panelState.panel.size));
  }

  // One tick of the timer (Issue #229): scrolling the centre does not render
  // the screen, and its handle holds the last layout's position, so a tick
  // asks for one render when the marker of more below as drawn no longer
  // matches the handle (more-below.js); otherwise it asks for nothing. In
  // one column there is no marker to keep.
  followCentreEnd(cx) {
    if (this.layout === "one") return;
    if (moreBelow(this.bodyScroll) !== this.centreMoreDrawn) cx.notify();
  }

  // One tick of the timer: while an open waits, look once at herdr-app's
  // panes (conversation.js openTick through panelReduce); with no open
  // waiting, nothing is read.
  followOpen(cx) {
    if (!this.panelState.wait) return;
    this.dispatch({ type: "tick", panes: listPanes(), screenHeight: this.screenHeight, focusedPane: focusedPane() }, cx);
    cx.notify();
  }

  pickMachine(name, cx) {
    if (name === this.settings.on) return;
    this.settings = { ...this.settings, on: name };
    this.settingsChanged(cx);
  }

  text(id, md) {
    return TextView.markdown(id, md).raw_html(false).selectable(true);
  }

  // A button keeps its label's width (a flex item's minimum width is its
  // content), so "Ask to start" is never squeezed into a column of single
  // characters. With wrap (a range's line, #57) it gets min_w(0), as
  // line() does, and shrinks and wraps beside its neighbour in a narrow
  // column.
  button(id, label, onClick, selected, cursor = false, wrap = false, look = null, chosen = false) {
    const t = theme();
    // Issue #65, #126: a solid button in the theme's solid colours (ink on
    // paper, paper on ink), an outlined one with an ink border on the
    // card's ground; the others with a faint border (look.js buttonPaint).
    const paint = buttonPaint(t, look, selected, cursor);
    return pressable(div().id(id), paint)
      .when(wrap, (el) => el.min_w(0))
      .px(paint.px)
      // Issue #126: a card's action is compact: the body's text size in a
      // 20 px line, so it stands as tall as a state tag.
      .when(look !== null && look !== "small", (el) => el.py(SPACE.hair).line_height(1.25).cursor_pointer())
      // Issue #167: a summary's fold stands inside a detail line: small
      // text and no padding over or under, so the line is no taller.
      .when(look === "small", (el) => el.px(SPACE.rows).text_xs().line_height(1.25).cursor_pointer())
      .when(look === null, (el) => el.py(SPACE.rows))
      .text_color(paint.text)
      .when(paint.hover === "bg", (el) => el.hover((s) => s.bg(t.hover)))
      .when(paint.hover === "opacity", (el) => el.hover((s) => s.opacity(0.85)))
      .child(label)
      .when(chosen, (el) => el.relative().child(chosenBar(div(), t)))
      .on_click((_e, cx) => onClick(cx));
  }

  // A text field of a confirmation (look.js fieldPaint): herdr-app's Input
  // is unstyled, so the box around it is drawn here, across the whole width;
  // a click anywhere in the box gives the field the keyboard.
  field(id, state, focused) {
    const paint = fieldPaint(theme(), focused);
    return pressable(div().id(id), paint)
      .w_full()
      .min_w(0)
      .min_h(32)
      .px(paint.px)
      .py(paint.py)
      .cursor_text()
      .child(Input.new(state))
      .on_click(() => {
        if (!focused) state.focus();
      });
  }

  label(text) {
    return div().text_color(theme().muted).text_size(12).child(text);
  }

  // The Settings button (Issue #197), where the dialog's three fields stood.
  renderSettings() {
    return h_flex()
      .gap(SPACE.label)
      .child(this.button("side-cost", costWords(this.state.model ?? this.lastShown?.model).open, () => this.openCost(), false))
      .child(this.button("side-settings", (this.settingsWords ?? SETTINGS_WORDS).open, (cx) => this.openSettings(cx), false));
  }

  // The amount so far on a running task's row (Issue #274); none, no line.
  costLines(taskId) {
    const t = theme();
    const got = taskCostLine(this.state.model, taskId);
    return got === null ? [] : [div().min_w(0).text_size(12).text_color(got.blocked ? t.blocked : t.muted).child(got.text)];
  }

  renderBody() {
    const t = theme();
    const s = this.state;
    if (s.phase === "checking") return div().text_color(t.muted).child("herdr-app check: makiba is not run.");
    if (s.phase === "changed") {
      return div().text_color(t.muted).child("Settings changed: press Refresh to read makiba with them.");
    }
    // Issue #75: the last restart's outcome stays in view while the model
    // is read, and beside a read error (makibad may still be starting).
    const restartShown = this.restartState.shown !== null;
    // Issue #95: the last answer's outcome, likewise.
    const actShown = this.actState.shown !== null;
    // Issue #96: the last range approval's outcome, likewise.
    const rangeShown = this.rangeState.shown !== null;
    // Issue #103: the last merge approval's outcome, likewise.
    const mergeShown = this.mergeState.shown !== null;
    const setupShown = this.setupState.shown !== null;
    // Issue #111: the update's running line and outcome, likewise.
    const updateShown = updateStatus(this.updateState) !== null;
    const resumeShown = this.resumeState.shown !== null;
    // Issue #213: the last turn-down's outcome, likewise.
    const endShown = this.endState.shown !== null;
    if (s.phase === "idle" || s.phase === "loading") {
      const loading = div().text_color(t.muted).child("Loading…");
      if (!restartShown && !actShown && !rangeShown && !mergeShown && !setupShown && !updateShown && !resumeShown && !endShown) return loading;
      return v_flex()
        .gap(SPACE.rows)
        .child(loading)
        .when(restartShown, (el) => el.child(this.dismissable(this.renderRestartLine(), this.restartState.shown, "restart-dismiss")))
        .when(updateShown, (el) => el.child(this.renderUpdateLine()))
        .when(actShown, (el) => el.child(this.dismissable(this.renderActLine(), this.actState.shown, "act-dismiss")))
        .when(rangeShown, (el) => el.child(this.renderRangeShownLine()))
        .when(endShown, (el) => el.child(this.renderEndShownLine()))
        .when(mergeShown, (el) => el.child(this.dismissable(this.renderMergeShownLine(), this.mergeState.shown, "merge-dismiss")))
        .when(setupShown, (el) => el.child(this.renderSetupShownLine()))
        .when(resumeShown, (el) => el.child(this.renderResumeShownLine()));
    }
    if (s.phase === "error") {
      return v_flex()
        .gap(SPACE.rows)
        .child(div().text_color(t.blocked).font_semibold().child("Could not read makiba screen model"))
        .child(this.text("error-message", plain(s.message)))
        .when(s.ran !== null, (el) => el.child(this.text("error-ran", `interface ${INTERFACE_WORDS} · ran: ${plain(s.ran)}`)))
        .when(restartShown, (el) => el.child(this.dismissable(this.renderRestartLine(), this.restartState.shown, "restart-dismiss")))
        .when(updateShown, (el) => el.child(this.renderUpdateLine()))
        .when(actShown, (el) => el.child(this.dismissable(this.renderActLine(), this.actState.shown, "act-dismiss")))
        .when(rangeShown, (el) => el.child(this.renderRangeShownLine()))
        .when(endShown, (el) => el.child(this.renderEndShownLine()))
        .when(mergeShown, (el) => el.child(this.dismissable(this.renderMergeShownLine(), this.mergeState.shown, "merge-dismiss")))
        .when(setupShown, (el) => el.child(this.renderSetupShownLine()))
        .when(resumeShown, (el) => el.child(this.renderResumeShownLine()));
    }
    const view = s.view;
    const parts = this.footnoteLines(view);
    // Issue #103: the merge cards are built once per render, in their place
    // after the answer cards: each control built is a keyboard stop
    // (control()), in the order built.
    const withMerges = (el) => {
      const merges = [...this.handMergeCards(), ...this.mergeCards(), ...this.waitingCards(), ...this.setupCards(), ...this.unseenCards()];
      return merges.length > 0 ? el.child(v_flex().gap(SPACE.cards).children(merges), OWN_BOXES) : el;
    };
    // Issue #65: in one column too, each part is drawn in rows when the
    // model sends them (drawn); the module drawers below go through it, as
    // the methods renderSecretaryLine, renderAnswers and renderRanges do.
    // The rows form labels a part that could not be cut itself (structuredPart).
    const renderFailures = (screen, failures, ui) => this.drawn("failures", () => this.wholeOrg("failures", drawFailures(screen, failures, ui)));
    const renderOneOff = (oneOff) => this.drawn("one_off", () => drawOneOff(oneOff, (i, el) => this.oneOffLines(i, el), (r) => this.oneOffPast(r)));
    const renderPullRequests = (screen, prs, ui) => this.drawn("pull_requests", () => drawPullRequests(screen, prs, ui));
    // Under a filter the views' counts are still the whole organization's.
    const viewsElement = (views, colours) => {
      const el = drawViews(views, colours, (r) => this.issueListRow(r));
      return s.slug === null ? el : v_flex().gap(SPACE.rows).child(this.line(wholeOrgLabel(s.model), t.muted)).child(el);
    };
    return cardStack(v_flex().gap(SPACE.cards), t)
      // Issue #108: the project dropdown on top, and the filtered project's line.
      .child(this.renderProjectMenu())
      .when(s.slug !== null && filterStateText(s.projects, s.slug) !== null, (el) => el.child(this.part("filter"), OWN_BOXES))
      .when(this.bandShown(view.band), (el) => el.child(this.renderBand(view.band, s.cards.asks, s.cards.lookWords), OWN_BOXES))
      .child(renderFailures(this, s.cards.failures, { div, v_flex, h_flex, theme: t }), OWN_BOXES)
      // The secretary's line, the send line and the panel's line share one
      // card, as the centre's foot in columns (renderColumns, layout.js FOOT).
      .child(
        card(v_flex(), t)
          .gap(SPACE.pieces)
          .child(this.renderSecretaryLine(view.secretary))
          .when(this.sendState.shown !== null, (el) => el.child(this.renderSendLine(s.cards.words)))
          .when(this.restartState.shown !== null, (el) => el.child(this.dismissable(this.renderRestartLine(), this.restartState.shown, "restart-dismiss")))
          .when(updateShown, (el) => el.child(this.renderUpdateLine()))
          .when(this.actState.shown !== null, (el) => el.child(this.dismissable(this.renderActLine(), this.actState.shown, "act-dismiss")))
          .when(this.rangeState.shown !== null, (el) => el.child(this.renderRangeShownLine()))
          .when(this.endState.shown !== null, (el) => el.child(this.renderEndShownLine()))
          .when(this.mergeState.shown !== null, (el) => el.child(this.dismissable(this.renderMergeShownLine(), this.mergeState.shown, "merge-dismiss")))
          .when(this.setupState.shown !== null, (el) => el.child(this.renderSetupShownLine()))
          .when(this.resumeState.shown !== null, (el) => el.child(this.renderResumeShownLine()))
          .when(this.panelState.panel.size === "closed", (el) => el.child(this.renderPanelLine(view.conversation))),
        OWN_BOXES,
      )
      .child(this.renderAnswers(s.cards.answers, s.cards.words), OWN_BOXES)
      // Issue #97: the pending merges' cards, after the answer cards.
      .when(true, withMerges)
      .child(this.renderRanges(s.others))
      .child(this.renderReady(s.ready))
      .child(renderOneOff(s.oneOff))
      // The pull requests band (Issue #30, read in prs.js, drawn by prs-view.js).
      .child(renderPullRequests(this, s.prs, { div, v_flex, h_flex, theme: t }))
      .child(viewsElement(s.views, t))
      .child(v_flex().gap(SPACE.lines).children(parts), OWN_BOXES).el;
  }

  // The footnotes at the end, in both layouts: the placeholder lines, then the
  // model's behind_words (Issue #226) in one muted row when it says something.
  footnoteLines(view) {
    const behind = behindWords(this.state.model);
    const lines = this.placeholderLines(view);
    return behind === null ? lines : [...lines, this.line(behind, theme().muted)];
  }

  // The model parts no module draws yet, one muted line each.
  placeholderLines(view) {
    const t = theme();
    return view.parts
      .filter((p) => !p.drawn && !CARD_PARTS.includes(p.name) && !READY_PARTS.includes(p.name) && !OTHERS_PARTS.includes(p.name) && !FAILURES_PARTS.includes(p.name) && !ONE_OFF_PARTS.includes(p.name) && !PR_PARTS.includes(p.name) && !VIEWS_PARTS.includes(p.name) && !PROJECT_PARTS.includes(p.name) && !COST_PARTS.includes(p.name))
      .map((p) =>
        div().text_color(t.muted).child(`${p.name} — ${p.present ? "not drawn yet" : "absent from the answer"}`),
      );
  }

  // One part of a read model, by its name in layout.js, drawn as renderBody
  // draws it (Issue #58: the same parts, placed in columns).
  part(name) {
    const t = theme();
    const s = this.state;
    const view = s.view;
    const ui = { div, v_flex, h_flex, theme: t };
    // Issue #65 (widened): a part whose entries carry the proposed row
    // fields is drawn in the three-layer structure; otherwise as before.
    const el = this.drawn(name, () => this.todayPart(name));
    // Issue #97: the pending merges' cards, after the answer cards.
    const merges = name === "answers" ? [...this.handMergeCards(), ...this.mergeCards(), ...this.waitingCards(), ...this.setupCards(), ...this.unseenCards()] : [];
    if (merges.length === 0) return el;
    // No answer waits and nothing stands on top: no empty space over the cards.
    const a = s.cards.answers;
    const none = a.ok && a.cards.length === 0 && (this.partRows("answers") ?? []).length === 0 && this.actTopLines([]).length === 0;
    return v_flex()
      .gap(SPACE.cards)
      .children(none ? [] : [el])
      .children(merges);
  }

  // A part in rows when the model sends them for every entry
  // (structuredPart), else as today (today()), with the marks of the rows
  // that cannot be read above it. One column and columns both draw through it.
  drawn(name, today) {
    const structured = this.structuredPart(name);
    if (structured !== null && structured.el !== null) return structured.el;
    const marks = structured === null ? [] : structured.marks;
    const el = this.todayAs(name, today);
    if (marks.length === 0) return el;
    return v_flex()
      .gap(SPACE.rows)
      .children(marks.map((m) => this.line(m, theme().blocked)))
      .child(el);
  }

  // Runs draw() with the part `name` drawn in today's form: the methods
  // that route through drawn() (renderSecretaryLine, renderAnswers,
  // renderRanges) draw their own body while it runs.
  todayAs(name, draw) {
    const before = this.todayOf;
    this.todayOf = name;
    try {
      return draw();
    } finally {
      this.todayOf = before;
    }
  }

  // A part as it is drawn when the model sends no rows for it.
  todayPart(name) {
    const t = theme();
    const s = this.state;
    const view = s.view;
    const ui = { div, v_flex, h_flex, theme: t };
    switch (name) {
      case "projects":
        // The project dropdown (Issues #69, #108).
        return this.renderProjectMenu();
      case "filter":
        // The filter's state line (Issue #69): the filtered project's own entry.
        return this.line(filterStateText(s.projects, s.slug), t.foreground);
      case "views":
        // In columns the views are the sidebar's entries (Issue #63).
        return this.renderViewEntries();
      case "ranges_side":
        return this.wholeOrg("ranges", this.renderRangeEntries());
      case "settings":
        return this.renderSettings();
      case "answers":
        return this.renderAnswers(s.cards.answers, s.cards.words);
      case "ranges":
        return this.wholeOrg("ranges", this.renderRanges(s.others));
      case "failures":
        return this.wholeOrg("failures", renderFailures(this, s.cards.failures, ui));
      case "ready":
        return this.renderReady(s.ready);
      case "one_off":
        return renderOneOff(s.oneOff, (i, el) => this.oneOffLines(i, el), (r) => this.oneOffPast(r));
      case "pull_requests":
        return renderPullRequests(this, s.prs, ui);
      case "history":
        return this.renderHistory();
      case "placeholders":
        return v_flex().gap(SPACE.lines).children(this.footnoteLines(view));
      case "secretary":
        return this.renderSecretaryLine(view.secretary);
      case "send":
        // In the centre's fixed foot a long failure detail scrolls in its
        // own box of fixed height, so the foot never takes the centre's whole
        // height; short texts with no line break stand with no box (#74).
        // The last restart's outcome (#75) stands under it.
        // The last answer's outcome (#95) too.
        // The last range approval's outcome (#96) too.
        // The last merge approval's outcome (#103) too.
        if (this.restartState.shown === null && updateStatus(this.updateState) === null && this.actState.shown === null && this.rangeState.shown === null && this.endState.shown === null && this.mergeState.shown === null &&this.setupState.shown === null && this.resumeState.shown === null) return this.renderSendFoot(s.cards.words);
        return v_flex()
          .gap(SPACE.lines)
          .when(this.sendState.shown !== null, (el) => el.child(this.renderSendFoot(s.cards.words)))
          .when(this.restartState.shown !== null, (el) => el.child(this.dismissable(this.renderRestartLine(), this.restartState.shown, "restart-dismiss")))
          .when(updateStatus(this.updateState) !== null, (el) => el.child(this.renderUpdateLine()))
          .when(this.actState.shown !== null, (el) => el.child(this.dismissable(this.renderActLine(), this.actState.shown, "act-dismiss")))
          .when(this.rangeState.shown !== null, (el) => el.child(this.renderRangeShownLine()))
          .when(this.endState.shown !== null, (el) => el.child(this.renderEndShownLine()))
          .when(this.mergeState.shown !== null, (el) => el.child(this.dismissable(this.renderMergeShownLine(), this.mergeState.shown, "merge-dismiss")))
          .when(this.setupState.shown !== null, (el) => el.child(this.renderSetupShownLine()))
          .when(this.resumeState.shown !== null, (el) => el.child(this.renderResumeShownLine()));
      case "panel":
        return this.renderPanelLine(view.conversation);
      default:
        return this.line(`not a part of the layout: ${name}`, t.blocked);
    }
  }

  // The columns of a read model (Issue #58, layout.js): the band across the
  // width, then the sidebar (SIDEBAR_PX), the centre (its scrolling parts
  // over its foot) and, in "three", the watch column (WATCH_PX); each column
  // scrolls on its own. The regions are built in BUILD_ORDER, so the keys
  // meet the controls in that order (control() registers while building),
  // and then placed side by side.
  renderColumns(mode) {
    const t = theme();
    const s = this.state;
    const view = s.view;
    // Issue #63: the sidebar's range entries, and the centre for the selection.
    const regions = selectRegions(layoutRegions(mode), this.centre);
    // Issue #69: the filter's state line on top of the centre while a project is filtered.
    if (s.slug !== null && filterStateText(s.projects, s.slug) !== null) regions.centre.unshift("filter");
    const flags = {
      bandShown: this.bandShown(view.band),
      sendShown: this.sendState.shown !== null || this.restartState.shown !== null || updateStatus(this.updateState) !== null || this.actState.shown !== null || this.rangeState.shown !== null || this.endState.shown !== null || this.mergeState.shown !== null || this.setupState.shown !== null || this.resumeState.shown !== null,
      panelClosed: this.panelState.panel.size === "closed",
    };
    const band = partShown("band", flags) ? this.renderBand(view.band, s.cards.asks, s.cards.lookWords) : null;
    const built = {};
    const shown = {};
    // Issue #186: the first ready rows, or all once the person asked.
    const ready = readyShown(s.ready, this.readyAll);
    for (const region of BUILD_ORDER) {
      shown[region] = regions[region].filter((name) => partShown(name, flags));
      // Issue #66: the ready part is drawn flat, each row a direct child of
      // its column, so the column can be asked for the row (reveal.js).
      // Issue #65 (round 3): each part and each ready row is its own
      // card on the ground; the element itself is styled, so no child is
      // added and the ready rows keep their indices.
      built[region] = columnChildren(shown[region], ready).map((c) => this.columnBox(c, this.columnChild(c, ready)));
    }
    // Where the ready rows are, for the keys' cursor (revealCursor).
    this.readyPlace = { mode, shown, ready };
    // Issue #207: after a row's "Show its history" press, the history part,
    // which stands under the answer cards, is brought into view.
    if (this.revealHistory) {
      this.revealHistory = false;
      const at = columnChildren(shown.centre, ready).findIndex((c) => c.name === "history");
      if (at >= 0) this.bodyScroll.scroll_to_item(at);
    }
    // Issue #229: whether the centre holds more below, from its handle's
    // last layout; followCentreEnd compares the handle with this.
    this.centreMoreDrawn = moreBelow(this.bodyScroll);
    return v_flex()
      .flex_1()
      .min_h_0()
      .gap(SPACE.cards)
      .when(band !== null, (el) => el.child(band))
      .child(
        // items_stretch: gpui-base's h_flex centres its children across the
        // row, so each column would be its content's height and the centre's
        // flex_1 scroll area would lay out at zero (#58 host check); stretched,
        // every column takes the row's whole height.
        h_flex()
          .flex_1()
          .min_h_0()
          .items_stretch()
          .gap(SPACE.cards)
          .child(
            v_flex().id("sidebar").w(SIDEBAR_PX).flex_none().min_h_0().gap(SPACE.cards).overflow_y_scrollbar().children(built.sidebar),
          )
          .child(
            v_flex()
              .flex_1()
              .min_w(0)
              .min_h_0()
              .gap(SPACE.cards)
              .child(
                scrollWithBar(
                  "centre-scroll",
                  v_flex()
                    .id("centre-scroll")
                    .flex_1()
                    .min_h_0()
                    .gap(SPACE.cards)
                    .overflow_y_scroll()
                    .track_scroll(this.bodyScroll)
                    .children(built.centre),
                  "hover",
                ),
              )
              // Issue #229: the centre's bar hides at rest, so a marker under
              // it says that more lies below, while the end is not in view
              // (followCentreEnd keeps it in step with the scrolling).
              .when(this.centreMoreDrawn, (el) =>
                el.child(div().id(MORE_BELOW_ID).flex_none().min_w(0).text_color(t.muted).child(MORE_BELOW_WORDS)),
              )
              .when(built.foot.length > 0, (el) => el.child(card(v_flex(), t).flex_none().gap(SPACE.pieces).children(built.foot))),
          )
          .when(mode === "three", (el) =>
            el.child(
              v_flex()
                .id("watch")
                .w(WATCH_PX)
                .flex_none()
                .min_h_0()
                .gap(SPACE.cards)
                .overflow_y_scrollbar()
                .track_scroll(this.watchScroll)
                .children(built.watch),
            ),
          ),
      );
  }

  // A part the filter could not cut (its reading of the whole model has an
  // error or a mark, project-filter.js filterModel) is drawn as sent under
  // the model's words for the whole organization (Issue #69).
  wholeOrg(name, element) {
    const s = this.state;
    if (s.slug === null || !s.unfiltered.includes(name)) return element;
    return v_flex().gap(SPACE.rows).child(this.line(wholeOrgLabel(s.model), theme().muted)).child(element);
  }

  // The project dropdown (Issue #108, project-menu.js): one control showing
  // the current choice and, while open, the list of projectEntries' rows over
  // what is below it (in place where gpui-base has no Popup). An unreadable
  // project's line stays under the closed control; a projects part that
  // cannot be read is drawn as its lines, with no dropdown.
  renderProjectMenu() {
    const t = theme();
    const rows = projectEntries(this.state.projects, this.filter);
    if (!this.state.projects || this.state.projects.ok !== true) {
      return v_flex().gap(SPACE.pieces).children(this.projectRows(rows));
    }
    this.menuDrawn = true;
    const open = this.menuOpen;
    const chosen = chosenRow(rows);
    const line = this.projectLine(chosen.id);
    const label = h_flex()
      .w_full()
      .min_w(0)
      .gap(SPACE.pieces)
      .items_center()
      .child(div().flex_1().min_w(0).child(line !== null && line.ok ? this.lineLabel(line) : String(chosen.spans[0].text)))
      .child(div().flex_none().text_color(t.muted).child(open ? "▴" : "▾"));
    const trigger = div()
      .id("project-menu-trigger")
      .on_hover((over) => {
        this.menuHover = over;
      })
      .child(this.control(MENU_ID, label, false));
    const broken = open ? [] : rows.filter((r) => r.kind === "text" && r.spans[0]?.tone === "blocked");
    let list = null;
    if (open) {
      const entries = this.projectRows(rows);
      const body = menuBoxed(rows)
        ? v_flex().id("project-menu").gap(SPACE.pieces).h(320).overflow_y_scrollbar().track_scroll(this.menuScroll).children(entries)
        : v_flex().gap(SPACE.pieces).children(entries);
      list = card(v_flex(), t)
        .w(SIDEBAR_PX)
        .on_mouse_down_out((_e, cx) => {
          // A press on the control closes by the control's own press.
          if (this.menuHover) return;
          this.menuOpen = false;
          cx.notify();
        })
        .child(body);
    }
    const popup = gpuiBase.Popup;
    const drop =
      popup === undefined
        ? v_flex().gap(SPACE.rows).child(trigger).when(list !== null, (el) => el.child(list))
        : popup.new("project-menu-popup", trigger).anchor("top_left").when(list !== null, (el) => el.content(list));
    return v_flex()
      .gap(SPACE.rows)
      .child(drop)
      .children(broken.map((r) => this.line(r.spans[0].text, t.blocked)));
  }

  // The rows of the project list (Issue #69, project-filter.js
  // projectEntries): "All repositories" and one control per readable
  // project, the filtered one highlighted; an unreadable row and a
  // project's proposal line are text.
  projectRows(rows) {
    const t = theme();
    const spans = (list) =>
      h_flex()
        .min_w(0)
        .gap(SPACE.label)
        .flex_wrap()
        .children(list.map((p, i) => projectSpan(p, i, list, t)));
    const entry = (r) => {
      const line = r.kind === "control" ? this.projectLine(r.id) : null;
      if (line !== null && line.ok) {
        const kept = diagnostics(...r.spans.map((x) => x.text));
        const el = this.control(r.id, this.lineLabel(line), r.selected);
        return kept.length === 0 ? el : v_flex().gap(SPACE.lines).child(el).children(kept.map((x) => this.line(x, t.blocked)));
      }
      const today = r.kind === "control" ? this.control(r.id, spans(r.spans), r.selected) : spans(r.spans);
      return line === null ? today : v_flex().gap(SPACE.lines).child(today).child(this.line(line.mark, t.blocked));
    };
    // Issue #193: a project's phase under its entry.
    return rows.map((r) => {
      const el = entry(r);
      const n = projectAction(r.id ?? "")?.n;
      const phase = r.kind === "control" && Number.isInteger(n) ? readPhase(this.state.model, n) : null;
      if (phase === null || (phase.words === null && phase.mark === null)) return el;
      return v_flex()
        .gap(SPACE.lines)
        .child(el)
        .child(phase.words === null ? this.line(phase.mark, t.blocked) : this.line(phase.words, t.muted));
    });
  }

  // The sidebar's range entries (Issue #63, sidebar.js rangeEntries): one
  // control per range, worded by the model, the one the centre shows
  // highlighted; a list that cannot be read is one marked line.
  renderRangeEntries() {
    const t = theme();
    const s = this.state;
    const got = rangeEntries(s.cards.ranges, s.others, this.centre);
    // Unreadable: the marked line is a control back to the range band, so
    // the range part (and its error) stays reachable while a view is shown.
    if (!got.ok) return this.control("side-ranges", div().min_w(0).text_color(t.blocked).child(got.text), this.centre.kind === "range");
    return v_flex()
      .gap(SPACE.pieces)
      .children(
        got.entries.map((e) => {
          const g = s.model && Array.isArray(s.model.ranges) ? s.model.ranges.find((x) => x !== null && typeof x === "object" && x.id === e.id) : null;
          const line = g ? readLine(labelledRange(g, ENDED_OPEN_WORDS[modelLanguage(s.model)]), `ranges[id ${e.id}]`) : null;
          if (line !== null && line.ok) {
            const kept = diagnostics(e.text);
            const el = this.control(`side-range:${e.id}`, this.lineLabel(line), e.selected);
            return kept.length === 0 ? el : v_flex().gap(SPACE.lines).child(el).children(kept.map((x) => this.line(x, t.blocked)));
          }
          const today = this.marked(rangeLook(e.status), this.control(`side-range:${e.id}`, e.text, e.selected));
          return line === null ? today : v_flex().gap(SPACE.lines).child(today).child(this.line(line.mark, t.blocked));
        }),
      );
  }

  // The sidebar's views (Issue #63, sidebar.js viewEntries): each view a
  // control with its name and count, the selected one highlighted; the
  // heading and the marks are text; the issues entry's lines are buttons that
  // open their lists (Issue #107), or text when the model sends no list.
  renderViewEntries() {
    const t = theme();
    // Issue #65: needs you as an accent pill, failed with its mark.
    const text = (p) =>
      p.look === "needs_you"
        ? this.pill(div().child(String(p.text)))
        : this.marked(p.look ?? null, div().min_w(0).text_color(p.color).child(String(p.text)));
    const rows = viewEntries(this.state.views, this.centre, t);
    // Issue #69: under a filter the counts are still the whole
    // organization's; the model's words for it stand under the heading.
    if (this.state.slug !== null) {
      const at = rows.length > 0 && rows[0].kind === "heading" ? 1 : 0;
      rows.splice(at, 0, { kind: "text", left: { text: wholeOrgLabel(this.state.model), color: t.muted }, right: null });
    }
    return v_flex()
      .gap(SPACE.pieces)
      .children(
        rows.map((r) => {
          if (r.kind === "control") {
            // The count at the entry's right edge, as the views band draws it.
            const label = h_flex().w_full().justify_between().gap(SPACE.pieces).child(text(r.left)).when(r.right !== null, (el) => el.child(text(r.right)));
            return this.control(r.id, label, r.selected);
          }
          if (r.kind === "heading") return this.heading(r.left.text);
          if (r.kind === "list") return this.issueListRow(r);
          if (r.right === null) return text(r.left);
          return h_flex().justify_between().gap(SPACE.pieces).child(text(r.left)).child(text(r.right));
        }),
      );
  }

  // The two lists are the whole organization's (issue-lists.js), so their
  // entries are read from the unfiltered model.
  listSummary(id, k) {
    const from = id === "side-list:not_ready" ? "not_ready" : "unranked";
    const e = this.state.model?.ready?.[from]?.[k];
    return this.summaryFold(from, e?.ref, [[e, `ready.${from}[${k}]`]]);
  }

  // A line of the issues entry that opens a list (Issue #107,
  // issue-lists.js): its button, then, while it is open, every entry of the
  // list as text, each with the model's reason in grey under it, and under
  // that its blocker lines (Issue #264), each in grey or, unreadable, in red.
  issueListRow(r) {
    const t = theme();
    const open = this.issueLists.includes(r.list.id);
    const button = div().min_w(0).pl(INDENT.entry).child(h_flex().min_w(0).child(this.control(r.list.id, String(r.left.text), open)));
    if (!open) return button;
    return v_flex()
      .min_w(0)
      .gap(SPACE.rows)
      .child(button)
      .children(
        r.list.entries.map((e, k) =>
          v_flex()
            .min_w(0)
            .pl(INDENT.nested)
            .children(this.detailLines(this.line(e.text, e.unreadable ? t.blocked : t.foreground), this.listSummary(r.list.id, k)))
            .when(e.why !== null, (el) => el.child(this.line(e.why.text, e.why.unreadable ? t.blocked : t.muted)))
            .children(e.blockers.map((b) => this.line(b.text, b.unreadable ? t.blocked : t.muted))),
        ),
      );
  }

  // The Task history view (Issue #70, history.js historyView): the model's
  // Task history words as the heading, the guide line, one control per task
  // id of the shown model, then the chosen task's id and its events, plain
  // text, each piece in its colour.
  renderHistory() {
    const t = theme();
    const s = this.state;
    const v = historyView(this.history, historyTasks(s.model), t);
    const head = s.views && s.views.ok === true && s.views.tail.length > 0 ? s.views.tail[0] : null;
    const piece = (p) => div().min_w(0).text_color(p.color).child(String(p.text));
    return v_flex()
      .gap(SPACE.rows)
      .when(head !== null, (el) => el.child(div().font_semibold().text_color(viewToneColor(head.tone, t)).child(String(head.text))))
      .when(v.guide !== null, (el) => el.child(piece(v.guide)))
      .child(
        h_flex()
          .gap(SPACE.rows)
          .flex_wrap()
          .children(v.controls.map((c) => this.control(c.id, c.label, c.selected))),
      )
      .children(this.historyLines(v));
  }

  // A history's lines (history.js historyView): the chosen task's id in bold,
  // then each line, its pieces on the left and one on the right.
  historyLines(v) {
    const piece = (p) => div().min_w(0).text_color(p.color).child(String(p.text));
    const head = v.heading === null ? [] : [div().font_semibold().text_color(v.heading.color).child(String(v.heading.text))];
    return [
      ...head,
      ...v.lines.map((l) =>
        h_flex()
          .justify_between()
          .gap(SPACE.pieces)
          .child(h_flex().min_w(0).gap(SPACE.pieces).flex_wrap().children(l.left.map(piece)))
          .when(l.right !== null, (el) => el.child(div().flex_none().text_color(l.right.color).child(String(l.right.text)))),
      ),
    ];
  }

  // The top line (Issue #26, read in top.js): the model's words, one
  // segment each, in its tone's colour; a mark where a word is missing.
  renderTop(top) {
    const t = theme();
    if (!top.ok) return this.line(top.error, t.blocked);
    const tiles = this.state.phase === "ok" ? readTiles(this.state.model) : null;
    if (tiles !== null) return this.renderTiles(top, tiles);
    return h_flex()
      .gap(SPACE.pieces)
      .flex_wrap()
      .children(
        top.segments.map((seg) =>
          !seg.mark && topLook(seg.key, seg.tone) === "needs_you"
            ? this.pill(div().child(seg.text))
            : this.marked(
                seg.mark ? null : topLook(seg.key, seg.tone),
                div()
                  .text_color(t[toneColor(seg.tone)])
                  .when(seg.key === "organization" && !seg.mark, (el) => el.font_semibold())
                  .child(seg.text),
              ),
        ),
      );
  }

  // With no fault of the whole organization there is no band; an unreadable band is shown.
  bandShown(band) {
    return !(band.ok && band.hidden) || this.updateAlone(band);
  }

  // What is drawn of the update now (update.js updateDraw), or null.
  updateDrawn() {
    const s = this.state;
    if (s.phase !== "ok") return null;
    const otherBusy =
      this.actState.phase === "running" || rangeApproveBusy(this.rangeState) || rangeEndBusy(this.endState) || mergeApproveBusy(this.mergeState) || setupBusy(this.setupState) || this.restartState.phase === "running" || resumeBusy(this.resumeState) || settingsBusy(this.settingsState);
    return updateDraw(this.updateState, s.update.offer, otherBusy);
  }

  // Whether the update has a card of its own: no Restart to stand next to.
  updateAlone(band) {
    return this.state.phase === "ok" && !bandHasRestartRow(band) && (this.updateDrawn() !== null || this.state.update.mark !== null);
  }

  // The update's confirmation, or its text while the check is out (Issue #111).
  renderUpdateConfirm(d) {
    const t = theme();
    const said = [...d.lines.map((x) => this.line(x, t.foreground)), ...d.versions.map((x) => this.line(x, t.foreground))];
    if (d.kind === "checking") return confirmGroups(v_flex, [said, [this.line(d.text, t.muted)]]);
    const runs = updateTypedWords(this.updateState.snap, this.updateInput.value());
    return confirmGroups(v_flex, [
      said,
      [
        this.line(d.typeWords, t.foreground),
        this.field("field-update", this.updateInput, this.updateHasKeys),
        ...(runs !== null ? [this.monoWords(runs, t.foreground)] : []),
        ...(d.note !== null ? [this.line(d.note, t.blocked)] : []),
      ],
      this.confirmButtons(d.controls.map((c) => this.control(c.id, c.words, false))),
    ]);
  }

  // The update's own card (Issue #111): the two versions and the button, or
  // its confirmation; a mark when model.update cannot be read.
  renderUpdateCard() {
    const t = theme();
    const d = this.updateDrawn();
    const { offer, mark } = this.state.update;
    const kids =
      d === null
        ? [this.line(mark, t.blocked)]
        : d.kind === "button"
          ? [offer.now, offer.next].filter((x) => x !== null).map((x) => this.line(x, t.muted)).concat(this.footer([this.control(d.control.id, d.control.words, false)]))
          : [this.renderUpdateConfirm(d)];
    return card(v_flex(), t).gap(SPACE.lines).children(kids);
  }

  // The update's running line or outcome (Issue #111), where Restart's stands.
  renderUpdateLine() {
    const status = updateStatus(this.updateState);
    const color = status.tone === "blocked" ? theme().blocked : theme().muted;
    return v_flex().gap(SPACE.lines).children(status.lines.map((x) => this.line(x, color)));
  }

  // The band of the whole organization: heading, the shown rows, "and N
  // more". A row with a task id gets "Ask the secretary to look" (Issue #6),
  // which sends its fixed message on the person's press (Issue #17), drawn
  // with the model's words for the control, else its record name (#22).
  // Under a binary_replaced row, the way to restart makiba in the person's
  // login shell (Issue #48, restart.js): constant text, no control.
  renderBand(band, asks, lookWords) {
    const t = theme();
    if (band.ok && band.hidden) return this.renderUpdateCard();
    const el = this.renderFaults(band, asks, lookWords);
    return this.updateAlone(band) ? v_flex().gap(SPACE.cards).child(el).child(this.renderUpdateCard()) : el;
  }

  renderFaults(band, asks, lookWords) {
    const t = theme();
    if (!band.ok) return this.line(`Band unreadable: ${band.error}`, t.blocked);
    return card(v_flex(), t, t.blocked)
      .gap(SPACE.lines)
      .child(this.marked("failed", div().font_semibold().text_color(t.blocked).child(String(band.heading))))
      .children(
        band.rows.map((r, i) => {
          const row =
            typeof asks[i] === "string"
              ? v_flex().gap(SPACE.rows).child(this.marked(failureLook(r.unattended), this.line(r.text, t.blocked))).children(this.footer([this.control(`ask:${i}`, lookWords[i], false)]))
              : this.marked(failureLook(r.unattended), this.line(r.text, t.blocked));
          const hint = restartHint(r);
          if (hint === null) return row;
          // Issue #75: the Restart control on the first binary_replaced row only.
          if (band.rows.findIndex((x) => restartHint(x) !== null) !== i) return v_flex().gap(SPACE.lines).child(row).child(this.line(hint, t.muted));
          return v_flex().gap(SPACE.lines).child(row).child(this.renderRestartControls(hint));
        }),
      )
      .when(band.moreWords !== null, (el) => el.child(this.line(band.moreWords, t.blocked)));
  }

  // Under the binary_replaced row (Issue #75, restart.js restartControls):
  // the hint with Restart under it; after Restart, the confirmation in its
  // place (Cancel first, so a doubled Enter cancels); while it runs, a
  // quiet line and no control.
  renderRestartControls(hint) {
    const t = theme();
    const drawn = restartControls(this.restartState);
    // Issue #111: the update stands next to Restart; its confirmation takes
    // both buttons' place.
    const update = this.updateDrawn();
    if (update !== null && update.kind !== "button") return v_flex().gap(SPACE.rows).child(this.line(hint, t.muted)).child(this.renderUpdateConfirm(update));
    // Issue #112: no Restart while a registration is checked or run.
    // Issue #213: nor while a turn-down is checked or run.
    const held = setupBusy(this.setupState) || updateBusy(this.updateState) || resumeBusy(this.resumeState) || settingsBusy(this.settingsState) || rangeEndBusy(this.endState);
    const controls = (held ? [] : drawn.controls).map((c) => this.control(c.id, c.words, false));
    if (drawn.text === null) {
      const next = update === null || this.restartState.phase !== "idle" ? [] : [this.control(update.control.id, update.control.words, false)];
      const mark = this.state.update.mark === null ? [] : [this.line(this.state.update.mark, t.blocked)];
      return v_flex().gap(SPACE.rows).child(this.line(hint, t.muted)).children(mark).children(this.footer([...controls, ...next]));
    }
    const color = this.restartState.phase === "confirming" ? t.foreground : t.muted;
    return confirmGroups(v_flex, [[this.line(hint, t.muted), this.line(drawn.text, color)], this.confirmButtons(controls)]);
  }

  // Issue #125: under a failure line in the foot (and where it stands while
  // there is no foot: loading, a read error), "Dismiss" in a footer row.
  dismissable(line, shown, id) {
    if (shown.ok === true) return line;
    return v_flex().gap(SPACE.rows).child(line).children(this.footer([this.control(id, this.dismissWords, false)]));
  }

  // A failure line that arrives puts a control before those after it: the
  // keys' cursor stays on its control, not on its index.
  outcomeCursor(event) {
    if (event.type === "done" && event.ok !== true) this.cursorAim ??= keepCursor(this.lineControls, this.keyCursor);
    // After Dismiss the cursor goes to the project menu, which sends
    // nothing: a doubled Enter must not press what moved up.
    if (event.type === "dismiss") this.cursorAim = { id: MENU_ID, inList: false };
  }

  // The last restart's outcome (Issue #75): makiba's first line, quiet on
  // success, in the blocked colour on failure.
  renderRestartLine() {
    const shown = this.restartState.shown;
    return this.line(restartShownText(shown), shown.ok === true ? theme().muted : theme().blocked);
  }

  // The secretary's line: waiting for input and no secretary stand out,
  // ordinary is quiet. After an ask, Sent stands in for the state words.
  renderSecretaryLine(line) {
    if (this.todayOf !== "secretary") return this.drawn("secretary", () => this.renderSecretaryLine(line));
    const t = theme();
    if (!line.ok) return this.line(`Secretary's line unreadable: ${line.error}`, t.blocked);
    const words = this.state.phase === "ok" ? this.state.cards.words : null;
    // Issue #65: waiting for the person's input is needs you (accent), no secretary failed.
    const look = secretaryLook(line.state);
    const color = look === "needs_you" ? t.accent : line.attention ? t.blocked : t.muted;
    return this.marked(look, this.line(secretaryText(line, this.sent, words), color));
  }

  // What the last press sent, or that it was not sent (send.js), with the
  // model's words or their record names.
  // A failed send also shows, under it, the one line makiba or exec said.
  renderSendLine(words) {
    const shown = this.sendState.shown;
    const detail = sendDetailText(shown);
    return v_flex()
      .gap(SPACE.lines)
      .child(this.line(sendShownText(shown, words), shown.ok ? theme().muted : theme().blocked))
      .when(detail !== null, (el) => el.child(this.line(detail, theme().muted)));
  }

  // The send line in the centre's foot, which does not scroll (Issue #74,
  // boxes.js sendBoxed): long texts, or any with a line break, stand in a box
  // of fixed height that scrolls (a box capped by max_h alone never scrolls
  // on the host, Issue #66); short ones stand with no box.
  renderSendFoot(words) {
    const shown = this.sendState.shown;
    const line = this.renderSendLine(words);
    if (!sendBoxed([sendShownText(shown, words), sendDetailText(shown)])) return line;
    return v_flex().id("send-box").h(96).overflow_y_scrollbar().child(line);
  }

  // The pending merges' cards (Issue #97, merges.js readMerges), drawn after
  // the answer cards: the model's row (or the pull request as the heading),
  // OWNER/NAME#N · method (what the row does not say), the gate's reason,
  // each warning in the blocked colour, each mark, and the model's
  // "Approve exactly this": a control where the entry offers the approval
  // (Issue #103, merge-approve.js), else a label that presses nothing. Under
  // the card's lines, the approval's marks, its confirmation or the line
  // while it runs, and the last outcome when it was this entry's; once at
  // the head of the cards when that entry is not drawn. An unreadable list
  // is one line.
  mergeCards() {
    const t = theme();
    const s = this.state;
    const m = s.phase === "ok" ? s.merges : null;
    if (!m) return [];
    if (!m.ok) return [this.line(m.error, t.blocked)];
    const otherBusy = this.actState.phase === "running" || rangeApproveBusy(this.rangeState) || rangeEndBusy(this.endState) || setupBusy(this.setupState) || updateBusy(this.updateState) || resumeBusy(this.resumeState) || this.restartState.phase === "running";
    const shown = this.mergeState.shown;
    const top = mergeShownPlace(shown, m.cards.map((c) => c.id)) === "top" ? [this.renderMergeShownLine()] : [];
    const cards = m.cards.map((c, i) => {
      const act = mergeCardAct(s.mergeApprovals, s.mergeShown, i, c.id);
      const d = c.id === null ? null : mergeApproveDraw(this.mergeState, c.id, act.offer, otherBusy);
      const quiet = c.approve === null || d !== null ? null : div().flex_none().text_xs().text_color(t.muted).child(c.approve);
      const fold = this.mergeSummary(i);
      const label = d !== null && d.kind === "button" ? this.control(d.control.id, d.control.words, false) : quiet;
      const lines = [
        ...(c.rowMark !== null ? [this.line(c.rowMark, t.blocked)] : []),
        ...this.issueLines(c.issue, [c.row?.title, c.plain?.title]),
        ...this.mergeSaid(c, d),
        ...c.marks.map((x) => this.line(x, t.blocked)),
        ...act.marks.map((x) => this.line(x, t.blocked)),
      ];
      const after = [...this.mergeActLines(c, d), ...(shown !== null && shown.id === c.id ? [this.renderMergeShownLine()] : [])];
      if (c.row !== null) return card(v_flex(), t).child(this.cardRow(c.row, { fold, foot: [label], extra: lines, after }));
      return card(v_flex(), t)
        .gap(SPACE.rows)
        .when(c.heading !== null, (el) => el.child(this.marked("needs_you", div().font_semibold().child(c.heading))))
        .children(this.detailLines(null, fold))
        .children(lines)
        .children(this.footer([label]))
        .children(after);
    });
    return [...top, ...cards];
  }

  // What a merge card says under its first lines. With the model's card words
  // (Issue #123, c.plain): OWNER/NAME#N · method, the gate line, and the two
  // folds; nothing while its confirmation is open, which says the same.
  // Without them: the gate's reason and each warning.
  mergeSaid(c, d) {
    const t = theme();
    const line = c.line !== null ? [this.line(c.line, t.foreground)] : [];
    if (c.plain === undefined) return [...line, ...(c.reason !== null ? [this.line(c.reason, t.muted)] : []), ...c.warnings.map((w) => this.line(w, t.blocked))];
    if (d !== null && d.kind === "confirm") return [];
    const warnings = this.mergeFold(c, "warnings");
    const reason = this.mergeFold(c, "reason");
    const heads = [...warnings.head, ...reason.head];
    return [
      ...line,
      this.line(c.plain.gate, t.foreground),
      ...(heads.length > 0 ? [h_flex().gap(SPACE.rows).items_center().flex_wrap().children(heads)] : []),
      ...warnings.lines,
      ...reason.lines,
    ];
  }

  // One fold of a merge card (Issue #123): the warnings, after the mark of
  // what needs a look, or the gate's full text. With the warnings in the
  // person's language (Issue #177), the first holds those, and the second
  // also the English ones, unless they read the same. `head`: its control, and
  // nothing when there is nothing to open; `lines`: what it opens, while it
  // is open. A press changes only what the screen shows (rangeFolds).
  mergeFold(c, name) {
    const t = theme();
    const english = c.warningLines !== undefined && c.warningLines.some((x, i) => x !== c.warnings[i]) ? c.warnings : [];
    const texts = name === "warnings" ? (c.warningLines ?? c.warnings) : [...(c.reason !== null ? [c.reason] : []), ...english];
    if (texts.length === 0) return { head: [], lines: [] };
    const id = mergeFolds(c.id)[name];
    const open = this.rangeFolds.includes(id);
    const control = this.control(id, c.plain[name], open);
    return {
      head: name === "warnings" ? [this.mark("unattended"), control] : [control],
      lines: open ? texts.map((x) => this.line(x, name === "warnings" ? t.blocked : t.muted)) : [],
    };
  }

  // What stands in a merge card for the act (Issue #103, merge-approve.js
  // mergeApproveDraw): the line while the check or the run is out, or the
  // confirmation (its first line, the pull request, the full head, the
  // method, the gate's verdict and reason, every warning, the approval text
  // in a box that scrolls when long, the type words, the id field, the line
  // it runs while the field holds exactly the id (Issue #136), a refused
  // check's line, Cancel and Send approval).
  mergeActLines(c, d) {
    const t = theme();
    const id = c.id;
    if (d === null || d.kind === "button") return [];
    if (d.kind === "line") return [this.line(d.text, t.muted)];
    const field = (f) =>
      h_flex()
        .gap(SPACE.pieces)
        .items_start()
        .child(div().flex_none().w(120).text_color(t.muted).child(f.label))
        .child(v_flex().min_w(0).gap(SPACE.lines).children(f.values.map((v) => (typeof v === "string" ? div().min_w(0).font_family(MONO).text_color(t.foreground).child(v) : v))));
    const approval =
      d.approval === null
        ? []
        : [questionBoxed(d.approval) ? div().id(`merge-approval-${id}`).h(96).overflow_y_scrollbar().child(this.line(d.approval, t.foreground)) : this.line(d.approval, t.foreground)];
    // Issue #123: with the model's card words, the reason and the warnings
    // are the card's folds here, each once; else in full, as before.
    const plain = d.card !== undefined && c.plain !== undefined;
    const warnings = plain ? this.mergeFold(c, "warnings") : null;
    const said = plain
      ? [
          field(warnings.head.length > 0 ? { label: d.warnings.label, values: [h_flex().gap(SPACE.rows).items_center().children(warnings.head)] } : d.warnings),
          ...warnings.lines,
          ...((reason) => [...(reason.head.length > 0 ? [h_flex().children(reason.head)] : []), ...reason.lines])(this.mergeFold(c, "reason")),
        ]
      : [this.line(d.reason, t.muted), field(d.warnings)];
    const runs = mergeTypedWords(id, this.mergeInput.value());
    return [
      confirmUnderRule(v_flex, t.border, SPACE.rows, [
        [...(d.title !== null ? [this.line(d.title, t.foreground)] : []), ...d.fields.map(field), ...said],
        approval,
        // Issue #168: what approving and refusing do, each beside its label.
        (d.follows ?? []).map((f) => field({ label: f.label, values: [this.line(f.text, t.muted)] })),
        [
          this.line(d.typeWords, t.foreground),
          this.field("field-merge", this.mergeInput, this.mergeHasKeys),
          ...(runs !== null ? [this.monoWords(runs, t.foreground)] : []),
          ...(d.note !== null ? [this.line(d.note.text, d.note.tone === "blocked" ? t.blocked : t.muted)] : []),
        ],
        this.confirmButtons(d.controls.map((c) => this.control(c.id, c.words, false))),
      ]),
    ];
  }

  // The last merge approval's outcome (Issue #103): quiet on success, in the
  // blocked colour on failure.
  renderMergeShownLine() {
    const shown = this.mergeState.shown;
    return this.line(mergeShownText(shown), shown.ok === true ? theme().muted : theme().blocked);
  }

  // The answer cards: heading, question (a long one scrolls in its box), the
  // Discussing mark and "Discuss it first". An unreadable part is shown.
  renderAnswers(answers, words) {
    if (this.todayOf !== "answers") return this.drawn("answers", () => this.renderAnswers(answers, words));
    const t = theme();
    // Issue #95: the last answer's outcome, once on top when its card is not drawn.
    const top = this.actTopLines(answers.ok ? answers.cards : []);
    if (!answers.ok) {
      const unreadable = this.line(`Answers unreadable: ${answers.error}`, t.blocked);
      return top.length === 0 ? unreadable : v_flex().gap(SPACE.cards).children(top).child(unreadable);
    }
    return v_flex()
      .gap(SPACE.cards)
      .children(top)
      .children(
        answers.cards.map((c) =>
          card(v_flex(), t)
            .gap(SPACE.rows)
            .child(this.marked("needs_you", div().font_semibold().child(c.heading)))
            .children(this.issueLines(c.issue, []))
            .children(this.detailLines(null, this.answerSummary(c.id)))
            // Issue #74: a long question stands in a box of fixed height
            // that scrolls (boxes.js questionBoxed); a short one, plain.
            .when(questionBoxed(c.question), (el) =>
              el.child(div().id(`question-${c.id}`).h(96).overflow_y_scrollbar().child(this.line(c.question, t.foreground))),
            )
            .when(!questionBoxed(c.question), (el) => el.child(this.line(c.question, t.foreground)))
            .children(this.answerPartLines(c.id))
            .when(this.discussing.includes(c.id), (el) => el.child(this.line(words.discussing, t.muted)))
            .children(this.footer(this.actFooter(c.id, this.control(`discuss:${c.id}`, words.discuss, false))))
            .children(this.talkLines("discuss", c.id))
            .children(this.actLines(c.id, c.question))
            .children(this.resumeLines(c.id)),
        ),
      );
  }

  // What the card offers for the answer now (acts.js actControls).
  actDrawn(id) {
    const s = this.state;
    // Issue #96: no Answer button while a range check or approval is out.
    // Issue #103: nor while a merge check or approval is out.
    // Issue #180: nor while Restart runs.
    const offered = s.phase === "ok" && !rangeApproveBusy(this.rangeState) && !rangeEndBusy(this.endState) &&!mergeApproveBusy(this.mergeState) && !setupBusy(this.setupState) && !updateBusy(this.updateState) && !resumeBusy(this.resumeState) && this.restartState.phase !== "running" ? answerOffer(s.acts, id) : null;
    return actControls(this.actState, id, offered, answerRecommended(s.acts, id), s.confirm?.words, s.explain?.words);
  }

  // Issue #243: on a card whose entry waits for the explanation the person
  // asked for, the waiting line and what they asked; or the mark of an
  // `explain` that cannot be read.
  explainLines(id) {
    const t = theme();
    const s = this.state;
    if (s.phase !== "ok") return [];
    const x = readExplainWaiting(s.shownModel, id);
    if (x.mark !== null) return [this.line(x.mark, t.blocked)];
    if (!x.waiting) return [];
    const read = s.explain;
    const keys = x.note === null ? ["waiting"] : ["waiting", "asked"];
    return [
      this.line(read.words.waiting, t.foreground),
      ...(x.note === null ? [] : [this.line(fillWord(read.words.asked, { text: x.note }), t.muted)]),
      ...this.markLines(wordMarks(read, keys)),
    ];
  }

  // The marks of the explain words a drawn act shows (Issue #243).
  explainMarks(keys) {
    return this.markLines(wordMarks(this.state.explain, keys));
  }

  // An answer card's footer row (Issue #126): "Discuss it first", then
  // Answer yes and Answer no for the answers the model offers, unless the confirmation or the run stands in
  // their place (actLines, under it).
  actFooter(id, discuss) {
    const drawn = this.actDrawn(id);
    const resume = this.resumeDrawn(id);
    return [
      discuss,
      ...(drawn.text === null ? drawn.controls.map((c) => this.control(c.id, c.words, false)) : []),
      ...(resume !== null && resume.kind === "button" ? [this.control(resume.control.id, resume.control.words, false)] : []),
    ];
  }

  // What the card offers for the resume now (Issue #183, resume.js resumeDraw).
  resumeDrawn(id) {
    const s = this.state;
    const offer = s.phase === "ok" ? resumeOffer(s.resumes, id) : null;
    const otherBusy =
      this.actState.phase === "running" || rangeApproveBusy(this.rangeState) || rangeEndBusy(this.endState) || mergeApproveBusy(this.mergeState) || setupBusy(this.setupState) || updateBusy(this.updateState) || this.restartState.phase === "running";
    return resumeDraw(this.resumeState, id, offer, otherBusy);
  }

  // Under an answer card's footer row, for the resume: the mark of a `resume`
  // that cannot be read, the confirmation (what the model says a resume
  // replaces, the type words, the field, the line it runs while the field
  // holds exactly the number, a refused check's line, Cancel and the send)
  // or the line while the check or the run is out; then the last outcome
  // when it was this entry's.
  resumeLines(id) {
    const t = theme();
    const s = this.state;
    const out = [];
    const mark = s.phase === "ok" ? resumeMark(s.resumes, id) : null;
    if (mark !== null) out.push(this.line(mark, t.blocked));
    const d = this.resumeDrawn(id);
    if (d !== null && d.kind === "line") out.push(this.line(d.text, t.muted));
    if (d !== null && d.kind === "confirm") {
      const runs = resumeTypedWords(this.resumeState.snap, this.resumeInput.value());
      out.push(
        confirmUnderRule(v_flex, t.border, SPACE.rows, [
          d.lines.map((x) => this.line(x, t.foreground)),
          [
            this.line(d.typeWords, t.foreground),
            this.field("field-resume", this.resumeInput, this.resumeHasKeys),
            ...(runs !== null ? [this.monoWords(runs, t.foreground)] : []),
            ...(d.note !== null ? [this.line(d.note, t.blocked)] : []),
          ],
          this.confirmButtons(d.controls.map((c) => this.control(c.id, c.words, false))),
        ]),
      );
    }
    if (this.resumeState.shown !== null && this.resumeState.shown.entry === id) out.push(this.renderResumeShownLine());
    return out;
  }

  // The last resume's outcome (Issue #183): quiet on success, in the blocked
  // colour on failure.
  renderResumeShownLine() {
    const shown = this.resumeState.shown;
    return this.line(resumeShownText(shown), shown.ok === true ? theme().muted : theme().blocked);
  }

  // Under an answer card's footer row: the confirmation (its line, the
  // recommended answer, the question, the note, Cancel first, then Send) or the line while the run is out;
  // then the last answer's outcome when it was this entry's. A word the model
  // does not give readably is marked under what draws it (Issue #184).
  // Issue #243: first, the line of an explanation the entry waits for; both
  // card renderers draw this, so it stands on the card in every layout.
  actLines(id, question) {
    return [...this.explainLines(id), ...this.actOwnLines(id, question)];
  }

  actOwnLines(id, question) {
    const t = theme();
    const drawn = this.actDrawn(id);
    const outcome = this.actState.shown !== null && this.actState.shown.id === id ? [this.renderActLine()] : [];
    const explaining = this.actState.answer === "explain";
    if (drawn.text === null) {
      // The buttons' marks; the outcome under them marks an unreadable object once.
      const answers = drawn.controls.map((c) => actAction(c.id).answer);
      const keys = answers.filter((a) => a !== "explain").map((a) => `card_${a}`);
      const explainMarks = answers.includes("explain") ? this.explainMarks(["control"]) : [];
      if (keys.length === 0 && explainMarks.length === 0) return outcome;
      if (outcome.length > 0 && this.state.confirm.whole !== null) return [...explainMarks, ...outcome];
      return [...(keys.length === 0 ? [] : this.markLines(wordMarks(this.state.confirm, keys))), ...explainMarks, ...outcome];
    }
    if (this.actState.phase !== "confirming") {
      const marks = explaining ? this.explainMarks(["running"]) : this.markLines(wordMarks(this.state.confirm, ["running"]));
      return [this.line(drawn.text, t.muted), ...marks, ...outcome];
    }
    const q =
      typeof question === "string"
        ? [questionBoxed(question) ? div().id(`act-question-${id}`).h(96).overflow_y_scrollbar().child(this.line(question, t.muted)) : this.line(question, t.muted)]
        : [];
    // Issue #99: which answer the secretary recommends.
    const rec = drawn.recommended ? [this.line(drawn.recommended, t.foreground)] : [];
    // Option B (pending entry 1255): what the answer being sent leads to.
    const follows = this.partLines(id, sentKeys(this.answerParts(id).parts, [outcomeKey(this.actState.answer)]), "act-part", t.muted);
    const controls = drawn.controls.map((c) => this.control(c.id, c.words, false));
    // Both cards that draw this leave 4 px between their lines.
    const marks = [...this.markLines(this.state.confirm.marks), ...(explaining ? this.explainMarks(["confirm", "send"]) : [])];
    return [confirmUnderRule(v_flex, t.border, SPACE.rows, [[this.line(drawn.text, t.foreground), ...marks, ...rec, ...q, ...follows], this.noteLines(), this.confirmButtons(controls)]), ...outcome];
  }

  // The parts of the entry drawn on its card (answer-parts.js).
  answerParts(id) {
    return readAnswerParts(this.state.shownModel, id);
  }

  // One line for each part of `keys`, labelled in the model's words; a long
  // one stands in a box of fixed height that scrolls, as the question does
  // (boxes.js questionBoxed). Then the marks of the words drawn.
  partLines(id, keys, box, color) {
    const read = readCardWords(this.state.shownModel);
    const { parts } = this.answerParts(id);
    const lines = keys.map((key) => {
      const text = partLine(read.words[key], parts[key]);
      return questionBoxed(text) ? div().id(`${box}-${key}-${id}`).h(96).overflow_y_scrollbar().child(this.line(text, color)) : this.line(text, color);
    });
    return keys.length === 0 ? [] : [...lines, ...this.markLines(cardWordMarks(read, keys))];
  }

  // Under an answer card's question (option B, pending entry 1255): the
  // recommendation, what yes and what no lead to, then the "Background and
  // why" fold, whose press only opens or closes it, and what it holds while
  // it is open; a part that cannot be read is a mark.
  // A step in the person's own shell (Issue #246) first draws its command as
  // one monospace line with Copy beside it, and the entry it comes after; its
  // why stands on the face, not behind the fold.
  answerPartLines(id) {
    const t = theme();
    const { parts, marks } = this.answerParts(id);
    const shell = readShell(this.state.shownModel, id);
    // Nobody answers a shell step yes or no: no if_yes / if_no rows.
    const face = shell === null ? FACE : [...FACE.filter((key) => key !== "if_yes" && key !== "if_no"), "why"];
    const out = [...this.shellLines(id, shell), ...this.partLines(id, sentKeys(parts, face), "part", t.foreground), ...marks.map((x) => this.line(x, t.blocked))];
    const folded = sentKeys(parts, FOLDED.filter((key) => !face.includes(key)));
    const foldId = answerFoldId(id);
    if (folded.length === 0 || foldId === null) return out;
    const read = readCardWords(this.state.shownModel);
    const open = this.answerFolds.includes(foldId);
    out.push(h_flex().child(this.control(foldId, `${read.words.more} ▾`, open)), ...this.markLines(cardWordMarks(read, ["more"])));
    if (open) out.push(...this.partLines(id, folded, "part", t.muted));
    return out;
  }

  // A shell step's command line with its Copy button, then "after entry N";
  // the words are the model's (answers.card_words), else the screen's English.
  shellLines(id, shell) {
    if (shell === null) return [];
    const t = theme();
    const read = readCardWords(this.state.shownModel);
    const out = [];
    const copy = copyId(id);
    const keys = [];
    if (shell.command !== null && copy !== null) {
      keys.push("copy");
      out.push(
        h_flex()
          .w_full()
          .items_center()
          .gap(SPACE.rows)
          .child(h_flex().flex_1().min_w(0).flex_wrap().font_family(MONO).text_size(13).text_color(t.foreground).children(commandElements(shell.command).map((x) => div().flex_none().child(x))))
          .child(div().flex_none().child(this.control(copy, read.words.copy, false))),
      );
    }
    // The earlier step by what it does; one no longer listed is done: no line.
    const earlier = shell.after === null ? null : readAfterStep(this.state.shownModel, shell.after);
    if (earlier !== null) {
      keys.push("after_entry");
      out.push(this.line(afterLine(read.words.after_entry, earlier), t.foreground));
    }
    return keys.length === 0 ? out : [...out, ...this.markLines(cardWordMarks(read, keys))];
  }

  // The optional note in an answer's confirmation (Issue #100): its label,
  // the one-line field and, with a text in it, the whole note Send sends or
  // why it cannot be sent.
  noteLines() {
    const t = theme();
    const { words } = this.state.confirm;
    const l = noteLine(readNote(this.noteText), words);
    return [
      this.line(words.note, t.foreground),
      this.field("field-note", this.noteInput, this.noteHasKeys),
      ...(l === null ? [] : [this.line(l.text, l.refused ? t.blocked : t.muted)]),
    ];
  }

  // The last answer's outcome on top of the answers part, once, when the
  // card of the entry answered is not among the cards drawn (acts.js
  // actShownPlace "top"): a real answer removes the entry at the one read
  // after, or the project filter hides its card.
  actTopLines(cards) {
    const ids = cards.map((c) => c.id);
    return [
      ...(actShownPlace(this.actState.shown, ids) === "top" ? [this.renderActLine()] : []),
      ...(resumeShownPlace(this.resumeState.shown, ids) === "top" ? [this.renderResumeShownLine()] : []),
    ];
  }

  // The cards of the ranges that wait for the person's approval (Issue #131,
  // range-waiting.js), after the merge cards: the model's words in the
  // filled tag, the range's title, its id, project and how many Issues it
  // would start, and the approve act of #96 in the footer row (#126), which
  // the range's own row does not draw meanwhile (rangeWaits).
  waitingCards() {
    const s = this.state;
    if (s.phase !== "ok") return [];
    const t = theme();
    // Issue #218: the statement above the buttons.
    return s.waiting.map((w) =>
      card(v_flex(), t).child(
        // Issue #213: "Turn it down" stands left of Approve.
        this.cardRow({ title: w.title, detail: w.detail, state: "needs_you", stateWords: w.ask, age: null, bar: null }, { extra: w.statement.map((l) => this.issueLine(l)), foot: [this.rangeEndButton(w.id), this.rangeApproveButton(w.id)], after: [...this.rangeEndLines(w.id), ...this.rangeActLines(w.id)] }),
      ),
    );
  }

  // One line of a statement (#218) or a report (#221): an Issue's number is
  // a control that opens the Issue when its repository is known, the rest
  // of the line after it.
  issueLine(l) {
    const t = theme();
    const tone = l.tone === "blocked" ? t.blocked : l.tone === "muted" ? t.muted : t.foreground;
    return l.open === null
      ? this.line(l.text, tone)
      : h_flex().min_w(0).items_center().child(this.control(l.open.id, l.open.label, false)).child(div().flex_1().min_w(0).text_color(tone).child(l.open.rest));
  }

  // The selected range's report at its pause or end (Issue #221,
  // range-report.js), after the card's Issues and before its footer: one
  // block, its lines SPACE.lines apart; nothing when the report is null or absent.
  rangeReportLines(id) {
    const m = this.state.phase === "ok" ? this.state.shownModel : null;
    const g = m && Array.isArray(m.ranges) ? m.ranges.find((x) => x !== null && typeof x === "object" && x.id === id) : null;
    const lines = g ? readReport(g, modelLanguage(m), repoOf(m, g)) : [];
    if (lines.length === 0) return [];
    const pad = { none: 0, entry: INDENT.entry, nested: INDENT.nested };
    return [v_flex().gap(SPACE.lines).children(lines.map((l) => div().pl(pad[l.pad]).child(this.issueLine(l))))];
  }

  // What a waiting range's card draws for the turn-down (range-end.js).
  endDrawn(id) {
    const s = this.state;
    if (s.phase !== "ok") return null;
    const otherBusy = this.actState.phase === "running" || rangeApproveBusy(this.rangeState) || mergeApproveBusy(this.mergeState) || setupBusy(this.setupState) || updateBusy(this.updateState) || resumeBusy(this.resumeState) || this.restartState.phase === "running";
    return rangeEndDraw(this.endState, id, modelLanguage(s.model), otherBusy);
  }

  rangeEndButton(id) {
    const d = this.endDrawn(id);
    return d !== null && d.kind === "button" ? this.control(d.control.id, d.control.words, false) : null;
  }

  // The confirmation, or the line while the check or the run is out, then the
  // last outcome when it belongs to this range.
  rangeEndLines(id) {
    const t = theme();
    const out = [];
    const d = this.endDrawn(id);
    if (d !== null && d.kind === "line") out.push(this.line(d.text, t.muted));
    if (d !== null && d.kind === "confirm") {
      out.push(
        confirmUnderRule(v_flex, t.border, SPACE.rows, [
          [this.line(d.title, t.foreground), this.line(d.says, t.muted)],
          [this.monoWords(d.runs, t.foreground)],
          this.confirmButtons(d.controls.map((c) => this.control(c.id, c.words, false))),
        ]),
      );
    }
    if (this.endState.shown !== null && this.endState.shown.id === id) out.push(this.renderEndShownLine());
    return out;
  }

  // The last turn-down's outcome: quiet on success, else in the blocked colour.
  renderEndShownLine() {
    const shown = this.endState.shown;
    return this.line(rangeEndShownText(shown), shown.kind === "ok" ? theme().muted : theme().blocked);
  }

  // The cards of the registration proposals (Issue #112, setup.js), after the
  // waiting ranges: every field with its reason and every note, none folded
  // or boxed, then Approve; in the confirmation, the snapshot's fields.
  setupCards() {
    const s = this.state;
    if (s.phase !== "ok") return [];
    const t = theme();
    if (!s.setups.ok) return [this.line(s.setups.error, t.blocked)];
    const { lang, cards } = s.setups;
    const shown = this.setupState.shown;
    const otherBusy = this.actState.phase === "running" || rangeApproveBusy(this.rangeState) || rangeEndBusy(this.endState) || mergeApproveBusy(this.mergeState) || this.restartState.phase === "running" || updateBusy(this.updateState) || resumeBusy(this.resumeState);
    const top = setupShownPlace(shown, cards.map((c) => c.repo)) === "top" ? [this.renderSetupShownLine()] : [];
    const field = (f, labelled) =>
      h_flex()
        .gap(SPACE.pieces)
        .items_start()
        .child(div().flex_none().w(120).text_color(t.muted).child(labelled))
        .child(
          v_flex()
            .flex_1()
            .min_w(0)
            .gap(SPACE.rows)
            .children(f.values.map((v) => v_flex().min_w(0).gap(SPACE.lines).child(this.line(v.text, t.foreground)).children(v.reason === null ? [] : [this.line(v.reason, t.muted)]))),
        );
    const drawnCards = cards.map((c) => {
      const d = c.repo === null ? null : setupDraw(this.setupState, c.repo, c.offer, otherBusy);
      const entry = d !== null && d.snap !== undefined ? d.snap : c;
      const act =
        d === null || d.kind === "button"
          ? []
          : d.kind === "line"
            ? [this.line(d.text, t.muted)]
            : [confirmUnderRule(v_flex, t.border, SPACE.rows, [[this.line(d.text, t.foreground)], this.confirmButtons(d.controls.map((x) => this.control(x.id, x.words, false)))])];
      const { title, tag } = SETUP_WORDS[lang];
      return card(v_flex(), t).child(
        this.cardRow(
          { title, detail: null, state: "needs_you", stateWords: tag, age: null, bar: null },
          {
            extra: [...setupFields(entry, lang).map((f) => field(f, f.label)), ...c.marks.map((x) => this.line(x, t.blocked))],
            foot: d !== null && d.kind === "button" ? [this.control(d.control.id, d.control.words, false)] : [],
            after: [...act, ...(shown !== null && shown.repo === c.repo ? [this.renderSetupShownLine()] : [])],
          },
        ),
      );
    });
    return [...top, ...drawnCards];
  }

  // The last registration's outcome (Issue #112): quiet on success, in the
  // blocked colour on failure.
  renderSetupShownLine() {
    const shown = this.setupState.shown;
    return this.line(setupShownText(shown), shown.ok === true ? theme().muted : theme().blocked);
  }

  // The cards of the pull requests the person merges by hand on GitHub
  // (Issue #129, hand-merges.js), after the answer cards: the tag and the
  // age, what to merge, why, what follows, the marks, and Open on GitHub in
  // the footer row (#126).
  handMergeCards() {
    const s = this.state;
    if (s.phase !== "ok") return [];
    const t = theme();
    if (!s.handMerges.ok) return [this.line(s.handMerges.error, t.blocked)];
    return s.handMerges.cards.map((c, i) =>
      card(v_flex(), t).child(
        this.cardRow(
          { title: c.title, detail: null, state: c.state, stateWords: c.tag, age: c.age, bar: null },
          {
            fold: this.handSummary(i),
            foot: [c.open === null ? null : this.control(c.open, PR_OPEN_WORDS.open, false)],
            extra: [
              ...(c.reason === null ? [] : [this.line(c.reason, t.foreground)]),
              this.line(c.next, t.muted),
              ...(c.ifNo === null ? [] : [this.line(c.ifNo, t.muted)]),
              ...c.marks.map((x) => this.line(x, t.blocked)),
            ],
          },
        ),
      ),
    );
  }

  // Whether a range's approve act stands in its card (Issue #131).
  rangeWaits(id) {
    return this.state.phase === "ok" && this.state.waiting.some((w) => w.id === id);
  }

  // What a range offers for the approval now (Issue #96, range-approve.js).
  rangeDrawn(id) {
    const s = this.state;
    const offer = s.phase === "ok" ? rangeOffer(s.rangeApprovals, id) : null;
    return rangeApproveDraw(this.rangeState, id, offer, this.actState.phase === "running" || rangeEndBusy(this.endState) || mergeApproveBusy(this.mergeState) || setupBusy(this.setupState) || updateBusy(this.updateState) || resumeBusy(this.resumeState) || this.restartState.phase === "running");
  }

  // A range's Approve button, or null: only on a range the model offers it
  // for, while no act is out and no confirmation of that range is open.
  rangeApproveButton(id) {
    const d = this.rangeDrawn(id);
    return d !== null && d.kind === "button" ? this.control(d.control.id, d.control.words, false) : null;
  }

  // A range's footer row (Issue #126): "Ask to change it" (c, built by the
  // caller, or null), then Approve, unless the range's card has it (#131);
  // the confirmation stands under it (rangeRowLines).
  rangeFooter(id, c) {
    return this.footer([c, this.rangeWaits(id) ? null : this.rangeApproveButton(id)]);
  }

  // What stands in a range's card for the act (Issue #96), or under its row
  // when it has no card (rangeRowLines): the mark of an
  // approve control that cannot be read, the confirmation (its lines, the
  // Issues that would start, in a box that scrolls past four, the type
  // words, the id field, the line it runs while the field holds exactly the
  // id (Issue #140), a refused check's line, Cancel and Send approval),
  // or the line while the check or the run is out; then the last outcome
  // when it belongs to this range. `above`: the gap its parent leaves.
  rangeActLines(id, above = SPACE.rows) {
    const t = theme();
    const s = this.state;
    const out = [];
    const mark = s.phase === "ok" ? rangeMark(s.rangeApprovals, id) : null;
    if (mark !== null) out.push(this.line(mark, t.blocked));
    const d = this.rangeDrawn(id);
    const tone = (x) => (x === "blocked" ? t.blocked : x === "muted" ? t.muted : t.foreground);
    if (d !== null && d.kind === "line") out.push(this.line(d.text, t.muted));
    if (d !== null && d.kind === "confirm") {
      const runs = rangeTypedWords(this.rangeState.snap, this.rangeInput.value());
      const starts = d.wouldStart.flatMap((w, k) => {
        const fold = this.summaryFold("would_start", `${id}:${d.sources[k].ref}`, [[d.sources[k], `proposal.would_start[${k}]`]]);
        return this.detailLines(this.line(w, t.muted), fold).map((x) => div().pl(INDENT.entry).child(x));
      });
      out.push(
        confirmUnderRule(v_flex, t.border, above, [
          [
            ...d.lines.map((l) => this.line(l.text, tone(l.tone))),
            ...(d.boxed ? [v_flex().id(`range-approve-list-${id}`).gap(SPACE.lines).h(96).overflow_y_scrollbar().children(starts)] : starts),
            ...d.after.map((l) => this.line(l.text, tone(l.tone))),
          ],
          [
            this.line(d.typeWords, t.foreground),
            this.field("field-range", this.rangeInput, this.rangeHasKeys),
            ...(runs !== null ? [this.monoWords(runs, t.foreground)] : []),
            ...(d.note !== null ? [this.line(d.note.text, tone(d.note.tone))] : []),
          ],
          this.confirmButtons(d.controls.map((c) => this.control(c.id, c.words, false))),
        ]),
      );
    }
    if (rangeShownPlace(this.rangeState.shown, [id]) === "row") out.push(this.renderRangeShownLine());
    return out;
  }

  // rangeActLines under a range's row: none while its card draws them (#131).
  rangeRowLines(id, above) {
    return this.rangeWaits(id) ? [] : this.rangeActLines(id, above);
  }

  // The last range approval's outcome on top of the ranges part, once, when
  // the range approved is not among the rows drawn (#96); and the last
  // turn-down's (#213), when its range no longer has a card.
  rangeTopLines(drawnIds) {
    const approved = rangeShownPlace(this.rangeState.shown, [...drawnIds, ...this.state.waiting.map((w) => w.id)]) === "top" ? [this.renderRangeShownLine()] : [];
    const ended = this.endState.shown !== null && !this.rangeWaits(this.endState.shown.id) ? [this.renderEndShownLine()] : [];
    return [...approved, ...ended];
  }

  // The last range approval's outcome (Issue #96): quiet on success, in the
  // blocked colour on failure.
  renderRangeShownLine() {
    const shown = this.rangeState.shown;
    return this.line(rangeShownText(shown), shown.ok === true ? theme().muted : theme().blocked);
  }

  // The last answer's outcome (Issue #95): makiba's first line, quiet on
  // success, in the blocked colour on failure; with its word's mark (#184).
  renderActLine() {
    const shown = this.actState.shown;
    // Issue #243: a success of "Explain more" is said in its own words.
    const read = actShownExplained(shown) ? this.explainWords : this.answerWords;
    const line = this.line(actShownText(shown, this.answerWords.words, this.explainWords.words), shown.ok === true ? theme().muted : theme().blocked);
    const marks = wordMarks(read, [actShownKey(shown)]);
    return marks.length === 0 ? line : v_flex().gap(SPACE.rows).child(line).children(this.markLines(marks));
  }

  // The marks of answer words the model does not give readably.
  markLines(marks) {
    return marks.map((m) => this.line(m, theme().blocked));
  }

  // The range band (others.js, Issue #28): marks for what the model does not
  // send, then the selected range's row: heading, state and budget, and "Ask
  // to change it" on a range that has not ended; under it the range's
  // project and its first Issues (ref · title · words) and "N more" (Issue
  // #16). Then one line per other range (with its "Ask to change it"), the
  // mark for runs not closed and the count of the rest. An unreadable part
  // is shown. Each range's open-tasks line and the fold line are the
  // model's words when it sends them (Issue #47).
  // Issue #57: each other line (not a mark) is a control that selects its
  // range, and the fold line one that opens the full list, which scrolls in
  // its own box in the place of the lines until one is chosen.
  renderRanges(ranges) {
    if (this.todayOf !== "ranges") return this.drawn("ranges", () => this.wholeOrg("ranges", this.renderRanges(ranges)));
    const t = theme();
    if (!ranges.ok) return this.line(`Ranges unreadable: ${ranges.error}`, t.blocked);
    const fold = ranges.more !== null && ranges.more.count !== null && ranges.more.count > 0;
    const listOpen = fold && this.pick.list === true;
    const list = listOpen ? rangeList(this.state.shownModel, this.state.cards.ranges, ranges) : [];
    // The list drawn now, for the keys' cursor (revealCursor, Issue #74).
    this.rangeListShown = list;
    const lines = () => list.map((l) => this.control(`pick:${l.id}`, l.text, false, true));
    // Issue #96: the range rows drawn, for where the last approval's outcome stands.
    const drawnIds = listOpen ? ranges.selected.map((r) => r.id) : [...ranges.selected.map((r) => r.id), ...ranges.others.filter((o) => !o.mark).map((o) => o.id)];
    return v_flex()
      .gap(SPACE.rows)
      .children(this.rangeTopLines(drawnIds))
      .children([...ranges.partMarks, ...ranges.selectedMarks].map((w) => this.line(w, t.blocked)))
      .children(this.heldLooseLines())
      .children(
        ranges.selected.map((r) => {
          return v_flex()
            .gap(SPACE.lines)
            .child(this.marked(rangeLook(r.status), this.line(r.text, t.foreground)))
            .child(this.line(r.project, t.muted))
            .when(this.cellBar(r.cells) !== null, (el) => el.child(this.cellBar(r.cells)))
            .when(r.open !== null, (el) => el.child(this.line(r.open.text, r.open.mark ? t.blocked : t.muted)))
            // Issue #106: the open tasks, then the model's groups, folded.
            .children(this.rangeCardLines(r.card, (it, pad) => div().pl(pad).child(this.taskLine(r.id, it))))
            // Issue #221: the range's report at its pause or end.
            .children(this.rangeReportLines(r.id))
            .children(this.rangeFooter(r.id, r.change ? this.control(`change:${r.id}`, r.changeWords, false) : null))
            .children(this.talkLines("change", r.id, SPACE.lines))
            .children(this.rangeRowLines(r.id, SPACE.lines));
        }),
      )
      // Issue #74: more than RANGE_LIST_BOX_LINES lines stand in a box of
      // fixed height that scrolls, one line per direct child (line k is
      // child k, for revealCursor); a box capped by max_h alone never
      // scrolls on the host (Issue #66). Fewer lines stand with no box.
      .when(listOpen && rangeListBoxed(list), (el) =>
        el.child(v_flex().id("range-list").gap(SPACE.rows).h(240).overflow_y_scrollbar().track_scroll(this.rangeListScroll).children(lines())),
      )
      .when(listOpen && !rangeListBoxed(list), (el) => el.children(lines()))
      .when(!listOpen, (el) =>
        el.children(
          ranges.others.map((o) => {
            const left = o.mark ? this.line(o.text, t.blocked) : this.marked(rangeLook(o.status), this.control(`pick:${o.id}`, o.text, false));
            // Issue #96: "Ask to change it" and Approve exactly this, then the act's lines.
            const change = () => (o.change ? this.control(`change:${o.id}`, o.changeWords, false) : null);
            return v_flex()
              .gap(SPACE.lines)
              .child(left)
              .when(o.open !== null, (el) => el.child(div().pl(INDENT.entry).child(this.line(o.open.text, o.open.mark ? t.blocked : t.muted))))
              .when(this.cellBar(o.cells) !== null, (el) => el.child(div().pl(INDENT.entry).child(this.cellBar(o.cells))))
              .children(o.mark ? this.footer([change()]) : this.rangeFooter(o.id, change()))
              .when(o.change === true, (el) => el.children(this.talkLines("change", o.id, SPACE.lines).map((x) => div().pl(INDENT.entry).child(x))))
              .when(!o.mark, (el) => el.children(this.rangeRowLines(o.id, SPACE.lines).map((x) => div().pl(INDENT.entry).child(x))));
          }),
        ),
      )
      .when(ranges.runsMark !== null, (el) => el.child(this.line(ranges.runsMark, t.muted)))
      .when(ranges.more !== null && !listOpen, (el) =>
        el.child(fold ? this.control("ranges-more", ranges.more.text, false) : this.line(ranges.more.text, t.muted)),
      );
  }

  // The selected range's card below its open-tasks line (Issue #106,
  // range-card.js): its open tasks (ranges[].active), then one control per
  // group of the model's other Issues, "<words> · <count>", whose Issues are
  // drawn in place, indented, while it is open; then any Issue in no
  // readable group, one line each; then the card's marks.
  // There is no "N more": every Issue is in a group. `entry(it, pad)` draws
  // one task or Issue at a left padding. Built in drawn order.
  rangeCardLines(card, entry) {
    const t = theme();
    if (!card || typeof card !== "object") return [];
    // Issue #265: an item's held rows' blocker lines go under it, indented.
    const out = [];
    const add = (it, pad) => {
      out.push(entry(it, pad));
      out.push(...this.blockerLines(it.blockers, pad + INDENT.entry));
    };
    for (const it of card.active) add(it, INDENT.entry);
    for (const g of card.groups) {
      const open = this.rangeFolds.includes(g.id);
      out.push(div().pl(INDENT.entry).child(h_flex().child(this.control(g.id, g.text, open))));
      if (open) for (const it of g.items) add(it, INDENT.nested);
    }
    // Issues in no readable group: one line each, never hidden.
    for (const it of Array.isArray(card.loose) ? card.loose : []) add(it, INDENT.entry);
    for (const m of card.marks) out.push(this.line(m, t.blocked));
    // Held rows the card has no item for: marked, with their lines.
    for (const h of Array.isArray(card.held) ? card.held : []) out.push(...this.heldLines(h));
    return out;
  }

  // Blocker lines (issue-lists.js readBlockedBy) at a left padding: grey,
  // red where they cannot be read (Issue #265).
  blockerLines(lines, pad) {
    const t = theme();
    return (Array.isArray(lines) ? lines : []).map((b) => div().pl(pad).child(this.line(b.text, b.unreadable ? t.blocked : t.muted)));
  }

  // A held row drawn under no item (Issue #265): its mark, then its lines.
  heldLines(h) {
    return [this.line(h.text, theme().blocked), ...this.blockerLines(h.blockers, INDENT.entry)];
  }

  // The held rows of no range in the model (cards.js readRanges held).
  heldLooseLines() {
    const held = this.state.cards?.ranges?.held;
    return (Array.isArray(held) ? held : []).flatMap((h) => this.heldLines(h));
  }

  // A task's or an Issue's fold, read from its entry in ranges[].items (Issue #167).
  itemSummary(rangeId, it) {
    const g = (this.state.shownModel?.ranges ?? []).findIndex((x) => x?.id === rangeId);
    const j = it.itemIndex ?? -1;
    if (g < 0 || j < 0) return null;
    const e = this.state.shownModel.ranges[g].items?.[j];
    return this.summaryFold("item", `${rangeId}:${e?.issue}`, [[e, `ranges[${g}].items[${j}]`]]);
  }

  // An open task's Open on GitHub (Issue #122, pr-open.js taskPage): the
  // control, or the lines that say why its pull request is not opened; both
  // empty for a task with no pull request in the model, and for an Issue of
  // a group. The whole model is read, not the project filter's copy.
  taskOpen(rangeId, it) {
    const s = this.state;
    const page = taskPage(rangeId, it, s.phase === "ok" && s.model ? s.model.pull_requests : null);
    if (page === null) return { control: null, why: [] };
    return page.ok ? { control: this.control(page.id, PR_OPEN_WORDS.open, false), why: [] } : { control: null, why: page.why };
  }

  // A task or an Issue of the card as one line (the model sends no row for
  // it), with the task's Open on GitHub under it, at the right.
  taskLine(rangeId, it) {
    const t = theme();
    const line = this.marked(rangeItemLook(it.place), this.line(it.text, it.unreadable ? t.blocked : t.foreground));
    const under = [...this.detailLines(line, this.itemSummary(rangeId, it)), ...(Object.hasOwn(it, "key") ? this.costLines(it.taskId) : [])];
    const open = this.taskOpen(rangeId, it);
    if (open.control === null && open.why.length === 0 && under.length === 1) return under[0];
    return v_flex()
      .gap(SPACE.lines)
      .children(under)
      .children(open.why.map((x) => this.line(x, t.blocked)))
      .children(this.footer([open.control]));
  }

  // The ready part (Issue #15): the model's heading words, then each row of
  // ready.rows as the model orders it (ref · title · size, why muted) with
  // its "Ask to start" button, drawn from the row's control (ready.js), then
  // the model's words for the entries it does not list. More than
  // READY_BOX_ROWS rows stand in a box of fixed height that scrolls (each row
  // is one direct child, so row n is child n); a box capped by max_h alone
  // never scrolls on the host (Issue #66). Fewer rows stand with no box.
  renderReady(ready) {
    const t = theme();
    if (!ready.ok) return this.readyUnreadable(ready);
    // Issue #186: the first rows, or all once the person asked.
    ready = readyShown(ready, this.readyAll);
    const rows = ready.rows.map((r) => this.readyRow(r));
    return v_flex()
      .gap(SPACE.rows)
      .when(ready.heading !== null, (el) => el.child(this.readyHeading(ready)))
      .when(readyBoxed(ready), (el) =>
        el.child(v_flex().id("ready-rows").gap(SPACE.rows).h(320).overflow_y_scrollbar().track_scroll(this.readyScroll).children(rows)),
      )
      .when(!readyBoxed(ready), (el) => el.children(rows))
      .when(ready.all !== undefined, (el) => el.child(this.readyAllControl(ready)))
      .children(ready.moreWords.map((w) => this.line(w, t.muted)));
  }

  // The pieces of the ready part, drawn the same in the box (one column)
  // and flat in a column (columnChild).
  readyUnreadable(ready) {
    return this.line(`Ready unreadable: ${ready.error}`, theme().blocked);
  }

  readyHeading(ready) {
    const h = readHeading(this.state.shownModel, "ready");
    if (h !== null) return this.partHead({ words: h, count: headingCount(this.state.shownModel, "ready") });
    return this.heading(ready.heading);
  }

  // The control after the first ready rows (Issue #186): the model's words
  // for the part and how many rows a fold leaves out; no word of its own.
  readyAllControl(ready) {
    const words = readHeading(this.state.shownModel, "ready") ?? ready.heading;
    const count = `+${ready.all.hidden}`;
    const label = words === null ? count : `${words} · ${count}`;
    return h_flex().child(this.control(READY_ALL_ID, label, ready.all.open));
  }

  // The keys' cursor on a ready row's fold reveals its row (revealCursor).
  readySummary(n) {
    const e = this.state.shownModel?.ready?.rows?.[n];
    const fold = this.summaryFold("ready", e?.ref, [[e, `ready.rows[${n}]`]]);
    if (fold.control !== null) this.readyFolds.set(fold.id, n);
    return fold;
  }

  readyRow(r) {
    const t = theme();
    const all = this.readyRows();
    const e = all.rows !== null && r.n < all.rows.length ? { row: all.rows[r.n] } : { row: null };
    // The marks of rows that cannot be read stand above the first row, so
    // each row stays one child (reveal.js indices, Issue #66).
    const marks = r.n === 0 ? all.marks : [];
    if (e.row !== null) {
      const entry = this.state.shownModel.ready.rows[r.n];
      return this.cardRow(e.row, { one: r.control !== null ? this.control(r.control.id, r.control.label, false) : null, fold: this.readySummary(r.n), extra: [
        ...this.keptWords(e.row, "ready", entry),
        ...(r.why !== null ? [this.line(r.why, t.muted)] : []),
      ] });
    }
    const today = v_flex()
      .gap(SPACE.lines)
      .children(this.detailLines(this.line(r.text, t.foreground), this.readySummary(r.n)))
      .when(r.why !== null, (el) => el.child(this.line(r.why, t.muted)))
      .children(this.footer(r.control !== null ? [this.control(r.control.id, r.control.label, false)] : []));
    return marks.length === 0 ? today : v_flex().gap(SPACE.rows).children(marks.map((m) => this.line(m, t.blocked))).child(today);
  }

  // A part's rows (structure.js entryRows), read once per shown model: a
  // render asks for the ready rows once per ready row, and a new read or a
  // filter gives a new shown model, which reads them again.
  partRows(part) {
    const m = this.state.shownModel;
    if (this.rowsCache === undefined || this.rowsCache.model !== m) this.rowsCache = { model: m, parts: new Map() };
    const parts = this.rowsCache.parts;
    if (!parts.has(part)) parts.set(part, entryRows(m, part));
    return parts.get(part);
  }

  // The ready part's rows (structure.js), decided for the whole list: rows
  // when every row reads, else none (each drawn as today) with the marks.
  readyRows() {
    if (this.state.phase !== "ok") return { rows: null, marks: [] };
    this.partRows("ready");
    const parts = this.rowsCache.parts;
    if (!parts.has("ready:decided")) {
      const got = parts.get("ready");
      let decided;
      if (got === null || got.length === 0 || got.every((e) => e.row === null && e.mark === null)) decided = { rows: null, marks: [] };
      else if (got.every((e) => e.row !== null)) decided = { rows: got.map((e) => e.row), marks: [] };
      else {
        const marks = got.filter((e) => e.mark !== null).map((e) => e.mark);
        decided = { rows: null, marks: marks.length > 0 ? marks : ["not in the model: a row on every entry of ready"] };
      }
      parts.set("ready:decided", decided);
    }
    return parts.get("ready:decided");
  }

  // One child of a column (reveal.js columnChildren): a part as part()
  // draws it, or one piece of the ready part drawn flat (Issue #66).
  columnChild(c, ready) {
    switch (c.kind) {
      case "part":
        return this.part(c.name);
      case "heading":
        return this.readyHeading(ready);
      case "row":
        return this.readyRow(ready.rows[c.n]);
      case "all":
        return this.readyAllControl(ready);
      case "words":
        return this.line(c.text, theme().muted);
      default:
        return this.readyUnreadable(ready);
    }
  }

  // The keys' cursor on a ready button: its row is scrolled into view, by
  // one request on one handle (Issue #66, reveal.js readyReveal): the rows'
  // box in one column, else the column whose direct child the row is.
  revealCursor() {
    const id = this.lineControls[this.keyCursor]?.id;
    const row = id === READY_ALL_ID ? "all" : readyRowAt(this.lineControls, this.keyCursor) ?? this.readyFolds.get(id) ?? null;
    const at = readyReveal({ ...this.readyPlace, row });
    if (at !== null) this.revealHandle[at.area].scroll_to_item(at.index);
    // A line of the full range list (Issue #57) is scrolled into its box,
    // while the list stands in one (Issue #74, boxes.js rangeListReveal).
    const k = rangeListReveal(this.rangeListShown, rangeListRowAt(this.lineControls, this.keyCursor));
    if (k !== null) this.rangeListScroll.scroll_to_item(k);
  }

  // The keys opened or folded the ready rows (Issue #186): the control moved,
  // so its column is asked for its new place. A click asks no scroll: the rows
  // open where it was.
  revealReadyAll() {
    const ready = readyShown(this.state.ready, this.readyAll);
    const at = readyReveal({ ...this.readyPlace, ready, row: "all" });
    if (at !== null) this.revealHandle[at.area].scroll_to_item(at.index);
  }

  // After an "Ask to start" press: the body's top (the secretary's line and
  // the line to type) is scrolled into the scrolling area's view.
  revealBody() {
    // In columns (Issue #58) the sent line is in the centre's foot, which does not scroll.
    if (this.layout !== "one") return;
    this.bodyScroll.scroll_to_item(BODY_SCROLL_INDEX);
  }

  // The panel's line under the secretary's: Open, Half/Whole/Close, or where
  // the conversation is when there is no terminal to show.
  renderPanelLine(conversation) {
    const t = theme();
    const line = panelLine({
      conversation,
      terminal: this.panelTerminal(),
      state: this.panelState.panel,
      available: panelAvailable(),
      words: this.panelWords,
      failedWords: this.panelFailedWords,
    });
    // The root's keys act on the controls drawn now, in draw order
    // (renderPanelLine is drawn once per render: on top while open, in the
    // body while closed); the cursor shows only while the screen holds the
    // keyboard (this.control).
    if (line.kind === "none") return div();
    if (line.kind === "in_terminal") {
      if (typeof line.error !== "string") return this.line(line.text, t.muted);
      return v_flex().gap(SPACE.lines).child(this.line(line.text, t.muted)).child(this.line(line.error, t.blocked));
    }
    return v_flex()
      .id("panel-line")
      .gap(SPACE.rows)
      .child(
        h_flex()
          .gap(SPACE.rows)
          .children(line.controls.map((c) => this.control(c.id, c.label, c.selected))),
      )
      .when(this.panelState.error !== null, (el) => el.child(this.line(failedText(this.panelState.error, this.panelState.errorWord, this.panelFailedWords), t.blocked)));
  }

  // Words in monospace, every character an element of its own, so that no
  // two are shaped together: herdr-app drew "512 --yes" as "512--yes", as one
  // string and as one element per word (Issue #136).
  monoWords(words, color) {
    const cell = (ch) => div().flex_none().min_w(CELL_PX).font_family(MONO).text_color(color).child(ch);
    return h_flex().min_w(0).gap_x(GAP_WORDS).gap_y(SPACE.lines).flex_wrap().children(words.map((w) => h_flex().flex_none().children([...w].map(cell))));
  }

  // Model text as plain text (never markdown), wrapping in the panel's width.
  // min_w(0): beside a button in a row (h_flex) a line may shrink below its
  // text's width, so it wraps in a narrow column instead of pushing the
  // button past the column's edge (#58 host check).
  line(text, color) {
    return div().min_w(0).text_color(color).child(String(text));
  }

  // A state's mark (Issue #65, look.js): one glyph in the state's theme
  // colour, drawn before the words it marks; nothing for no state.
  mark(key) {
    const look = lookOf(key);
    if (look === null) return null;
    return div().flex_none().text_color(markColor(key, theme())).child(look.mark);
  }

  // A part's heading (Issue #65): small, monospace, quiet.
  // Round 3: headings in the foreground at weight 600; body text stays at
  // the regular weight, secondary lines muted.
  heading(text, color = null) {
    const t = theme();
    return div().font_family(MONO).text_xs().font_weight(HEADING_WEIGHT).text_color(color ?? t.foreground).child(String(text));
  }

  // A child of a column as a card (round 3): a part, or one ready row; the
  // ready heading and words stay on the ground as its title; parts that
  // already draw their own boxes (answers, failures), the filter line and
  // the footnotes (placeholders) are not wrapped. The foot's parts
  // share one card (renderColumns).
  columnBox(c, el) {
    const t = theme();
    if (c.kind === "row") return card(el, t);
    if (c.kind !== "part") return el;
    if (["answers", "failures", "filter", "placeholders", "secretary", "send", "panel"].includes(c.name)) return el;
    return card(el, t);
  }

  // A needs-you count (Issue #65): the words in the filled round label.
  pill(el) {
    const t = theme();
    return roundLabel(div(), t, "filled").child(el);
  }

  // A range's Issues as a thin bar (Issue #65): one cell per
  // Issue of ranges[].band.cells, in its place's colour.
  cellBar(cells) {
    const t = theme();
    if (!Array.isArray(cells) || cells.length === 0) return null;
    return h_flex()
      .gap(SPACE.lines)
      .flex_wrap()
      .children(cells.map((c) => barCell(div(), 14, cellColor(c, t))));
  }

  // A line with its state's mark before it, or the line alone.
  marked(key, el) {
    const m = this.mark(key);
    return m === null ? el : h_flex().min_w(0).gap(SPACE.rows).items_start().child(m).child(el);
  }

  // ---- Issue #65 (widened): the reference's structure ----

  // A state tag: a small round tag with the state's dot and the model's
  // words; needs you is a filled tag of the accent.
  tag(state, words) {
    const t = theme();
    const look = tagLook(state);
    if (look === null || typeof words !== "string") return null;
    if (look.strong) {
      return roundLabel(div(), t, "filled").child(words);
    }
    return roundLabel(h_flex(), t, "outlined")
      .gap(SPACE.label)
      .items_center()
      .child(div().text_color(t[look.color] ?? t.foreground).child(look.mark))
      .child(div().text_color(t.foreground).child(words));
  }

  // A row's history: one thin bar per entry, in its state's colour. `more`
  // (Issue #87): the model's words for the older entries, before the cells;
  // with them, at most the newest HISTORY_CELLS are drawn. With none, every
  // cell is drawn, so none is left out unsaid.
  bar(keys, more = null) {
    const t = theme();
    const all = Array.isArray(keys) ? keys : [];
    const shown = more === null ? all : all.slice(-HISTORY_CELLS);
    const cells =
      shown.length === 0
        ? null
        : h_flex()
            .gap(SPACE.lines)
            .items_end()
            .children(shown.map((k) => barCell(div(), 16, k === null ? t.input ?? t.border : t[tagLook(k).color] ?? t.foreground)));
    if (more === null) return cells;
    return h_flex()
      .gap(SPACE.rows)
      .items_end()
      .child(div().font_family(MONO).text_xs().text_color(t.muted).child(more))
      .when(cells !== null, (el) => el.child(cells));
  }

  // A three-layer row: bold title, small monospace detail (and the bar)
  // on the left; the state tag, the age and the row's control at the right end.
  row3(row, right = null, extra = [], fold = null) {
    const t = theme();
    const tag = this.tag(row.state, row.stateWords);
    const bar = this.bar(row.bar, row.barMore);
    return v_flex()
      .w_full()
      .gap(SPACE.rows)
      .child(
        h_flex()
          .w_full()
          .gap(SPACE.blocks)
          .items_center()
          .child(
            v_flex()
              .flex_1()
              .min_w(0)
              .gap(SPACE.lines)
              .child(div().min_w(0).font_weight(600).child(row.title))
              .children(this.detailLines(row.detail === null ? null : div().min_w(0).font_family(MONO).text_size(13).text_color(t.detail).child(row.detail), fold)),
          )
          .when(bar !== null, (el) => el.child(div().flex_none().child(bar)))
          .child(
            h_flex()
              .flex_none()
              .gap(SPACE.pieces)
              .items_center()
              .when(tag !== null, (el) => el.child(tag))
              .when(row.age !== null, (el) => el.child(div().font_family(MONO).text_xs().text_color(t.muted).child(row.age)))
              .when(right !== null, (el) => el.child(right)),
          ),
      )
      .children(extra);
  }

  // A card's entry (Issue #126): the label's line (state tag, age, bar),
  // the title and the detail at the card's full width, the extra lines, the
  // actions in the footer row (`foot`), then what stands under them
  // (`after`: a confirmation, the last act's outcome). `one`: the only
  // action of an Issue to start, a pull request or a failure, at the right
  // end of the label's line, on a line of its own there when it does not fit.
  cardRow(row, { one = null, fold = null, foot = [], extra = [], after = [] } = {}) {
    const t = theme();
    const tag = this.tag(row.state, row.stateWords);
    const bar = this.bar(row.bar, row.barMore);
    const left = [
      ...(tag !== null ? [tag] : []),
      ...(row.age !== null ? [div().flex_none().font_family(MONO).text_xs().text_color(t.muted).child(row.age)] : []),
      ...(bar !== null ? [div().flex_none().when(one === null, (el) => el.ml_auto()).child(bar)] : []),
    ];
    return v_flex()
      .w_full()
      .gap(SPACE.rows)
      .children(labelRow(h_flex, div, left, one))
      .child(div().w_full().min_w(0).font_weight(600).child(row.title))
      .children(this.detailLines(row.detail === null ? null : div().when(fold === null, (el) => el.w_full()).min_w(0).font_family(MONO).text_size(13).text_color(t.detail).child(row.detail), fold))
      .children(extra)
      .children(this.footer(foot))
      .children(after);
  }

  // The Issue a card is about (Issue #117, issue.js), or its mark.
  issueLines(issue, said) {
    const t = theme();
    if (issue === undefined) return [];
    if (issue.marks.length > 0) return issue.marks.map((x) => this.line(x, t.blocked));
    return [div().w_full().min_w(0).font_family(MONO).text_size(13).text_color(t.detail).child(issueLine(issue, said))];
  }

  // The fold of an entry whose title is in the person's words (Issue #167,
  // summary.js): {control, lines}. The control goes at the end of the
  // entry's detail line, the lines (marks, and what is open) under it. The
  // control is registered here, so this is called where it is drawn.
  summaryFold(place, key, places) {
    const t = theme();
    const { pairs, marks } = readSummary(places);
    const lines = marks.map((x) => this.line(x, t.blocked));
    if (pairs.length === 0) return { control: null, lines };
    const id = summaryId(place, key, pairs, this.summaryDrawn);
    const open = this.summaryFolds.includes(id);
    const control = this.control(id, summaryLabel(this.state.model), open);
    if (open) for (const p of pairs) lines.push(...(p.summary === null ? [] : [this.line(p.summary, t.foreground)]), this.line(p.original, t.muted));
    return { control, id, lines };
  }

  // An entry's detail line with its fold at its end, then what the fold
  // draws under it. With no detail line (el null) the fold has its own.
  detailLines(el, fold) {
    const line = el === null ? [] : [el];
    if (fold === null) return line;
    if (fold.control === null) return [...line, ...fold.lines];
    const end = div().flex_none().child(fold.control);
    return [h_flex().min_w(0).gap(SPACE.pieces).items_center().children(line).child(end), ...fold.lines];
  }

  answerSummary(id) {
    const list = this.state.shownModel?.answers?.entries ?? [];
    const k = list.findIndex((x) => x !== null && typeof x === "object" && x.id === id);
    if (k < 0) return null;
    const at = `answers.entries[${k}]`;
    return this.summaryFold("answer", id, [[list[k], at], [list[k].issue, `${at}.issue`]]);
  }

  mergeSummary(i) {
    const e = this.state.shownModel?.merges?.[i];
    return this.summaryFold("merge", e?.id ?? e?.pr, [[e?.card, `merges[${i}].card`], [e?.issue, `merges[${i}].issue`]]);
  }

  handSummary(i) {
    const e = this.state.shownModel?.hand_merges?.[i];
    return this.summaryFold("hand", `${e?.repo}#${e?.pr}`, [[e, `hand_merges[${i}]`]]);
  }

  prSummary(i) {
    const e = this.state.shownModel?.pull_requests?.[i];
    return this.summaryFold("pr", `${e?.repo}#${e?.pr}`, [[e, `pull_requests[${i}]`]]);
  }

  oneOffSummary(i) {
    const e = this.state.shownModel?.one_off?.[i];
    return this.summaryFold("one_off", e?.task_id, [[e, `one_off[${i}]`]]);
  }

  failureSummary(i) {
    const e = this.state.shownModel?.failures?.shown?.[i];
    return this.summaryFold("failure", e?.task_id ?? e?.ref, [[e, `failures.shown[${i}]`]]);
  }

  prLines(i, el) {
    return this.detailLines(el, this.prSummary(i));
  }

  oneOffLines(i, el) {
    return [...this.detailLines(el, this.oneOffSummary(i)), ...this.costLines(this.state.shownModel?.one_off?.[i]?.task_id)];
  }

  // A one-off row's history control and what stands under it (Issue #207).
  oneOffPast(r) {
    return { control: h_flex().child(this.historyButton("one", r.task, r.history)), lines: this.historyUnder("one", r.task) };
  }

  failureLines(i, el) {
    return this.detailLines(el, this.failureSummary(i));
  }

  // A card's footer row (Issue #126): its actions at the right end; none, no row.
  footer(controls) {
    return actionRow(h_flex, controls);
  }

  // A confirmation's Cancel and Send (confirm-space.js).
  confirmButtons(controls) {
    return actionRow(h_flex, controls, CONFIRM_SPACE.buttons);
  }

  // The words of today's line of a row's entry that the row does not say
  // (Issue #89, row-words.js): one muted line under the row, or nothing.
  // `drawn`: the lines of today's text already kept under the row (its
  // marks, diagnostics()), whose words are not drawn twice.
  keptWords(row, part, entry, drawn = []) {
    const kept = unsaid(row, ROW_PIECES[part](entry), drawn);
    return kept === null ? [] : [this.line(kept, theme().muted)];
  }

  // A part's heading with its count.
  partHead(h) {
    const t = theme();
    return h_flex()
      .gap(SPACE.pieces)
      .items_center()
      .child(div().text_size(15).font_weight(600).child(h.words))
      .when(h.count !== null, (el) =>
        el.child(roundLabel(div(), t, "count").child(String(h.count))),
      );
  }

  // A left-column line: "name … count" (the count in a pill of the accent
  // when the line's state is needs you).
  lineLabel(line) {
    const t = theme();
    const look = tagLook(line.state);
    const count =
      line.count === null
        ? null
        : look !== null && look.strong
          ? roundLabel(div(), t, "filled").child(String(line.count))
          : div().flex_none().font_family(MONO).text_xs().text_color(t.muted).child(String(line.count));
    return h_flex()
      .w_full()
      .min_w(0)
      .gap(SPACE.pieces)
      .items_center()
      .when(look !== null && !look.strong, (el) => el.child(div().flex_none().text_color(t[look.color] ?? t.foreground).child(look.mark)))
      .child(div().flex_1().min_w(0).child(line.name))
      .when(count !== null, (el) => el.child(count));
  }

  projectLine(id) {
    if (typeof id !== "string" || !id.startsWith("side-project:")) return null;
    const n = Number(id.slice("side-project:".length));
    const list = this.state.model && Array.isArray(this.state.model.projects) ? this.state.model.projects : null;
    return list && Number.isInteger(n) && n >= 0 && n < list.length ? readLine(list[n], `projects[${n}]`) : null;
  }

  // The header: the organization, the age of the read, the large numbers.
  renderTiles(top, tiles) {
    const t = theme();
    const org = top.segments.find((x) => x.key === "organization");
    const updated = readUpdated(this.state.model);
    return v_flex()
      .gap(SPACE.blocks)
      .child(
        h_flex()
          .gap(SPACE.blocks)
          .items_end()
          .child(div().text_2xl().font_weight(600).child(org ? org.text : ""))
          .when(updated !== null, (el) => el.child(div().font_family(MONO).text_xs().text_color(t.muted).child(updated))),
      )
      // The daemon's running words and the unattended count stay as today's
      // segments (top.js), with their colours.
      .child(
        h_flex()
          .gap(SPACE.blocks)
          .children(
            top.segments
              .filter((seg) => seg.key === "running" || seg.key === "unattended" || seg.mark)
              .map((seg) => this.marked(seg.mark ? null : topLook(seg.key, seg.tone), div().text_color(t[toneColor(seg.tone)]).child(seg.text))),
          ),
      )
      .child(
        h_flex()
          .gap(SPACE.cards)
          .flex_wrap()
          .children(
            tiles.map((x) => {
              // Issue #85: each tile starts at its own width (at least 160 px),
              // so the row wraps where it did, and the tiles of a row share
              // the width left over equally (flex_auto), filling the row.
              if (!x.ok) return card(v_flex(), t).flex_auto().min_w(160).child(this.line(x.mark, t.blocked));
              const look = tagLook(x.key);
              return card(v_flex(), t)
                .flex_auto()
                .min_w(160)
                .gap(SPACE.rows)
                .child(
                  h_flex()
                    .gap(SPACE.label)
                    .items_center()
                    .when(look !== null, (el) => el.child(div().text_color(t[look.color] ?? t.foreground).child(look.mark)))
                    .child(div().font_family(MONO).text_size(16).font_weight(500).text_color(t.detail).child(x.words)),
                )
                .child(div().text_size(64).font_light().child(String(x.count)));
            }),
          ),
      );
  }

  // A part drawn from the model's rows (structure.js): {el, marks}. el is
  // the part in rows when every entry of it has a readable row, else null
  // (the part is drawn as today, with the marks of the rows that cannot be
  // read above it). Null for a part that has no rows to read.
  structuredPart(name) {
    const t = theme();
    const s = this.state;
    const m = s.shownModel;
    if (s.phase !== "ok" || !m) return null;
    // Every entry's row, or the marks when one is missing or unreadable;
    // a part none of whose entries sends a row is drawn as today, unmarked.
    const rowsOf = (part) => {
      const got = this.partRows(part);
      if (got === null || got.length === 0 || got.every((e) => e.row === null && e.mark === null)) return { rows: null, marks: [] };
      const marks = got.filter((e) => e.mark !== null).map((e) => e.mark);
      if (got.some((e) => e.row === null)) return { rows: null, marks: marks.length > 0 ? marks : [`not in the model: a row on every entry of ${part}`] };
      return { rows: got.map((e) => e.row), marks: [] };
    };
    // The heading: the model's words, the count of entries drawn.
    const head = (part) => {
      const words = readHeading(m, part);
      return words === null ? null : this.partHead({ words, count: headingCount(m, part) });
    };
    // With no heading words from the model, today's heading (or its mark) stays.
    // A today heading that carries a mark stays under the model's heading.
    const list = (part, children, today = null, todayText = null) => {
      const h = head(part);
      return v_flex()
        .gap(part === "answers" ? SPACE.cards : SPACE.blocks)
        .when(h !== null, (el) => el.child(h))
        .when(h !== null, (el) => el.children(diagnostics(todayText).map((x) => this.line(x, t.blocked))))
        .when(h === null && today !== null, (el) => el.child(today))
        .children(children);
    };
    const fallback = (got) => (got.marks.length > 0 ? { el: null, marks: got.marks } : null);
    switch (name) {
      case "pull_requests": {
        const prs = s.prs;
        const got = rowsOf("pull_requests");
        if (got.rows === null || !prs || prs.ok !== true || prs.rows.length !== got.rows.length) return fallback(got);
        const prRows = got.rows.map((row, i) => {
          const r = prs.rows[i];
          // Issue #109: Open on GitHub, or why the row has no such control.
          const open = r.open && r.open.ok === true ? this.control(r.open.id, PR_OPEN_WORDS.open, false) : null;
          return this.cardRow(row, { one: open, fold: this.prSummary(i), extra: [
            ...this.keptWords(row, "pull_requests", m.pull_requests[i], diagnostics(r.left, r.words)),
            ...diagnostics(r.left, r.words).map((x) => this.line(x, t.blocked)),
            ...(r.said || []).map((x) => this.line(x, t.muted)),
            ...r.marks.map((x) => this.line(x, t.blocked)),
            ...(r.open && r.open.ok === false ? r.open.why : []).map((x) => this.line(x, t.blocked)),
          ] });
        });
        return {
          el: list(
            "pull_requests",
            // Issue #134: every row, with no box of its own: the column scrolls.
            prRows,
            this.line(String(prs.heading), prs.headingMark === false ? t.foreground : t.blocked),
            String(prs.heading),
          ).children((prs.marks || []).map((x) => this.line(x, t.blocked))),
          marks: [],
        };
      }
      case "one_off": {
        const o = s.oneOff;
        const got = rowsOf("one_off");
        if (got.rows === null || !o || o.ok !== true || o.rows.length !== got.rows.length) return fallback(got);
        return {
          el: list(
            "one_off",
            got.rows.map((row, i) => {
              const r = o.rows[i];
              const fold = this.oneOffSummary(i);
              return this.row3(row, null, [
                ...this.costLines(r.task),
                ...this.keptWords(row, "one_off", m.one_off[i], diagnostics(r.text, r.words)),
                ...diagnostics(r.text, r.words).map((x) => this.line(x, t.blocked)),
                ...(r.history !== null ? [h_flex().child(this.historyButton("one", r.task, r.history)), ...this.historyUnder("one", r.task)] : []),
                ...r.marks.map((x) => this.line(x, t.muted)),
              ], fold);
            }),
            this.line(String(o.heading), t.foreground),
            String(o.heading),
          ).when(o.empty !== null, (el) => el.child(this.line(o.empty, DIAGNOSTIC.test(o.empty) ? t.blocked : t.muted))),
          marks: [],
        };
      }
      case "failures": {
        const f = s.cards.failures;
        const got = rowsOf("failures");
        if (got.rows === null || !f || f.ok !== true || f.hidden || f.rows.length !== got.rows.length) return fallback(got);
        const rows = f.rows.map((r, i) => {
          // One action stands on the label's line, over the fold; more stand
          // in the foot, under it: the keys walk them as they are drawn.
          const first = r.controls.length === 1 ? null : this.failureSummary(i);
          const controls = r.controls.map((c) =>
            c.press !== null
              ? this.control(c.press, c.label, false)
              : c.task !== undefined
                ? this.historyButton("fail", c.task, c.label)
                : div().flex_none().text_xs().text_color(t.muted).child(String(c.label)),
          );
          const fold = first ?? this.failureSummary(i);
          const extra = [
            ...this.keptWords(got.rows[i], "failures", m.failures.shown[i], diagnostics(r.head, r.text)),
            ...diagnostics(r.head, r.text).map((x) => this.line(x, t.blocked)),
            ...(r.reason !== null ? [this.line(r.reason, t.muted)] : []),
            ...r.marks.map((x) => this.line(x, t.blocked)),
          ];
          const after = r.controls.flatMap((c) => (c.task !== undefined ? this.historyUnder("fail", c.task) : []));
          return this.cardRow(got.rows[i], controls.length === 1 ? { one: controls[0], fold, extra, after } : { foot: controls, fold, extra, after });
        });
        const heading = f.heading !== null ? this.marked("failed", this.line(String(f.heading), t.blocked)) : null;
        // The part's own card, as today's drawer gives it its box
        // (failures-view.js): columnBox and the one column leave it unwrapped.
        return {
          el: card(v_flex(), t).child(
            this.wholeOrg(
              "failures",
              list("failures", rows, heading, f.heading).children(f.fold.map((l) => this.line(l.text, l.tone === "blocked" ? t.blocked : t.muted))),
            ),
          ),
          marks: [],
        };
      }
      case "answers": {
        const a = s.cards.answers;
        const got = rowsOf("answers");
        if (got.rows === null || !a || a.ok !== true) return fallback(got);
        const entries = m.answers.entries;
        const cards = a.cards.map((c) => {
          const k = entries.findIndex((x) => x !== null && typeof x === "object" && x.id === c.id);
          if (k < 0) return null;
          return card(v_flex(), t).child(
            this.cardRow(got.rows[k], { fold: this.answerSummary(c.id), foot: this.actFooter(c.id, this.control(`discuss:${c.id}`, s.cards.words.discuss, false)), extra: [
              ...this.issueLines(c.issue, [got.rows[k]?.title]),
              ...this.keptWords(got.rows[k], "answers", entries[k], diagnostics(c.heading)),
              ...diagnostics(c.heading).map((x) => this.line(x, t.blocked)),
              // Issue #74: the question's box as in today's card (boxes.js questionBoxed).
              questionBoxed(c.question)
                ? div().id(`question-${c.id}`).h(96).overflow_y_scrollbar().child(this.line(c.question, t.foreground))
                : this.line(c.question, t.foreground),
              ...this.answerPartLines(c.id),
              ...(this.discussing.includes(c.id) ? [this.line(s.cards.words.discussing, t.muted)] : []),
            ], after: [...this.talkLines("discuss", c.id), ...this.actLines(c.id, c.question), ...this.resumeLines(c.id)] }),
          );
        });
        if (cards.some((x) => x === null)) return fallback({ marks: ["not in the model: an answer card's entry"] });
        // Issue #95: the last answer's outcome, once on top when its card is not drawn.
        return { el: list("answers", [...this.actTopLines(a.cards), ...cards]), marks: [] };
      }
      case "ranges": {
        const o = s.others;
        const got = rowsOf("ranges");
        if (got.rows === null || !o || o.ok !== true) return fallback(got);
        // The full list open (Issue #57): drawn as today, before any control registers.
        if (o.more !== null && o.more.count !== null && o.more.count > 0 && this.pick.list === true) return null;
        const at = (id) => m.ranges.findIndex((g) => g !== null && typeof g === "object" && g.id === id);
        const sel = o.selected.map((r) => {
          const k = at(r.id);
          // Issue #106: a task or an Issue of the card is drawn with the row
          // of its entry in ranges[].items (the one itemRows read).
          const items = itemRows(m.ranges[k]);
          const itemEl = (it, pad) => {
            const j = it.itemIndex;
            const e = (j >= 0 && items[j]) || { row: null, mark: null };
            if (e.row === null) {
              return div()
                .pl(pad + INDENT.row)
                .child(this.taskLine(r.id, it))
                .when(e.mark !== null, (el) => el.child(this.line(e.mark, t.blocked)));
            }
            // Issue #122: Open on GitHub on an open task, or why it has none.
            const open = this.taskOpen(r.id, it);
            // The reader's mark of an Issue it cannot read stays under the row.
            const fold = this.itemSummary(r.id, it);
            const extra = [
              ...(Object.hasOwn(it, "key") ? this.costLines(it.taskId) : []),
              ...this.keptWords(e.row, "range_item", m.ranges[k].items[j], it.unreadable ? [it.text] : []),
              ...(it.unreadable ? [this.line(it.text, t.blocked)] : []),
              ...open.why.map((x) => this.line(x, t.blocked)),
            ];
            // Issue #126: an open task (range-card.js gives it a key) has its
            // one action on the label's line; an Issue of a group has none
            // and keeps its row.
            const el = Object.hasOwn(it, "key") ? this.cardRow(e.row, { one: open.control, fold, extra }) : this.row3(e.row, null, extra, fold);
            return div().pl(pad + INDENT.row).child(el);
          };
          return v_flex()
            .gap(SPACE.blocks)
            .child(
              this.cardRow(
                got.rows[k],
                { extra: [
                  ...this.keptWords(got.rows[k], "range", m.ranges[k], diagnostics(r.text)),
                  ...rowTotals(m.ranges[k], got.rows[k]).map((x) => this.line(x, t.muted)),
                  ...diagnostics(r.text).map((x) => this.line(x, t.blocked)),
                ] },
              ),
            )
            .when(r.open !== null, (el) => el.child(this.line(r.open.text, r.open.mark ? t.blocked : t.muted)))
            // Issue #106: the open tasks, then the model's groups, folded.
            .children(this.rangeCardLines(r.card, itemEl))
            // Issue #221: the range's report at its pause or end.
            .children(this.rangeReportLines(r.id))
            // Issue #126: the footer row; under it (#96) the confirmation, the line while out, the outcome.
            .children(this.rangeFooter(r.id, r.change ? this.control(`change:${r.id}`, r.changeWords, false) : null))
            .children(this.talkLines("change", r.id, SPACE.blocks))
            .children(this.rangeRowLines(r.id, SPACE.blocks));
        });
        const others = o.others.map((x) => {
          const k = x.id !== null && !x.mark ? at(x.id) : -1;
          if (k < 0) return this.line(x.text, t.blocked);
          const pick = this.control(`pick:${x.id}`, this.cardRow(got.rows[k]), false);
          // Issue #96: "Ask to change it" and Approve exactly this, then the act's lines.
          const change = () => (x.change ? this.control(`change:${x.id}`, x.changeWords, false) : null);
          return v_flex()
            .gap(SPACE.lines)
            .child(div().w_full().min_w(0).child(pick))
            .children(this.keptWords(got.rows[k], "other_range", m.ranges[k], diagnostics(x.text)).map((w) => div().pl(INDENT.entry).child(w)))
            .children(rowTotals(m.ranges[k], got.rows[k]).map((w) => div().pl(INDENT.entry).child(this.line(w, t.muted))))
            .children(diagnostics(x.text).map((d) => div().pl(INDENT.entry).child(this.line(d, t.blocked))))
            .when(x.open !== null, (el) => el.child(div().pl(INDENT.entry).child(this.line(x.open.text, x.open.mark ? t.blocked : t.muted))))
            .children(this.rangeFooter(x.id, change()))
            .children(this.talkLines("change", x.id, SPACE.lines).map((w) => div().pl(INDENT.entry).child(w)))
            .children(this.rangeRowLines(x.id, SPACE.lines).map((w) => div().pl(INDENT.entry).child(w)));
        });
        return {
          el: this.wholeOrg(
            "ranges",
            list("ranges", [
              // Issue #96: the last approval's outcome, once on top when its range is not drawn.
              ...this.rangeTopLines([...o.selected.map((r) => r.id), ...o.others.filter((x) => x.id !== null && !x.mark && at(x.id) >= 0).map((x) => x.id)]),
              ...[...o.partMarks, ...o.selectedMarks].map((w) => this.line(w, t.blocked)),
              ...this.heldLooseLines(),
              ...sel,
              ...others,
            ])
              .when(o.runsMark !== null, (el) => el.child(this.line(o.runsMark, t.muted)))
              .when(o.more !== null, (el) =>
                el.child(o.more.count !== null && o.more.count > 0 ? this.control("ranges-more", o.more.text, false) : this.line(o.more.text, t.muted)),
              ),
          ),
          marks: [],
        };
      }
      case "secretary": {
        const e = convRow(s.model);
        if (e.row === null) return e.mark === null ? null : { el: null, marks: [e.mark] };
        // A secretary's line the screen cannot read is drawn as today, with its error.
        if (!s.view.secretary || s.view.secretary.ok !== true) return null;
        // After a press, today's line (Sent, or what was not sent) stays under the row.
        // Else the words of today's line the row does not say stay under it (Issue #89).
        return {
          el: this.row3(e.row, null, this.sent !== null ? [this.todayAs("secretary", () => this.renderSecretaryLine(s.view.secretary))] : this.keptWords(e.row, "secretary", s.model.conv)),
          marks: [],
        };
      }
      default:
        return null;
    }
  }

  // A key on the root (Issue #12): it acts only while the root itself holds
  // the keyboard, so a key typed in the program or prefix field, which
  // bubbles up here, presses nothing; Tab is left to the window's Tab order.
  rootKey(e, cx) {
    if (this.menuOpen && this.focus.is_focused() && this.menuKeys(keyName(e), cx)) return;
    const got = screenKey({
      focused: this.focus.is_focused(),
      controls: this.lineControls,
      cursor: this.keyCursor,
      key: keyName(e),
    });
    if (!got.handled) return;
    cx.stop_propagation();
    this.keyCursor = got.cursor;
    this.revealCursor();
    this.pressHow = `key:${keyControlName(keyName(e))}`;
    if (got.press !== null) this.pressControl(got.press, cx);
    this.pressHow = null;
    if (got.press === READY_ALL_ID) this.revealReadyAll();
    cx.notify();
  }

  // A key while the project list is open (project-menu.js menuKey); false:
  // not the list's key.
  menuKeys(key, cx) {
    const got = menuKey({ controls: this.lineControls, cursor: this.keyCursor, key });
    if (!got.handled) return false;
    cx.stop_propagation?.();
    this.keyCursor = got.cursor;
    this.menuShow(this.lineControls[got.cursor]?.id);
    if (got.close) this.menuEvent(false);
    if (got.press !== null) this.pressBy(got.press, `key:${keyControlName(key)}`, cx);
    cx.notify();
    return true;
  }

  // Tab or Shift-Tab on the screen (conversation.js tabKey): the cursor moves
  // among the drawn controls, or a field gives the keyboard back to the screen.
  rootTab(back, cx) {
    if (this.menuOpen && this.focus.is_focused() && this.menuKeys(back ? "prev" : "next", cx)) return;
    const got = tabKey({
      focused: this.focus.is_focused(),
      controls: this.lineControls,
      cursor: this.keyCursor,
      back,
    });
    this.keyCursor = got.cursor;
    this.revealCursor();
    if (got.focusScreen) this.focus.focus();
    cx.notify();
  }

  render(_cx) {
    if (this.dialog) return this.dialog.render();
    drawing = true;
    drawTheme = null;
    try {
      const t = theme();
      this.lineControls = [];
      this.summaryDrawn = new Map();
      this.readyFolds = new Map();
      this.talkDrawn = false;
      // While the panel is open its line (Half, Whole, Close) is drawn first,
      // so it stays on screen when Whole leaves the screen KEEP_PX tall.
      // An open panel's line is drawn whatever the phase (Issue #9).
      const s = this.state;
      const panelOnTop =
        this.panelState.panel.size !== "closed" ? this.renderPanelLine(s.phase === "ok" ? s.view.conversation : null) : null;
      // Issue #58: a read model is drawn in columns at the screen's width
      // (layout.js); any other phase, or a narrow screen, is today's one column.
      const mode = s.phase === "ok" ? layoutMode(this.screenWidth) : "one";
      // Issue #108: the project list closes when the screen crosses between the
      // one column and columns.
      if ((mode === "one") !== (this.layout === "one")) this.menuOpen = false;
      this.menuDrawn = false;
      this.layout = mode;
      // Issue #229: the marker of more below is the centre's alone; the one
      // column's body keeps its bar in view. renderColumns sets it again.
      this.centreMoreDrawn = false;
      // In one column the ready rows are in their box, if they have one;
      // renderColumns says where they are in columns.
      this.readyPlace = { mode: "one", ready: s.ready };
      const root = v_flex()
        .id("root")
        .track_focus(this.focus)
        .tab_index(0)
        .key_context(SCREEN_KEY_CONTEXT)
        .on_action(TAB_NEXT, (_e, cx) => this.rootTab(false, cx))
        .on_action(TAB_PREV, (_e, cx) => this.rootTab(true, cx))
        .on_key_down((e, cx) => this.rootKey(e, cx))
        .on_size_change((size, cx) => {
          this.screenHeight = size && typeof size.height === "number" ? size.height / appZoom() : null;
          this.screenWidth = size && typeof size.width === "number" ? size.width / appZoom() : null;
          this.dispatch({ type: "screen_size", height: this.screenHeight }, cx);
          cx.notify();
        })
        .size_full()
        .p(SPACE.cards)
        .gap(SPACE.cards)
        .bg(groundColor(t))
        .text_color(t.foreground)
        .when(panelOnTop !== null, (el) => el.child(panelOnTop))
        .child(
          h_flex()
            .gap(SPACE.pieces)
            .items_center()
            .child(div().font_semibold().child("makiba screen"))
            .child(
              this.button("refresh", this.state.phase === "loading" ? "Refreshing…" : "Refresh", (cx) => this.refresh(cx), false),
            ),
        )
        // Issue #252: a kept model is marked as stale under the header, in every layout.
        .when(s.phase === "ok" && Boolean(s.stale), (el) => el.child(this.line(staleWords(s.stale), t.muted)))
        .when(s.phase === "ok", (el) => el.child(this.renderTop(s.view.top)))
        .when(mode !== "one", (el) => el.child(this.renderColumns(mode)))
        // Issue #33: the panel's line, the header and the top line stay in
        // view; only the settings and the body below them scroll.
        .when(mode === "one", (el) =>
          el.child(
            // Issue #65: the parts stand on the ground, each a card of its
            // own (renderBody), as in columns; the settings are one too.
            scrollWithBar(
              "body-scroll",
              v_flex()
                .id("body-scroll")
                .flex_1()
                .min_h_0()
                .gap(SPACE.cards)
                .overflow_y_scroll()
                .track_scroll(this.bodyScroll)
                .child(card(v_flex(), t).child(this.renderSettings()))
                .child(this.renderBody()),
            ),
          ),
        );
      // A project list this render did not draw takes no key (Issue #108).
      if (!this.menuDrawn) this.menuOpen = false;
      // The keys act on the controls drawn now: a cursor past them (the list
      // shrank, e.g. "Loading…") goes back to the first, so the border and
      // Enter never point at different controls.
      // An aim whose control was not drawn (Issue #57) goes no further. One
      // kept across an in-place redraw (#101, reread.js settleAim) stays at
      // its index, and the settle timer paints its border with one more render.
      if (this.cursorAim !== null) {
        const settled = settleAim(this.cursorAim, this.lineControls.length);
        this.cursorAim = null;
        this.keyCursor = settled.cursor;
        if (settled.settle) this.cursorSettle = true;
      }
      if (!(this.keyCursor < this.lineControls.length)) this.keyCursor = 0;
      return root;
    } finally {
      drawing = false;
      drawTheme = null;
    }
  }
}
