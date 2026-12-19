// Issue #261: every reader of makiba's screen outputs (history, and the
// confirmed line of merge approve and range approve) accepts interface 2 and
// 3 and refuses any other number, with the words "this screen reads 2 or 3".
// Runs under `node --test` with no herdr-app.
import { test } from "node:test";
import assert from "node:assert/strict";

import { readHistory } from "../makiba-screen/history.js";
import { readCheck as readMergeCheck } from "../makiba-screen/merge-approve.js";
import { readCheck as readRangeCheck } from "../makiba-screen/range-approve.js";

const ok = (stdout) => ({ code: 0, stdout, stderr: "" });
const LINE = "makiba merge approve 512";

test("the history reader accepts 2 and 3 and refuses the rest", () => {
  for (const n of [2, 3]) {
    const a = readHistory(ok(JSON.stringify({ interface: n, task: "loom-7", history: [] })), "loom-7");
    assert.equal(a.ok, true, `interface ${n}`);
  }
  for (const n of [1, 4]) {
    const a = readHistory(ok(JSON.stringify({ interface: n, task: "loom-7", history: [] })), "loom-7");
    assert.equal(a.ok, false, `interface ${n}`);
    assert.match(a.message, new RegExp(`interface ${n}, this screen reads 2 or 3`));
  }
});

for (const [name, readCheck] of [["merge", readMergeCheck], ["range", readRangeCheck]]) {
  test(`the ${name} approve check accepts 2 and 3 and refuses the rest`, () => {
    for (const n of [2, 3]) {
      assert.deepEqual(readCheck(ok(JSON.stringify({ interface: n, line: LINE }))), { ok: true, line: LINE }, `interface ${n}`);
    }
    for (const n of [1, 4]) {
      const a = readCheck(ok(JSON.stringify({ interface: n, line: null })));
      assert.equal(a.ok, false, `interface ${n}`);
      assert.match(a.detail, new RegExp(`interface ${n}, this screen reads 2 or 3`));
    }
    assert.match(readCheck(ok('"x"')).detail, /interface none, this screen reads 2 or 3/);
  });
}
