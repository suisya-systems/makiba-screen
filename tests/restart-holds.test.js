// Issue #180: while Restart runs, no answer and no approval is offered or run,
// as while an update runs. A confirmation of one that is open when "Restart
// now" is pressed closes, and a check that comes back meanwhile runs nothing.
// Drawn by main.js through the update's stand-in (tests/update-stand-in/), at
// one column and at 1440 px, in English and in Japanese.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

register("./update-stand-in/loader.mjs", import.meta.url);
const host = await import("./update-stand-in/host.mjs");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");

const json = (name) => JSON.parse(readFileSync(new URL(`./fixtures/${name}.json`, import.meta.url), "utf8"));
const fixture = (name) => json(name).model;
const THEME = { foreground: "#000000", muted: "#666666", blocked: "#aa0000", border: "#cccccc", background: "#ffffff", hover: "#eeeeee" };
const PROGRAM = "/abs/stand-in-makiba";
const RUNNING = "Restarting makibad…";
const RESTART = [PROGRAM, "restart"];
// The proposed range of the range-approve fixtures.
const RANGE = 118;

// The band with the fault Restart stands beside, an answer, a merge, a
// proposed range, a registration and an update.
function crowded(lang) {
  const d = json(`model-update-${lang}`);
  d.model.band = fixture("model-interface-2-org-fault").band;
  d.model.answers = fixture("model-interface-2-answers-ranges").answers;
  d.model.answers.entries = d.model.answers.entries.slice(0, 1);
  d.model.merges = fixture("model-merges-c51dc2f-en").merges.slice(0, 1);
  d.model.ranges = fixture(`model-range-approve-eaa95bb-${lang}`).ranges;
  d.model.setups = fixture(`model-setups-${lang}`).setups;
  return d;
}

// The three confirmations: how each opens, its send, and for an approval the
// line its check returns.
const acts = (d) => {
  const answer = d.model.answers.entries[0].id;
  const merge = d.model.merges[0].id;
  return [
    { name: "answer", press: `answer-yes:${answer}`, send: "act-yes", cancel: "act-cancel" },
    { name: "range", press: `range-approve:${RANGE}`, send: "range-send", cancel: "range-cancel", id: RANGE, line: `makiba range approve ${RANGE} --read 100629 --mode acceptance` },
    { name: "merge", press: `merge-approve:${merge}`, send: "merge-send", cancel: "merge-cancel", id: merge, line: `makiba merge approve ${merge}` },
  ];
};
const OFFERS = [/^control-answer-(yes|no):/, /^control-range-approve:/, /^control-merge-approve:/, /^control-setup-approve:/, /^control-update-open$/];
const SENDS = [/^control-(act|range|merge|setup|update)-(yes|send|cancel)$/];

async function open(d, width) {
  host.setModels(JSON.stringify(d));
  host.setTheme(THEME);
  host.setConfirm(() => null);
  host.setApprove(() => ({ code: 0, stdout: "", stderr: "" }));
  host.calls.length = 0;
  host.inputs.length = 0;
  host.keyboard.holder = null;
  globalThis.localStorage = { getItem: () => JSON.stringify({ program: PROGRAM, prefixText: "" }), setItem() {} };
  const spawned = [];
  const cx = {
    notify() {},
    focus_handle: () => host.focusHandle(),
    timer: { every() {} },
    bind_keys() {},
    stop_propagation() {},
    spawn(f) {
      spawned.push(f(cx));
    },
  };
  host.setCx(cx);
  const screen = new MakibaScreen();
  screen.init({}, cx);
  // The first task spawned waits on herdr-app's next command forever.
  let done = 1;
  const settle = async () => {
    while (done < spawned.length) {
      const now = spawned.length;
      await Promise.all(spawned.slice(done, now));
      done = now;
    }
  };
  await settle();
  screen.screenWidth = width;
  const render = () => {
    host.drawn.byId.clear();
    host.drawn.keyDown.length = 0;
    host.drawn.actions.clear();
    return screen.render(cx);
  };
  const texts = () => host.placedTexts(render());
  const has = (id) => (render(), host.drawn.byId.has(`control-${id}`));
  const drawnIds = () => (render(), [...host.drawn.byId.keys()]);
  // The press of a control as drawn now, to be made now or later.
  const pressOf = (id) => {
    render();
    const f = host.drawn.byId.get(`control-${id}`);
    assert.equal(typeof f, "function", `${id} is drawn with a click handler`);
    return () => f({}, cx);
  };
  const click = (id) => pressOf(id)();
  const refresh = () => screen.refresh(cx);
  // The one field drawn besides the settings' program and prefix, or the
  // answer's note.
  const type = (v) => {
    const fields = host.drawnInputs(render()).filter((f) => f !== host.inputs[0] && f !== host.inputs[1]);
    assert.equal(fields.length, 1, "one field to type in");
    host.keyboard.holder = null;
    fields[0].focus();
    fields[0].edit(v);
  };
  return { settle, texts, has, drawnIds, pressOf, click, refresh, type };
}

