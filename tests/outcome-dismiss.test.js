// Issue #125: a failure outcome line of an answer ("Answer failed: …"), of a
// restart ("Restart failed: …") and of a merge approval ("Approve failed: …")
// can be put away. "Dismiss" is drawn once, right after the foot's copy of
// the line (and after the one copy there is beside a read error), in every
// layout; the card and top copies get no control. The person's press ends
// the line; nothing is sent, nothing runs and no read is made. A success
// line gets no control. The word is the model's (outcome_words.dismiss);
// from a makiba that sends none, "Dismiss".
//
// The memories are fed their events directly; the draw runs main.js under
// node through tests/merge-approve-click-stand-in (it answers `screen
// model`, `answer`, `screen confirm` and `merge approve`). No stand-in
// answers `restart`, so the restart draw replaces the screen's restarter
// with one that answers as the test sets.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

import { ACT_START, actAction, actReduce } from "../makiba-screen/acts.js";
import { RESTART_START, restartAction, restartReduce } from "../makiba-screen/restart.js";
import { MERGE_APPROVE_START, mergeApproveAction, mergeApproveReduce } from "../makiba-screen/merge-approve.js";
import { controlLook } from "../makiba-screen/look.js";

register("./merge-approve-click-stand-in/loader.mjs", import.meta.url);
const host = await import("./merge-approve-click-stand-in/host.mjs");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");

// ---------------------------------------------------------------------------
// The memories.

function feed(reduce, state, events) {
  let s = state;
  const commands = [];
  for (const e of events) {
    const out = reduce(s, e);
    s = out.state;
    commands.push(...out.commands);
  }
  return { state: s, commands };
}

const OFFER = Object.freeze({ id: 512, words: "Approve", typeWords: "Type 512 to confirm", repo: "example-org/loom", pr: 1, head: "0".repeat(40), method: "squash", verdict: "v", reason: "r", warnings: Object.freeze([]), approval: null });
const SETTINGS = { program: "/abs/makiba", on: null, prefix: [] };

// One run of each act up to its end (with or without a read already out).
const MEMORIES = {
  answer: {
    reduce: actReduce,
    start: ACT_START,
    action: actAction,
    id: "act-dismiss",
    run: (ok, readOut = false) => [
      { type: "press", id: 307, answer: "yes", args: ["answer", "307", "yes"] },
      { type: "yes" },
      ...(readOut ? [{ type: "read_start" }] : []),
      { type: "done", id: 1, ok, detail: ok ? "" : "denied" },
    ],
  },
  restart: {
    reduce: restartReduce,
    start: RESTART_START,
    action: restartAction,
    id: "restart-dismiss",
    run: (ok, readOut = false) => [{ type: "press" }, { type: "yes" }, ...(readOut ? [{ type: "read_start" }] : []), { type: "done", id: 1, ok, detail: ok ? "" : "exit 1" }],
  },
  merge: {
    reduce: mergeApproveReduce,
    start: MERGE_APPROVE_START,
    action: mergeApproveAction,
    id: "merge-dismiss",
    run: (ok, readOut = false) => [
      { type: "press", offer: OFFER, settings: SETTINGS },
      { type: "send", typed: "512" },
      { type: "checked", n: 1, ok: true, line: "makiba merge approve 512" },
      ...(readOut ? [{ type: "read_start" }] : []),
      { type: "done", n: 1, ok, detail: ok ? "" : "refused" },
    ],
  },
};

for (const [name, m] of Object.entries(MEMORIES)) {
  test(`${name}: ${m.id} ends a failure line and gives no command`, () => {
    assert.deepEqual(m.action(m.id), { type: "dismiss" });
    assert.equal(controlLook(m.id), "outlined");
    const failed = feed(m.reduce, m.start, m.run(false));
    assert.equal(failed.state.shown.ok, false);
    const out = m.reduce(failed.state, m.action(m.id));
    assert.equal(out.state.shown, null);
    assert.deepEqual(out.commands, []);
  });

  test(`${name}: dismiss leaves a success line, and a memory with no line, as they are`, () => {
    assert.deepEqual(m.reduce(m.start, { type: "dismiss" }), { state: m.start, commands: [] });
    const ok = feed(m.reduce, m.start, m.run(true));
    assert.deepEqual(m.reduce(ok.state, { type: "dismiss" }), { state: ok.state, commands: [] });
  });

  test(`${name}: a read the run still owes is made after its line is put away`, () => {
    const failed = feed(m.reduce, m.start, m.run(false, true));
    const gone = m.reduce(failed.state, { type: "dismiss" });
    assert.deepEqual(gone.commands, []);
    assert.deepEqual(m.reduce(gone.state, { type: "read_end" }).commands, [{ type: "read" }]);
  });
}

