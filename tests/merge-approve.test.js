// Issue #103 (slice B of #97): approving a pending merge from its card,
// behind a typed id (makiba-screen/merge-approve.js), under node with no
// herdr-app. Which entries offer the approval and the marks of those that
// cannot (model.merges, makiba#1414), the two constant argument vectors
// (`screen confirm --control <C> --typed <T>`, then only `merge approve
// <id> --yes`), the runs, the reducer and what a card draws.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const M = await import("../makiba-screen/merge-approve.js");

const MERGES = JSON.parse(readFileSync(new URL("./fixtures/model-merges-c51dc2f-en.json", import.meta.url), "utf8")).model.merges;
const HEAD = "0000000000000000000000000000000000000000";
const C512 = '{"key":"range.approve","confirm":{"act":"merge_approve","id":"512"}}';
const SETTINGS = { program: "/abs/makiba", prefix: ["wsl.exe", "-e"], on: "m1" };

const model = (f = (x) => x) => ({ merges: f(structuredClone(MERGES)) });
const offerOf = (id, m = model()) => M.mergeOffer(M.readMergeApprovals(m), id);

// ---------------------------------------------------------------------------
// Which entries offer the approval.

test("readMergeApprovals: 512 and 513 offer, with every field; 514 and 515 neither offer nor add a mark", () => {
  const got = M.readMergeApprovals(model());
  assert.deepEqual(got.offers.map((o) => o.id), [512, 513]);
  assert.deepEqual(got.marks, []);
  const [a, b] = got.offers;
  assert.deepEqual({ ...a, warnings: [...a.warnings] }, {
    id: 512,
    words: "Approve exactly this",
    typeWords: "Type 512 to confirm",
    repo: "example-org/loom-3",
    pr: 1217,
    head: HEAD,
    method: "squash",
    verdict: "warn",
    reason: "Gate: Text 21",
    warnings: ["Text 22", "Text 23"],
    approval: null,
  });
  assert.equal(b.approval, "Approval to sign: Text 25");
  assert.deepEqual([...b.warnings], []);
  assert.ok(Object.isFrozen(a) && Object.isFrozen(a.warnings));
});

test("readMergeApprovals: each field the approval needs, when it cannot be read, is one mark and no offer", () => {
  const cases = [
    [(e) => (e.head = null), "head"],
    [(e) => (e.head = HEAD.slice(1)), "head"],
    [(e) => (e.head = "A".repeat(40)), "head"],
    [(e) => (e.verdict = null), "verdict"],
    [(e) => delete e.verdict, "verdict"],
    [(e) => (e.approval = 7), "approval"],
    [(e) => (e.approve.line = "makiba merge approve 512"), "approve.line"],
    [(e) => delete e.approve.line, "approve.line"],
    [(e) => (e.approve.confirm = null), "approve.confirm"],
    [(e) => (e.approve.confirm.act = "approve"), "approve.confirm.act"],
    [(e) => (e.approve.confirm.id = "513"), "approve.confirm.id"],
    [(e) => (e.approve.confirm.id = "0512"), "approve.confirm.id"],
    [(e) => (e.approve.confirm.id = 512), "approve.confirm.id"],
    [(e) => (e.approve.confirm.type_words = ""), "approve.confirm.type_words"],
    [(e) => (e.repo = null), "repo"],
    [(e) => (e.pr = null), "pr"],
    [(e) => (e.method = null), "method"],
    [(e) => (e.reason = null), "reason"],
  ];
  for (const [change, field] of cases) {
    const got = M.readMergeApprovals(model((ms) => (change(ms[0]), ms)));
    assert.deepEqual(got.offers.map((o) => o.id), [513], field);
    assert.deepEqual(got.marks, [{ id: 512, index: 0, text: `not readable: merges[0].${field}` }], field);
  }
});

test("readMergeApprovals: approve null offers nothing and marks nothing; what slice A marks is not marked again", () => {
  let got = M.readMergeApprovals(model((ms) => ((ms[0].approve = null), ms)));
  assert.deepEqual(got.offers.map((o) => o.id), [513]);
  assert.deepEqual(got.marks, []);
  // Fields slice A (merges.js) already marks: no offer, no second mark.
  for (const change of [(e) => (e.warnings = ["x", 7]), (e) => (e.repo = 5), (e) => (e.pr = "1"), (e) => (e.approve.words = ""), (e) => (e.approve.key = "act.other"), (e) => delete e.approve]) {
    got = M.readMergeApprovals(model((ms) => (change(ms[0]), ms)));
    assert.deepEqual(got.offers.map((o) => o.id), [513]);
    assert.deepEqual(got.marks, []);
  }
});