const verbs = () => host.calls.filter((c) => !(c.args[0] === "screen" && c.args[1] === "model")).map((c) => [c.program, ...c.args]);
const ran = () => verbs().filter((v) => !(v[1] === "screen" && v[2] === "confirm"));
const turn = () => new Promise((r) => setImmediate(r));
const answerLine = (line) => ({ code: 0, stdout: JSON.stringify({ interface: 2, line }), stderr: "" });

// "Restart now" is pressed, and the run stays out until `finish` is called.
function restartNow(s) {
  let end;
  host.setApprove(() => new Promise((r) => (end = r)));
  s.click("restart-yes");
  return async (code = 0) => {
    await turn();
    end({ code, stdout: "", stderr: code === 0 ? "" : "makiba: stand-in: no restart" });
    await s.settle();
  };
}

function nothingOf(s, patterns, when) {
  const ids = s.drawnIds();
  for (const re of patterns) assert.deepEqual(ids.filter((id) => re.test(id)), [], `${re} is not offered ${when}`);
}
function allOf(s, patterns, when) {
  const ids = s.drawnIds();
  for (const re of patterns) assert.ok(ids.some((id) => re.test(id)), `${re} is offered ${when}`);
}

for (const lang of ["en", "ja"]) {
  for (const width of [null, 1440]) {
    const at = `${lang}, width ${width}`;
    const d = crowded(lang);

    test(`${at}: while Restart runs no answer or approval is offered; all are back when it ends`, async () => {
      for (const code of [0, 1]) {
        const s = await open(d, width);
        allOf(s, OFFERS, "before");
        s.click("restart");
        const finish = restartNow(s);
        assert.ok(s.texts().includes(RUNNING));
        nothingOf(s, [...OFFERS, ...SENDS], "while Restart runs");
        // The merge card still says what it waits for, as plain words.
        assert.ok(s.texts().includes(d.model.merges[0].approve.words));
        host.setModels(JSON.stringify(d));
        s.refresh();
        await turn();
        nothingOf(s, OFFERS, "after a read while Restart runs");
        await finish(code);
        allOf(s, OFFERS, `after Restart ended with ${code}`);
        assert.deepEqual(verbs(), [RESTART]);
      }
    });

    test(`${at}: a press drawn before Restart ran opens nothing while it runs`, async () => {
      for (const act of acts(d)) {
        const s = await open(d, width);
        const late = s.pressOf(act.press);
        s.click("restart");
        const finish = restartNow(s);
        late();
        nothingOf(s, SENDS, `after a late ${act.name} press`);
        await finish();
        nothingOf(s, SENDS, `once Restart ended, after a late ${act.name} press`);
        assert.deepEqual(verbs(), [RESTART]);
      }
    });

    test(`${at}: "Restart now" closes an open answer or approval confirmation, and it sends nothing`, async () => {
      for (const act of acts(d)) {
        for (const first of ["the confirmation", "Restart"]) {
          const s = await open(d, width);
          if (first === "Restart") s.click("restart");
          s.click(act.press);
          s.type(act.id === undefined ? "a note" : String(act.id));
          const late = s.pressOf(act.send);
          if (first !== "Restart") s.click("restart");
          assert.ok(s.has(act.send), `${act.name}: still open before "Restart now" (${first} first)`);
          const finish = restartNow(s);
          assert.ok(!s.has(act.send) && !s.has(act.cancel), `${act.name} closed (${first} first)`);
          assert.equal(host.keyboard.holder, "root", `${act.name}: the keys are with the screen again`);
          late();
          await finish();
          assert.ok(!s.has(act.send), `${act.name} does not come back`);
          assert.ok(s.has(act.press), `${act.name} is offered again`);
          assert.deepEqual(verbs(), [RESTART]);
        }
      }
    });

    test(`${at}: an approval's check that comes back while Restart runs runs nothing`, async () => {
      for (const act of acts(d).filter((a) => a.line !== undefined)) {
        const s = await open(d, width);
        let line;
        host.setConfirm(() => new Promise((r) => (line = r)));
        s.click("restart");
        s.click(act.press);
        s.type(String(act.id));
        s.click(act.send);
        await turn();
        const finish = restartNow(s);
        line(answerLine(act.line));
        await turn();
        assert.deepEqual(ran(), [RESTART], `${act.name} did not run`);
        // Its confirmation is back; its send does nothing until Restart ends.
        const checks = verbs().length;
        s.click(act.send);
        await turn();
        assert.equal(verbs().length, checks, `${act.name}: no new check while Restart runs`);
        await finish();
        assert.deepEqual(ran(), [RESTART], `${act.name} did not run by itself afterwards`);
      }
    });
  }
}
