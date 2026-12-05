// Issue #75: the Restart control beside the binary_replaced fault runs the
// person-keyed `makiba restart` on the person's press, after a confirmation:
// one constant argument vector, one run at a time, never retried, then one
// read of the model. restart.js holds the vector, the run and the state
// machine (run under node); main.js only wires them, checked on its text
// (herdr-app's modules cannot be imported under node).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import {
  RESTART_ARGS,
  RESTART_TIMEOUT_MS,
  RESTART_WORDS,
  RESTART_START,
  planRestart,
  createRestarter,
  restartAction,
  restartReduce,
  restartControls,
  restartShownText,
  bandHasRestartRow,
} from "../makiba-screen/restart.js";

const MAIN = readFileSync(new URL("../makiba-screen/main.js", import.meta.url), "utf8");
const PROGRAM = "/home/u/.local/bin/makiba";

function standIn(answer) {
  const calls = [];
  const exec = async (program, args, opts) => {
    calls.push({ program, args, opts });
    if (answer instanceof Error) throw answer;
    return answer;
  };
  return { exec, calls };
}

// Feed events in order; return the last state and every command given.
function feed(events, state = RESTART_START) {
  let s = state;
  const commands = [];
  for (const e of events) {
    const out = restartReduce(s, e);
    s = out.state;
    commands.push(...out.commands);
  }
  return { state: s, commands };
}

test("the vector is the makiba program, through the prefix and machine, then `restart` alone", () => {
  assert.deepEqual([...RESTART_ARGS], ["restart"]);
  assert.equal(RESTART_TIMEOUT_MS, 120000);
  assert.deepEqual(planRestart({ program: PROGRAM, on: "wsl", prefix: [] }), {
    ok: true,
    run: { program: PROGRAM, args: ["restart"], on: "wsl" },
  });
  assert.deepEqual(planRestart({ program: PROGRAM, on: null, prefix: ["wsl.exe", "-e"] }), {
    ok: true,
    run: { program: "wsl.exe", args: ["-e", PROGRAM, "restart"], on: null },
  });
  assert.equal(planRestart({ program: "", on: null, prefix: [] }).ok, false);
  assert.equal(planRestart({ program: "makiba", on: null, prefix: [] }).ok, false);
});

test("one run calls exec once with the vector and the 120 s cap", async () => {
  const { exec, calls } = standIn({ code: 0, stdout: "makibad: restarting onto /x\nmakibad: restarted onto /x\n", stderr: "" });
  const r = createRestarter({ exec, settings: () => ({ program: PROGRAM, on: "wsl", prefix: [] }) });
  const out = await r.run();
  assert.deepEqual(calls, [{ program: PROGRAM, args: ["restart"], opts: { timeout: 120000, on: "wsl" } }]);
  assert.deepEqual(out, { ok: true, detail: "makibad: restarting onto /x" });
});

test("on this computer no machine is named; a failure is not retried", async () => {
  const failed = standIn({ code: 1, stdout: "", stderr: "makibad cannot restart: the path it was started from is not known\n" });
  const r = createRestarter({ exec: failed.exec, settings: () => ({ program: PROGRAM, on: null, prefix: [] }) });
  const out = await r.run();
  assert.equal(failed.calls.length, 1, "exec once, no retry");
  assert.deepEqual(failed.calls[0].opts, { timeout: 120000 });
  assert.deepEqual(out, { ok: false, detail: "makibad cannot restart: the path it was started from is not known" });

  const rejected = standIn(new Error("timed out after 120000 ms"));
  const r2 = createRestarter({ exec: rejected.exec, settings: () => ({ program: PROGRAM, on: "wsl", prefix: [] }) });
  const out2 = await r2.run();
  assert.equal(rejected.calls.length, 1, "exec once, no retry");
  assert.deepEqual(out2, { ok: false, detail: "the run did not complete: timed out after 120000 ms" });

  const unset = standIn({ code: 0, stdout: "", stderr: "" });
  const r3 = createRestarter({ exec: unset.exec, settings: () => ({ program: "", on: null, prefix: [] }) });
  assert.equal((await r3.run()).ok, false);
  assert.equal(unset.calls.length, 0, "nothing runs without a program");
});

test("a run needs a press, then Restart now; Cancel closes the confirmation", () => {
  const pressed = feed([{ type: "press" }]);
  assert.equal(pressed.state.phase, "confirming");
  assert.deepEqual(pressed.commands, []);
  assert.equal(feed([{ type: "press" }, { type: "cancel" }]).state.phase, "idle");
  assert.deepEqual(feed([{ type: "yes" }]).commands, [], "Restart now without the confirmation runs nothing");
  const yes = feed([{ type: "press" }, { type: "yes" }]);
  assert.equal(yes.state.phase, "running");
  assert.deepEqual(yes.commands, [{ type: "run", id: 1 }]);
  const again = feed([{ type: "press" }, { type: "yes" }, { type: "press" }, { type: "yes" }]);
  assert.deepEqual(again.commands, [{ type: "run", id: 1 }], "one run at a time");
});

test("the end shows the outcome and reads the model once", () => {
  const ended = feed([{ type: "press" }, { type: "yes" }, { type: "done", id: 1, ok: true, detail: "makibad: restarted onto /x" }]);
  assert.equal(ended.state.phase, "idle");
  assert.deepEqual(ended.state.shown, { ok: true, detail: "makibad: restarted onto /x" });
  assert.deepEqual(ended.commands, [{ type: "run", id: 1 }, { type: "read" }]);
  const stray = restartReduce(ended.state, { type: "done", id: 1, ok: true, detail: "x" });
  assert.deepEqual(stray.commands, [], "a second end of the same run does nothing");
  const dropped = restartReduce(ended.state, { type: "press" });
  assert.equal(dropped.state.shown, null, "a new press drops the last outcome");
});