test("readMergeApprovals: an id repeated in the list offers on none of its cards; an 11-digit id offers nothing; each is marked", () => {
  let got = M.readMergeApprovals(model((ms) => [ms[0], ms[1], { ...structuredClone(ms[0]), head: "1".repeat(40) }]));
  assert.deepEqual(got.offers.map((o) => o.id), [513]);
  assert.deepEqual(got.marks, [
    { id: 512, index: 0, text: "not readable: merges[0].id" },
    { id: 512, index: 2, text: "not readable: merges[2].id" },
  ]);
  got = M.readMergeApprovals(model((ms) => ((ms[0].id = 12345678901), (ms[0].approve.confirm.id = "12345678901"), ms)));
  assert.deepEqual(got.offers.map((o) => o.id), [513]);
  assert.deepEqual(got.marks, [{ id: 12345678901, index: 0, text: "not readable: merges[0].id" }]);
  // An older makiba with no merges, or a list that is not one: nothing.
  assert.deepEqual(M.readMergeApprovals({}), { offers: [], marks: [] });
  assert.deepEqual(M.readMergeApprovals({ merges: 3 }), { offers: [], marks: [] });
});

test("mergeCardAct: a card offers only what the whole model offers the same; a duplicate the filter hides is marked", () => {
  const whole = M.readMergeApprovals(model());
  assert.equal(M.mergeCardAct(whole, whole, 0, 512).offer.id, 512);
  assert.deepEqual(M.mergeCardAct(whole, whole, 2, 514), { offer: null, marks: [] });
  // The shown model holds one 512; the whole model holds two.
  const twice = M.readMergeApprovals(model((ms) => [ms[0], ms[1], structuredClone(ms[0])]));
  const shown = M.readMergeApprovals(model((ms) => [ms[0]]));
  assert.deepEqual(M.mergeCardAct(twice, shown, 0, 512), { offer: null, marks: ["not readable: merges[0].id"] });
});

test("sameOffer: every field, warnings one by one", () => {
  const a = offerOf(512);
  assert.ok(M.sameOffer(a, offerOf(512)));
  for (const change of [(e) => (e.head = "1".repeat(40)), (e) => e.warnings.push("Text 99"), (e) => (e.warnings[1] = "Text 98"), (e) => (e.approval = "Approval to sign: x"), (e) => (e.verdict = "pass"), (e) => (e.method = "merge"), (e) => (e.reason = "Gate: x"), (e) => (e.approve.confirm.type_words = "Type it")]) {
    assert.ok(!M.sameOffer(a, offerOf(512, model((ms) => (change(ms[0]), ms)))));
  }
});

// ---------------------------------------------------------------------------
// The two vectors.

test("the check: the constant control built from the snapshot's id, the typed text as one argument", () => {
  const snap = offerOf(512);
  assert.equal(M.confirmControl(snap), C512);
  assert.deepEqual(M.checkVector(snap, "51"), ["screen", "confirm", "--control", C512, "--typed", "51"]);
  assert.deepEqual(M.checkVector(snap, "512 ; rm x"), ["screen", "confirm", "--control", C512, "--typed", "512 ; rm x"]);
  assert.equal(M.checkVector(snap, ""), null);
  assert.equal(M.checkVector(null, "512"), null);
  assert.ok(M.isMergeCheckVector(["screen", "confirm", "--control", C512, "--typed", "512"]));
  for (const c of [
    '{"key":"range.approve","confirm":{"act":"merge_approve","id":"512","x":1}}',
    '{"key":"range.approve","confirm":{"act":"merge_approve","id":"512"},"x":1}',
    '{"key":"range.approve","confirm":{"act":"approve","id":"512"}}',
    '{"key":"range.approve","confirm":{"act":"merge_approve","id":512}}',
    '{"key":"range.approve","confirm":{"act":"merge_approve","id":"0512"}}',
    '{"key":"act.other","confirm":{"act":"merge_approve","id":"512"}}',
    "not json",
  ]) {
    assert.ok(!M.isMergeCheckVector(["screen", "confirm", "--control", c, "--typed", "512"]), c);
  }
  assert.ok(!M.isMergeCheckVector(["screen", "confirm", "--control", C512, "--typed", ""]));
  assert.ok(!M.isMergeCheckVector(["screen", "confirm", "--control", C512, "--typed", "512", "--yes"]));
});

