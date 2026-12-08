// Issue #111: makiba is updated to the latest release from the screen, on the
// person's press (model.update, makiba#1583 and #1588). The button stands next
// to Restart, and in a card of its own when no Restart is drawn. Its
// confirmation takes the version typed; its send runs `makiba screen confirm`,
// then only the line it returns, once. Drawn by main.js through the stand-in,
// at one column and at 1440 px, in English and in Japanese. The fixtures are
// built by hand from makiba's shape, with the words of makiba's Issue 1583:
// no recording holds an update yet. Also the scrub rules for such a recording.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";
import { scrub } from "../reference/makiba/scrub.js";

register("./update-stand-in/loader.mjs", import.meta.url);
const host = await import("./update-stand-in/host.mjs");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");

const json = (name) => JSON.parse(readFileSync(new URL(`./fixtures/${name}.json`, import.meta.url), "utf8"));
const recorded = (lang) => json(`model-update-${lang}`);
const fixture = (name) => json(name).model;
const THEME = { foreground: "#000000", muted: "#666666", blocked: "#aa0000", border: "#cccccc", background: "#ffffff", hover: "#eeeeee" };
const PROGRAM = "/abs/stand-in-makiba";
const OPEN = "update-open";
// The proposed range of the range-approve fixtures.
const RANGE = 118;
const CONTROL = '{"key":"update.latest","confirm":{"act":"update","id":"0.4.0"}}';
const CHECK = [PROGRAM, "screen", "confirm", "--control", CONTROL, "--typed", "0.4.0"];
const RUN = [PROGRAM, "upgrade", "--version", "0.4.0"];
const LINE = "makiba upgrade --version 0.4.0";
const CHECKING = { en: "Checking…", ja: "確認中…" };
const WIDTHS = [null, 1440];

// The band with the fault Restart stands beside.
function faulted(lang) {
  const d = recorded(lang);
  d.model.band = fixture("model-interface-2-org-fault").band;
  return d;
}
// Beside an answer, a merge, a waiting range and a registration.
function crowded(lang) {
  const d = faulted(lang);
  d.model.answers = fixture("model-interface-2-answers-ranges").answers;
  d.model.answers.entries = d.model.answers.entries.slice(0, 1);
  d.model.merges = fixture("model-merges-c51dc2f-en").merges.slice(0, 1);
  d.model.ranges = fixture(`model-range-approve-eaa95bb-${lang}`).ranges;
  d.model.setups = fixture(`model-setups-${lang}`).setups;
  return d;
}
const OTHERS = [/^control-answer-yes:/, /^control-merge-approve:/, /^control-range-approve:/, /^control-setup-approve:/, /^control-restart$/];
const drawnIds = () => [...host.drawn.byId.keys()];

// What the model says once the update is done.
const updated = (d) => {
  const x = structuredClone(d);
  x.model.update = null;
  x.model.build_words = "Running build 0.4.0";
  x.model.band = { ...x.model.band, rows: [], shown: [] };
  return x;
};

async function open(d, width, after = null, stored = {}) {
  host.setModels(JSON.stringify(d), ...(after === null ? [] : [JSON.stringify(after)]));
  host.setTheme(THEME);
  host.setConfirm(() => null);
  host.setApprove(() => ({ code: 0, stdout: "made up words", stderr: "" }));
  host.calls.length = 0;
  host.inputs.length = 0;
  host.keyboard.holder = null;
  globalThis.localStorage = { getItem: () => JSON.stringify({ program: PROGRAM, prefixText: "", ...stored }), setItem() {} };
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
  const refresh = () => screen.refresh(cx);
  // The timers fire and nothing is waited for.
  const fire = () => timers.forEach((f) => f(cx));
  // The one field drawn besides the settings' program and prefix.
  const type = (v) => {
    const fields = host.drawnInputs(render()).filter((f) => f !== host.inputs[0] && f !== host.inputs[1]);
    assert.equal(fields.length, 1, "one field to type the version in");
    fields[0].edit(v);
  };
  return { settle, texts, has, click, read, refresh, tick, fire, type };
}