// ---------------------------------------------------------------------------
// The draw.

const fixture = (name) => JSON.parse(readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8"));
const THEME = { foreground: "#000", muted: "#666", blocked: "#a00", border: "#ccc", background: "#fff", hover: "#eee" };
const PROGRAM = "/abs/stand-in-makiba";
const LANGUAGES = [
  { name: "a makiba that sends no word", words: undefined, said: "Dismiss" },
  { name: "English", words: { dismiss: "Dismiss" }, said: "Dismiss" },
  { name: "Japanese", words: { dismiss: "閉じる" }, said: "閉じる" },
];

function withWords(doc, words) {
  if (words !== undefined) doc.model.outcome_words = words;
  return doc;
}

// The rows fixture with the merges and the answer entry 307.
function actsDoc() {
  const d = fixture("model-interface-2-rows-en.json");
  d.model.merges = structuredClone(fixture("model-merges-c51dc2f-en.json").model.merges);
  d.model.answers.entries = structuredClone(fixture("model-interface-2-answers-ranges.json").model.answers.entries);
  return d;
}
const faultDoc = () => fixture("model-interface-2-org-fault.json");

const flush = async () => {
  for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r));
};

async function readScreen(first, width) {
  host.setModels(JSON.stringify(first));
  host.setTheme(THEME);
  host.setApprove(() => ({ code: 0, stdout: "", stderr: "" }));
  host.setAnswer(() => ({ code: 0, stdout: "", stderr: "" }));
  host.setConfirmWait(null);
  host.calls.length = 0;
  host.inputs.length = 0;
  host.keyboard.holder = null;
  globalThis.localStorage = { getItem: () => JSON.stringify({ program: PROGRAM, prefixText: "" }), setItem() {} };
  const cx = {
    notify() {},
    focus_handle: () => host.focusHandle(),
    timer: { every() {} },
    bind_keys() {},
    stop_propagation() {},
    spawn(f) {
      f(cx);
    },
  };
  host.setCx(cx);
  const screen = new MakibaScreen();
  screen.init({}, cx);
  await flush();
  screen.screenWidth = width;
  host.focusHandle().focus();
  const render = () => {
    host.drawn.byId.clear();
    host.drawn.keyDown.length = 0;
    host.drawn.actions.clear();
    return host.placedTexts(screen.render(cx));
  };
  const click = (id) => {
    const f = host.drawn.byId.get(`control-${id}`);
    assert.equal(typeof f, "function", `${id} is drawn with a click handler`);
    f({}, cx);
  };
  return { screen, cx, render, click, field: host.inputs[3] };
}

const FAILED = {
  answer: "Answer failed: denied: no valid key",
  merge: "Approve failed: makiba: no pending entry 512",
  restart: "Restart failed: exit 1",
};

// Each act run from the screen to its end, ok or not.
const RUNS = {
  answer: {
    id: "act-dismiss",
    doc: actsDoc,
    async run(sc, ok) {
      host.setAnswer(() => (ok ? { code: 0, stdout: "", stderr: "" } : { code: 1, stdout: "", stderr: "denied: no valid key\n" }));
      sc.render();
      sc.click("answer-yes:307");
      sc.render();
      sc.click("act-yes");
      await flush();
    },
    // In the entry's card and in the foot.
    copies: 2,
    success: "Answered entry 307: yes.",
  },
  merge: {
    id: "merge-dismiss",
    doc: actsDoc,
    async run(sc, ok) {
      host.setApprove(() => (ok ? { code: 0, stdout: "", stderr: "" } : { code: 5, stdout: "", stderr: "makiba: no pending entry 512\n" }));
      sc.render();
      sc.click("merge-approve:512");
      sc.render();
      sc.field.type("512");
      sc.click("merge-send");
      await flush();
    },
    copies: 2,
    success: "Approved merge entry 512.",
  },
  restart: {
    id: "restart-dismiss",
    doc: faultDoc,
    async run(sc, ok, after = null) {
      sc.screen.restarter = {
        async run() {
          if (after !== null) host.setModels(after);
          return ok ? { ok: true, detail: "" } : { ok: false, detail: "exit 1" };
        },
      };
      sc.render();
      sc.click("restart");
      sc.render();
      sc.click("restart-yes");
      await flush();
    },
    copies: 1,
    success: "Restarted makibad onto the installed binary.",
  },
};

