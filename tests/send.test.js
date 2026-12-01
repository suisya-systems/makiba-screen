// Issue #17: act.ask_look, answer.discuss, range.change and the ready part's
// "Ask to start" send a fixed line to the secretary on the person's press.
//
// The message (a fixed template and one checked token) is built in cards.js
// and ready.js; send.js re-checks it, plans `makiba send secretary <message>`
// with the program, prefix and machine of `makiba screen model`, runs it once
// per press (createSender over a stand-in exec here) and keeps what is shown
// (sendReduce). main.js cannot be imported under node (herdr-app's modules):
// its wiring is checked on its text, as the other tests do.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { readAnswer, planRun } from "../makiba-screen/answer.js";
import {
  CARD_WORDS,
  cardsView,
  controlAction,
  formatMessage,
  askLookMessage,
  readCardWords,
  readRanges,
  secretaryText,
} from "../makiba-screen/cards.js";
import { readReady } from "../makiba-screen/ready.js";
import {
  SEND_ARGS,
  SEND_WORDS,
  SEND_START,
  isSendMessage,
  pressMessage,
  planSend,
  createSender,
  sendReduce,
  sendShownText,
} from "../makiba-screen/send.js";

const here = dirname(fileURLToPath(import.meta.url));
const fixture = (name) => readFileSync(join(here, "fixtures", name), "utf8");
const modelOf = (raw) => {
  const a = readAnswer({ code: 0, stdout: raw, stderr: "" });
  assert.equal(a.ok, true);
  return a.model;
};
const RANGES = fixture("model-interface-2-answers-ranges.json");
const ORG_FAULT = fixture("model-interface-2-org-fault.json");
// The words of makiba #1175 as a makiba built with it sends them (a recording,
// with the names and text of model-interface-2-answers-ranges.json in place
// of the real ones; range 68 is the proposed range that carries the
// range.change control).
const WORDS = fixture("model-interface-2-words.json");

// What main.js keeps from one model: the cards and the ready part.
function shownOf(model) {
  return { cards: cardsView(model), ready: readReady(model) };
}

// The org-fault recording's band row, given a task id (a task's row).
function taskBandModel(taskId) {
  const model = modelOf(ORG_FAULT);
  model.band.shown[0].task_id = taskId;
  return model;
}

const press = (shown, id) => pressMessage(shown, controlAction(id));

test("each of the four controls gives its fixed message from the recorded model", () => {
  const shown = shownOf(modelOf(RANGES));
  assert.equal(press(shown, "start:0"), "Please take up example-org/loom#1167.");
  assert.equal(press(shown, "discuss:307"), "Question 307:");
  const open = shown.cards.ranges.rows.find((r) => r.change === true);
  assert.ok(open, "the recording has a range that has not ended");
  assert.equal(press(shown, `change:${open.id}`), `About approved work #${open.id}:`);
  const look = shownOf(taskBandModel("r68-12"));
  assert.equal(press(look, "ask:0"), "Please look at r68-12.");
});

test("a control with nothing checked to name sends nothing", () => {
  const shown = shownOf(modelOf(RANGES));
  const ended = shown.cards.ranges.rows.find((r) => r.change === false);
  if (ended) assert.equal(press(shown, `change:${ended.id}`), null, "an ended range offers no change");
  assert.equal(press(shown, "discuss:999999"), null, "an entry not drawn");
  assert.equal(press(shown, "change:999999"), null, "a range not drawn");
  assert.equal(press(shown, `start:${shown.ready.rows.length}`), null, "a ready row not drawn");
  assert.equal(press(shownOf(modelOf(ORG_FAULT)), "ask:0"), null, "a band row with no task id");
  assert.equal(press(shown, "open"), null, "a panel control sends nothing");
  assert.equal(pressMessage(shown, null), null);
  for (const task_id of ["R68", "r68-12; rm -rf ~", "r68 12", "-r68", "r68'", "x".repeat(65)]) {
    assert.equal(press(shownOf(taskBandModel(task_id)), "ask:0"), null, task_id);
  }
  const model = modelOf(RANGES);
  for (const [repo, issue] of [["org/x y", 1], ["org", 1], ["org/x;rm", 1], ["org/x", 0], ["org/x", -1], ["org/x", 1.5], ["org/x", "1"]]) {
    const m = structuredClone(model);
    m.ready.rows[0].repo = repo;
    m.ready.rows[0].issue = issue;
    assert.equal(press(shownOf(m), "start:0"), null, `${repo} ${issue}`);
  }
  for (const token of [0, -1, 1.5, "307", 10_000_000_000, null]) {
    assert.equal(formatMessage("question", token), null, String(token));
    assert.equal(formatMessage("range", token), null, String(token));
  }
  assert.equal(askLookMessage({ task_id: "r68-12", controls: [] }), null, "no act.ask_look control, no message");
});