const count = (texts, s) => texts.filter((x) => x === s).length;
const verbs = () => host.calls.filter((c) => !(c.args[0] === "screen" && c.args[1] === "model")).map((c) => [c.program, ...c.args]);
const send = (s, typed = "0.4.0") => (s.click(OPEN), s.type(typed), s.click("update-send"));
const answerLine = (line) => ({ code: 0, stdout: JSON.stringify({ interface: 2, line }), stderr: "" });
// What the person reads, however it is split into pieces.
const reading = (s) => s.texts().join(" ");
const turn = () => new Promise((r) => setImmediate(r));
const modelReads = () => host.calls.filter((c) => c.args.includes("model")).length;

for (const lang of ["en", "ja"]) {
  for (const width of WIDTHS) {
    const at = `${lang}, width ${width}`;
    const u = recorded(lang).model.update;
    const W = u.words;

    test(`${at}: next to Restart, the button stands after it; nothing runs by itself`, async () => {
      const s = await open(faulted(lang), width);
      const t = s.texts();
      assert.ok(s.has(OPEN) && s.has("restart"));
      assert.equal(count(t, W.button), 1);
      assert.ok(t.indexOf("Restart") < t.indexOf(W.button), "after Restart");
      assert.ok(!t.includes(u.next_words), "no versions beside the buttons");
      await s.tick();
      await s.read(faulted(lang));
      assert.deepEqual(verbs(), []);
    });

    test(`${at}: with no Restart drawn, the versions and the button stand on their own`, async () => {
      const s = await open(recorded(lang), width);
      const t = s.texts();
      assert.ok(!s.has("restart"));
      for (const x of [u.now_words, u.next_words, W.button]) assert.equal(count(t, x), 1, x);
      assert.ok(s.has(OPEN));
    });

    test(`${at}: no button without model.update or a named new version`, async () => {
      for (const change of [(m) => (m.update = null), (m) => delete m.update, (m) => ((m.update.next_words = null), (m.update.confirm.id = "latest"))]) {
        for (const base of [recorded, faulted]) {
          const d = base(lang);
          change(d.model);
          const s = await open(d, width);
          assert.ok(!s.has(OPEN));
          assert.ok(!s.texts().includes(W.button));
          assert.ok(!s.texts().some((x) => x.startsWith("not readable")));
        }
      }
    });

    test(`${at}: an update that cannot be read is marked and has no button`, async () => {
      for (const change of [(x) => (x.confirm.id = "0.4.0; rm"), (x) => (x.confirm.act = "setup"), (x) => delete x.words.mismatch]) {
        for (const base of [recorded, faulted]) {
          const d = base(lang);
          change(d.model.update);
          const s = await open(d, width);
          assert.ok(!s.has(OPEN));
          assert.ok(s.texts().some((x) => x.startsWith("not readable: update.")));
        }
      }
    });

    test(`${at}: the confirmation says what the update does and both versions; Cancel runs nothing`, async () => {
      for (const base of [recorded, faulted]) {
        const s = await open(base(lang), width);
        s.click(OPEN);
        const t = s.texts();
        for (const x of [W.confirm, u.now_words, u.next_words, W.type_words, W.cancel, W.send]) assert.equal(count(t, x), 1, `${x} drawn once`);
        assert.ok(!s.has("restart") && !s.has(OPEN), "the confirmation takes the buttons' place");
        s.click("update-cancel");
        await s.settle();
        assert.ok(s.has(OPEN));
        assert.deepEqual(verbs(), []);
      }
    });

    test(`${at}: the command is shown only while the version is typed whole`, async () => {
      const s = await open(recorded(lang), width);
      const letters = () => reading(s).replaceAll(" ", "");
      const shown = LINE.replaceAll(" ", "");
      s.click(OPEN);
      s.type("0.4");
      assert.ok(!letters().includes(shown));
      s.type("0.4.0");
      assert.ok(letters().includes(shown));
      await s.settle();
      assert.deepEqual(verbs(), []);
    });

    test(`${at}: exactly the check and the returned line, once, and the build after`, async () => {
      const d = faulted(lang);
      const s = await open(d, width, updated(d));
      let finish;
      host.setApprove(() => new Promise((r) => (finish = r)));
      send(s);
      await new Promise((r) => setImmediate(r));
      assert.deepEqual(verbs(), [CHECK, RUN]);
      assert.equal(host.calls.find((c) => c.args[0] === "upgrade").opts.timeout, 600000);
      assert.equal(count(s.texts(), W.running), 1, "running is said");
      // makiba is down: the read fails, or has no update and no band.
      host.setModels("not json");
      s.refresh();
      await new Promise((r) => setImmediate(r));
      assert.equal(count(s.texts(), W.running), 1, "beside a read error too");
      host.setModels(JSON.stringify(updated(d)));
      finish({ code: 0, stdout: "made up words", stderr: "" });
      await s.settle();
      let t = s.texts();
      assert.equal(count(t, W.done), 1);
      assert.equal(count(t, "Running build 0.4.0"), 1, "the build now running");
      assert.ok(!t.includes("made up words") && !t.includes(W.running));
      await s.read(updated(d));
      assert.ok(!s.texts().includes(W.done), "a later read ends the success line");
      await s.tick();
      assert.deepEqual(verbs(), [CHECK, RUN], "never run again");
    });

    test(`${at}: a failed update shows makiba's first error line, with no retry`, async () => {
      const s = await open(recorded(lang), width);
      host.setApprove(() => ({ code: 1, stdout: "", stderr: "makiba: refused: no release\nmore" }));
      send(s);
      await s.settle();
      await s.tick();
      assert.equal(reading(s).split(`${W.failed} makiba: refused: no release`).length, 2, "said once");
      assert.deepEqual(verbs(), [CHECK, RUN]);
      assert.ok(s.has(OPEN), "offered again to the person's press only");
    });

    test(`${at}: a wrong text, another line or a failed check runs no update`, async () => {
      for (const [typed, answer, words] of [
        ["0.4.1", null, W.mismatch],
        ["", null, W.mismatch],
        ["0.4.0", answerLine("makiba upgrade"), W.mismatch],
        ["0.4.0", answerLine(`${LINE} --force`), W.mismatch],
        ["0.4.0", { code: 1, stdout: "", stderr: "boom" }, `${W.check_failed} boom`],
      ]) {
        const s = await open(recorded(lang), width);
        host.setConfirm(() => answer);
        send(s, typed);
        await s.settle();
        assert.ok(reading(s).includes(words), words);
        assert.ok(s.has("update-send"), "the confirmation stays");
        assert.ok(!verbs().some((v) => v.includes("upgrade")));
        assert.equal(verbs().length, typed === "" ? 0 : 1);
      }
    });

    test(`${at}: a read that changes the offer, or a changed setting, drops the pending act`, async () => {
      for (const drop of [
        (s, d) => s.read(((d.model.update = null), d)),
        (s, d) => s.read(((d.model.update.now_words = "other"), d)),
        () => host.inputs[0].edit("/abs/another-makiba"),
      ]) {
        const s = await open(recorded(lang), width);
        let answer;
        host.setConfirm(() => new Promise((r) => (answer = r)));
        send(s);
        assert.ok(s.texts().includes(CHECKING[lang]));
        await new Promise((r) => setImmediate(r));
        const done = drop(s, recorded(lang));
        await new Promise((r) => setImmediate(r));
        answer(answerLine(LINE));
        await done;
        await s.settle();
        assert.deepEqual(verbs(), [CHECK]);
        assert.ok(!s.has("update-send"));
      }
    });

    // As for every confirmation of the screen, such a re-read is not drawn.
    test(`${at}: a timed re-read already out closes nothing, and only the version shown can run`, async () => {
      const newer = (m) => {
        m.update.confirm.id = "0.5.0";
        m.update.next_words = m.update.next_words.replace("0.4.0", "0.5.0");
        m.update.words.type_words = m.update.words.type_words.replace("0.4.0", "0.5.0");
      };
      for (const change of [(m) => (m.update = null), newer]) {
        for (const checkOut of [false, true]) {
          const s = await open(recorded(lang), width);
          const before = modelReads();
          let release;
          host.holdRead(new Promise((r) => (release = r)));
          s.fire();
          assert.equal(modelReads(), before + 1, "a timed re-read is out");
          const next = recorded(lang);
          change(next.model);
          host.setModels(JSON.stringify(next));
          let answer;
          if (checkOut) host.setConfirm(() => new Promise((r) => (answer = r)));
          s.click(OPEN);
          s.type("0.4.0");
          if (checkOut) s.click("update-send");
          release();
          await turn();
          assert.ok(s.texts().includes(u.next_words), "the version shown stays");
          assert.ok(!reading(s).includes("0.5.0"));
          if (checkOut) {
            assert.ok(s.texts().includes(CHECKING[lang]));
            answer(answerLine(LINE));
          } else s.click("update-send");
          await s.settle();
          assert.deepEqual(verbs(), [CHECK, RUN]);
        }
      }
    });

    test(`${at}: both runs go through the prefix and machine of the read`, async () => {
      const s = await open(recorded(lang), width, null, { prefixText: '["wsl.exe","-e"]', on: "wsl" });
      send(s);
      await s.settle();
      const run = host.calls.filter((c) => !c.args.includes("model"));
      assert.deepEqual(run.map((c) => [c.program, ...c.args]), [CHECK, RUN].map((v) => ["wsl.exe", "-e", ...v]));
      assert.deepEqual(run.map((c) => c.opts.on), ["wsl", "wsl"]);
    });

    test(`${at}: an update that is out and the other acts exclude each other`, async () => {
      const s = await open(crowded(lang), width);
      s.texts();
      for (const re of OTHERS) assert.ok(drawnIds().some((id) => re.test(id)), `${re} is offered beside the update`);
      let line;
      host.setConfirm(() => new Promise((r) => (line = r)));
      let answer;
      host.setApprove(() => new Promise((r) => (answer = r)));
      const none = (when) => {
        s.texts();
        for (const re of OTHERS) assert.ok(!drawnIds().some((id) => re.test(id)), `${re} is not offered while ${when}`);
        assert.ok(!s.has(OPEN));
      };
      send(s);
      none("checking");
      await turn();
      line(answerLine(LINE));
      await turn();
      none("updating");
      answer({ code: 0, stdout: "", stderr: "" });
      await s.settle();
      assert.ok(s.has("restart"));
    });

    test(`${at}: another confirmation and this one close each other`, async () => {
      const d = crowded(lang);
      const s = await open(d, width);
      for (const [press, sends, cancel] of [
        [`answer-yes:${d.model.answers.entries[0].id}`, "act-yes", "act-cancel"],
        [`merge-approve:${d.model.merges[0].id}`, "merge-send", "merge-cancel"],
        [`range-approve:${RANGE}`, "range-send", "range-cancel"],
        [`setup-approve:${d.model.setups[0].repo}`, "setup-send", "setup-cancel"],
        ["restart", "restart-yes", "restart-cancel"],
      ]) {
        // Restart's button is not drawn while this one is open.
        if (press === "restart") {
          s.click(press);
          assert.ok(s.has(sends));
          assert.ok(!s.has(OPEN), "no update button in Restart's confirmation");
          s.click(cancel);
          continue;
        }
        s.click(OPEN);
        s.click(press);
        assert.ok(s.has(sends), `${press} opened its confirmation`);
        assert.ok(!s.has("update-send"), `${press} closes this one`);
        s.click(OPEN);
        assert.ok(s.has("update-send"));
        assert.ok(!s.has(sends), `this one closes ${press}`);
        s.click("update-cancel");
      }
      await s.settle();
      assert.deepEqual(verbs(), []);
    });

    test(`${at}: no update button while another act runs`, async () => {
      const d = crowded(lang);
      // The fields, in the order the screen makes them: program, prefix, range, merge.
      for (const out of [
        (s) => (s.click("restart"), s.click("restart-yes")),
        (s) => (s.click(`answer-yes:${d.model.answers.entries[0].id}`), s.click("act-yes")),
        (s) => (s.click(`range-approve:${RANGE}`), host.inputs[2].edit(String(RANGE)), s.click("range-send")),
        (s) => (s.click(`merge-approve:${d.model.merges[0].id}`), host.inputs[3].edit(String(d.model.merges[0].id)), s.click("merge-send")),
        (s) => (s.click(`setup-approve:${d.model.setups[0].repo}`), s.click("setup-send")),
      ]) {
        const s = await open(d, width);
        assert.ok(s.has(OPEN));
        out(s);
        assert.ok(!s.has(OPEN));
        await s.settle();
      }
    });
  }
}

test("scrub knows a recording's update and keeps its words", () => {
  for (const lang of ["en", "ja"]) assert.deepEqual(scrub(recorded(lang)).model.update, recorded(lang).model.update);
  const bad = recorded("en");
  bad.model.update.confirm.id = "something private";
  assert.throws(() => scrub(bad));
});
