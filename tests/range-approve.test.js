// Issue #96: approving a proposed range from the screen, behind a typed id.
// The reader (which ranges offer Approve, within the gate's bounds), the two
// vectors (the check of `makiba screen confirm` and the one act, the line it
// gives plus `--yes`), the memory (snapshot, settings revision, stale check
// results dropped, one at a time, one read after) and what a row draws.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  RANGE_APPROVE_START,
  RANGE_APPROVE_WORDS,
  approveLine,
  approveVector,
  checkVector,
  confirmControl,
  createRangeApprover,
  isCheckVector,
  isRangeApproveVector,
  rangeApproveAction,
  rangeApproveBusy,
  rangeApproveDraw,
  rangeApproveReduce,
  rangeMark,
  rangeOffer,
  rangeShownPlace,
  rangeShownText,
  readCheck,
  readRangeApprovals,
} from "../makiba-screen/range-approve.js";

const FIXTURE = {
  en: JSON.parse(readFileSync(new URL("./fixtures/model-range-approve-eaa95bb-en.json", import.meta.url), "utf8")),
  ja: JSON.parse(readFileSync(new URL("./fixtures/model-range-approve-eaa95bb-ja.json", import.meta.url), "utf8")),
};
const SETTINGS = { program: "/abs/makiba", on: null, prefix: [] };
// The recorded proposed range (makiba 0.1.0): its id, read and mode.
const ID = 118;
const READ = 100629;
const MODE = "acceptance";
const OTHER_MODE = "human";
const ACT = ["range", "approve", String(ID), "--read", String(READ), "--mode", MODE, "--yes"];
const LINE = `makiba range approve ${ID} --read ${READ} --mode ${MODE}`;

const modelOf = (lang = "en") => structuredClone(FIXTURE[lang].model);
const rangeOf = (m) => m.ranges.find((g) => g.id === ID);
// The model with the proposed range changed by f.
function changed(f) {
  const m = modelOf();
  f(rangeOf(m), m);
  return m;
}
const offerOf = (m = modelOf()) => rangeOffer(readRangeApprovals(m), ID);

test("the recorded proposed range offers Approve, in English and in Japanese, with every field the confirmation shows", () => {
  for (const lang of ["en", "ja"]) {
    const m = modelOf(lang);
    const read = readRangeApprovals(m);
    assert.deepEqual(
      read.offers.map((o) => o.id),
      [ID],
      `${lang}: only the proposed range offers Approve`,
    );
    assert.deepEqual(read.marks, [], `${lang}: no mark`);
    const o = read.offers[0];
    const g = rangeOf(m);
    assert.equal(o.words, g.approve.words);
    assert.equal(o.typeWords, g.approve.confirm.type_words);
    assert.equal(o.read, READ);
    assert.equal(o.mode, MODE);
    assert.equal(o.readAt, g.proposal.read_at);
    assert.deepEqual(
      o.wouldStart,
      g.proposal.would_start.map((w) => ({ ref: w.ref, title: w.title, detail: w.detail })),
    );
    assert.equal(o.notNow, g.proposal.not_now.length);
    assert.equal(o.replaces, g.proposal.replaces);
  }
  assert.equal(rangeOf(modelOf("ja")).approve.words, "この内容で承認する");
});

test("approve: null is makiba's answer: no button and no mark", () => {
  const m = changed((g) => {
    g.approve = null;
  });
  assert.deepEqual(readRangeApprovals(m), { offers: [], marks: [] });
});

test("an approve control whose confirm id is another range's offers nothing and is a mark", () => {
  const m = changed((g) => {
    g.approve.confirm.id = String(ID + 1);
  });
  const read = readRangeApprovals(m);
  assert.deepEqual(read.offers, []);
  assert.equal(rangeMark(read, ID), `not readable: ranges[id ${ID}].approve.confirm.id`);
});

