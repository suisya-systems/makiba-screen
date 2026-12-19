// Issue #121: the success outcome line of an answer ("Answered entry N:
// yes|no."), of a restart and of a merge approval ("Approved merge entry
// N.") ends at the first readable read of the model that starts after the
// read its run owes has ended and in which the act is no longer listed (the
// entry gone from answers or merges; no binary_replaced row). The owed read
// itself does not end it; a read held back, of older settings or unreadable
// ends nothing; a failure line is never ended by a read. Nothing is sent or
// run when a line ends, and a line ended by a read unchanged from the
// drawing still asks for a redraw.
//
// The reducers are fed their events directly; the draw runs main.js under
// node through tests/merge-approve-click-stand-in (it answers `screen
// model`, `answer`, `screen confirm` and `merge approve`). No stand-in
// answers `restart`, so the restart draw replaces the screen's restarter
// with one that answers as the test sets.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

import { ACT_START, actReduce } from "../makiba-screen/acts.js";
import { RESTART_START, restartReduce } from "../makiba-screen/restart.js";
// As a namespace: mergeEntryIds is new with #121, and a test that reads it
// fails alone (not the whole file) where it is missing.
import * as merge from "../makiba-screen/merge-approve.js";
import { REREAD_MS } from "../makiba-screen/reread.js";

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

const ANSWER_ARGS = ["answer", "307", "yes"];
const OFFER = Object.freeze({ id: 512, words: "Approve", typeWords: "Type 512 to confirm", repo: "example-org/loom", pr: 1, head: "0".repeat(40), method: "squash", verdict: "v", reason: "r", warnings: Object.freeze([]), approval: null });
const SETTINGS = { program: "/abs/makiba", on: null, prefix: [] };

// One run of each act up to its end (with or without a read already out).
const ACTS = {
  answer: {
    reduce: actReduce,
    start: ACT_START,
    run: (ok, readOut = false) => [
      { type: "press", id: 307, answer: "yes", args: ANSWER_ARGS },
      { type: "yes" },
      ...(readOut ? [{ type: "read_start" }] : []),
      { type: "done", id: 1, ok, detail: ok ? "" : "denied" },
    ],
    listed: { type: "seen", acts: [{ id: 307, yes: true, no: true }] },
    gone: { type: "seen", acts: [{ id: 308, yes: true, no: true }] },
    unreadable: { type: "seen", acts: null },
  },
  restart: {
    reduce: restartReduce,
    start: RESTART_START,
    run: (ok, readOut = false) => [{ type: "press" }, { type: "yes" }, ...(readOut ? [{ type: "read_start" }] : []), { type: "done", id: 1, ok, detail: ok ? "" : "exit 1" }],
    listed: { type: "seen", ok: true, hasRow: true },
    gone: { type: "seen", ok: true, hasRow: false },
    unreadable: { type: "seen", ok: false, hasRow: false },
  },
  merge: {
    reduce: merge.mergeApproveReduce,
    start: merge.MERGE_APPROVE_START,
    run: (ok, readOut = false) => [
      { type: "press", offer: OFFER, settings: SETTINGS },
      { type: "send", typed: "512" },
      { type: "checked", n: 1, ok: true, line: "makiba merge approve 512" },
      ...(readOut ? [{ type: "read_start" }] : []),
      { type: "done", n: 1, ok, detail: ok ? "" : "refused" },
    ],
    listed: { type: "seen", ids: [512, 513] },
    gone: { type: "seen", ids: [513] },
    unreadable: { type: "seen", ids: null },
  },
};

// One read: out, back, then what it showed.
const read = (seen) => [{ type: "read_start" }, { type: "read_end" }, seen];