test("the act: only the snapshot's line, its words after makiba, then the one constant --yes", () => {
  const snap = offerOf(512);
  assert.equal(M.approveLine(snap), "makiba merge approve 512");
  assert.deepEqual(M.approveVector("makiba merge approve 512", snap), ["merge", "approve", "512", "--yes"]);
  for (const line of [
    "makiba merge approve 512 --yes",
    "makiba merge approve 513",
    "makiba merge refuse 512",
    "makiba merge request 512",
    "makiba merge withdraw 512",
    "makiba merge hold 512",
    "makiba merge approve 512 ",
    "makiba  merge approve 512",
    "makiba range approve 512",
    "makiba answer 512 yes",
    "",
    null,
  ]) {
    assert.equal(M.approveVector(line, snap), null, String(line));
  }
  assert.ok(M.isMergeApproveVector(["merge", "approve", "512", "--yes"]));
  for (const v of [["merge", "approve", "512"], ["merge", "approve", "512", "--yes", "x"], ["merge", "refuse", "512", "--yes"], ["merge", "approve", "0512", "--yes"], ["merge", "approve", "512", "--no"], ["merge", "approve", 512, "--yes"]]) {
    assert.ok(!M.isMergeApproveVector(v), JSON.stringify(v));
  }
});

// ---------------------------------------------------------------------------
// The runs.

function recorder(answer) {
  const calls = [];
  const exec = async (program, args, opts) => {
    calls.push({ program, args: [...args], opts: { ...opts } });
    return typeof answer === "function" ? answer() : answer;
  };
  return { calls, exec };
}

test("createMergeApprover: one exec each, through the settings' prefix and machine, with the 60 s cap", async () => {
  const check = recorder({ code: 0, stdout: '{"interface":2,"line":"makiba merge approve 512"}', stderr: "" });
  const a = M.createMergeApprover({ exec: check.exec });
  assert.deepEqual(await a.check(SETTINGS, ["screen", "confirm", "--control", C512, "--typed", "512"]), { ok: true, line: "makiba merge approve 512" });
  assert.deepEqual(check.calls, [{ program: "wsl.exe", args: ["-e", "/abs/makiba", "screen", "confirm", "--control", C512, "--typed", "512"], opts: { timeout: 60000, on: "m1" } }]);
  const run = recorder({ code: 0, stdout: "Merge pull request example-org/loom-3#1217\n{}\n", stderr: "" });
  const b = M.createMergeApprover({ exec: run.exec });
  assert.deepEqual(await b.run(SETTINGS, ["merge", "approve", "512", "--yes"]), { ok: true, detail: "" });
  assert.deepEqual(run.calls, [{ program: "wsl.exe", args: ["-e", "/abs/makiba", "merge", "approve", "512", "--yes"], opts: { timeout: 60000, on: "m1" } }]);
});

test("createMergeApprover: a foreign vector runs nothing; a failure shows stderr's first line, never stdout; nothing is retried", async () => {
  const r = recorder({ code: 5, stdout: "Merge pull request example-org/loom-3#1217\nHead: x\n", stderr: "makiba: no pending entry 512 in state.db\nhint\n" });
  const a = M.createMergeApprover({ exec: r.exec });
  assert.equal((await a.run(SETTINGS, ["merge", "refuse", "512", "--yes"])).ok, false);
  assert.equal((await a.check(SETTINGS, ["merge", "approve", "512", "--yes"])).ok, false);
  assert.equal(r.calls.length, 0, "nothing ran");
  const got = await a.run(SETTINGS, ["merge", "approve", "512", "--yes"]);
  assert.equal(got.ok, false);
  assert.ok(got.detail.includes("makiba: no pending entry 512 in state.db"), got.detail);
  assert.ok(!got.detail.includes("Merge pull request"), "stdout is never shown");
  assert.equal(r.calls.length, 1);
  let n = 0;
  const thrower = M.createMergeApprover({
    exec: async () => {
      n += 1;
      throw new Error("timed out");
    },
  });
  assert.equal((await thrower.run(SETTINGS, ["merge", "approve", "512", "--yes"])).ok, false);
  assert.equal(n, 1, "not retried");
  // The check's own failures: exit, not JSON, interface, no line.
  for (const [res, part] of [
    [{ code: 2, stdout: "", stderr: "makiba screen: usage\n" }, "makiba screen: usage"],
    [{ code: 0, stdout: "x", stderr: "" }, "not JSON"],
    [{ code: 0, stdout: '{"interface":1,"line":null}', stderr: "" }, "interface 1"],
    [{ code: 0, stdout: '{"interface":2}', stderr: "" }, "no line"],
  ]) {
    const c = M.createMergeApprover({ exec: recorder(res).exec });
    const g = await c.check(SETTINGS, ["screen", "confirm", "--control", C512, "--typed", "512"]);
    assert.equal(g.ok, false);
    assert.ok(g.detail.includes(part), g.detail);
  }
});