// Each field the confirmation draws or the gate needs, broken one at a
// time: no button, and the mark naming the field (the gate's bounds included).
const BROKEN = [
  ["status", (g) => (g.status = "active"), "status"],
  ["key", (g) => (g.approve.key = "range.change"), "approve.key"],
  ["words empty", (g) => (g.approve.words = ""), "approve.words"],
  ["line", (g) => (g.approve.line = `makiba range approve ${ID}`), "approve.line"],
  ["confirm", (g) => (g.approve.confirm = null), "approve.confirm"],
  ["act", (g) => (g.approve.confirm.act = "merge_approve"), "approve.confirm.act"],
  ["confirm id number", (g) => (g.approve.confirm.id = ID), "approve.confirm.id"],
  ["read 0", (g) => (g.approve.confirm.read_id = g.proposal.read_id = 0), "approve.confirm.read_id"],
  ["read -1", (g) => (g.approve.confirm.read_id = g.proposal.read_id = -1), "approve.confirm.read_id"],
  ["read 1.5", (g) => (g.approve.confirm.read_id = g.proposal.read_id = 1.5), "approve.confirm.read_id"],
  ["read string", (g) => (g.approve.confirm.read_id = g.proposal.read_id = String(READ)), "approve.confirm.read_id"],
  ["read 2**53", (g) => (g.approve.confirm.read_id = g.proposal.read_id = 2 ** 53), "approve.confirm.read_id"],
  ["mode Human", (g) => (g.approve.confirm.mode = g.proposal.approves_under = "Human"), "approve.confirm.mode"],
  ["mode auto", (g) => (g.approve.confirm.mode = g.proposal.approves_under = "auto"), "approve.confirm.mode"],
  ["type words", (g) => (g.approve.confirm.type_words = null), "approve.confirm.type_words"],
  ["proposal", (g) => (g.proposal = null), "proposal"],
  ["proposal read", (g) => (g.proposal.read_id = READ + 1), "proposal.read_id"],
  ["proposal mode", (g) => (g.proposal.approves_under = OTHER_MODE), "proposal.approves_under"],
  ["read_at empty", (g) => (g.proposal.read_at = ""), "proposal.read_at"],
  ["read_at null", (g) => (g.proposal.read_at = null), "proposal.read_at"],
  ["would_start", (g) => (g.proposal.would_start = {}), "proposal.would_start"],
  ["issue 0", (g) => (g.proposal.would_start[0].issue = 0), "proposal.would_start[0].issue"],
  ["issue string", (g) => (g.proposal.would_start[0].issue = "1301"), "proposal.would_start[0].issue"],
  ["ref empty", (g) => (g.proposal.would_start[0].ref = ""), "proposal.would_start[0].ref"],
  ["title number", (g) => (g.proposal.would_start[0].title = 5), "proposal.would_start[0].title"],
  ["detail number", (g) => (g.proposal.would_start[0].detail = 5), "proposal.would_start[0].detail"],
  ["detail object", (g) => (g.proposal.would_start[0].detail = {}), "proposal.would_start[0].detail"],
  ["not_now", (g) => (g.proposal.not_now = null), "proposal.not_now"],
  ["not_now entry", (g) => (g.proposal.not_now = [3]), "proposal.not_now[0]"],
  ["replaces 0", (g) => (g.proposal.replaces = 0), "proposal.replaces"],
  ["replaces string", (g) => (g.proposal.replaces = "117"), "proposal.replaces"],
];
for (const [name, f, field] of BROKEN) {
  test(`a range whose ${name} cannot be read offers no Approve and is marked`, () => {
    const read = readRangeApprovals(changed(f));
    assert.equal(rangeOffer(read, ID), null);
    assert.equal(rangeMark(read, ID), `not readable: ranges[id ${ID}].${field}`);
  });
}

for (const id of [0, -1, 1.5, "12", 12345678901]) {
  test(`a range id ${JSON.stringify(id)} the gate does not run offers nothing and is marked`, () => {
    const m = changed((g) => {
      g.id = id;
      g.approve.confirm.id = String(id);
    });
    const read = readRangeApprovals(m);
    assert.deepEqual(read.offers, []);
    const i = m.ranges.findIndex((g) => g.id === id);
    assert.deepEqual(read.marks, [{ id: null, index: i, text: `not readable: ranges[${i}].id` }]);
  });
}

test("every range the reader offers gives vectors the gate runs (reader and gate agree)", () => {
  for (const [id, read, mode] of [
    [ID, READ, MODE],
    [9999999999, 2 ** 53 - 1, OTHER_MODE],
    [1, 1, MODE],
  ]) {
    const m = changed((g) => {
      g.id = id;
      g.approve.confirm.id = String(id);
      g.approve.confirm.read_id = g.proposal.read_id = read;
      g.approve.confirm.mode = g.proposal.approves_under = mode;
    });
    const o = rangeOffer(readRangeApprovals(m), id);
    assert.ok(o !== null, `range ${id} offers Approve`);
    assert.ok(isCheckVector(checkVector(o, String(id))));
    const v = approveVector(approveLine(o), o);
    assert.ok(isRangeApproveVector(v));
    assert.deepEqual(v, ["range", "approve", String(id), "--read", String(read), "--mode", mode, "--yes"]);
  }
});

