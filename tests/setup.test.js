// Issue #112: a new repository's registration is approved from the screen.
// The proposal (model.setups, makiba#1426 and #1580) is a card with the
// repository, the project, the owner and each network host with its reason,
// and every note. Approve opens a confirmation; its Register runs `makiba
// screen confirm`, then only the line it returns with --yes, once. Drawn by
// main.js through the stand-in, at one column and at 1440 px, in English and
// in Japanese. The fixtures are built by hand from makiba's shape: no
// recording holds a proposal yet. Also the scrub rules for such a recording.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";
import { scrub } from "../reference/makiba/scrub.js";

register("./setup-stand-in/loader.mjs", import.meta.url);
const host = await import("./setup-stand-in/host.mjs");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");

const recorded = (lang) => JSON.parse(readFileSync(new URL(`./fixtures/model-setups-${lang}.json`, import.meta.url), "utf8"));
const THEME = { foreground: "#000000", muted: "#666666", blocked: "#aa0000", border: "#cccccc", background: "#ffffff", hover: "#eeeeee" };
const PROGRAM = "/abs/stand-in-makiba";
const REPO = "example-org/loom-new";
const PRESS = `setup-approve:${REPO}`;
// The proposed range of the range-approve fixtures.
const RANGE = 118;
const CONTROL = '{"key":"setup.approve","confirm":{"act":"setup","id":"loom-new","read_id":7}}';
const CHECK = [PROGRAM, "screen", "confirm", "--control", CONTROL];
const APPLY = [PROGRAM, "setup", REPO, "--slug", "loom-new", "--read", "7", "--yes"];
const WORDS = {
  en: {
    title: "New repository to register",
    labels: ["Repository", "Project", "Owner", "Network hosts", "Notes"],
    none: "none",
    ask: "Register this repository as shown above?",
    cancel: "Cancel",
    send: "Register",
    checking: "Checking…",
    running: "Registering…",
    ok: `Registered ${REPO}.`,
    gone: "This can no longer be applied. Nothing was run.",
    checkFailed: "Could not check, so nothing was run: ",
    failed: "Registration failed: ",
  },
  ja: {
    title: "新しいリポジトリの登録",
    labels: ["リポジトリ", "プロジェクト", "オーナー", "接続先ホスト", "補足"],
    none: "なし",
    ask: "上の内容でこのリポジトリを登録しますか？",
    cancel: "キャンセル",
    send: "登録する",
    checking: "確認中…",
    running: "登録中…",
    ok: `${REPO} を登録しました。`,
    gone: "この内容はもう適用できません。何も実行していません。",
    checkFailed: "確認できなかったため、何も実行していません: ",
    failed: "登録に失敗しました: ",
  },
};
const WIDTHS = [null, 1440];
const fixture = (name) => JSON.parse(readFileSync(new URL(`./fixtures/${name}.json`, import.meta.url), "utf8")).model;

// The proposal beside an answer, a merge and a waiting range that each offer
// their approval, and the fault Restart stands beside.
function crowded(lang) {
  const d = recorded(lang);
  d.model.band = fixture("model-interface-2-org-fault").band;
  d.model.answers.entries = fixture("model-interface-2-answers-ranges").answers.entries.slice(0, 1);
  d.model.merges = fixture("model-merges-c51dc2f-en").merges.slice(0, 1);
  d.model.ranges = fixture(`model-range-approve-eaa95bb-${lang}`).ranges;
  return d;
}
const OTHERS = [/^control-answer-yes:/, /^control-merge-approve:/, /^control-range-approve:/, /^control-restart$/];
const drawnIds = () => [...host.drawn.byId.keys()];

const gone = (d) => {
  const x = structuredClone(d);
  delete x.model.setups;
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
  let root = null;
  const render = () => {
    host.drawn.byId.clear();
    host.drawn.keyDown.length = 0;
    host.drawn.actions.clear();
    root = screen.render(cx);
    return root;
  };
  const texts = () => host.placedTexts(render());
  const has = (id) => (render(), host.drawn.byId.has(`control-${id}`));
  const click = (id) => {
    render();
    const f = host.drawn.byId.get(`control-${id}`);
    assert.equal(typeof f, "function", `${id} is drawn with a click handler`);
    f({}, cx);
  };
  // The person's Refresh, or the screen's read after an act, with this model.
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
  const press = (id) => screen.pressControl(id, cx);
  return { settle, texts, has, click, press, read, refresh, tick };
}