test("with a read already out, the read after the restart waits for its end", () => {
  const out = feed([
    { type: "press" },
    { type: "yes" },
    { type: "read_start" },
    { type: "done", id: 1, ok: false, detail: "exit 1" },
  ]);
  assert.deepEqual(out.commands, [{ type: "run", id: 1 }], "no read while one is out");
  const end = feed([{ type: "read_end" }], out.state);
  assert.deepEqual(end.commands, [{ type: "read" }], "one read once it ends");
  assert.deepEqual(feed([{ type: "read_end" }], end.state).commands, [], "only once");
  const changed = feed([{ type: "settings_changed" }, { type: "read_end" }], out.state);
  assert.deepEqual(changed.commands, [], "a settings change drops the owed read");
});

test("a run from older settings shows nothing; a read without the row closes the confirmation", () => {
  const old = feed([{ type: "press" }, { type: "yes" }, { type: "settings_changed" }, { type: "done", id: 1, ok: true, detail: "x" }]);
  assert.equal(old.state.phase, "idle");
  assert.equal(old.state.shown, null);
  assert.deepEqual(old.commands, [{ type: "run", id: 1 }]);
  assert.equal(feed([{ type: "press" }, { type: "read", hasRow: false }]).state.phase, "idle");
  assert.equal(feed([{ type: "press" }, { type: "read", hasRow: true }]).state.phase, "confirming");
  assert.equal(feed([{ type: "press" }, { type: "settings_changed" }]).state.phase, "idle");
});

test("what is drawn under the row, and the outcome line", () => {
  assert.deepEqual(restartControls(RESTART_START), { text: null, controls: [{ id: "restart", words: "Restart" }] });
  const confirming = restartControls({ phase: "confirming" });
  assert.equal(confirming.text, "Restart makibad onto the installed binary; the runs and terminals are kept.");
  assert.deepEqual(
    confirming.controls.map((c) => c.id),
    ["restart-cancel", "restart-yes"],
    "Cancel first",
  );
  assert.deepEqual(confirming.controls.map((c) => c.words), ["Cancel", "Restart now"]);
  assert.deepEqual(restartControls({ phase: "running" }), { text: "Restarting makibad…", controls: [] });
  assert.equal(restartShownText({ ok: true, detail: "makibad: restarted onto /x" }), "Restart: makibad: restarted onto /x");
  assert.equal(restartShownText({ ok: false, detail: "exit 1" }), "Restart failed: exit 1");
  assert.equal(restartShownText(null), null);
  assert.equal(RESTART_WORDS.restart, "Restart");
});

test("only the three restart ids are restart actions", () => {
  assert.deepEqual(restartAction("restart"), { type: "press" });
  assert.deepEqual(restartAction("restart-cancel"), { type: "cancel" });
  assert.deepEqual(restartAction("restart-yes"), { type: "yes" });
  for (const id of ["restart:0", "restart-", "ask:0", "", "constructor", "toString", null, undefined, 3]) {
    assert.equal(restartAction(id), null, String(id));
  }
});

test("a band draws a restart row only with an own binary_replaced kind", () => {
  assert.equal(bandHasRestartRow({ ok: true, hidden: false, rows: [{ kind: "binary_replaced" }] }), true);
  assert.equal(bandHasRestartRow({ ok: true, hidden: false, rows: [{ kind: "door_down" }] }), false);
  assert.equal(bandHasRestartRow({ ok: true, hidden: true, rows: [] }), false);
  assert.equal(bandHasRestartRow({ ok: false }), false);
  assert.equal(bandHasRestartRow(null), false);
});

test("main.js runs the restart only from a press, never in the check, and reads once after", () => {
  assert.match(MAIN, /createRestarter\(\{ exec, settings: \(\) => this\.runSettings \}\)/);
  const press = MAIN.slice(MAIN.indexOf("  pressControl(id, cx) {"));
  const at = press.indexOf("restartAction(id)");
  assert.ok(at >= 0 && at < press.indexOf("controlAction(id)"), "restart ids are read before the cards' controls");
  assert.equal((MAIN.match(/this\.restarter\.run\(/g) || []).length, 1, "one run site");
  const start = MAIN.indexOf("  restartRun(commands, cx) {");
  assert.ok(start > 0, "main.js has restartRun");
  const body = MAIN.slice(start, MAIN.indexOf("\n  }\n", start));
  assert.match(body, /^\s*restartRun\(commands, cx\) \{\s*if \(checking\(\)\) return;/, "nothing runs during herdr-app's check");
  assert.ok(body.includes("this.restarter.run("), "the run is in restartRun");
  assert.equal((press.match(/this\.restartEvent\(/g) || []).length >= 1, true, "a press feeds the restart memory");
  const awaited = MAIN.indexOf("await this.refresher.refresh()");
  const readEnd = MAIN.indexOf('{ type: "read_end" }', awaited);
  const stale = MAIN.indexOf("if (revision !== this.revision) return", awaited);
  assert.ok(awaited > 0 && readEnd > awaited && readEnd < stale, "the read's end is counted before a stale read returns");
  assert.ok(MAIN.includes('{ type: "read_start" }'));
  assert.ok((MAIN.match(/this\.renderRestartLine\(\)/g) || []).length >= 2, "the outcome is drawn in the foot and beside a read error");
});