test("the check is exactly screen confirm with the control built from the snapshot and the text typed", () => {
  const o = offerOf();
  const args = checkVector(o, String(ID));
  assert.equal(args.length, 6);
  assert.deepEqual([args[0], args[1], args[2], args[4], args[5]], ["screen", "confirm", "--control", "--typed", String(ID)]);
  assert.deepEqual(JSON.parse(args[3]), { key: "range.approve", confirm: { act: "approve", id: String(ID), read_id: READ, mode: MODE } });
  assert.equal(args[3], confirmControl(o));
  assert.deepEqual(checkVector(o, ` ${ID} `)[5], ` ${ID} `, "the text goes as typed: makiba decides");
  assert.equal(checkVector(o, ""), null, "an empty text runs nothing");
  assert.equal(isCheckVector(["screen", "confirm", "--control", '{"key":"range.approve","confirm":{"act":"abandon","id":"t1","read_id":1,"mode":"human"}}', "--typed", "t1"]), false);
  assert.equal(isCheckVector([...args, "--yes"]), false);
});

test("the act is the line the check gave plus --yes, and nothing else", () => {
  const o = offerOf();
  assert.equal(approveLine(o), LINE);
  assert.deepEqual(approveVector(LINE, o), ACT);
  for (const bad of [
    `${LINE} --yes`,
    `makiba range approve ${ID + 1} --read ${READ} --mode ${MODE}`,
    `makiba range approve ${ID} --read ${READ + 1} --mode ${MODE}`,
    `makiba range approve ${ID} --read ${READ} --mode ${OTHER_MODE}`,
    `makiba range approve ${ID}  --read ${READ} --mode ${MODE}`,
    `${LINE} `,
    `makiba range propose ${ID} --read ${READ} --mode ${MODE}`,
    `makiba merge approve ${ID}`,
    null,
    "",
  ]) {
    assert.equal(approveVector(bad, o), null, JSON.stringify(bad));
  }
  assert.equal(isRangeApproveVector(ACT.slice(0, 7)), false);
  assert.equal(isRangeApproveVector([...ACT.slice(0, 7), "--force"]), false);
});

test("readCheck reads makiba's answer: a line, null, or why it could not be read", () => {
  assert.deepEqual(readCheck({ code: 0, stdout: JSON.stringify({ interface: 2, line: LINE }), stderr: "" }), { ok: true, line: LINE });
  assert.deepEqual(readCheck({ code: 0, stdout: '{"interface":2,"line":null}', stderr: "" }), { ok: true, line: null });
  assert.deepEqual(readCheck({ code: 2, stdout: "", stderr: "makiba screen: usage: x\n" }), { ok: false, detail: "makiba screen: usage: x" });
  assert.equal(readCheck({ code: 0, stdout: "nope", stderr: "" }).ok, false);
  assert.deepEqual(readCheck({ code: 0, stdout: '{"interface":3,"line":null}', stderr: "" }), { ok: true, line: null });
  assert.equal(readCheck({ code: 0, stdout: '{"interface":4,"line":null}', stderr: "" }).ok, false);
});

