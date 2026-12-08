// Issue #183: the answer card of a paused range whose entry has `resume`
// (makiba#1665) offers that control in the place of Answer yes and Answer no.
// Its confirmation takes the range's number typed; its send runs `makiba
// screen confirm`, then, only for the line `makiba range resume <n>`, those
// words and `--yes`, once. A card without the key is drawn as before. Drawn by
// main.js through the stand-in, at one column and at 1440 px, in English and in
// Japanese. The entries are built by hand from makiba's shape: no recording
// holds the key yet. Also the scrub rules for such a recording.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";
import { scrub } from "../reference/makiba/scrub.js";

register("./resume-stand-in/loader.mjs", import.meta.url);
const host = await import("./resume-stand-in/host.mjs");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");

const json = (name) => JSON.parse(readFileSync(new URL(`./fixtures/${name}.json`, import.meta.url), "utf8"));
const PROGRAM = "/abs/stand-in-makiba";
const THEME = { foreground: "#000000", muted: "#666666", blocked: "#aa0000", border: "#cccccc", background: "#ffffff", hover: "#eeeeee" };
// The one entry of the answers fixture, and the range it names.
const ENTRY = 307;
const RANGE = "68";
const OPEN = `resume-open:${ENTRY}`;
const CONTROL = '{"key":"range.resume","confirm":{"act":"resume","id":"68"}}';
const CHECK = [PROGRAM, "screen", "confirm", "--control", CONTROL, "--typed", RANGE];
const RUN = [PROGRAM, "range", "resume", RANGE, "--yes"];
const WIDTHS = [null, 1440];
const SAID = {
  en: {
    button: "Start new tasks again",
    type: "Type 68 to show the line to run.",
    replaces: "Resuming ends range 70.",
    cancel: "Cancel",
    checking: "Checking…",
    running: "Starting new tasks again…",
    ok: "Started new tasks again for #68.",
    failed: "Could not start new tasks again: ",
    checkFailed: "Could not check, so nothing was run: ",
    mismatch: "The number typed is not 68: nothing was run.",
  },
  ja: {
    button: "着手を再開する",
    type: "68 と入力すると、実行する行を表示します。",
    replaces: "再開すると 70 番は終了します。",
    cancel: "キャンセル",
    checking: "確認中…",
    running: "着手を再開しています…",
    ok: "#68 の着手を再開しました。",
    failed: "着手を再開できませんでした: ",
    checkFailed: "確認できなかったため、何も実行していません: ",
    mismatch: "入力が 68 と違うため、何もしていません。",
  },
};

const control = (lang) => ({ words: SAID[lang].button, line: null, confirm: { act: "resume", id: RANGE, type_words: SAID[lang].type }, replaces_words: [] });

function model(lang, change = () => {}) {
  const d = json(`model-update-${lang}`);
  delete d.model.update;
  d.model.answers = json("model-interface-2-answers-ranges").model.answers;
  d.model.answers.entries = d.model.answers.entries.slice(0, 1);
  d.model.answers.entries[0].resume = control(lang);
  change(d.model.answers.entries[0], d.model);
  return d;
}
// What the model says once the range runs again.
const resumed = (lang) => model(lang, (_e, m) => (m.answers.entries = []));

