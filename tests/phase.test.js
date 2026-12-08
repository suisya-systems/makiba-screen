// Issue #193: the screen draws each project's phase (model.projects[]
// .phase_words, makiba#1545) and, where `unseen` is not null, its words and
// rows and the control that runs `unseen.mark.line` on the person's press,
// once. A model without the fields is drawn as before. Drawn by main.js
// through the stand-in, at one column and at 1440 px, in English and in
// Japanese. The projects are built by hand from makiba's shape: no recording
// holds the fields yet. Also the scrub rules for such a recording.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";
import { scrub } from "../reference/makiba/scrub.js";

register("./phase-stand-in/loader.mjs", import.meta.url);
const host = await import("./phase-stand-in/host.mjs");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");

const json = (name) => JSON.parse(readFileSync(new URL(`./fixtures/${name}.json`, import.meta.url), "utf8"));
const PROGRAM = "/abs/stand-in-makiba";
const THEME = { foreground: "#000000", muted: "#666666", blocked: "#aa0000", border: "#cccccc", background: "#ffffff", hover: "#eeeeee" };
const WIDTHS = [null, 1440];
const LINE = "makiba config set phase_seen 812 --project loom";
const RUN = [PROGRAM, "config", "set", "phase_seen", "812", "--project", "loom"];
const BUTTON = "mark-seen:loom";
const SAID = {
  en: { early: "Phase: early", stable: "Phase: stable", unseen: "2 to look at later", mark: "Mark seen" },
  ja: { early: "段階: 初期", stable: "段階: 安定", unseen: "あとで見る 2 件", mark: "見たことにする" },
};
const ROWS = [
  { title: "example-org/loom#41", repo: "example-org/loom", pr: 41, paths: ["src/gate.rs", "docs/gate.md"] },
  { title: "example-org/loom#43", repo: "example-org/loom", pr: 43, paths: [".github/workflows/ci.yml"] },
];
const SHOWN = ["example-org/loom#41", "src/gate.rs", "docs/gate.md", "example-org/loom#43", ".github/workflows/ci.yml"];

const unseen = (lang) => ({ count: 2, words: SAID[lang].unseen, rows: structuredClone(ROWS), mark: { key: "phase.seen", words: SAID[lang].mark, line: LINE, confirm: null } });
const project = (slug, more) => ({ slug, repo: `example-org/${slug}`, shared_with: [], heading_words: null, ...more });

function model(lang, change = () => {}) {
  const d = json(`model-update-${lang}`);
  delete d.model.update;
  d.model.projects = [
    project("loom", { phase: "early", phase_words: SAID[lang].early, unseen: unseen(lang), line: { name: "loom", count: 0, state: null, state_words: null } }),
    project("notes", { phase: "stable", phase_words: SAID[lang].stable, unseen: null }),
  ];
  change(d.model.projects[0], d.model);
  return d;
}
const marked = (lang) => model(lang, (p) => (p.unseen = null));

async function open(d, width, after = null) {
  host.setModels(JSON.stringify(d), ...(after === null ? [] : [JSON.stringify(after)]));
  host.setTheme(THEME);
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
  // What the person reads, however it is split into pieces.
  const reading = () => host.placedTexts(render()).join(" ");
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
  return { settle, reading, has, click, read, tick };
}

const count = (text, s) => text.split(s).length - 1;
const verbs = () => host.calls.filter((c) => !(c.args[0] === "screen" && c.args[1] === "model")).map((c) => [c.program, ...c.args]);