test("the approver runs each vector once with the settings passed, and shows stderr, never stdout, on failure", async () => {
  const calls = [];
  const exec = async (program, args, opts) => {
    calls.push([program, ...args, opts.timeout]);
    if (args.includes("confirm")) return { code: 0, stdout: JSON.stringify({ interface: 2, line: LINE }), stderr: "" };
    return { code: 5, stdout: `Range ${ID} of loom (proposed)\n`, stderr: `makiba: stale: range ${ID} was read again (read ${READ + 1}) since the read shown (${READ})\nhint\n` };
  };
  const a = createRangeApprover({ exec, timeout: 7 });
  const o = offerOf();
  assert.deepEqual(await a.check({ program: "/p/makiba", on: null, prefix: ["wsl.exe", "-e"] }, checkVector(o, String(ID))), { ok: true, line: LINE });
  const got = await a.run({ program: "/p/makiba", on: null, prefix: [] }, ACT);
  assert.deepEqual(got, { ok: false, detail: `makiba: stale: range ${ID} was read again (read ${READ + 1}) since the read shown (${READ})` });
  assert.deepEqual(calls, [
    ["wsl.exe", "-e", "/p/makiba", ...checkVector(o, String(ID)), 7],
    ["/p/makiba", ...ACT, 7],
  ]);
  assert.deepEqual(await a.run(SETTINGS, ["range", "approve", String(ID)]), { ok: false, detail: "not an approval the screen runs" });
  assert.equal(calls.length, 2, "a vector the gate refuses is never run");
  const quiet = createRangeApprover({ exec: async () => ({ code: 5, stdout: `Range ${ID}\n`, stderr: "" }) });
  assert.deepEqual(await quiet.run(SETTINGS, ACT), { ok: false, detail: "exit 5" });
  const okay = createRangeApprover({ exec: async () => ({ code: 0, stdout: `Range ${ID}\n{}\n`, stderr: "" }) });
  assert.deepEqual(await okay.run(SETTINGS, ACT), { ok: true, detail: "" });
  const gone = createRangeApprover({
    exec: async () => {
      throw new Error("timed out");
    },
  });
  assert.deepEqual(await gone.run(SETTINGS, ACT), { ok: false, detail: "the run did not complete: timed out" });
});

// The memory, step by step.
const press = (s, extra = {}) => rangeApproveReduce(s, { type: "press", offer: offerOf(), settings: SETTINGS, ...extra });

test("press opens the confirmation with the snapshot and gives the id field the keyboard; cancel runs nothing", () => {
  const a = press(RANGE_APPROVE_START);
  assert.equal(a.state.phase, "confirming");
  assert.deepEqual(a.state.snap, offerOf());
  assert.deepEqual(a.state.settings, SETTINGS);
  assert.deepEqual(a.commands, [{ type: "focus_input", clear: true }]);
  const b = rangeApproveReduce(a.state, { type: "cancel" });
  assert.equal(b.state.phase, "idle");
  assert.deepEqual(b.commands, [{ type: "focus_root" }]);
  assert.deepEqual(press(RANGE_APPROVE_START, { otherBusy: true }).commands, [], "no press while an answer runs");
  assert.equal(press(RANGE_APPROVE_START, { otherBusy: true }).state, RANGE_APPROVE_START);
});

test("send gives one check; the snapshot's line gives one run; done gives one read and the outcome", () => {
  const a = press(RANGE_APPROVE_START).state;
  const b = rangeApproveReduce(a, { type: "send", typed: String(ID) });
  assert.equal(b.state.phase, "checking");
  assert.deepEqual(b.commands, [{ type: "focus_root" }, { type: "check", n: b.state.n, settings: SETTINGS, args: checkVector(offerOf(), String(ID)) }]);
  assert.ok(rangeApproveBusy(b.state));
  assert.deepEqual(rangeApproveReduce(b.state, { type: "send", typed: String(ID) }).commands, [], "no second check while one is out");
  const c = rangeApproveReduce(b.state, { type: "checked", n: b.state.n, ok: true, line: LINE });
  assert.equal(c.state.phase, "running");
  assert.deepEqual(c.commands, [{ type: "run", n: b.state.n, settings: SETTINGS, args: ACT }]);
  const d = rangeApproveReduce(c.state, { type: "done", n: b.state.n, ok: true, detail: "" });
  assert.equal(d.state.phase, "idle");
  assert.deepEqual(d.state.shown, { ok: true, detail: "", id: ID });
  assert.deepEqual(d.commands, [{ type: "read" }]);
  assert.deepEqual(rangeApproveReduce(d.state, { type: "done", n: b.state.n, ok: true }).commands, [], "a done is taken once");
  assert.equal(rangeShownText(d.state.shown), `Approved range ${ID}.`);
  assert.equal(rangeShownText({ ok: false, detail: "makiba: stale: x", id: ID }), "Approval failed: makiba: stale: x");
});