// ---------------------------------------------------------------------------
// The reducer.

const R = M.mergeApproveReduce;
function pressed(id = 512) {
  return R(M.MERGE_APPROVE_START, { type: "press", offer: offerOf(id), settings: SETTINGS }).state;
}
function checking(typed = "512") {
  return R(pressed(), { type: "send", typed });
}

test("press opens the confirmation with the snapshot and a copy of the settings; cancel closes it; nothing runs", () => {
  const out = R(M.MERGE_APPROVE_START, { type: "press", offer: offerOf(512), settings: SETTINGS });
  assert.equal(out.state.phase, "confirming");
  assert.equal(out.state.snap.id, 512);
  assert.deepEqual(out.state.settings, { program: "/abs/makiba", on: "m1", prefix: ["wsl.exe", "-e"] });
  assert.notEqual(out.state.settings.prefix, SETTINGS.prefix, "a copy");
  assert.deepEqual(out.commands, [{ type: "focus_input", clear: true }]);
  assert.deepEqual(R(out.state, { type: "cancel" }), { state: { ...out.state, phase: "idle", snap: null, settings: null, snapRevision: null, n: null, note: null }, commands: [{ type: "focus_root" }] });
  assert.deepEqual(R(M.MERGE_APPROVE_START, { type: "press", offer: offerOf(512), settings: SETTINGS, otherBusy: true }).commands, []);
  assert.equal(R(M.MERGE_APPROVE_START, { type: "press", offer: null, settings: SETTINGS }).state.phase, "idle");
});

test("send: one check of the typed text; an empty text runs nothing; another act out runs nothing", () => {
  const out = checking("51");
  assert.equal(out.state.phase, "checking");
  assert.deepEqual(out.commands, [{ type: "focus_root" }, { type: "check", n: 1, settings: out.state.settings, args: ["screen", "confirm", "--control", C512, "--typed", "51"] }]);
  const empty = R(pressed(), { type: "send", typed: "" });
  assert.equal(empty.state.phase, "confirming");
  assert.deepEqual(empty.state.note, { kind: "not_id" });
  assert.deepEqual(empty.commands, [{ type: "focus_input", clear: false }]);
  assert.deepEqual(R(pressed(), { type: "send", typed: "512", otherBusy: true }).commands, []);
});

test("checked: the snapshot's line runs the one vector; another line, null or a failure keeps the confirmation; a stale check is not heard", () => {
  const c = checking().state;
  const run = R(c, { type: "checked", n: 1, ok: true, line: "makiba merge approve 512" });
  assert.equal(run.state.phase, "running");
  assert.deepEqual(run.commands, [{ type: "run", n: 1, settings: c.settings, args: ["merge", "approve", "512", "--yes"] }]);
  for (const line of ["makiba merge approve 513", null, "makiba merge approve 512 --yes"]) {
    const got = R(c, { type: "checked", n: 1, ok: true, line });
    assert.equal(got.state.phase, "confirming");
    assert.deepEqual(got.state.note, { kind: "not_id" });
    assert.deepEqual(got.commands, [{ type: "focus_input", clear: false }]);
  }
  const failed = R(c, { type: "checked", n: 1, ok: false, detail: "makiba: x" });
  assert.deepEqual(failed.state.note, { kind: "check_failed", detail: "makiba: x" });
  assert.deepEqual(R(c, { type: "checked", n: 2, ok: true, line: "makiba merge approve 512" }).commands, []);
  const held = R(c, { type: "checked", n: 1, ok: true, line: "makiba merge approve 512", otherBusy: true });
  assert.equal(held.state.phase, "confirming");
  assert.deepEqual(held.commands, []);
});

