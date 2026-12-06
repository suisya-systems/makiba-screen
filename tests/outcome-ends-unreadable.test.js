// Issue #121, diff review round 1: a read whose answers list or band cannot
// be read says nothing about what is gone, so it never ends a success
// outcome line. A model with no answers.entries array, or with an
// unreadable band, keeps "Answered entry 307: yes." and the restart's
// success line; a later readable read without the act ends them. Runs
// main.js under node through tests/merge-approve-click-stand-in.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

import { readAnswerActs } from "../makiba-screen/acts.js";
import * as acts from "../makiba-screen/acts.js";

register("./merge-approve-click-stand-in/loader.mjs", import.meta.url);
const host = await import("./merge-approve-click-stand-in/host.mjs");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");

const fixture = (name) => JSON.parse(readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8"));
const THEME = { foreground: "#000", muted: "#666", blocked: "#a00", border: "#ccc", background: "#fff", hover: "#eee" };

const flush = async () => {
  for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r));
};

async function readScreen(first) {
  host.setModels(JSON.stringify(first));
  host.setTheme(THEME);
  host.setApprove(() => ({ code: 0, stdout: "", stderr: "" }));
  host.setConfirmWait(null);
  host.calls.length = 0;
  host.inputs.length = 0;
  host.keyboard.holder = null;
  globalThis.localStorage = { getItem: () => JSON.stringify({ program: "/abs/stand-in-makiba", prefixText: "" }), setItem() {} };
  const cx = {
    notify() {},
    focus_handle: () => host.focusHandle(),
    timer: { every() {} },
    bind_keys() {},
    stop_propagation() {},
    spawn(f) {
      f(cx);
    },
  };
  host.setCx(cx);
  const screen = new MakibaScreen();
  screen.init({}, cx);
  await flush();
  host.focusHandle().focus();
  const render = () => {
    host.drawn.byId.clear();
    host.drawn.keyDown.length = 0;
    host.drawn.actions.clear();
    return host.placedTexts(screen.render(cx));
  };
  const click = (id) => {
    const f = host.drawn.byId.get(`control-${id}`);
    assert.equal(typeof f, "function", `${id} is drawn with a click handler`);
    f({}, cx);
  };
  const refresh = async () => {
    screen.refresh(cx);
    await flush();
  };
  return { screen, render, click, refresh };
}

const count = (texts, s) => texts.filter((x) => x === s).length;

test("readAnswerList: null with no readable answers list, readAnswerActs's list otherwise", () => {
  assert.equal(typeof acts.readAnswerList, "function");
  assert.equal(acts.readAnswerList({ answers: {} }), null);
  assert.equal(acts.readAnswerList({}), null);
  assert.equal(acts.readAnswerList(null), null);
  const model = fixture("model-interface-2-answers-ranges.json").model;
  assert.deepEqual(acts.readAnswerList(model), readAnswerActs(model));
  assert.deepEqual(acts.readAnswerList({ answers: { entries: [] } }), []);
});

for (const width of [null, 1440]) {
  test(`width ${width}: a model with no answers list does not end an answer's success line`, async () => {
    const doc = fixture("model-interface-2-answers-ranges.json");
    const sc = await readScreen(doc);
    sc.screen.screenWidth = width;
    const gone = structuredClone(doc);
    gone.model.answers.entries = [];
    const unreadable = structuredClone(doc);
    delete unreadable.model.answers.entries;
    host.setAnswer(() => {
      host.setModels(JSON.stringify(gone));
      return { code: 0, stdout: "", stderr: "" };
    });
    sc.render();
    sc.click("answer-yes:307");
    sc.render();
    sc.click("act-yes");
    await flush();
    assert.ok(count(sc.render(), "Answered entry 307: yes.") >= 1, "drawn after the owed read");
    host.setModels(JSON.stringify(unreadable));
    await sc.refresh();
    assert.ok(count(sc.render(), "Answered entry 307: yes.") >= 1, "an unreadable answers list ends nothing");
    host.setModels(JSON.stringify(gone));
    await sc.refresh();
    assert.equal(count(sc.render(), "Answered entry 307: yes."), 0, "a readable read without the entry ends it");
  });

  test(`width ${width}: a model with an unreadable band does not end a restart's success line`, async () => {
    const doc = fixture("model-interface-2-org-fault.json");
    const sc = await readScreen(doc);
    sc.screen.screenWidth = width;
    const gone = structuredClone(doc);
    gone.model.band.rows = [];
    gone.model.band.shown = [];
    const unreadable = structuredClone(doc);
    delete unreadable.model.band.rows;
    sc.screen.restarter = {
      async run() {
        host.setModels(JSON.stringify(gone));
        return { ok: true, detail: "" };
      },
    };
    const line = "Restarted makibad onto the installed binary.";
    sc.render();
    sc.click("restart");
    sc.render();
    sc.click("restart-yes");
    await flush();
    assert.equal(count(sc.render(), line), 1, "drawn after the owed read");
    host.setModels(JSON.stringify(unreadable));
    await sc.refresh();
    assert.equal(count(sc.render(), line), 1, "an unreadable band ends nothing");
    host.setModels(JSON.stringify(gone));
    await sc.refresh();
    assert.equal(count(sc.render(), line), 0, "a readable read without the row ends it");
  });
}
