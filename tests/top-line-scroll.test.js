// Issue #26, diff review round 1: the top line is a child of the root
// between the header and the settings, so "Ask to start" (revealBody)
// scrolls to the body one place further down when the top line is drawn.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import { rootBodyIndex } from "../makiba-screen/top.js";

const here = dirname(fileURLToPath(import.meta.url));

test("the body's index counts the panel line, the header, the top line and the settings", () => {
  assert.equal(rootBodyIndex(false, true), 3);
  assert.equal(rootBodyIndex(true, true), 4);
  assert.equal(rootBodyIndex(false, false), 2);
  assert.equal(rootBodyIndex(true, false), 3);
});

test("revealBody scrolls by rootBodyIndex, not a fixed index", () => {
  const main = readFileSync(join(here, "..", "makiba-screen", "main.js"), "utf8");
  const body = main.slice(main.indexOf("  revealBody() {"), main.indexOf("  }", main.indexOf("  revealBody() {")));
  assert.match(body, /scroll_to_item\(rootBodyIndex\(/);
  // The top line is drawn under the header only in the "ok" phase, the
  // same condition revealBody passes.
  assert.ok(main.includes('.when(s.phase === "ok", (el) => el.child(this.renderTop(s.view.top)))'));
  assert.match(body, /this\.state\.phase === "ok"/);
});