test("done: the outcome and one read; queued behind a read already out", () => {
  const c = checking().state;
  const r = R(c, { type: "checked", n: 1, ok: true, line: "makiba merge approve 512" }).state;
  const done = R(r, { type: "done", n: 1, ok: true, detail: "" });
  assert.equal(done.state.phase, "idle");
  assert.deepEqual(done.state.shown, { ok: true, detail: "", id: 512 });
  assert.deepEqual(done.commands, [{ type: "read" }]);
  const out = R(r, { type: "read_start" }).state;
  const later = R(out, { type: "done", n: 1, ok: false, detail: "makiba: no" });
  assert.deepEqual(later.commands, []);
  assert.equal(later.state.readQueued, true);
  assert.deepEqual(R(later.state, { type: "read_end" }).commands, [{ type: "read" }]);
  assert.deepEqual(R(R(later.state, { type: "read_end" }).state, { type: "read_end" }).commands, [], "one read only");
  assert.deepEqual(R(done.state, { type: "done", n: 1, ok: true }).commands, [], "a second end is not heard");
});

test("read: a changed or gone entry closes the confirmation and a check ending after it runs nothing; a run out is kept", () => {
  const changes = [(ms) => ((ms[0].head = "1".repeat(40)), ms), (ms) => (ms[0].warnings.push("Text 99"), ms), (ms) => ((ms[0].approval = "Approval to sign: x"), ms), (ms) => ms.slice(1), (ms) => ((ms[0].approve = null), ms)];
  for (const change of changes) {
    for (const start of [pressed(), checking().state]) {
      const got = R(start, { type: "read", read: M.readMergeApprovals(model(change)) });
      assert.equal(got.state.phase, "idle");
      assert.deepEqual(got.commands, [{ type: "focus_root" }]);
      assert.deepEqual(R(got.state, { type: "checked", n: 1, ok: true, line: "makiba merge approve 512" }).commands, [], "nothing runs");
    }
  }
  assert.equal(R(pressed(), { type: "read", read: M.readMergeApprovals(model()) }).state.phase, "confirming", "the same entry keeps it");
  const r = R(checking().state, { type: "checked", n: 1, ok: true, line: "makiba merge approve 512" }).state;
  assert.equal(R(r, { type: "read", read: M.readMergeApprovals(model((ms) => ms.slice(1))) }).state.phase, "running");
});

test("settings_changed: during the check its end runs nothing; during the run its end shows and reads nothing", () => {
  const c = checking().state;
  const changed = R(c, { type: "settings_changed" });
  assert.equal(changed.state.phase, "idle");
  assert.deepEqual(R(changed.state, { type: "checked", n: 1, ok: true, line: "makiba merge approve 512" }).commands, []);
  const r = R(c, { type: "checked", n: 1, ok: true, line: "makiba merge approve 512" }).state;
  const moved = R(r, { type: "settings_changed" }).state;
  const done = R(moved, { type: "done", n: 1, ok: true, detail: "" });
  assert.equal(done.state.shown, null);
  assert.deepEqual(done.commands, []);
  assert.equal(M.mergeApproveBusy(r), true);
  assert.equal(M.mergeApproveBusy(c), true);
  assert.equal(M.mergeApproveBusy(pressed()), false);
});

// ---------------------------------------------------------------------------
// What a card draws.

