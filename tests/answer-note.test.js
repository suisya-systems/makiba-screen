// Issue #100: an optional one-line note in an answer's confirmation, sent as
// exactly one addition to #95's arguments: `--note` and the text, as one
// argument. Drawn and pressed by main.js on the stand-in of herdr-app whose
// fields keep their text, at one column and at 1440 px.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

register("./merge-approve-click-stand-in/loader.mjs", import.meta.url);
const host = await import("./merge-approve-click-stand-in/host.mjs");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");
const { isNotedVector, planNotedAnswer, readNote, NOTE_WORDS } = await import("../makiba-screen/answer-note.js");
const { createActor } = await import("../makiba-screen/acts.js");

const ANSWERS = readFileSync(new URL("./fixtures/model-interface-2-answers-ranges.json", import.meta.url), "utf8");
// Issue #259: an answer line names the screen and the control pressed.
const VIA = ["--via", "screen", "--control", "button:act-yes"];
const THEMES = {
  light: { foreground: "#000000", muted: "#666666", blocked: "#aa0000", border: "#cccccc", background: "#ffffff", hover: "#eeeeee" },
  dark: { foreground: "#ffffff", muted: "#999999", blocked: "#ff6666", border: "#444444", background: "#1e1e1e", hover: "#333333" },
};
const PROGRAM = "/abs/stand-in-makiba";
const REFUSED = "This note cannot be sent. Use one line that does not start with “-”.";
const NASTY = `it's "quoted" $(touch x) \`id\`; rm -rf ~ | cat && echo %PATH% --yes 日本語 \\ end`;

async function open(width, theme = THEMES.light, model = ANSWERS) {
  host.setModels(model);
  host.setTheme(theme);
  host.setAnswer(() => ({ code: 0, stdout: "", stderr: "" }));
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
  const texts = () => host.placedTexts(screen.render(cx));
  texts();
  const press = async (id) => {
    texts();
    screen.pressBy(id, "button", cx);
    await settle();
  };
  // The note's field.
  const field = screen.noteInput;
  assert.ok(field, "the note's field is made");
  const type = (v) => {
    field.focus();
    field.set_value(v);
    field.fire("change");
  };
  return { screen, cx, settle, texts, press, field, type };
}

const ran = () => host.calls.filter((c) => c.args[0] === "answer").map((c) => c.args);
const count = (texts, w) => texts.filter((x) => x === w).length;

for (const width of [null, 1440]) {
  for (const [look, theme] of Object.entries(THEMES)) {
    test(`width ${width}, ${look}: the field stands in the confirmation only, and the whole note is shown before Send`, async () => {
      const s = await open(width, theme);
      assert.equal(count(s.texts(), "Note (optional)"), 0, "no field before Answer is pressed");
      await s.press("answer-yes:307");
      let drawn = s.texts();
      assert.equal(count(drawn, "Note (optional)"), 1);
      assert.equal(count(drawn, "Answer entry 307: yes"), 1);
      assert.ok(!drawn.some((x) => x.startsWith(NOTE_WORDS.sent)), "no note, no line");
      assert.notEqual(host.keyboard.holder, s.field, "the keyboard stays on the screen: a doubled Enter cancels");
      const long = "long note ".repeat(40).trim();
      s.type(`  ${long} `);
      drawn = s.texts();
      assert.equal(count(drawn, `Sent with the note: ${long}`), 1, "the whole note, as it is sent");
      assert.deepEqual(ran(), [], "typing runs nothing");
      await s.press("act-cancel");
      assert.equal(count(s.texts(), "Note (optional)"), 0);
      assert.equal(host.keyboard.holder, "root", "the keyboard comes back from the field");
      await s.press("answer-no:307");
      drawn = s.texts();
      assert.equal(s.field.value(), "", "a new confirmation opens with no note");
      assert.ok(!drawn.some((x) => x.startsWith(NOTE_WORDS.sent)));
      await s.press("act-yes");
      assert.deepEqual(ran(), [["answer", "307", "no", ...VIA]]);
    });
  }

  test(`width ${width}: an empty note runs #95's arguments; a note adds one --note and one argument, once`, async () => {
    for (const answer of ["yes", "no"]) {
      for (const empty of ["", "   "]) {
        const s = await open(width);
        await s.press(`answer-${answer}:307`);
        if (empty !== "") s.type(empty);
        await s.press("act-yes");
        assert.deepEqual(ran(), [["answer", "307", answer, ...VIA]]);
      }
      for (const note of ["use the smaller one", NASTY]) {
        const s = await open(width);
        await s.press(`answer-${answer}:307`);
        s.type(note);
        await s.press("act-yes");
        await s.press("act-yes");
        assert.deepEqual(ran(), [["answer", "307", answer, "--note", note, ...VIA]], "one run, the note as one argument");
        assert.equal(host.calls.find((c) => c.args[0] === "answer").program, PROGRAM);
      }
    }
  });

  test(`width ${width}: a note with a line break, or that starts with "-", runs nothing and says why`, async () => {
    for (const bad of ["two\nlines", "two\r\nlines", "end\n", "a\tb", "a\u0000b", "a b", "--help", "-h", "  --yes"]) {
      const s = await open(width);
      await s.press("answer-yes:307");
      s.type(bad);
      assert.equal(count(s.texts(), REFUSED), 1, JSON.stringify(bad));
      await s.press("act-yes");
      assert.deepEqual(ran(), [], JSON.stringify(bad));
      assert.equal(count(s.texts(), "Answer entry 307: yes"), 1, "the confirmation stays");
      s.type("fixed");
      assert.equal(count(s.texts(), REFUSED), 0);
      await s.press("act-yes");
      assert.deepEqual(ran(), [["answer", "307", "yes", "--note", "fixed", ...VIA]]);
    }
  });
}