for (const [name, a] of Object.entries(ACTS)) {
  test(`${name}: a success line is kept at the owed read and ends at a later read without the act`, () => {
    let r = feed(a.reduce, a.start, a.run(true));
    assert.equal(r.state.shown.ok, true);
    r = feed(a.reduce, r.state, read(a.gone));
    assert.notEqual(r.state.shown, null, "the read the run owes does not end it");
    const later = feed(a.reduce, r.state, read(a.gone));
    assert.equal(later.state.shown, null, "a later read without the act ends it");
    assert.deepEqual(later.commands, [], "nothing runs and nothing is read when it ends");
  });

  test(`${name}: a success line stays while the act is listed, and through an unreadable read`, () => {
    let r = feed(a.reduce, a.start, [...a.run(true), ...read(a.gone)]);
    r = feed(a.reduce, r.state, [...read(a.listed), ...read(a.unreadable)]);
    assert.notEqual(r.state.shown, null, "kept while listed and through an unreadable read");
    r = feed(a.reduce, r.state, read(a.gone));
    assert.equal(r.state.shown, null);
  });

  test(`${name}: with a read already out at the run's end, that read and the owed one both end first`, () => {
    let r = feed(a.reduce, a.start, a.run(true, true));
    assert.notEqual(r.state.shown, null);
    // The read already out ends (and gives the owed read), then is seen.
    r = feed(a.reduce, r.state, [{ type: "read_end" }, a.gone]);
    assert.notEqual(r.state.shown, null, "the read out at the end ends nothing");
    r = feed(a.reduce, r.state, read(a.gone));
    assert.notEqual(r.state.shown, null, "the owed read ends nothing");
    r = feed(a.reduce, r.state, read(a.gone));
    assert.equal(r.state.shown, null, "the read after it does");
  });

  test(`${name}: a failure line is never ended by a read`, () => {
    let r = feed(a.reduce, a.start, a.run(false));
    assert.equal(r.state.shown.ok, false);
    r = feed(a.reduce, r.state, [...read(a.gone), ...read(a.gone), ...read(a.unreadable), ...read(a.gone)]);
    assert.equal(r.state.shown.ok, false, "kept");
    assert.deepEqual(r.commands, []);
  });

  test(`${name}: a seen with no line, or of a run from older settings, changes nothing`, () => {
    assert.deepEqual(a.reduce(a.start, a.gone), { state: a.start, commands: [] });
    const old = feed(a.reduce, a.start, [...a.run(true).slice(0, -1), { type: "settings_changed" }, a.run(true).at(-1)]);
    assert.equal(old.state.shown, null);
    assert.equal(feed(a.reduce, old.state, [...read(a.gone), ...read(a.gone)]).state.shown, null);
  });
}

test("mergeEntryIds lists every entry's id, offered or not; null with no readable list", () => {
  assert.deepEqual(merge.mergeEntryIds({ merges: [{ id: 512, approve: null }, { id: "x" }, null, { id: 513 }] }), [512, "x", 513]);
  assert.equal(merge.mergeEntryIds({}), null);
  assert.equal(merge.mergeEntryIds(null), null);
});

// ---------------------------------------------------------------------------
// The draw.

const fixture = (name) => JSON.parse(readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8"));
const THEME = { foreground: "#000", muted: "#666", blocked: "#a00", border: "#ccc", background: "#fff", hover: "#eee" };
const PROGRAM = "/abs/stand-in-makiba";

// The rows fixture with the merges and the answer entry 307 (lines
// `makiba answer 307 yes|no`).
function actsDoc() {
  const d = fixture("model-interface-2-rows-en.json");
  d.model.merges = structuredClone(fixture("model-merges-c51dc2f-en.json").model.merges);
  d.model.answers.entries = structuredClone(fixture("model-interface-2-answers-ranges.json").model.answers.entries);
  return d;
}
const withoutAnswer = (d, id) => {
  const e = structuredClone(d);
  e.model.answers.entries = e.model.answers.entries.filter((x) => x.id !== id);
  return JSON.stringify(e);
};
const withoutMerge = (d, id) => {
  const e = structuredClone(d);
  e.model.merges = e.model.merges.filter((x) => x.id !== id);
  return JSON.stringify(e);
};
const faultDoc = () => fixture("model-interface-2-org-fault.json");
const noFault = () => {
  const d = faultDoc();
  d.model.band.rows = [];
  d.model.band.shown = [];
  return JSON.stringify(d);
};

const flush = async () => {
  for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r));
};

