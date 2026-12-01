// The band's counts must agree before it is hidden or cut (Issue #2, diff
// review round 1). Runs under `node --test` with no herdr-app.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import { readBand } from "../makiba-screen/frame.js";

const here = dirname(fileURLToPath(import.meta.url));
const raw = readFileSync(join(here, "fixtures", "model-interface-2-org-fault.json"), "utf8");
const band = () => JSON.parse(raw).model.band;

test("empty rows with a shown row is unreadable, not no fault", () => {
  const b = band();
  b.rows = [];
  const got = readBand({ band: b });
  assert.equal(got.ok, false);
  assert.match(got.error, /do not agree/);
});

test("empty rows with more above zero is unreadable, not no fault", () => {
  const b = band();
  b.rows = [];
  b.shown = [];
  b.more = 2;
  assert.equal(readBand({ band: b }).ok, false);
});

test("more that is not rows minus shown is unreadable", () => {
  const b = band();
  b.more = 1;
  assert.equal(readBand({ band: b }).ok, false);
  const c = band();
  c.rows = [c.rows[0], c.rows[0], c.rows[0]];
  c.shown = [c.rows[0], c.rows[0]];
  c.more = 0;
  assert.equal(readBand({ band: c }).ok, false);
});

test("more shown rows than rows is unreadable", () => {
  const b = band();
  b.shown = [b.shown[0], b.shown[0]];
  assert.equal(readBand({ band: b }).ok, false);
});

test("more unattended than more is unreadable", () => {
  const b = band();
  b.more_unattended = 1;
  assert.equal(readBand({ band: b }).ok, false);
});

test("a consistent band is still read", () => {
  const got = readBand({ band: band() });
  assert.equal(got.ok, true);
  assert.equal(got.rows.length, 1);
  const quiet = band();
  quiet.rows = [];
  quiet.shown = [];
  assert.deepEqual(readBand({ band: quiet }), { ok: true, hidden: true });
});