const failing = () => ({ code: 1, stdout: "", stderr: "denied: no valid key\n" });
const FAILED = "Answer failed: denied: no valid key";
const sentLine = (s) => s.texts().filter((x) => x.startsWith("Sent with the note: "));

for (const width of [null, 1440]) {
  test(`width ${width}: the note of a failed answer is kept for the same answer, through Cancel and a Refresh, and runs only on Send`, async () => {
    const s = await open(width);
    host.setAnswer(failing);
    await s.press("answer-yes:307");
    s.type("first");
    await s.press("act-yes");
    assert.ok(s.texts().includes(FAILED));
    s.screen.refresh(s.cx);
    await s.settle();
    assert.equal(ran().length, 1, "never run again by itself");
    await s.press("answer-no:307");
    assert.deepEqual([s.field.value(), sentLine(s)], ["", []], "the other answer opens empty");
    await s.press("act-cancel");
    await s.press("answer-yes:307");
    await s.press("act-cancel");
    await s.press("answer-yes:307");
    assert.deepEqual([s.field.value(), sentLine(s)], ["first", ["Sent with the note: first"]], "kept, and seen before Send");
    assert.equal(ran().length, 1, "opening runs nothing");
    await s.press("act-yes");
    assert.deepEqual(ran(), Array(2).fill(["answer", "307", "yes", "--note", "first", ...VIA]));
    // Emptied, then failed again: nothing is kept.
    await s.press("answer-yes:307");
    assert.equal(s.field.value(), "first");
    s.type("");
    await s.press("act-yes");
    assert.deepEqual(ran().at(-1), ["answer", "307", "yes", ...VIA]);
    await s.press("answer-yes:307");
    assert.deepEqual([s.field.value(), sentLine(s)], ["", []]);
  });
}

// A screen whose answer to 307 failed with the note "first".
async function failed() {
  const doc = JSON.parse(ANSWERS);
  const other = structuredClone(doc.model.answers.entries[0]);
  doc.model.answers.entries.push({ ...other, id: 308, lines: { yes: "makiba answer 308 yes", no: "makiba answer 308 no" } });
  const s = await open(null, THEMES.light, JSON.stringify(doc));
  host.setAnswer(failing);
  await s.press("answer-yes:307");
  s.type("first");
  await s.press("act-yes");
  return { ...s, doc };
}

test("a kept note goes once its answer is sent, and never reaches another entry", async () => {
  const s = await failed();
  await s.press("answer-yes:308");
  assert.deepEqual([s.field.value(), sentLine(s)], ["", []], "another entry opens empty");
  await s.press("answer-yes:307");
  assert.equal(s.field.value(), "first", "still kept for its own");
  host.setAnswer(() => ({ code: 0, stdout: "", stderr: "" }));
  await s.press("act-yes");
  await s.press("answer-yes:307");
  assert.equal(s.field.value(), "");
});