test("a wrong id, null, or a failed check keeps the confirmation, runs nothing, and gives the field the keyboard again", () => {
  const a = press(RANGE_APPROVE_START).state;
  for (const ev of [{ ok: true, line: null }, { ok: true, line: `makiba range approve ${ID + 1} --read ${READ} --mode ${MODE}` }]) {
    const b = rangeApproveReduce(a, { type: "send", typed: "1" });
    const c = rangeApproveReduce(b.state, { type: "checked", n: b.state.n, ...ev });
    assert.equal(c.state.phase, "confirming");
    assert.deepEqual(c.state.note, { kind: "not_id" });
    assert.deepEqual(c.commands, [{ type: "focus_input", clear: false }]);
  }
  const b = rangeApproveReduce(a, { type: "send", typed: String(ID) });
  const c = rangeApproveReduce(b.state, { type: "checked", n: b.state.n, ok: false, detail: "exit 2" });
  assert.deepEqual(c.state.note, { kind: "check_failed", detail: "exit 2" });
  assert.equal(rangeApproveDraw(c.state, ID, offerOf()).note.text, `${RANGE_APPROVE_WORDS.checkFailed}exit 2`);
  const e = rangeApproveReduce(a, { type: "send", typed: "" });
  assert.equal(e.state.phase, "confirming");
  assert.deepEqual(e.state.note, { kind: "not_id" });
  assert.ok(!e.commands.some((x) => x.type === "check"), "an empty text runs nothing");
  assert.equal(rangeApproveDraw(e.state, ID, offerOf()).note.text, `The id typed is not ${ID}: nothing was run.`);
});

test("a stale check result is dropped and runs nothing", () => {
  const a = press(RANGE_APPROVE_START).state;
  const b = rangeApproveReduce(a, { type: "send", typed: String(ID) });
  const n = b.state.n;
  const right = { type: "checked", n, ok: true, line: LINE };
  // An old number.
  assert.deepEqual(rangeApproveReduce(b.state, { ...right, n: n - 1 }).commands, []);
  // After settings_changed.
  const sc = rangeApproveReduce(b.state, { type: "settings_changed" });
  assert.equal(sc.state.phase, "idle");
  assert.deepEqual(rangeApproveReduce(sc.state, right).commands, []);
  // After a read that changed what was shown.
  for (const [name, f] of [
    ["read", (g) => (g.approve.confirm.read_id = g.proposal.read_id = READ + 1)],
    ["mode", (g) => (g.approve.confirm.mode = g.proposal.approves_under = OTHER_MODE)],
    ["would_start", (g) => g.proposal.would_start.push({ issue: 9, title: null, ref: "loom#9", design_only_waits: null, detail: null })],
    ["not_now", (g) => g.proposal.not_now.push({ issue: 9, title: null, ref: "loom#9", why: null })],
    ["replaces", (g) => (g.proposal.replaces = 116)],
    ["read_at", (g) => (g.proposal.read_at = "2026-01-02T00:00:00.000Z")],
    ["gone", (g, m) => m.ranges.splice(m.ranges.indexOf(g), 1)],
    ["approved", (g) => ((g.status = "active"), (g.approve = null), (g.proposal = null))],
  ]) {
    const r = rangeApproveReduce(b.state, { type: "read", read: readRangeApprovals(changed(f)) });
    assert.equal(r.state.phase, "idle", `${name}: the confirmation closes`);
    assert.deepEqual(r.commands, [{ type: "focus_root" }]);
    assert.deepEqual(rangeApproveReduce(r.state, right).commands, [], `${name}: the check's end runs nothing`);
  }
  // A read that shows the same keeps it.
  const same = rangeApproveReduce(b.state, { type: "read", read: readRangeApprovals(modelOf()) });
  assert.equal(same.state, b.state);
  // After cancel (confirming): a later check result is dropped.
  const c = rangeApproveReduce(a, { type: "cancel" });
  assert.deepEqual(rangeApproveReduce(c.state, { ...right, n: 1 }).commands, []);
});

test("while running, a read and a settings change run nothing more; a run ended after a settings change shows and reads nothing", () => {
  const b = rangeApproveReduce(press(RANGE_APPROVE_START).state, { type: "send", typed: String(ID) });
  const c = rangeApproveReduce(b.state, { type: "checked", n: b.state.n, ok: true, line: LINE }).state;
  assert.equal(rangeApproveReduce(c, { type: "read", read: { offers: [], marks: [] } }).state, c);
  const sc = rangeApproveReduce(c, { type: "settings_changed" });
  assert.equal(sc.state.phase, "running");
  const d = rangeApproveReduce(sc.state, { type: "done", n: b.state.n, ok: true, detail: "" });
  assert.equal(d.state.phase, "idle");
  assert.equal(d.state.shown, null);
  assert.deepEqual(d.commands, []);
});

