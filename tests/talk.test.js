// Issue #137: the field's memory (talk.js), where a read lands while a message is out.
import { test } from "node:test";
import assert from "node:assert/strict";
import { TALK_START, talkReduce } from "../makiba-screen/talk.js";

const target = { kind: "discuss", n: 402 };
function sending() {
  const open = talkReduce(TALK_START, { type: "open", target, text: "" }).state;
  return talkReduce(open, { type: "send", template: "Question 402:", text: "a text" }).state;
}

test("a question gone while its message is out closes the field when the message was not sent", () => {
  let s = sending();
  s = talkReduce(s, { type: "read", live: () => false }).state;
  assert.equal(s.phase, "sending");
  s = talkReduce(s, { type: "done", n: s.n, ok: false }).state;
  assert.equal(s.phase, "idle");
  assert.equal(s.target, null);
});

test("a question that came back, or never left, keeps the field when the message was not sent", () => {
  for (const reads of [[true], [false, true]]) {
    let s = sending();
    for (const live of reads) s = talkReduce(s, { type: "read", live: () => live }).state;
    s = talkReduce(s, { type: "done", n: s.n, ok: false }).state;
    assert.equal(s.phase, "confirming");
    assert.deepEqual(s.target, target);
  }
});