for (const lang of ["en", "ja"]) {
  for (const width of WIDTHS) {
    const at = `${lang}, width ${width}`;
    const W = SAID[lang];

    test(`${at}: both unseen landings are drawn with their files, the phase, the words and one button; nothing runs by itself`, async () => {
      const s = await open(model(lang), width);
      const text = s.reading();
      for (const x of [W.early, W.unseen, W.mark, ...SHOWN]) assert.equal(count(text, x), 1, x);
      assert.ok(text.indexOf(SHOWN[0]) < text.indexOf(SHOWN[3]), "the model's order");
      assert.ok(s.has(BUTTON));
      assert.ok(!text.includes("phase_seen") && !text.includes("not readable"));
      await s.tick();
      await s.read(model(lang));
      assert.deepEqual(verbs(), []);
    });

    test(`${at}: the project list says each project's phase`, async () => {
      const s = await open(model(lang, (p) => (p.unseen = null)), width);
      assert.equal(count(s.reading(), W.stable), 0, "closed list");
      s.click("side-projects:menu");
      const text = s.reading();
      for (const x of [W.early, W.stable]) assert.equal(count(text, x), 1, x);
      assert.deepEqual(verbs(), []);
    });

    test(`${at}: a press runs exactly the model's line once, and the landings go with the read after it`, async () => {
      const s = await open(model(lang), width, marked(lang));
      s.click(BUTTON);
      assert.ok(!s.has(BUTTON), "no second press while it runs");
      await s.settle();
      assert.deepEqual(verbs(), [RUN]);
      const text = s.reading();
      for (const x of [W.unseen, W.mark, ...SHOWN, "made up words"]) assert.equal(count(text, x), 0, x);
      await s.tick();
      assert.deepEqual(verbs(), [RUN]);
    });

    test(`${at}: a run that fails says makiba's first line and offers the button again`, async () => {
      const s = await open(model(lang), width);
      host.setApprove(() => ({ code: 1, stdout: "", stderr: "error: made up refusal\nsecond line" }));
      s.click(BUTTON);
      await s.settle();
      const text = s.reading();
      assert.equal(count(text, "error: made up refusal"), 1);
      assert.ok(!text.includes("second line"));
      assert.ok(s.has(BUTTON));
      assert.deepEqual(verbs(), [RUN]);
      await s.read(marked(lang));
      assert.ok(!s.reading().includes("made up refusal"));
    });

    test(`${at}: the failure line stays through a read that still lists the landings`, async () => {
      const s = await open(model(lang), width);
      host.setApprove(() => ({ code: 1, stdout: "", stderr: "error: made up refusal" }));
      s.click(BUTTON);
      await s.settle();
      await s.read(model(lang));
      assert.equal(count(s.reading(), "error: made up refusal"), 1);
    });

    test(`${at}: with another confirmation open the mark runs once, the confirmation stays, and a later read draws the result`, async () => {
      const answers = json("model-interface-2-answers-ranges").model.answers;
      const entry = answers.entries[0];
      entry.lines = { yes: `makiba answer ${entry.id} yes`, no: `makiba answer ${entry.id} no` };
      const withEntry = (p, m) => (m.answers = structuredClone(answers));
      const after = model(lang, (p, m) => (withEntry(p, m), (p.unseen = null)));
      const s = await open(model(lang, withEntry), width, after);
      s.click(`answer-yes:${entry.id}`);
      s.click(BUTTON);
      await s.settle();
      assert.ok(s.has("act-yes"), "the confirmation stays");
      assert.ok(!s.has(BUTTON), "no second run of the same line");
      assert.deepEqual(verbs(), [RUN]);
      s.click("act-cancel");
      await s.tick();
      assert.ok(!s.reading().includes(W.unseen));
      assert.deepEqual(verbs(), [RUN]);
    });

    test(`${at}: more than ten landings: the first ten, and the model's words draw the rest and fold them`, async () => {
      const many = (p) => (p.unseen.rows = Array.from({ length: 25 }, (_, i) => ({ title: `example-org/loom#${100 + i}`, repo: "example-org/loom", pr: 100 + i, paths: [`f${100 + i}.rs`] })));
      const s = await open(model(lang, many), width);
      const titles = () => (s.reading().match(/example-org\/loom#1[0-9][0-9]/g) ?? []).length;
      assert.equal(titles(), 10);
      s.click("unseen-all:loom");
      assert.equal(titles(), 25);
      s.click("unseen-all:loom");
      assert.equal(titles(), 10);
      assert.deepEqual(verbs(), []);
    });

    test(`${at}: a read that still lists the landings after a run offers the button again`, async () => {
      const s = await open(model(lang), width);
      s.click(BUTTON);
      await s.settle();
      assert.ok(s.has(BUTTON));
      assert.deepEqual(verbs(), [RUN]);
    });

    test(`${at}: a model without the fields, or with them null, draws none of it and no mark`, async () => {
      const none = (p, m) => m.projects.forEach((e) => (delete e.phase, delete e.phase_words, delete e.unseen));
      const nulls = (p, m) => m.projects.forEach((e) => ((e.phase = null), (e.phase_words = null), (e.unseen = null)));
      const read = [];
      for (const change of [none, nulls]) {
        const s = await open(model(lang, change), width);
        const closed = s.reading();
        s.click("side-projects:menu");
        read.push([closed, s.reading()]);
        for (const x of [W.early, W.stable, W.unseen, W.mark, ...SHOWN]) assert.ok(!closed.includes(x) && !read.at(-1)[1].includes(x), x);
        assert.ok(!s.has(BUTTON));
      }
      assert.deepEqual(read[0], read[1]);
    });

    test(`${at}: with no line there is no button; a line that is not this project's mark is marked and not offered`, async () => {
      const s = await open(model(lang, (p) => (p.unseen.mark.line = null)), width);
      assert.ok(!s.has(BUTTON));
      assert.ok(s.reading().includes(SHOWN[0]) && !s.reading().includes("not readable"));
      for (const line of [
        "makiba config set phase_seen 812 --project notes",
        "makiba config set merge_gate off --project loom",
        "makiba config set phase_seen 812 --project loom --yes",
        "makiba config set phase_seen 812; rm --project loom",
        "other config set phase_seen 812 --project loom",
        7,
      ]) {
        const t = await open(model(lang, (p) => (p.unseen.mark.line = line)), width);
        assert.ok(!t.has(BUTTON), String(line));
        assert.ok(t.reading().includes("not readable: projects[0].unseen.mark.line"), String(line));
      }
    });

    test(`${at}: under another project's filter the landings are not drawn; under their own they are`, async () => {
      const s = await open(model(lang), width);
      s.click("side-projects:menu");
      s.click("side-project:1");
      assert.ok(!s.reading().includes(W.unseen) && !s.has(BUTTON));
      s.click("side-projects:menu");
      s.click("side-project:0");
      assert.ok(s.reading().includes(W.unseen) && s.has(BUTTON));
    });
  }
}

test("scrub decides the new keys of a recording", () => {
  const got = scrub({
    projects: [
      {
        slug: "secret-name",
        phase: "early",
        phase_words: "Phase: early",
        unseen: {
          count: 1,
          words: "1 to look at later",
          rows: [{ title: "owner-x/secret-name#4", repo: "owner-x/secret-name", pr: 4, paths: ["private/file.txt"] }],
          mark: { key: "phase.seen", words: "Mark seen", line: "makiba config set phase_seen 9 --project secret-name", confirm: null },
        },
      },
    ],
  });
  const p = got.projects[0];
  assert.equal(p.phase, "early");
  assert.equal(p.phase_words, "Phase: early");
  assert.equal(p.unseen.rows[0].title, "example-org/loom#4");
  assert.equal(p.unseen.rows[0].repo, "example-org/loom");
  assert.ok(!/secret-name|owner-x|private/.test(JSON.stringify(got)), JSON.stringify(got));
});