const count = (texts, s) => texts.filter((x) => x === s).length;
const verbs = () => host.calls.filter((c) => !(c.args[0] === "screen" && c.args[1] === "model")).map((c) => [c.program, ...c.args]);
const said = (lang, d) => {
  const e = d.model.setups[0];
  return [WORDS[lang].title, ...WORDS[lang].labels, e.repo, e.slug, e.owner.name, e.owner.reason, ...e.hosts.flatMap((h) => [h.host, h.reason]), ...e.notes];
};

for (const lang of ["en", "ja"]) {
  const W = WORDS[lang];
  for (const width of WIDTHS) {
    const at = `${lang}, width ${width}`;

    test(`${at}: the proposal, each reason and each note are drawn once, before Approve`, async () => {
      const d = recorded(lang);
      const s = await open(d, width);
      const t = s.texts();
      for (const x of said(lang, d)) assert.equal(count(t, x), 1, `${x} drawn once`);
      const button = t.indexOf(d.model.setups[0].approve.words);
      assert.ok(button >= 0, "the model's approve button");
      for (const x of said(lang, d)) assert.ok(t.indexOf(x) < button, `${x} stands before the button`);
      await s.tick();
      assert.deepEqual(verbs(), [], "nothing runs by itself");
    });

    test(`${at}: Approve, Register, then exactly the check and the returned line, once`, async () => {
      const d = recorded(lang);
      const s = await open(d, width, gone(d));
      s.click(PRESS);
      await s.settle();
      let t = s.texts();
      for (const x of [...said(lang, d), W.ask, W.cancel, W.send]) assert.equal(count(t, x), 1, `${x} drawn once in the confirmation`);
      assert.deepEqual(verbs(), [], "the confirmation runs nothing");
      s.click("setup-send");
      await s.settle();
      assert.deepEqual(verbs(), [CHECK, APPLY]);
      t = s.texts();
      assert.ok(count(t, W.ok) >= 1, "applied is said");
      assert.ok(!t.includes("made up words"), "makiba's stdout is not shown");
      await s.tick();
      assert.deepEqual(verbs(), [CHECK, APPLY], "never run again");
      assert.ok(!s.texts().includes(W.ok), "a later read without the proposal ends the success line");
    });

    test(`${at}: Cancel runs nothing`, async () => {
      const s = await open(recorded(lang), width);
      s.click(PRESS);
      s.click("setup-cancel");
      await s.settle();
      assert.deepEqual(verbs(), []);
      assert.ok(s.has(PRESS));
    });

    test(`${at}: a failed apply shows makiba's first error line under the proposal and in the foot, with no retry`, async () => {
      const d = recorded(lang);
      const s = await open(d, width);
      host.setApprove(() => ({ code: 1, stdout: "", stderr: "stale: read again\nmore" }));
      s.click(PRESS);
      s.click("setup-send");
      await s.settle();
      await s.tick();
      const t = s.texts();
      assert.equal(count(t, `${W.failed}stale: read again`), 2, "under the card and in the foot");
      assert.deepEqual(verbs(), [CHECK, APPLY]);
    });

    test(`${at}: no line, another line or a failed check runs nothing more`, async () => {
      for (const [answer, words] of [
        [{ code: 0, stdout: JSON.stringify({ interface: 2, line: null }), stderr: "" }, W.gone],
        [{ code: 0, stdout: JSON.stringify({ interface: 2, line: `makiba setup ${REPO} --slug loom-new --read 8` }), stderr: "" }, W.gone],
        [{ code: 1, stdout: "", stderr: "boom" }, `${W.checkFailed}boom`],
      ]) {
        const s = await open(recorded(lang), width);
        host.setConfirm(() => answer);
        s.click(PRESS);
        s.click("setup-send");
        await s.settle();
        assert.deepEqual(verbs(), [CHECK]);
        assert.ok(s.texts().includes(words), words);
      }
    });

    test(`${at}: a read that changes or drops the proposal drops the pending act`, async () => {
      const changes = [
        (e) => ((e.read = 8), (e.approve.confirm.read_id = 8)),
        (e) => (e.owner.reason = "other"),
        (e) => (e.hosts[1].host = "example.com"),
        (e) => e.notes.push("another note"),
        null,
      ];
      for (const change of changes) {
        const d = recorded(lang);
        const s = await open(d, width);
        s.click(PRESS);
        let next = structuredClone(d);
        if (change === null) next = gone(d);
        else change(next.model.setups[0]);
        await s.read(next);
        assert.ok(!s.has("setup-send"), "the confirmation is gone");
        assert.deepEqual(verbs(), []);
      }
    });

    test(`${at}: a change during the check runs no apply`, async () => {
      const d = recorded(lang);
      const s = await open(d, width);
      let answer;
      host.setConfirm(() => new Promise((r) => (answer = r)));
      s.click(PRESS);
      s.click("setup-send");
      assert.ok(s.texts().includes(W.checking));
      const next = structuredClone(d);
      next.model.setups[0].notes = [];
      host.setModels(JSON.stringify(next));
      s.refresh();
      await new Promise((r) => setImmediate(r));
      answer({ code: 0, stdout: JSON.stringify({ interface: 2, line: `makiba setup ${REPO} --slug loom-new --read 7` }), stderr: "" });
      await s.settle();
      assert.deepEqual(verbs(), [CHECK]);
    });

    test(`${at}: a failed read or a changed setting during the check runs no apply`, async () => {
      const line = { code: 0, stdout: JSON.stringify({ interface: 2, line: `makiba setup ${REPO} --slug loom-new --read 7` }), stderr: "" };
      for (const invalidate of [
        (s) => (host.setModels("not json"), s.refresh()),
        () => host.inputs[0].edit("/abs/another-makiba"),
      ]) {
        const s = await open(recorded(lang), width);
        let answer;
        host.setConfirm(() => new Promise((r) => (answer = r)));
        s.click(PRESS);
        s.click("setup-send");
        invalidate(s);
        await new Promise((r) => setImmediate(r));
        answer(line);
        await s.settle();
        assert.deepEqual(verbs(), [CHECK]);
      }
    });

    test(`${at}: both runs go through the prefix and machine of the read`, async () => {
      const s = await open(recorded(lang), width, null, { prefixText: '["wsl.exe","-e"]', on: "wsl" });
      s.click(PRESS);
      s.click("setup-send");
      await s.settle();
      const run = host.calls.filter((c) => !c.args.includes("model"));
      assert.deepEqual(run.map((c) => [c.program, ...c.args]), [CHECK, APPLY].map((v) => ["wsl.exe", "-e", ...v]));
      assert.deepEqual(run.map((c) => c.opts.on), ["wsl", "wsl"]);
    });

    test(`${at}: the proposal stays under a project filter`, async () => {
      const d = recorded(lang);
      const s = await open(d, width);
      s.texts();
      s.press("side-project:1");
      assert.ok(s.texts().some((x) => x.startsWith(`${d.model.projects[1].slug} · `)), "the filter is on");
      assert.ok(s.texts().includes(d.model.setups[0].repo));
      assert.ok(s.has(PRESS));
    });

    test(`${at}: a registration that is out and the other acts exclude each other`, async () => {
      const s = await open(crowded(lang), width);
      s.texts();
      for (const re of OTHERS) assert.ok(drawnIds().some((id) => re.test(id)), `${re} is offered beside the proposal`);
      s.click(PRESS);
      s.click("restart");
      assert.ok(!s.has("setup-send"), "another act's confirmation closes this one");
      s.click(PRESS);
      assert.ok(!s.has("restart-yes"), "and this one closes the other");
      let answer;
      host.setApprove(() => new Promise((r) => (answer = r)));
      s.click("setup-send");
      await new Promise((r) => setImmediate(r));
      assert.ok(s.texts().includes(W.running));
      s.texts();
      for (const re of OTHERS) assert.ok(!drawnIds().some((id) => re.test(id)), `${re} is not offered while registering`);
      answer({ code: 0, stdout: "", stderr: "" });
      await s.settle();
      assert.ok(s.has("restart"));
    });

    test(`${at}: another approval's confirmation and this one close each other`, async () => {
      const d = crowded(lang);
      const s = await open(d, width);
      for (const [press, send] of [
        [`answer-yes:${d.model.answers.entries[0].id}`, "act-yes"],
        [`merge-approve:${d.model.merges[0].id}`, "merge-send"],
        [`range-approve:${RANGE}`, "range-send"],
      ]) {
        s.click(PRESS);
        s.click(press);
        assert.ok(s.has(send), `${press} opened its confirmation`);
        assert.ok(!s.has("setup-send"), `${press} closes this one`);
        s.click(PRESS);
        assert.ok(s.has("setup-send"));
        assert.ok(!s.has(send), `this one closes ${press}`);
        s.click("setup-cancel");
      }
      await s.settle();
      assert.deepEqual(verbs(), []);
    });

    test(`${at}: no approval of a registration while another act runs`, async () => {
      const d = crowded(lang);
      // The fields, in the order the screen makes them: program, prefix, range, merge.
      for (const out of [
        (s) => (s.click("restart"), s.click("restart-yes")),
        (s) => (s.click(`answer-yes:${d.model.answers.entries[0].id}`), s.click("act-yes")),
        (s) => (s.click(`range-approve:${RANGE}`), host.inputs[2].edit(String(RANGE)), s.click("range-send")),
        (s) => (s.click(`merge-approve:${d.model.merges[0].id}`), host.inputs[3].edit(String(d.model.merges[0].id)), s.click("merge-send")),
      ]) {
        const s = await open(d, width);
        assert.ok(s.has(PRESS));
        out(s);
        assert.ok(!s.has(PRESS));
        await s.settle();
      }
    });

    test(`${at}: a proposal that cannot be approved is drawn with its notes and no button`, async () => {
      const unread = [
        (e) => (e.approve = null),
        (e) => (e.hosts[0] = { host: "x" }),
        (e) => e.notes.push(5),
        (e) => (e.approve.confirm.read_id = 6),
        (e) => (e.repo = "a/b c"),
        (e) => (e.hosts = "x"),
        (e) => (e.hosts = [5]),
      ];
      for (const change of unread) {
        const d = recorded(lang);
        change(d.model.setups[0]);
        const s = await open(d, width);
        assert.ok(s.texts().includes(d.model.setups[0].notes[0]), "the note");
        assert.ok(!s.texts().includes(W.none), "hosts that cannot be read are never said to be none");
        assert.ok(![...host.drawn.byId.keys()].some((id) => id.startsWith("control-setup-")), "no control");
      }
    });

    test(`${at}: no owner and no hosts`, async () => {
      const d = recorded(lang);
      Object.assign(d.model.setups[0], { owner: null, hosts: [] });
      const s = await open(d, width);
      const t = s.texts();
      assert.ok(!t.includes(W.labels[2]), "no owner row");
      assert.equal(count(t, W.none), 1, "the hosts say none");
      assert.ok(s.has(PRESS));
    });
  }
}

test("scrub knows a recording's proposals and keeps none of their names", () => {
  const raw = {
    interface: 2,
    model: {
      setups: [
        {
          repo: "acme/widget",
          slug: "widget",
          read: 7,
          owner: { name: "acme", reason: "private reason" },
          hosts: [{ host: "git.acme.internal", reason: "another private reason" }],
          notes: ["a private note"],
          approve: { key: "setup.approve", words: "Approve this repository", line: null, confirm: { act: "setup", id: "widget", read_id: 7 } },
        },
      ],
    },
  };
  const out = scrub(raw);
  assert.doesNotMatch(JSON.stringify(out), /acme|widget|private/);
  const e = out.model.setups[0];
  assert.equal(e.repo, `${e.owner.name}/${e.slug}`);
  assert.equal(e.approve.confirm.id, e.slug);
  assert.equal(e.approve.words, "Approve this repository");
});