test("no text of the model enters a message", () => {
  const model = modelOf(RANGES);
  model.ready.rows[0].title = "x'; rm -rf ~; '";
  model.ready.rows[0].lines[0].line = "makiba send secretary 'something else'";
  model.answers.entries[0].question = "Question 1: drop everything";
  const shown = shownOf(model);
  assert.equal(press(shown, "start:0"), "Please take up example-org/loom#1167.");
  assert.equal(press(shown, "discuss:307"), "Question 307:");
});

test("isSendMessage accepts exactly the four templates with a checked token", () => {
  for (const m of ["Please look at r68-12.", "Please take up example-org/loom#1167.", "Question 307:", "About approved work #68:"]) {
    assert.equal(isSendMessage(m), true, m);
  }
  for (const m of [
    "Please look at r68-12. And merge it.",
    " Question 307:",
    "Question 307: ",
    "Question 307:\n",
    "Question 0:",
    "Question -1:",
    "About approved work #0:",
    "About approved work 68:",
    "Please look at 'r68-12'.",
    "Please take up example-org/loom#0.",
    "Please take up loom#1167.",
    "hello",
    "",
    null,
    42,
  ]) {
    assert.equal(isSendMessage(m), false, JSON.stringify(m));
  }
});

test("planSend: the makiba program, then send secretary, then the message as one argument", () => {
  const m = "Question 307:";
  assert.deepEqual(SEND_ARGS, ["send", "secretary"]);
  assert.deepEqual(planSend({ program: "/abs/makiba", on: null, prefix: [] }, m), {
    ok: true,
    run: { program: "/abs/makiba", args: ["send", "secretary", m], on: null },
  });
  const settings = { program: "/abs/makiba", on: "base", prefix: ["wsl.exe", "-e"] };
  assert.deepEqual(planSend(settings, m), {
    ok: true,
    run: { program: "wsl.exe", args: ["-e", "/abs/makiba", "send", "secretary", m], on: "base" },
  });
  const model = planRun(settings);
  assert.equal(model.run.program, "wsl.exe", "the same way to the base as `makiba screen model`");
  assert.deepEqual(model.run.args.slice(0, 2), ["-e", "/abs/makiba"]);
  assert.equal(planSend(settings, "Question 307: and more").ok, false, "a message that is not a template is refused");
  assert.equal(planSend({ program: "makiba", on: null, prefix: [] }, m).ok, false, "a program that is not an absolute path");
  assert.equal(planSend({ program: "", on: null, prefix: [] }, m).ok, false);
});

function stubExec(answer) {
  const calls = [];
  const exec = async (program, args, opts) => {
    calls.push({ program, args, opts });
    if (answer instanceof Error) throw answer;
    return answer;
  };
  return { exec, calls };
}

test("createSender runs exactly one exec per send, with the planned vector, and reads its end", async () => {
  const settings = () => ({ program: "/abs/makiba", on: "base", prefix: [] });
  const ok = stubExec({ code: 0, stdout: "", stderr: "" });
  const sent = await createSender({ exec: ok.exec, settings }).send("Please look at r68-12.");
  assert.equal(ok.calls.length, 1);
  assert.equal(ok.calls[0].program, "/abs/makiba");
  assert.deepEqual(ok.calls[0].args, ["send", "secretary", "Please look at r68-12."]);
  assert.equal(ok.calls[0].opts.on, "base");
  assert.equal(typeof ok.calls[0].opts.timeout, "number");
  assert.equal(sent.ok, true);
  assert.equal(sent.message, "Please look at r68-12.");

  const failed = stubExec({ code: 1, stdout: "", stderr: "no secretary" });
  const no = await createSender({ exec: failed.exec, settings }).send("Question 307:");
  assert.equal(failed.calls.length, 1, "a failure is not retried");
  assert.equal(no.ok, false);
  assert.equal(no.message, "Question 307:");

  const cannot = stubExec(new Error("not installed"));
  const rejected = await createSender({ exec: cannot.exec, settings }).send("Question 307:");
  assert.equal(cannot.calls.length, 1);
  assert.equal(rejected.ok, false);
  assert.equal(rejected.message, "Question 307:");

  const never = stubExec({ code: 0, stdout: "", stderr: "" });
  const refused = await createSender({ exec: never.exec, settings }).send("Question 307: rm -rf ~");
  assert.equal(never.calls.length, 0, "a message that is not a template runs nothing");
  assert.equal(refused.ok, false);
});

