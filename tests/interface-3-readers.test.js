// Issue #266: every reader of makiba's screen outputs (history, and the
// confirmed line of merge approve and range approve; the screen model's reader
// is in interface-3.test.js) accepts interface 3 only and refuses any other
// number, interface 2 included, with the words "this screen reads 3".
// Runs under `node --test` with no herdr-app.
import { test } from "node:test";
import assert from "node:assert/strict";

import { readHistory } from "../makiba-screen/history.js";
import { readCheck as readMergeCheck } from "../makiba-screen/merge-approve.js";
import { readCheck as readRangeCheck } from "../makiba-screen/range-approve.js";

const ok = (stdout) => ({ code: 0, stdout, stderr: "" });
const LINE = "makiba merge approve 512";

test("the history reader reads 3 and refuses the rest, 2 included", () => {
  const a = readHistory(ok(JSON.stringify({ interface: 3, task: "loom-7", history: [] })), "loom-7");
  assert.equal(a.ok, true, "interface 3");
  for (const n of [1, 2, 4]) {
    const b = readHistory(ok(JSON.stringify({ interface: n, task: "loom-7", history: [] })), "loom-7");
    assert.equal(b.ok, false, `interface ${n}`);
    assert.equal(b.message, `interface ${n}, this screen reads 3`);
  }
});

for (const [name, readCheck] of [["merge", readMergeCheck], ["range", readRangeCheck]]) {
  test(`the ${name} approve check reads 3 and refuses the rest, 2 included`, () => {
    assert.deepEqual(readCheck(ok(JSON.stringify({ interface: 3, line: LINE }))), { ok: true, line: LINE });
    for (const n of [1, 2, 4]) {
      const a = readCheck(ok(JSON.stringify({ interface: n, line: LINE })));
      assert.equal(a.ok, false, `interface ${n}`);
      assert.equal(a.detail, `interface ${n}, this screen reads 3`);
    }
    assert.equal(readCheck(ok('"x"')).detail, "interface none, this screen reads 3");
  });
}