test("a kept note goes with a settings change, and one of a run the settings changed under is not kept", async () => {
  const reopened = async (s) => {
    s.screen.refresh(s.cx);
    await s.settle();
    await s.press("answer-yes:307");
    assert.equal(s.texts().filter((x) => x === "Answer entry 307: yes").length, 1);
    return s.field.value();
  };
  const s = await failed();
  s.screen.settingsChanged(s.cx);
  assert.equal(await reopened(s), "");
  let release;
  host.setAnswer(() => new Promise((r) => (release = r)));
  s.type("second");
  s.texts();
  s.screen.pressBy("act-yes", "button", s.cx);
  await new Promise((r) => setImmediate(r));
  s.screen.settingsChanged(s.cx);
  release(failing());
  await s.settle();
  assert.equal(await reopened(s), "");
});

test("a kept note goes once its entry is not listed; a read that cannot be read keeps it", async () => {
  for (const [entries, want] of [[[], ""], ["unreadable", "first"]]) {
    const s = await failed();
    const doc = structuredClone(s.doc);
    doc.model.answers.entries = entries;
    for (const m of [doc, s.doc]) {
      host.setModels(JSON.stringify(m));
      s.screen.refresh(s.cx);
      await s.settle();
    }
    await s.press("answer-yes:307");
    assert.equal(s.field.value(), want, JSON.stringify(entries));
  }
});

test("a range or merge confirmation that opens takes the keyboard from the note", async () => {
  const read = (name) => JSON.parse(readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8")).model;
  const doc = JSON.parse(readFileSync(new URL("./fixtures/model-range-approve-eaa95bb-en.json", import.meta.url), "utf8"));
  doc.model.answers.entries = JSON.parse(ANSWERS).model.answers.entries;
  doc.model.merges = read("model-merges-c51dc2f-en.json").merges;
  for (const [id, act, input] of [["range-approve:118", "rangeState", "rangeInput"], ["merge-approve:512", "mergeState", "mergeInput"]]) {
    const s = await open(null, THEMES.light, JSON.stringify(doc));
    await s.press("answer-yes:307");
    s.type("first");
    assert.equal(host.keyboard.holder, s.field);
    await s.press(id);
    assert.equal(s.screen[act].phase, "confirming", id);
    assert.equal(host.keyboard.holder, s.screen[input], id);
    assert.ok(!s.texts().includes("Note (optional)"));
  }
});

test("the gate allows #95's arguments and exactly --note with one text, and nothing else", async () => {
  const base = ["answer", "307", "yes"];
  assert.equal(isNotedVector(base), true);
  assert.equal(isNotedVector([...base, "--note", NASTY]), true);
  const bad = [
    [...base, "--note"],
    [...base, "--note", ""],
    [...base, "--note", "  "],
    [...base, "--note", "-x"],
    [...base, "--note", "a\nb"],
    [...base, "--note", 7],
    [...base, "--note", "a", "b"],
    [...base, "--note", "a", "--note", "b"],
    [...base, "--note=a"],
    [...base, "--typed", "a"],
    [...base, "a"],
    ["--note", "a", ...base],
    ["answer", "--note", "a", "307", "yes"],
    ["answer", "307", "maybe", "--note", "a"],
    ["answer", "0", "yes", "--note", "a"],
    ["merge", "307", "yes", "--note", "a"],
    ["answer", "307", "--note", "a"],
    null,
  ];
  const settings = { program: PROGRAM, on: "wsl", prefix: ["wsl.exe", "-e"] };
  const seen = [];
  const actor = createActor({
    exec: async (_p, args) => {
      seen.push(args);
      return { code: 0, stdout: "", stderr: "" };
    },
    settings: () => settings,
    plan: planNotedAnswer,
  });
  for (const args of bad) {
    assert.equal(isNotedVector(args), false, JSON.stringify(args));
    assert.equal(planNotedAnswer(settings, args).ok, false);
    assert.equal((await actor.run(args)).ok, false);
  }
  assert.deepEqual(seen, [], "nothing refused was run");
  // Issue #259: the planner runs only a line that ends in the via and the control.
  assert.equal((await actor.run([...base, "--note", NASTY])).ok, false, "a line without its control is not run");
  assert.deepEqual(seen, []);
  await actor.run([...base, "--note", NASTY, ...VIA]);
  assert.deepEqual(seen, [["-e", PROGRAM, ...base, "--note", NASTY, ...VIA]]);
  assert.deepEqual(readNote(" 　a b "), { kind: "note", text: "a b" });
});