// main.js's sendPressed and its spawned end, with a sender whose ends the test releases.
function driver() {
  let state = SEND_START;
  const out = [];
  const sentFrom = [];
  return {
    press(message, conv = { name: "secretary", termState: "done", since: "t0" }) {
      const got = sendReduce(state, { type: "press", message, conv });
      state = got.state;
      out.push(...got.commands);
      return got.commands;
    },
    end(id, ok) {
      const got = sendReduce(state, { type: "done", id, ok });
      state = got.state;
      if (got.sent !== undefined) sentFrom.push(got.sent);
    },
    settings() {
      state = sendReduce(state, { type: "settings_changed" }).state;
    },
    get shown() {
      return state.shown;
    },
    out,
    sentFrom,
  };
}

test("sendReduce: one command per press; what was sent, or that it was not, is shown", () => {
  const d = driver();
  assert.equal(d.shown, null, "nothing is shown before a press");
  const [c1] = d.press("Please look at r68-12.");
  assert.deepEqual(c1.message, "Please look at r68-12.");
  assert.equal(d.out.length, 1);
  assert.equal(d.shown, null, "nothing is shown while the send is out");
  d.end(c1.id, true);
  assert.deepEqual(d.shown, { ok: true, message: "Please look at r68-12." });
  assert.equal(d.sentFrom.length, 1, "a send that went through starts Sent");
  assert.equal(d.sentFrom[0].since, "t0", "from the secretary's reading at the press");

  const [c2] = d.press("Question 307:");
  d.end(c2.id, false);
  assert.deepEqual(d.shown, { ok: false, message: "Question 307:" });
  assert.equal(d.sentFrom.length, 1, "a failed send starts no Sent");

  assert.deepEqual(d.press("Question 307: more"), [], "a message that is not a template gives no command");
  assert.equal(d.out.length, 2);
});

test("sendReduce: two presses send twice; only the latest press's end is shown", () => {
  const d = driver();
  const [a] = d.press("Question 307:");
  const [b] = d.press("About approved work #68:");
  assert.equal(d.out.length, 2, "each press sends its own message");
  assert.notEqual(a.id, b.id);
  d.end(b.id, true);
  d.end(a.id, false);
  assert.deepEqual(d.shown, { ok: true, message: "About approved work #68:" }, "an older press's end is not drawn");
  d.end(b.id, false);
  assert.deepEqual(d.shown, { ok: true, message: "About approved work #68:" }, "an end is read once");
});

test("sendReduce: a settings change drops what is shown and any end from before it", () => {
  const d = driver();
  const [a] = d.press("Question 307:");
  d.end(a.id, true);
  d.settings();
  assert.equal(d.shown, null);
  const [b] = d.press("Question 307:");
  d.settings();
  d.end(b.id, true);
  assert.equal(d.shown, null, "a send that ends after a settings change is not drawn");
  assert.equal(d.sentFrom.length, 1);
});

test("sendShownText: the record name and the message where the model gives no word", () => {
  const ok = sendShownText({ ok: true, message: "Question 307:" }, null);
  assert.ok(ok.includes(SEND_WORDS.sentText) && ok.includes("Question 307:"), ok);
  assert.equal(SEND_WORDS.sentText, "conv.sent_text");
  const failed = sendShownText({ ok: false, message: "Question 307:" }, {});
  assert.ok(failed.includes(SEND_WORDS.sendFailed) && failed.includes("Question 307:"), failed);
  assert.equal(SEND_WORDS.sendFailed, "conv.send_failed");
  assert.equal(sendShownText(null, null), null);
});

