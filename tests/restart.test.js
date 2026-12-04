// Issue #48: beside the binary_replaced fault of the organization band, the
// screen shows how to restart makiba in the person's login shell. The text
// is constant and the screen runs nothing (makiba refuses down/up from
// herdr-core's environment; the owner chose a hint, text only).
//
// main.js cannot be imported under node (herdr-app's modules): its wiring is
// checked on its text, as the other tests do.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { readAnswer } from "../makiba-screen/answer.js";
import { readBand } from "../makiba-screen/frame.js";
import { RESTART_KIND, RESTART_HINT, restartHint } from "../makiba-screen/restart.js";

const here = dirname(fileURLToPath(import.meta.url));
const fixture = (name) => readFileSync(join(here, "fixtures", name), "utf8");
const mainText = readFileSync(join(here, "..", "makiba-screen", "main.js"), "utf8");

test("the hint is the constant line the owner approved", () => {
  assert.equal(RESTART_KIND, "binary_replaced");
  assert.equal(RESTART_HINT, "To restart, type in your login shell: makiba down, then makiba up");
});

test("the recorded binary_replaced row gets the hint", () => {
  const answer = readAnswer({ code: 0, stdout: fixture("model-interface-2-org-fault.json"), stderr: "" });
  assert.equal(answer.ok, true);
  const band = readBand(answer.model);
  assert.equal(band.ok, true);
  assert.equal(band.hidden, false);
  assert.deepEqual(
    band.rows.map((r) => restartHint(r)),
    [RESTART_HINT],
  );
});

test("other kinds, and rows without an own kind, get no hint", () => {
  assert.equal(restartHint({ kind: "door_down" }), null);
  assert.equal(restartHint({ kind: "binary_replaced_x" }), null);
  assert.equal(restartHint({ kind: "" }), null);
  assert.equal(restartHint({}), null);
  assert.equal(restartHint(Object.create({ kind: "binary_replaced" })), null);
  assert.equal(restartHint(null), null);
  assert.equal(restartHint(undefined), null);
  assert.equal(restartHint("binary_replaced"), null);
});

test("main.js draws the hint from restart.js", () => {
  assert.match(mainText, /from "\.\/restart\.js"/);
  assert.match(mainText, /restartHint\(/);
});
