// Tests of the ready part and its "Ask to start" button (Issue #15), over a
// recorded answer of `makiba screen model` at interface 2
// (tests/fixtures/model-interface-2-answers-ranges.json, scrubbed: values
// only). Runs under `node --test` with no herdr-app.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { readAnswer } from "../makiba-screen/answer.js";
import { readyAskLine, controlAction } from "../makiba-screen/cards.js";
import { screenKey, tabKey } from "../makiba-screen/conversation.js";
import { READY_PARTS, readReady, readyControls, readyLine, readyRowAt } from "../makiba-screen/ready.js";

const here = dirname(fileURLToPath(import.meta.url));
const raw = readFileSync(join(here, "fixtures", "model-interface-2-answers-ranges.json"), "utf8");
const fresh = () => {
  const a = readAnswer({ code: 0, stdout: raw, stderr: "" });
  assert.equal(a.ok, true, "the fixture is a readable answer");
  return a.model;
};

test("the ready part: the model's heading and every row in the model's order", () => {
  const m = fresh();
  const r = readReady(m);
  assert.equal(r.ok, true);
  assert.deepEqual([...READY_PARTS], ["ready"]);
  assert.equal(r.heading, "95 Issues, not yet approved");
  assert.equal(r.rows.length, 95);
  assert.equal(r.rows.length, m.ready.rows.length);
  m.ready.rows.forEach((row, i) => {
    const got = r.rows[i];
    assert.equal(got.n, i);
    assert.ok(got.text.includes(row.ref), `row ${i} shows its ref`);
    assert.ok(got.text.includes(row.title), `row ${i} shows its title`);
  });
});

test("each row's button is labelled with the model's words and shows readyAskLine's line", () => {
  const m = fresh();
  const r = readReady(m);
  m.ready.rows.forEach((row, i) => {
    const got = r.rows[i];
    assert.equal(got.line, readyAskLine(row), `row ${i}`);
    assert.equal(typeof got.line, "string");
    assert.deepEqual(got.control, { id: `start:${i}`, label: "Ask to start" });
    assert.equal(readyLine(r, i), readyAskLine(row));
  });
  assert.equal(r.rows[0].line, "makiba send secretary 'Please take up example-org/loom#1167.'");
});

test("a line with no words shows the record name; a row with no line has no button", () => {
  const m = fresh();
  const rows = m.ready.rows;
  rows[0] = { ...rows[0], lines: [{ ...rows[0].lines[0], words: undefined }] };
  rows[1] = { ...rows[1], lines: [] };
  rows[2] = { ...rows[2], repo: "example-org/$(id)" };
  const r = readReady(m);
  assert.equal(r.ok, true);
  assert.equal(r.rows[0].control.label, "ready.ask");
  assert.equal(r.rows[1].line, null);
  assert.equal(r.rows[1].control, null);
  assert.equal(r.rows[2].control, null, "a repo that cannot make a line gives no button");
  assert.equal(readyLine(r, 1), null);
  const ids = readyControls(r).map((c) => c.id);
  assert.ok(!ids.includes("start:1") && !ids.includes("start:2"));
  assert.ok(ids.includes("start:0") && ids.includes("start:3"));
});

test("an unreadable ready part is an error, never an empty one", () => {
  const cases = [
    (m) => delete m.ready,
    (m) => (m.ready = []),
    (m) => (m.ready.rows = null),
    (m) => (m.ready.rows[4] = "loom#1"),
    (m) => delete m.ready.rows[4].title,
  ];
  cases.forEach((change, i) => {
    const m = fresh();
    change(m);
    assert.equal(readReady(m).ok, false, `case ${i + 1}`);
  });
  assert.deepEqual(readyControls(readReady({})), []);
});

test("the buttons' ids say what they do and run in row order", () => {
  const r = readReady(fresh());
  const controls = readyControls(r);
  assert.deepEqual(
    controls.map((c) => c.id),
    r.rows.map((_, i) => `start:${i}`),
  );
  assert.deepEqual(controlAction("start:3"), { kind: "start", n: 3 });
  for (const id of ["start", "start:", "start:-1", "start:03", "start:1:2"]) {
    assert.equal(controlAction(id), null, id);
  }
});

test("the keys reach and press the ready buttons after the other controls, and reveal their row", () => {
  const r = readReady(fresh());
  const controls = [{ id: "open", label: "Open" }, { id: "discuss:307", label: "d" }, { id: "change:68", label: "c" }, ...readyControls(r)];
  const last = controls.length - 1;
  const pressed = screenKey({ focused: true, controls, cursor: last, key: "enter" });
  assert.equal(pressed.press, "start:94");
  let cursor = 2;
  cursor = tabKey({ focused: true, controls, cursor, back: false }).cursor;
  assert.equal(controls[cursor].id, "start:0", "Tab after the range buttons reaches the first ready button");
  assert.equal(readyRowAt(controls, cursor), 0);
  assert.equal(readyRowAt(controls, last), 94);
  assert.equal(readyRowAt(controls, 1), null, "a cursor on another control scrolls no ready row");
});

test("main.js draws the ready part after the range rows from the tested descriptors; a press sends only through send.js", () => {
  const src = readFileSync(new URL("../makiba-screen/main.js", import.meta.url), "utf8");
  assert.match(src, /from "\.\/ready\.js"/);
  assert.match(src, /ready: readReady\(out\.answer\.model\)/, "the ready part is read from the raw model");
  const ranges = src.indexOf(".child(this.renderRanges(");
  const ready = src.indexOf(".child(this.renderReady(");
  assert.ok(ranges > 0 && ready > ranges, "the ready part is drawn after the range rows");
  assert.match(src, /this\.control\(r\.control\.id, r\.control\.label, false\)/, "buttons come from the row's control");
  assert.match(src, /pressMessage\(\{ cards: s\.cards, ready: s\.ready \}, action\)/, "a press's message comes from send.js");
  assert.ok(!/\bexec\(/.test(src), "main.js runs no program itself (sends go through send.js's sender)");
});