const count = (texts, s) => texts.filter((x) => x === s).length;

for (const width of [null, 1440]) {
  for (const lang of LANGUAGES) {
    for (const [name, r] of Object.entries(RUNS)) {
      test(`width ${width}, ${lang.name}: a failed ${name} line has one ${lang.said}, which puts it away and runs nothing`, async () => {
        const sc = await readScreen(withWords(r.doc(), lang.words), width);
        await r.run(sc, false);
        const texts = sc.render();
        assert.equal(count(texts, FAILED[name]), r.copies);
        assert.equal(count(texts, lang.said), 1, "one control, whatever the copies");
        assert.equal(texts[texts.indexOf(lang.said) - 1], FAILED[name], "right after a copy of the line");
        assert.ok(sc.screen.lineControls.some((c) => c.id === r.id), "the keys reach it");
        const calls = host.calls.length;
        sc.click(r.id);
        await flush();
        const after = sc.render();
        assert.equal(count(after, FAILED[name]), 0, "the line is gone, every copy of it");
        assert.equal(count(after, lang.said), 0);
        assert.equal(host.calls.length, calls, "nothing sent, run or read");
        assert.equal(sc.screen.lineControls[sc.screen.keyCursor].id, "side-projects:menu", "the keys' cursor is on a control that sends nothing");
      });

      test(`width ${width}, ${lang.name}: the ${name} success line has no ${lang.said}`, async () => {
        const sc = await readScreen(withWords(r.doc(), lang.words), width);
        await r.run(sc, true);
        const texts = sc.render();
        assert.ok(count(texts, r.success) >= 1);
        assert.equal(count(texts, lang.said), 0);
      });
    }

    test(`width ${width}, ${lang.name}: beside a read error a failed restart keeps its ${lang.said}`, async () => {
      const sc = await readScreen(withWords(faultDoc(), lang.words), width);
      await RUNS.restart.run(sc, false, "not JSON");
      const texts = sc.render();
      assert.equal(count(texts, "Could not read makiba screen model"), 1);
      assert.equal(count(texts, FAILED.restart), 1);
      assert.equal(count(texts, lang.said), 1);
      const calls = host.calls.length;
      sc.click("restart-dismiss");
      await flush();
      assert.equal(count(sc.render(), FAILED.restart), 0);
      assert.equal(host.calls.length, calls, "nothing sent, run or read");
    });
  }

  test(`width ${width}: a word the model sends unreadably is drawn as Dismiss`, async () => {
    const sc = await readScreen(withWords(actsDoc(), { dismiss: 3 }), width);
    await RUNS.answer.run(sc, false);
    assert.equal(count(sc.render(), "Dismiss"), 1);
  });

  test(`width ${width}: a failure that arrives leaves the keys' cursor on the control it was on`, async () => {
    const sc = await readScreen(actsDoc(), width);
    let end;
    sc.screen.restarter = { run: () => new Promise((resolve) => (end = resolve)) };
    sc.render();
    sc.screen.restartState = restartReduce(restartReduce(RESTART_START, { type: "press" }).state, { type: "yes" }).state;
    sc.screen.restartRun([{ type: "run", id: 1 }], sc.cx);
    sc.render();
    const on = "merge-approve:512";
    sc.screen.keyCursor = sc.screen.lineControls.findIndex((c) => c.id === on);
    assert.ok(sc.screen.keyCursor >= 0);
    end({ ok: false, detail: "exit 1" });
    await flush();
    sc.render();
    assert.ok(sc.screen.lineControls.some((c) => c.id === "restart-dismiss"));
    assert.equal(sc.screen.lineControls[sc.screen.keyCursor].id, on);
  });
}