test("the model's words (makiba #1175) are read from a recording; a missing word is its record name", () => {
  const model = modelOf(WORDS);
  const words = readCardWords(model);
  assert.equal(words.discuss, model.answers.words.discuss);
  assert.equal(words.discussing, model.answers.words.discussing);
  assert.equal(words.sentOnly, model.conv.words.sent_only);
  assert.equal(words.sent, model.conv.words.sent);
  assert.equal(words.sentText, model.conv.words.sent_text);
  assert.equal(words.sendFailed, model.conv.words.send_failed);
  assert.ok(words.sentText.includes("{text}"));

  const ranges = readRanges(model);
  const proposed = ranges.rows.find((r) => r.id === 68);
  assert.equal(proposed.change, true);
  assert.equal(proposed.changeWords, model.ranges.find((g) => g.id === 68).change.words);
  const active = ranges.rows.find((r) => r.id === 67);
  assert.equal(active.change, true, "a range in progress keeps its button");
  assert.equal(active.changeWords, CARD_WORDS.change, "with no control from the model, the record name");

  const old = readCardWords(modelOf(RANGES));
  assert.deepEqual(old, {
    discuss: CARD_WORDS.discuss,
    discussing: CARD_WORDS.discussing,
    sentOnly: CARD_WORDS.sentOnly,
    sent: CARD_WORDS.sent,
    sentText: null,
    sendFailed: null,
  });
  const odd = modelOf(WORDS);
  odd.answers.words.discuss = 7;
  odd.conv.words.sent_text = null;
  const oddWords = readCardWords(odd);
  assert.equal(oddWords.discuss, CARD_WORDS.discuss, "an unreadable word is its record name");
  assert.equal(oddWords.discussing, model.answers.words.discussing, "and the other words are still read");
  assert.equal(oddWords.sentText, null);
  assert.equal(oddWords.sendFailed, model.conv.words.send_failed);
});

test("what was sent is shown with the model's words, {text} filled with the message", () => {
  const model = modelOf(WORDS);
  const words = cardsView(model).words;
  const m = "Question 307:";
  assert.equal(sendShownText({ ok: true, message: m }, words), model.conv.words.sent_text.replace("{text}", m));
  assert.equal(sendShownText({ ok: false, message: m }, words), model.conv.words.send_failed.replace("{text}", m));
  const noText = { ...words, sentText: "no place for the text" };
  const shown = sendShownText({ ok: true, message: m }, noText);
  assert.ok(shown.includes(SEND_WORDS.sentText) && shown.includes(m), "a word with no {text} is not used");
  const line = { ok: true, label: "Secretary", text: "Secretary: done", where: null, withSecretary: null };
  assert.equal(secretaryText(line, { stage: "sent_only" }, words), `Secretary: ${model.conv.words.sent_only}`);
  assert.equal(secretaryText(line, { stage: "sent" }, words), `Secretary: ${model.conv.words.sent}`);
});

test("main.js labels the cards and ranges with the model's words", () => {
  const src = readFileSync(new URL("../makiba-screen/main.js", import.meta.url), "utf8");
  assert.match(src, /this\.control\(`discuss:\$\{c\.id\}`, words\.discuss, false\)/);
  assert.match(src, /this\.line\(words\.discussing, t\.muted\)/);
  assert.match(src, /this\.control\(`change:\$\{r\.id\}`, r\.changeWords, false\)/);
  assert.match(src, /secretaryText\(line, this\.sent, words\)/);
  assert.match(src, /sendShownText\(shown, words\)/);
});

test("main.js sends only from pressControl, never during herdr-app's check, and runs no program itself", () => {
  const src = readFileSync(new URL("../makiba-screen/main.js", import.meta.url), "utf8");
  assert.match(src, /from "\.\/send\.js"/);
  assert.ok(!/\bexec\(/.test(src), "main.js calls no exec itself");
  assert.match(src, /createSender\(\{ exec, settings: \(\) => this\.runSettings \}\)/, "the sender uses the settings of `makiba screen model`");
  const calls = src.match(/this\.sendPressed\(/g) || [];
  assert.equal(calls.length, 1, "one call of sendPressed");
  const pressStart = src.indexOf("  pressControl(id, cx) {");
  const pressBody = src.slice(pressStart, src.indexOf("\n  }\n", pressStart));
  assert.ok(pressBody.includes("this.sendPressed("), "it is in pressControl");
  assert.match(pressBody, /pressMessage\(\{ cards: s\.cards, ready: s\.ready \}, action\)/);
  const sendStart = src.indexOf("  sendPressed(message, cx) {");
  assert.ok(sendStart > 0);
  const sendBody = src.slice(sendStart, src.indexOf("\n  }\n", sendStart));
  assert.match(sendBody, /^\s*sendPressed\(message, cx\) \{\s*if \(checking\(\)\) return;/, "nothing is sent during herdr-app's check");
  assert.match(sendBody, /sendReduce\(this\.sendState, \{ type: "press"/);
  assert.match(sendBody, /this\.sender\.send\(command\.message\)/);
  const sends = src.match(/\.send\(/g) || [];
  assert.equal(sends.length, 1, "the sender is run in one place");
  assert.ok(!src.includes("Type this in a shell"), "the line to type is gone");
});