test("the read after the run waits behind a read already out", () => {
  const b = rangeApproveReduce(press(RANGE_APPROVE_START).state, { type: "send", typed: String(ID) });
  let s = rangeApproveReduce(b.state, { type: "checked", n: b.state.n, ok: true, line: LINE }).state;
  s = rangeApproveReduce(s, { type: "read_start" }).state;
  const d = rangeApproveReduce(s, { type: "done", n: b.state.n, ok: false, detail: "x" });
  assert.deepEqual(d.commands, []);
  const e = rangeApproveReduce(d.state, { type: "read_end" });
  assert.deepEqual(e.commands, [{ type: "read" }]);
  assert.deepEqual(rangeApproveReduce(e.state, { type: "read_end" }).commands, []);
});

test("no check and no run while another act runs", () => {
  const a = press(RANGE_APPROVE_START).state;
  assert.deepEqual(rangeApproveReduce(a, { type: "send", typed: String(ID), otherBusy: true }).commands, []);
  const b = rangeApproveReduce(a, { type: "send", typed: String(ID) });
  const c = rangeApproveReduce(b.state, { type: "checked", n: b.state.n, ok: true, line: LINE, otherBusy: true });
  assert.equal(c.state.phase, "confirming");
  assert.deepEqual(c.commands, []);
});

test("a row draws the button, the confirmation, or the line while out; nothing while another act runs", () => {
  const o = offerOf();
  assert.deepEqual(rangeApproveDraw(RANGE_APPROVE_START, ID, o), { kind: "button", control: { id: `range-approve:${ID}`, words: o.words } });
  assert.equal(rangeApproveDraw(RANGE_APPROVE_START, ID, o, true), null);
  assert.equal(rangeApproveDraw(RANGE_APPROVE_START, ID, null), null);
  const a = press(RANGE_APPROVE_START).state;
  const d = rangeApproveDraw(a, ID, o);
  assert.equal(d.kind, "confirm");
  assert.deepEqual(
    d.lines.map((l) => l.text),
    [`Approve range ${ID}`, `Read ${READ} · ${o.readAt}`, `Merge approval mode: ${MODE}`, "Would start:"],
  );
  assert.deepEqual(
    d.wouldStart,
    o.wouldStart.map((w) => [w.ref, w.title, w.detail].filter((x) => typeof x === "string" && x !== "").join(" · ")),
  );
  assert.equal(d.boxed, o.wouldStart.length > 4);
  assert.deepEqual(
    d.after.map((l) => l.text),
    [`Not now: ${o.notNow}`, ...(o.replaces !== null ? [`Replaces range ${o.replaces}`] : []), RANGE_APPROVE_WORDS.ends],
  );
  assert.equal(d.typeWords, o.typeWords);
  assert.deepEqual(d.controls, [
    { id: "range-cancel", words: "Cancel" },
    { id: "range-send", words: "Send approval" },
  ]);
  const b = rangeApproveReduce(a, { type: "send", typed: String(ID) }).state;
  assert.deepEqual(rangeApproveDraw(b, ID, o), { kind: "line", text: `Checking range ${ID}…` });
  assert.equal(rangeApproveDraw(b, 117, o), null, "no button on any row while a check is out");
  const c = rangeApproveReduce(b, { type: "checked", n: b.n, ok: true, line: LINE }).state;
  assert.deepEqual(rangeApproveDraw(c, ID, o), { kind: "line", text: `Approving range ${ID}…` });
});

test("the outcome stands under the range's row when it is drawn, else once on top", () => {
  const shown = { ok: true, detail: "", id: ID };
  assert.equal(rangeShownPlace(shown, [117, ID]), "row");
  assert.equal(rangeShownPlace(shown, [117, 116]), "top");
  assert.equal(rangeShownPlace(null, [ID]), null);
});

test("control ids are matched as whole tokens only", () => {
  assert.deepEqual(rangeApproveAction("range-approve:12"), { type: "press", id: 12 });
  assert.deepEqual(rangeApproveAction("range-cancel"), { type: "cancel" });
  assert.deepEqual(rangeApproveAction("range-send"), { type: "send" });
  for (const id of ["range-approve:12x", "range-approve:012", "range-approve:", "xrange-cancel", "range-send ", "range-approve:12345678901", null]) {
    assert.equal(rangeApproveAction(id), null, JSON.stringify(id));
  }
});
