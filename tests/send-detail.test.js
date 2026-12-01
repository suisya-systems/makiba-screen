// Host check of PR #21: a failed send shows, under "Not sent: <message>",
// the first line of what makiba returned (stderr, else stdout), or what is
// known when nothing came back (exec's rejection, a timeout). One line of
// plain text; nothing more is sent or run.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import {
  DETAIL_CAP,
  SEND_START,
  createSender,
  exitDetail,
  rejectionDetail,
  sendDetailText,
  sendReduce,
} from "../makiba-screen/send.js";

const settings = () => ({ program: "/abs/makiba", on: "wsl", prefix: [] });
const M = "Please take up example-org/loom#1167.";

function senderWith(answer) {
  const calls = [];
  const exec = async (program, args, opts) => {
    calls.push({ program, args, opts });
    if (answer instanceof Error) throw answer;
    return answer;
  };
  return { sender: createSender({ exec, settings }), calls };
}

test("a refused send carries the first line of makiba's stderr, and runs once", async () => {
  const { sender, calls } = senderWith({
    code: 1,
    stdout: "",
    stderr: "\ndenied: no valid key (the person's key is not readable here)\nmore detail\n",
  });
  const got = await sender.send(M);
  assert.equal(got.ok, false);
  assert.equal(got.detail, "denied: no valid key (the person's key is not readable here)");
  assert.equal(calls.length, 1, "nothing more is run");
});

test("with no stderr the detail is stdout's first line, else the exit code", () => {
  assert.equal(exitDetail({ code: 2, stdout: "  usage: makiba send ...  \nx", stderr: "   \n" }), "usage: makiba send ...");
  assert.equal(exitDetail({ code: 3, stdout: "", stderr: "" }), "exit 3");
  assert.equal(exitDetail(undefined), "exit unknown");
});

test("a rejected exec (cannot start, unreachable, timed out) shows what is known", async () => {
  const { sender, calls } = senderWith(new Error("timed out after 20000 ms"));
  const got = await sender.send(M);
  assert.equal(got.ok, false);
  assert.equal(got.detail, "the run did not complete: timed out after 20000 ms");
  assert.equal(calls.length, 1);
  assert.equal(rejectionDetail(""), "the run did not complete");
});

test("the detail is one line of plain text, cut to DETAIL_CAP", () => {
  const long = "x".repeat(DETAIL_CAP + 50);
  const cut = exitDetail({ code: 1, stdout: "", stderr: long });
  assert.equal(cut, `${"x".repeat(DETAIL_CAP)}…`);
  const ctl = exitDetail({ code: 1, stdout: "", stderr: "a\tb\u001b[31mred\u0007" });
  assert.ok(!/[\u0000-\u001f\u007f]/.test(ctl), JSON.stringify(ctl));
  assert.ok(!exitDetail({ code: 1, stdout: "", stderr: "one\rtwo" }).includes("two"));
});

test("a sent message shows no detail", async () => {
  const { sender } = senderWith({ code: 0, stdout: "sent\n", stderr: "warning\n" });
  const got = await sender.send(M);
  assert.equal(got.ok, true);
  assert.equal(got.detail, undefined);
  assert.equal(sendDetailText({ ok: true, message: M, detail: "x" }), null);
});

test("sendReduce keeps the failure's detail with what is shown", () => {
  let s = SEND_START;
  const p = sendReduce(s, { type: "press", message: M, conv: null });
  s = p.state;
  s = sendReduce(s, { type: "done", id: p.commands[0].id, ok: false, detail: "denied: no valid key" }).state;
  assert.deepEqual(s.shown, { ok: false, message: M, detail: "denied: no valid key" });
  assert.equal(sendDetailText(s.shown), "denied: no valid key");
  const q = sendReduce(s, { type: "press", message: M, conv: null });
  const ok = sendReduce(q.state, { type: "done", id: q.commands[0].id, ok: true, detail: "ignored" }).state;
  assert.deepEqual(ok.shown, { ok: true, message: M }, "a send that went through has no detail");
  assert.equal(sendDetailText(null), null);
});

test("main.js passes the detail into the memory and draws it under the failed line", () => {
  const src = readFileSync(new URL("../makiba-screen/main.js", import.meta.url), "utf8");
  assert.match(src, /type: "done", id: command\.id, ok: result\.ok === true, detail: result\.detail \}/);
  const start = src.indexOf("  renderSendLine(words) {");
  const body = src.slice(start, src.indexOf("\n  }\n", start));
  assert.match(body, /sendDetailText\(shown\)/);
  assert.match(body, /this\.line\(detail, /, "drawn as plain text");
  assert.equal((src.match(/\.send\(/g) || []).length, 1, "still one send");
});

test("Unicode line separators and C1 controls do not reach the shown line", () => {
  for (const sep of [" ", " ", "\u0085", "\u000b", "\u000c"]) {
    const got = sendDetailText({ ok: false, message: M, detail: `first${sep}second` });
    assert.equal(got, "first", JSON.stringify(sep));
  }
  const c1 = exitDetail({ code: 1, stdout: "", stderr: "a\u0090b\u009bc" });
  assert.ok(!/[\u0080-\u009f]/.test(c1), JSON.stringify(c1));
});