async function readScreen(first, width) {
  host.setModels(JSON.stringify(first));
  host.setTheme(THEME);
  host.setApprove(() => ({ code: 0, stdout: "", stderr: "" }));
  host.setAnswer(() => ({ code: 0, stdout: "answered\n", stderr: "" }));
  host.setConfirmWait(null);
  host.calls.length = 0;
  host.inputs.length = 0;
  host.keyboard.holder = null;
  globalThis.localStorage = { getItem: () => JSON.stringify({ program: PROGRAM, prefixText: "" }), setItem() {} };
  const timers = [];
  const notified = { n: 0 };
  const cx = {
    notify() {
      notified.n += 1;
    },
    focus_handle: () => host.focusHandle(),
    timer: {
      every(ms, f) {
        timers.push({ ms, f });
      },
    },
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
  // One tick of the re-read timer alone (main.js registers it with
  // cx.timer.every(REREAD_MS, ...)): no other timer asks for a redraw here.
  const tick = async () => {
    const own = timers.filter((t) => t.ms === REREAD_MS);
    assert.equal(own.length, 1, "one re-read timer");
    own[0].f(cx);
    await flush();
  };
  const refresh = async () => {
    screen.refresh(cx);
    await flush();
  };
  return { screen, cx, render, click, tick, refresh, notified, field: host.inputs[3] };
}

const count = (texts, s) => texts.filter((x) => x === s).length;
const reads = () => host.calls.filter((c) => c.args[0] === "screen" && c.args[1] === "model").length;
const verbs = () => host.calls.filter((c) => !(c.args[0] === "screen" && c.args[1] === "model")).map((c) => c.args.join(" "));

async function answer(width, result, after) {
  const doc = actsDoc();
  const sc = await readScreen(doc, width);
  host.setAnswer(() => {
    if (after !== null) host.setModels(after(doc));
    return result;
  });
  sc.render();
  sc.click("answer-yes:307");
  sc.render();
  sc.click("act-yes");
  await flush();
  return sc;
}

async function approveMerge(width, result, after) {
  const doc = actsDoc();
  const sc = await readScreen(doc, width);
  host.setApprove(() => {
    if (after !== null) host.setModels(after(doc));
    return result;
  });
  sc.render();
  sc.click("merge-approve:512");
  sc.render();
  sc.field.type("512");
  sc.click("merge-send");
  await flush();
  return sc;
}

async function restart(width, result, after) {
  const sc = await readScreen(faultDoc(), width);
  sc.screen.restarter = {
    async run() {
      if (after !== null) host.setModels(after);
      return result;
    },
  };
  sc.render();
  sc.click("restart");
  sc.render();
  sc.click("restart-yes");
  await flush();
  return sc;
}

const ANSWERED = "Answered entry 307: yes.";
const APPROVED = "Approved merge entry 512.";
const RESTARTED = "Restarted makibad onto the installed binary.";

for (const width of [null, 1440]) {
  for (const [how, later] of [
    ["a Refresh", (sc) => sc.refresh()],
    ["a tick whose read is unchanged from the drawing", (sc) => sc.tick()],
  ]) {
    test(`width ${width}: an answer's success line stands after the owed read and is gone after ${how}`, async () => {
      const sc = await answer(width, { code: 0, stdout: "answered 307 yes\n", stderr: "" }, (d) => withoutAnswer(d, 307));
      assert.equal(count(sc.render(), ANSWERED), 2, "at the top of the answers part and in the foot, after the owed read");
      const before = reads();
      const notified = sc.notified.n;
      await later(sc);
      assert.equal(reads(), before + 1, "one more read");
      assert.ok(sc.notified.n > notified, "a redraw is asked");
      assert.equal(count(sc.render(), ANSWERED), 0, "gone");
      assert.deepEqual(verbs(), ["answer 307 yes --via screen --control button:act-yes"], "nothing ran again");
    });

    test(`width ${width}: a merge approval's success line stands after the owed read and is gone after ${how}`, async () => {
      const sc = await approveMerge(width, { code: 0, stdout: "", stderr: "" }, (d) => withoutMerge(d, 512));
      assert.equal(count(sc.render(), APPROVED), 2, "at the head of the merge cards and in the foot, after the owed read");
      const notified = sc.notified.n;
      await later(sc);
      assert.ok(sc.notified.n > notified, "a redraw is asked");
      assert.equal(count(sc.render(), APPROVED), 0, "gone");
      assert.equal(verbs().filter((v) => v.startsWith("merge approve")).length, 1, "nothing ran again");
    });

    test(`width ${width}: a restart's success line stands after the owed read and is gone after ${how}`, async () => {
      const sc = await restart(width, { ok: true, detail: "" }, noFault());
      assert.equal(count(sc.render(), RESTARTED), 1, "in the foot, after the owed read");
      const notified = sc.notified.n;
      await later(sc);
      assert.ok(sc.notified.n > notified, "a redraw is asked");
      assert.equal(count(sc.render(), RESTARTED), 0, "gone");
    });

    test(`width ${width}: success lines whose act is still listed, and failure lines, stay after ${how}`, async () => {
      let sc = await answer(width, { code: 0, stdout: "", stderr: "" }, null);
      await later(sc);
      await later(sc);
      assert.equal(count(sc.render(), ANSWERED), 2, "the entry still listed: kept in its card and the foot");
      sc = await answer(width, { code: 1, stdout: "", stderr: "denied: no valid key\n" }, (d) => withoutAnswer(d, 307));
      await later(sc);
      await later(sc);
      assert.equal(count(sc.render(), "Answer failed: denied: no valid key"), 2, "an answer's failure is kept");
      assert.deepEqual(verbs(), ["answer 307 yes --via screen --control button:act-yes"], "not run again");
      sc = await approveMerge(width, { code: 5, stdout: "", stderr: "makiba: no pending entry 512\n" }, (d) => withoutMerge(d, 512));
      await later(sc);
      await later(sc);
      assert.equal(count(sc.render(), "Approve failed: makiba: no pending entry 512"), 2, "a merge approval's failure is kept");
      sc = await restart(width, { ok: true, detail: "" }, null);
      await later(sc);
      await later(sc);
      assert.equal(count(sc.render(), RESTARTED), 1, "the row still drawn: kept");
      sc = await restart(width, { ok: false, detail: "exit 1" }, noFault());
      await later(sc);
      await later(sc);
      assert.equal(count(sc.render(), "Restart failed: exit 1"), 1, "a restart's failure is kept");
    });
  }
}
