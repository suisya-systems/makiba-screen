// Tests of the reading and checking of `makiba screen model` (Issue #3).
// Runs under `node --test` with no herdr-app and no dependency.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import {
  EXPECTED_INTERFACE,
  MODEL_ARGS,
  MODEL_PARTS,
  parsePrefix,
  planRun,
  describeRun,
  readAnswer,
  readRejection,
  summarize,
  createRefresher,
  loadSettings,
  saveSettings,
  SETTINGS_KEY,
} from "../makiba-screen/answer.js";

const here = dirname(fileURLToPath(import.meta.url));
const fixture = (name) => readFileSync(join(here, "fixtures", name), "utf8");
const ran = (stdout, code = 0, stderr = "") => ({ code, stdout, stderr });

test("the screen reads interface 2 and the constant verb", () => {
  assert.equal(EXPECTED_INTERFACE, 2);
  assert.deepEqual([...MODEL_ARGS], ["screen", "model"]);
  assert.equal(MODEL_PARTS.length, 13);
});

test("an interface 2 model is read and summarized", () => {
  const a = readAnswer(ran(fixture("model-interface-2.json")));
  assert.equal(a.ok, true);
  assert.equal(a.interface, 2);
  const s = summarize(a.model);
  assert.equal(s.topPresent, true);
  assert.deepEqual(s.top.slice(0, 4), [
    ["makibad", "answers"],
    ["running", "3"],
    ["waiting_on_you", "1"],
    ["failed", "0"],
  ]);
  assert.equal(s.top[4][0], "where");
  assert.match(s.top[4][1], /^\{"running":"Workers"/);
  assert.deepEqual(
    s.parts.map((p) => p.name),
    ["answers", "band", "failures", "conv", "ranges", "others", "others_more", "ready", "one_off", "pull_requests", "views", "projects"],
  );
  assert.deepEqual(s.parts.filter((p) => !p.present).map((p) => p.name), ["others_more"]);
});

test("an interface 1 model is an error, never current data", () => {
  const a = readAnswer(ran(fixture("model-interface-1.json")));
  assert.equal(a.ok, false);
  assert.equal(a.kind, "interface");
  assert.match(a.message, /interface 1, this screen reads 2/);
  assert.equal(a.model, undefined);
});

test("an answer without an interface number is an error", () => {
  assert.equal(readAnswer(ran('{"model": {}}')).kind, "shape");
  assert.equal(readAnswer(ran('{"interface": "2", "model": {}}')).kind, "shape");
  assert.equal(readAnswer(ran("[2]")).kind, "shape");
  assert.equal(readAnswer(ran('{"interface": 2}')).kind, "shape");
});

test("a non-JSON answer is an error", () => {
  const a = readAnswer(ran(fixture("not-json.txt")));
  assert.equal(a.ok, false);
  assert.equal(a.kind, "not_json");
});

test("a non-zero exit is an error with its stderr, even with JSON on stdout", () => {
  const a = readAnswer(ran(fixture("model-interface-2.json"), 1, "makiba: cannot read the state\n"));
  assert.equal(a.ok, false);
  assert.equal(a.kind, "exit");
  assert.equal(a.message, "exit 1: makiba: cannot read the state");
});

test("a rejected exec is an error", () => {
  const a = readRejection(new Error("timed out"));
  assert.equal(a.ok, false);
  assert.equal(a.kind, "rejected");
  assert.match(a.message, /timed out/);
});

test("the run is planned from the program, machine and prefix as an argument vector", () => {
  assert.deepEqual(planRun({ program: "/usr/local/bin/makiba", on: null, prefix: [] }), {
    ok: true,
    run: { program: "/usr/local/bin/makiba", args: ["screen", "model"], on: null },
  });
  const p = planRun({ program: "/home/u/bin/makiba", on: "base", prefix: ["wsl.exe", "-e"] });
  assert.deepEqual(p.run, { program: "wsl.exe", args: ["-e", "/home/u/bin/makiba", "screen", "model"], on: "base" });
  assert.equal(describeRun(p.run), "on base: wsl.exe -e /home/u/bin/makiba screen model");
  assert.equal(describeRun({ program: "/a b/makiba", args: ["screen", "model"], on: null }), '"/a b/makiba" screen model');
});

test("a program that is not an absolute path is refused before any run", () => {
  assert.equal(planRun({ program: "makiba", on: null, prefix: [] }).ok, false);
  assert.equal(planRun({ program: "", on: null, prefix: [] }).ok, false);
  assert.equal(planRun({ program: "/m", on: null, prefix: ["ok", ""] }).ok, false);
  assert.equal(planRun({ program: "/m", on: "", prefix: [] }).ok, false);
});

test("the prefix field is read as a JSON array of strings", () => {
  assert.deepEqual(parsePrefix(""), { ok: true, prefix: [] });
  assert.deepEqual(parsePrefix(' ["wsl.exe", "-e"] '), { ok: true, prefix: ["wsl.exe", "-e"] });
  assert.equal(parsePrefix("wsl.exe -e").ok, false);
  assert.equal(parsePrefix('["a", 1]').ok, false);
});

function heldExec() {
  const calls = [];
  let release;
  const exec = (program, args, opts) => {
    calls.push({ program, args, opts });
    return new Promise((resolve, reject) => {
      release = { resolve, reject };
    });
  };
  return { exec, calls, release: () => release };
}

const settings = () => ({ program: "/opt/makiba", on: null, prefix: [] });

test("a refresh while a run is in flight starts no second run", async () => {
  const h = heldExec();
  const r = createRefresher({ exec: h.exec, settings });
  const first = r.refresh();
  const second = r.refresh();
  assert.equal(first, second);
  assert.equal(r.running, true);
  await Promise.resolve();
  assert.equal(h.calls.length, 1);
  assert.deepEqual(h.calls[0].program, "/opt/makiba");
  assert.deepEqual(h.calls[0].args, ["screen", "model"]);
  assert.equal(typeof h.calls[0].opts.timeout, "number");
  assert.equal("on" in h.calls[0].opts, false);
  h.release().resolve(ran(fixture("model-interface-2.json")));
  const out = await first;
  assert.equal(out.answer.ok, true);
  assert.equal(out.ran, "/opt/makiba screen model");
  assert.equal(r.running, false);
  r.refresh();
  await Promise.resolve();
  assert.equal(h.calls.length, 2);
});

test("a rejected run is reported once, with no retry", async () => {
  const h = heldExec();
  const r = createRefresher({ exec: h.exec, settings: () => ({ program: "/opt/makiba", on: "base", prefix: [] }) });
  const p = r.refresh();
  await Promise.resolve();
  h.release().reject(new Error("machine unreachable"));
  const out = await p;
  assert.equal(out.answer.kind, "rejected");
  assert.equal(out.ran, "on base: /opt/makiba screen model");
  await new Promise((res) => setTimeout(res, 20));
  assert.equal(h.calls.length, 1);
  assert.equal(h.calls[0].opts.on, "base");
});

test("settings that do not plan a run make no exec call", async () => {
  const h = heldExec();
  const r = createRefresher({ exec: h.exec, settings: () => ({ program: "makiba", on: null, prefix: [] }) });
  const out = await r.refresh();
  assert.equal(out.answer.kind, "settings");
  assert.equal(out.ran, null);
  assert.equal(h.calls.length, 0);
});

test("settings are kept under the mod's own key and unreadable ones give defaults", () => {
  const store = new Map();
  const storage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  const defaults = { program: "", on: null, prefixText: "" };
  assert.deepEqual(loadSettings(storage), defaults);
  assert.equal(saveSettings(storage, { program: "/opt/makiba", on: "base", prefixText: '["wsl.exe"]' }), true);
  assert.ok(store.has(SETTINGS_KEY));
  assert.deepEqual(loadSettings(storage), { program: "/opt/makiba", on: "base", prefixText: '["wsl.exe"]' });
  store.set(SETTINGS_KEY, "{not json");
  assert.deepEqual(loadSettings(storage), defaults);
  const throwing = { getItem: () => { throw new Error("denied"); }, setItem: () => { throw new Error("denied"); } };
  assert.deepEqual(loadSettings(throwing), defaults);
  assert.equal(saveSettings(throwing, defaults), false);
  assert.deepEqual(loadSettings(undefined), defaults);
});
