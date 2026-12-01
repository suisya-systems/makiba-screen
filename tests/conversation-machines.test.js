// Host re-check of PR #21: the screen runs makiba on the person's own
// environment (machine "wsl", so sends carry the person's key), while the
// secretary's terminal lives in the makiba core (address "makiba/..."). The
// panel looks for the secretary among herdr-app's terminals() of every
// machine (herdr.d.ts: "Every core terminal ..." with machine-qualified
// addresses), so one machine setting serves reading, sending and the panel.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { PANEL_START, findSecretary, panelReduce, panelLine } from "../makiba-screen/conversation.js";

const SECRETARY = "makiba/t1h9";
const TERMINALS = [
  { name: "shell", address: "wsl/t4" },
  { name: "secretary", address: SECRETARY },
  { name: "worker", address: "makiba/t2" },
];
const SCREEN = { pane: "s1", tab: "tab-a", terminal: null, mod: "makiba-screen" };

test("the secretary is found on the makiba core whatever machine the screen reads on", () => {
  assert.deepEqual(findSecretary(TERMINALS, "secretary"), { ok: true, found: true, address: SECRETARY });
  assert.deepEqual(findSecretary([{ name: "secretary", address: "t9" }], "secretary"), {
    ok: true,
    found: true,
    address: "t9",
  });
  assert.deepEqual(findSecretary(TERMINALS, "nobody"), { ok: true, found: false });
  assert.deepEqual(findSecretary(TERMINALS, null), { ok: true, found: false });
});

test("a name on several machines is refused and says where", () => {
  const two = [...TERMINALS, { name: "secretary", address: "wsl/t8" }];
  const got = findSecretary(two, "secretary");
  assert.equal(got.ok, false);
  assert.ok(got.error.includes("makiba") && got.error.includes("wsl"), got.error);
  const local = findSecretary([...TERMINALS, { name: "secretary", address: "t3" }], "secretary");
  assert.equal(local.ok, false);
  assert.ok(local.error.includes("this computer"), local.error);
  assert.equal(findSecretary(undefined, "secretary").ok, false);
  assert.equal(findSecretary([{ name: "secretary", address: "" }], "secretary").ok, false);
});

test("with the machine wsl picked, Open is drawn and opens the makiba core's secretary", () => {
  const conversation = { ok: true, name: "secretary", words: { open: "Open", close: "Close", half: "Half", whole: "Whole", inTerminal: "in terminal", where: "terminal secretary" } };
  const line = panelLine({
    conversation,
    terminal: findSecretary(TERMINALS, "secretary"),
    state: PANEL_START.panel,
    available: true,
    words: null,
  });
  assert.notEqual(line.kind, "in_terminal", "Open is offered");
  assert.ok(line.controls.some((c) => c.id === "open"));

  const out = panelReduce(PANEL_START, {
    type: "press",
    id: "open",
    name: "secretary",
    on: "wsl",
    terminals: TERMINALS,
    panes: [SCREEN],
    screenHeight: 600,
  });
  const steps = out.commands.flatMap((c) => c.steps);
  assert.ok(steps.length > 0, "the open runs");
  assert.ok(steps.every((s) => s.args.terminal === undefined || s.args.terminal === SECRETARY), JSON.stringify(steps));
});

test("main.js's panel line looks on every machine, not on the reading machine", () => {
  const src = readFileSync(new URL("../makiba-screen/main.js", import.meta.url), "utf8");
  assert.match(src, /return findSecretary\(listTerminals\(\), s\.view\.conversation\.name\);/);
  assert.ok(!/findTerminal\(/.test(src));
  const conv = readFileSync(new URL("../makiba-screen/conversation.js", import.meta.url), "utf8");
  assert.equal((conv.match(/findSecretary\(event\.terminals, event\.name\)/g) || []).length, 1, "the open press");
  assert.equal((conv.match(/findSecretary\(c\.terminals, c\.name\)/g) || []).length, 1, "a read during an open");
});

test("a name on several machines is shown on the panel line, naming them", () => {
  const conversation = { ok: true, name: "secretary", words: { open: "Open", close: "Close", half: "Half", whole: "Whole", inTerminal: "in terminal", where: "terminal secretary" } };
  const two = [...TERMINALS, { name: "secretary", address: "wsl/t8" }];
  const line = panelLine({ conversation, terminal: findSecretary(two, "secretary"), state: PANEL_START.panel, available: true, words: null });
  assert.equal(line.kind, "in_terminal");
  assert.deepEqual(line.controls, []);
  assert.ok(line.error.includes("makiba") && line.error.includes("wsl"), line.error);
  const none = panelLine({ conversation, terminal: { ok: true, found: false }, state: PANEL_START.panel, available: true, words: null });
  assert.equal(none.error, null, "no terminal of that name is not an error");
  const src = readFileSync(new URL("../makiba-screen/main.js", import.meta.url), "utf8");
  assert.match(src, /this\.line\(line\.error, t\.blocked\)/, "main.js draws it");
});