async function open(d, width, after = null) {
  host.setModels(JSON.stringify(d), ...(after === null ? [] : [JSON.stringify(after)]));
  host.setTheme(THEME);
  host.setConfirm(() => null);
  host.setApprove(() => ({ code: 0, stdout: "made up words", stderr: "" }));
  host.calls.length = 0;
  host.inputs.length = 0;
  host.keyboard.holder = null;
  globalThis.localStorage = { getItem: () => JSON.stringify({ program: PROGRAM, prefixText: "" }), setItem() {} };
  const spawned = [];
  const timers = [];
  const cx = {
    notify() {},
    focus_handle: () => host.focusHandle(),
    timer: { every: (_ms, f) => timers.push(f) },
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
  const click = (id) => {
    render();
    const f = host.drawn.byId.get(`control-${id}`);
    assert.equal(typeof f, "function", `${id} is drawn with a click handler`);
    f({}, cx);
  };
  const read = async (next) => {
    host.setModels(JSON.stringify(next));
    screen.refresh(cx);
    await settle();
  };
  const tick = async () => {
    for (const f of timers) f(cx);
    await settle();
  };
  // The one field drawn besides the settings' program and prefix.
  const type = (v) => {
    const fields = host.drawnInputs(render()).filter((f) => f !== host.inputs[0] && f !== host.inputs[1]);
    assert.equal(fields.length, 1, "one field to type the number in");
    fields[0].edit(v);
  };
  const refresh = () => screen.refresh(cx);
  // The timers fire and nothing is waited for.
  const fire = () => timers.forEach((f) => f(cx));
  // The person changes the program in the settings.
  const settings = () => {
    host.inputs[0].type("/abs/other-makiba");
    screen.keepFields(cx);
  };
  return { settle, texts, has, click, read, refresh, fire, tick, type, screen, cx, settings };
}

const count = (texts, s) => texts.filter((x) => x === s).length;
const verbs = () => host.calls.filter((c) => !(c.args[0] === "screen" && c.args[1] === "model")).map((c) => [c.program, ...c.args]);
// What the person reads, however it is split into pieces.
const reading = (s) => s.texts().join(" ");
const send = (s, typed = RANGE) => (s.click(OPEN), s.type(typed), s.click("resume-send"));
const answers = (s) => [s.has(`answer-yes:${ENTRY}`), s.has(`answer-no:${ENTRY}`)];

for (const lang of ["en", "ja"]) {
  for (const width of WIDTHS) {
    const at = `${lang}, width ${width}`;
    const W = SAID[lang];

    test(`${at}: the card offers resume and no yes or no; nothing runs by itself`, async () => {
      const s = await open(model(lang), width);
      assert.equal(count(s.texts(), W.button), 1);
      assert.ok(s.has(OPEN) && s.has(`discuss:${ENTRY}`));
      assert.deepEqual(answers(s), [false, false]);
      await s.tick();
      await s.read(model(lang));
      assert.deepEqual(verbs(), []);
    });

    test(`${at}: a card without resume, or without what it replaces, is drawn as before`, async () => {
      for (const change of [(e) => delete e.resume, (e) => (e.resume = null), (e) => delete e.resume.replaces_words, (e) => (e.resume.replaces_words = null)]) {
        const s = await open(model(lang, change), width);
        assert.deepEqual(answers(s), [true, true]);
        assert.ok(!s.has(OPEN));
        assert.ok(!reading(s).includes(W.button));
        assert.ok(!s.texts().some((x) => x.startsWith("not readable")));
      }
    });

    test(`${at}: a resume that cannot be read is marked, offers nothing and keeps yes and no`, async () => {
      for (const [change, field] of [
        [(e) => (e.resume.confirm.id = "68; rm"), "resume.confirm.id"],
        [(e) => (e.resume.confirm.id = "69"), "resume.confirm.id"],
        [(e) => (e.resume.confirm.act = "approve"), "resume.confirm.act"],
        [(e) => delete e.resume.confirm.type_words, "resume.confirm.type_words"],
        [(e) => (e.resume.words = ""), "resume.words"],
        [(e) => (e.resume.replaces_words = "range 70"), "resume.replaces_words"],
      ]) {
        const s = await open(model(lang, change), width);
        assert.ok(!s.has(OPEN), field);
        assert.deepEqual(answers(s), [true, true], field);
        assert.ok(reading(s).includes(`not readable: answers.entries[id ${ENTRY}].${field}`), field);
      }
    });

    test(`${at}: the confirmation asks for the number, shows the line it runs, and Cancel runs nothing`, async () => {
      const s = await open(model(lang), width);
      s.click(OPEN);
      for (const x of [W.type, W.cancel, W.button]) assert.equal(count(s.texts(), x), 1, x);
      assert.ok(!s.has(OPEN), "the confirmation takes the button's place");
      assert.deepEqual(answers(s), [false, false]);
      assert.ok(!reading(s).includes("--yes"));
      s.type(RANGE);
      // The line stands one character in a cell: read it with the spaces left out.
      assert.ok(s.texts().join("").includes("makibarangeresume68--yes"));
      s.click("resume-cancel");
      await s.settle();
      assert.ok(s.has(OPEN) && !reading(s).includes(W.type));
      assert.deepEqual(verbs(), []);
    });

    test(`${at}: what the model says a resume replaces is read before the send`, async () => {
      const s = await open(model(lang, (e) => (e.resume.replaces_words = [W.replaces])), width);
      assert.ok(!reading(s).includes(W.replaces));
      s.click(OPEN);
      assert.equal(count(s.texts(), W.replaces), 1);
    });

    test(`${at}: a send checks, then runs the line with --yes once, and says so`, async () => {
      const s = await open(model(lang), width, resumed(lang));
      send(s);
      assert.ok(reading(s).includes(W.checking));
      assert.deepEqual(answers(s), [false, false]);
      await s.settle();
      assert.deepEqual(verbs(), [CHECK, RUN]);
      assert.ok(reading(s).includes(W.ok));
      assert.ok(!reading(s).includes("made up words"), "makiba's stdout is not shown");
      await s.tick();
      assert.deepEqual(verbs(), [CHECK, RUN]);
    });

    test(`${at}: another number, or another line, runs nothing`, async () => {
      for (const [typed, line] of [["70", null], [RANGE, "makiba range resume 70"], [RANGE, "makiba range resume 68 --yes"]]) {
        const s = await open(model(lang), width);
        if (line !== null) host.setConfirm(() => ({ code: 0, stdout: JSON.stringify({ interface: 2, line }), stderr: "" }));
        send(s, typed);
        await s.settle();
        assert.equal(verbs().length, 1, `${typed} ${line}: the check only`);
        assert.ok(reading(s).includes(W.mismatch));
      }
    });

    test(`${at}: a failed check and a failed run are said, and neither is retried`, async () => {
      const bad = { code: 1, stdout: "", stderr: "stand-in refused\n" };
      const s = await open(model(lang), width);
      host.setConfirm(() => bad);
      send(s);
      await s.settle();
      assert.ok(reading(s).includes(`${W.checkFailed}`) && reading(s).includes("stand-in refused"));
      assert.equal(verbs().length, 1);
      const r = await open(model(lang), width);
      host.setApprove(() => bad);
      send(r);
      await r.settle();
      assert.ok(reading(r).includes(W.failed) && reading(r).includes("stand-in refused"));
      await r.tick();
      assert.deepEqual(verbs(), [CHECK, RUN]);
    });

    test(`${at}: a confirmation whose resume is gone closes`, async () => {
      const s = await open(model(lang), width);
      s.click(OPEN);
      await s.read(model(lang, (e) => delete e.resume));
      assert.ok(!reading(s).includes(W.type));
      assert.deepEqual(answers(s), [true, true]);
      assert.deepEqual(verbs(), []);
    });

    test(`${at}: an open yes confirmation closes when the card turns into resume`, async () => {
      const s = await open(model(lang, (e) => delete e.resume), width);
      s.click(`answer-yes:${ENTRY}`);
      await s.read(model(lang));
      assert.ok(!s.has("act-yes"));
      assert.ok(s.has(OPEN));
      assert.deepEqual(verbs(), []);
    });
  }
}

// Beside a merge, a waiting range, a registration, an update and Restart.
function crowded(lang) {
  const d = model(lang);
  d.model.update = json(`model-update-${lang}`).model.update;
  d.model.band = json("model-interface-2-org-fault").model.band;
  d.model.merges = json("model-merges-c51dc2f-en").model.merges.slice(0, 1);
  d.model.ranges = json(`model-range-approve-eaa95bb-${lang}`).model.ranges;
  d.model.setups = json(`model-setups-${lang}`).model.setups;
  const two = structuredClone(d.model.answers.entries[0]);
  delete two.resume;
  Object.assign(two, { id: 308, lines: { yes: "makiba answer 308 yes", no: "makiba answer 308 no" } });
  d.model.answers.entries.push(two);
  return d;
}
const OTHERS = [/^control-answer-yes:/, /^control-merge-approve:/, /^control-range-approve:/, /^control-setup-approve:/, /^control-update-open$/, /^control-restart$/];
const ids = (s) => (s.texts(), [...host.drawn.byId.keys()]);
const turn = () => new Promise((r) => setImmediate(r));
const modelReads = () => host.calls.filter((c) => c.args.includes("model")).length;

for (const lang of ["en", "ja"]) {
  for (const width of WIDTHS) {
    const at = `${lang}, width ${width}`;
    const W = SAID[lang];

    test(`${at}: opening another act closes the resume confirmation, and the resume closes theirs`, async () => {
      for (const other of OTHERS) {
        const s = await open(crowded(lang), width);
        const id = ids(s).find((x) => other.test(x))?.slice("control-".length);
        assert.ok(id, `${other} is drawn`);
        s.click(OPEN);
        s.click(id);
        assert.ok(!s.has("resume-send"), `${id} closes the resume confirmation`);
        s.click(OPEN);
        assert.ok(s.has("resume-send"));
        for (const x of ["act-yes", "merge-send", "range-send", "setup-send", "update-send", "restart-yes"]) assert.ok(!s.has(x), `${x} after resume opens`);
        await s.settle();
      }
    });

    test(`${at}: while a resume is checked or run, no other act is offered`, async () => {
      const s = await open(crowded(lang), width);
      let check;
      let run;
      host.setConfirm(() => new Promise((r) => (check = r)));
      host.setApprove(() => new Promise((r) => (run = r)));
      send(s);
      await turn();
      for (const other of OTHERS) assert.ok(!ids(s).some((x) => other.test(x)), `${other} during the check`);
      check({ code: 0, stdout: JSON.stringify({ interface: 2, line: `makiba range resume ${RANGE}` }), stderr: "" });
      await turn();
      assert.ok(reading(s).includes(W.running));
      for (const other of OTHERS) assert.ok(!ids(s).some((x) => other.test(x)), `${other} during the run`);
      run({ code: 0, stdout: "", stderr: "" });
      await s.settle();
      assert.deepEqual(verbs(), [CHECK, RUN]);
    });

    test(`${at}: while another act runs, resume is not offered`, async () => {
      const s = await open(crowded(lang), width);
      let answer;
      host.setApprove(() => new Promise((r) => (answer = r)));
      s.click("answer-yes:308");
      s.click("act-yes");
      await turn();
      assert.ok(!s.has(OPEN));
      answer({ code: 0, stdout: "", stderr: "" });
      await s.settle();
      assert.ok(s.has(OPEN));
    });

    test(`${at}: the timer reads nothing while the resume is open or out; one read follows the run`, async () => {
      const s = await open(model(lang), width);
      s.click(OPEN);
      const before = modelReads();
      s.fire();
      await s.settle();
      assert.equal(modelReads(), before, "open");
      let run;
      host.setApprove(() => new Promise((r) => (run = r)));
      s.type(RANGE);
      s.click("resume-send");
      await turn();
      s.fire();
      await turn();
      assert.equal(modelReads(), before, "running");
      run({ code: 0, stdout: "", stderr: "" });
      await s.settle();
      assert.equal(modelReads(), before + 1);
    });

    test(`${at}: settings changed during the check run nothing; during the run, nothing is said`, async () => {
      const s = await open(model(lang), width);
      let check;
      host.setConfirm(() => new Promise((r) => (check = r)));
      send(s);
      await turn();
      s.settings();
      check({ code: 0, stdout: JSON.stringify({ interface: 2, line: `makiba range resume ${RANGE}` }), stderr: "" });
      await s.settle();
      assert.equal(verbs().length, 1);

      const r = await open(model(lang), width);
      let run;
      host.setApprove(() => new Promise((x) => (run = x)));
      send(r);
      await turn();
      r.settings();
      run({ code: 0, stdout: "", stderr: "" });
      await r.settle();
      assert.ok(!reading(r).includes(W.ok));
      assert.deepEqual(verbs(), [CHECK, RUN]);
    });
  }
}

test("scrub keeps resume's words and act and its number", () => {
  const e = { resume: { ...control("en"), replaces_words: ["Resuming ends range 70."] } };
  const out = scrub({ model: { answers: { entries: [e] } } });
  assert.deepEqual(out.model.answers.entries[0], e);
});