test("mergeApproveDraw: the button, the confirmation's lines, the notes, the lines while out", () => {
  const S = M.MERGE_APPROVE_START;
  assert.deepEqual(M.mergeApproveDraw(S, 512, offerOf(512)), { kind: "button", control: { id: "merge-approve:512", words: "Approve exactly this" } });
  assert.equal(M.mergeApproveDraw(S, 512, offerOf(512), true), null, "no button while another act runs");
  assert.equal(M.mergeApproveDraw(S, 512, null), null);
  assert.equal(M.mergeApproveDraw(S, 513, offerOf(512)), null);
  const d = M.mergeApproveDraw(pressed(), 512, offerOf(512));
  assert.equal(d.kind, "confirm");
  assert.equal(d.title, "Approve merge entry 512");
  assert.deepEqual(d.fields, [
    { label: "Pull request", values: ["example-org/loom-3#1217"] },
    { label: "Head", values: [HEAD] },
    { label: "Method", values: ["squash"] },
    { label: "Gate's verdict", values: ["warn"] },
  ]);
  assert.equal(d.reason, "Gate: Text 21");
  assert.deepEqual(d.warnings, { label: "Warnings", values: ["Text 22", "Text 23"] });
  assert.equal(d.approval, null);
  assert.equal(d.typeWords, "Type 512 to confirm");
  assert.equal(d.note, null);
  assert.deepEqual(d.controls, [
    { id: "merge-cancel", words: "Cancel" },
    { id: "merge-send", words: "Send approval" },
  ]);
  const e = M.mergeApproveDraw(pressed(513), 513, offerOf(513));
  assert.deepEqual(e.warnings, { label: "Warnings", values: ["none"] });
  assert.equal(e.approval, "Approval to sign: Text 25");
  // Another card keeps its button while a confirmation is open: its press moves the confirmation there.
  assert.deepEqual(M.mergeApproveDraw(pressed(), 513, offerOf(513)), { kind: "button", control: { id: "merge-approve:513", words: "Approve exactly this" } });
  const notId = R(pressed(), { type: "send", typed: "" }).state;
  assert.deepEqual(M.mergeApproveDraw(notId, 512, offerOf(512)).note, { text: "The id typed is not 512: nothing was run.", tone: "blocked" });
  const failed = R(checking().state, { type: "checked", n: 1, ok: false, detail: "makiba: x" }).state;
  assert.deepEqual(M.mergeApproveDraw(failed, 512, offerOf(512)).note, { text: "Could not check the id: makiba: x", tone: "blocked" });
  assert.deepEqual(M.mergeApproveDraw(checking().state, 512, offerOf(512)), { kind: "line", text: "Checking entry 512…" });
  const running = R(checking().state, { type: "checked", n: 1, ok: true, line: "makiba merge approve 512" }).state;
  assert.deepEqual(M.mergeApproveDraw(running, 512, offerOf(512)), { kind: "line", text: "Approving entry 512…" });
  assert.equal(M.mergeApproveDraw(running, 513, offerOf(513)), null, "no other button while a run is out");
});

test("the outcome's words and place; the controls' ids as whole tokens", () => {
  assert.equal(M.mergeShownText({ ok: true, detail: "", id: 512 }), "Approved merge entry 512.");
  assert.equal(M.mergeShownText({ ok: false, detail: "makiba: no", id: 512 }), "Approve failed: makiba: no");
  assert.equal(M.mergeShownText(null), null);
  assert.equal(M.mergeShownPlace({ ok: true, id: 512 }, [512, 513]), "card");
  assert.equal(M.mergeShownPlace({ ok: true, id: 512 }, [513]), "top");
  assert.equal(M.mergeShownPlace(null, [512]), null);
  assert.deepEqual(M.mergeApproveAction("merge-approve:512"), { type: "press", id: 512 });
  assert.deepEqual(M.mergeApproveAction("merge-cancel"), { type: "cancel" });
  assert.deepEqual(M.mergeApproveAction("merge-send"), { type: "send" });
  for (const id of ["merge-approve:0512", "merge-approve:512x", "xmerge-approve:512", "merge-approve:", "merge-approve:12345678901", "range-approve:512", null]) assert.equal(M.mergeApproveAction(id), null, String(id));
});

test("merge-approve.js names no verb but screen confirm and merge approve", () => {
  const src = readFileSync(new URL("../makiba-screen/merge-approve.js", import.meta.url), "utf8");
  for (const word of ['"refuse"', '"request"', '"withdraw"', '"hold"', '"lift"', '"answer"', '"range"', '"dispatch"', '"close"', "makiba range", "makiba answer"]) {
    assert.ok(!src.includes(word), word);
  }
  // No flag but the check's two and the one constant --yes.
  assert.deepEqual([...new Set([...src.matchAll(/"--[a-z-]+"/g)].map((m) => m[0]))].sort(), ['"--control"', '"--typed"', '"--yes"']);
});
