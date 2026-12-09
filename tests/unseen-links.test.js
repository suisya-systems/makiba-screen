// Issue #202: the look-later card of Issue #193 draws what makiba#1765 adds
// to model.projects[].unseen: the card's explaining line (`about`), each
// landing's pull request title (`pr_title`) beside a control that opens its
// `url`, and each file (`files[]`) as a control that opens its own `url`,
// with its reason (`why`) beside it. A press opens exactly the model's
// address, found again in the model shown at the press; nothing opens by
// itself. A field that is absent draws nothing; Mark seen runs its model
// line as before. Drawn by main.js through the stand-in of tests/phase.test.js,
// at one column and at 1440 px, in English and in Japanese. The projects are
// built by hand from makiba's shape.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";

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
  en: {
    about: "Changes that landed without you looking at them, in this project's early phase.",
    unseen: "2 to look at later",
    mark: "Mark seen",
    why: "a test file changed",
    first: "Draw the frame",
    second: "Keep the gate",
  },
  ja: {
    about: "初期段階のあいだに、見ないまま入った変更です。",
    unseen: "あとで見る 2 件",
    mark: "見たことにする",
    why: "テストファイルが変わった",
    first: "枠を描く",
    second: "ゲートを保つ",
  },
};

const PR1 = "https://github.com/example-org/loom/pull/20";
const PR2 = "https://github.com/example-org/loom/pull/7";
const diff = (pr, path) => `${pr}/files#diff-${createHash("sha256").update(path).digest("hex")}`;
const F1 = diff(PR1, "tests/test_frame.py");
const F2 = diff(PR1, "src/frame.rs");
const F3 = diff(PR2, "tests/a.rs");

const rows = (lang) => [
  {
    title: "example-org/loom#20",
    repo: "example-org/loom",
    pr: 20,
    paths: ["tests/test_frame.py", "src/frame.rs"],
    pr_title: SAID[lang].first,
    url: PR1,
    files: [
      { path: "tests/test_frame.py", url: F1, why: SAID[lang].why },
      { path: "src/frame.rs", url: F2 },
    ],
  },
  {
    title: "example-org/loom#7",
    repo: "example-org/loom",
    pr: 7,
    paths: ["tests/a.rs"],
    pr_title: SAID[lang].second,
    url: PR2,
    files: [{ path: "tests/a.rs", url: F3 }],
  },
];

const unseen = (lang) => ({ about: SAID[lang].about, count: 2, words: SAID[lang].unseen, rows: rows(lang), mark: { key: "phase.seen", words: SAID[lang].mark, line: LINE, confirm: null } });
const project = (slug, more) => ({ slug, repo: `example-org/${slug}`, shared_with: [], heading_words: null, ...more });

function model(lang, change = () => {}) {
  const d = json(`model-update-${lang}`);
  delete d.model.update;
  d.model.projects = [
    project("loom", { phase: "early", phase_words: null, unseen: unseen(lang), line: { name: "loom", count: 0, state: null, state_words: null } }),
    project("notes", { phase: "stable", phase_words: null, unseen: null }),
  ];
  change(d.model.projects[0].unseen, d.model);
  return d;
}

const PR_ID = (k, url) => `unseen-pr:0:${k}:${url}`;
const FILE_ID = (k, j, url) => `unseen-file:0:${k}:${j}:${url}`;
const ALL_IDS = [PR_ID(0, PR1), FILE_ID(0, 0, F1), FILE_ID(0, 1, F2), PR_ID(1, PR2), FILE_ID(1, 0, F3)];

async function open(d, width) {
  host.setModels(JSON.stringify(d));
  host.setTheme(THEME);
  host.setApprove(() => ({ code: 0, stdout: "", stderr: "" }));
  host.calls.length = 0;
  host.inputs.length = 0;
  host.keyboard.holder = null;
  globalThis.localStorage = { getItem: () => JSON.stringify({ program: PROGRAM, prefixText: "" }), setItem() {} };
  const spawned = [];
  const timers = [];
  const opened = [];
  const cx = {
    notify() {},
    focus_handle: () => host.focusHandle(),
    timer: { every: (_ms, f) => timers.push(f) },
    bind_keys() {},
    stop_propagation() {},
    open_url(url) {
      opened.push(url);
    },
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
  const reading = () => host.placedTexts(render()).join(" ");
  const has = (id) => (render(), host.drawn.byId.has(`control-${id}`));
  // The click handlers of the controls drawn now, kept.
  const handlers = (ids) => {
    render();
    return new Map(ids.map((id) => [id, host.drawn.byId.get(`control-${id}`)]));
  };
  const click = (id) => {
    const f = handlers([id]).get(id);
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
  return { cx, opened, settle, reading, has, handlers, click, read, tick };
}

const count = (text, s) => text.split(s).length - 1;
const verbs = () => host.calls.filter((c) => !(c.args[0] === "screen" && c.args[1] === "model")).map((c) => [c.program, ...c.args]);

for (const lang of ["en", "ja"]) {
  for (const width of WIDTHS) {
    const at = `${lang}, width ${width}`;
    const W = SAID[lang];

    test(`${at}: the card says what it is, each landing's title and each file with its reason; nothing opens by itself`, async () => {
      const s = await open(model(lang), width);
      const text = s.reading();
      for (const x of [W.about, W.first, W.second, W.why, W.unseen, W.mark, "example-org/loom#20", "example-org/loom#7", "src/frame.rs", "tests/a.rs"]) assert.equal(count(text, x), 1, x);
      // "tests/test_frame.py" is drawn once as its own control.
      assert.equal(count(text, "tests/test_frame.py"), 1);
      assert.ok(text.indexOf(W.about) < text.indexOf(W.unseen), "the explaining line is at the top");
      assert.ok(text.indexOf(W.first) < text.indexOf(W.why) && text.indexOf(W.why) < text.indexOf(W.second), "the model's order");
      assert.ok(!text.includes("not readable"));
      for (const id of ALL_IDS) assert.ok(s.has(id), id);
      assert.ok(s.has(BUTTON));
      await s.tick();
      await s.read(model(lang));
      s.reading();
      assert.deepEqual(s.opened, [], "nothing opens on render, refresh or timer");
      assert.deepEqual(verbs(), []);
    });

    test(`${at}: a press opens exactly the model's address, once, and sends nothing`, async () => {
      const s = await open(model(lang), width);
      s.click(PR_ID(1, PR2));
      assert.deepEqual(s.opened, [PR2]);
      s.click(FILE_ID(0, 0, F1));
      assert.deepEqual(s.opened, [PR2, F1]);
      await s.settle();
      assert.deepEqual(verbs(), []);
    });

    test(`${at}: Mark seen runs exactly its model line once, as before`, async () => {
      const s = await open(model(lang), width);
      s.click(BUTTON);
      await s.settle();
      assert.deepEqual(verbs(), [RUN]);
      assert.deepEqual(s.opened, []);
    });

    test(`${at}: a control kept from an earlier draw opens nothing once its target is gone or changed, and its own address otherwise`, async () => {
      // (a) the two landings swapped: every kept control now names another address.
      let s = await open(model(lang), width);
      let kept = s.handlers(ALL_IDS);
      await s.read(model(lang, (u) => u.rows.reverse()));
      for (const id of ALL_IDS) kept.get(id)({}, s.cx);
      assert.deepEqual(s.opened, [], "swapped");
      // (b) the second landing gone: its controls open nothing, the first's still open.
      s = await open(model(lang), width);
      kept = s.handlers(ALL_IDS);
      await s.read(model(lang, (u) => u.rows.pop()));
      for (const id of [PR_ID(1, PR2), FILE_ID(1, 0, F3)]) kept.get(id)({}, s.cx);
      assert.deepEqual(s.opened, [], "removed");
      for (const id of [PR_ID(0, PR1), FILE_ID(0, 0, F1), FILE_ID(0, 1, F2)]) kept.get(id)({}, s.cx);
      assert.deepEqual(s.opened, [PR1, F1, F2], "kept");
      // (c) one file's address changed: only that control opens nothing.
      s = await open(model(lang), width);
      kept = s.handlers(ALL_IDS);
      const other = diff(PR1, "src/other.rs");
      await s.read(model(lang, (u) => (u.rows[0].files[1].url = other)));
      kept.get(FILE_ID(0, 1, F2))({}, s.cx);
      assert.deepEqual(s.opened, [], "changed");
      for (const id of [PR_ID(0, PR1), FILE_ID(0, 0, F1), PR_ID(1, PR2), FILE_ID(1, 0, F3)]) kept.get(id)({}, s.cx);
      assert.deepEqual(s.opened, [PR1, F1, PR2, F3]);
      // A control drawn now opens its own address.
      s.click(FILE_ID(0, 1, other));
      assert.deepEqual(s.opened, [PR1, F1, PR2, F3, other]);
    });

    test(`${at}: a model without the new fields draws the card as before, with no control that opens`, async () => {
      const old = (u) => {
        delete u.about;
        for (const r of u.rows) {
          delete r.pr_title;
          delete r.url;
          delete r.files;
        }
      };
      const s = await open(model(lang, old), width);
      const text = s.reading();
      for (const x of [W.about, W.first, W.second, W.why, "not readable"]) assert.ok(!text.includes(x), x);
      for (const x of ["example-org/loom#20", "tests/test_frame.py · src/frame.rs", "example-org/loom#7", "tests/a.rs", W.unseen]) assert.equal(count(text, x), 1, x);
      for (const id of ALL_IDS) assert.ok(!s.has(id), id);
      assert.ok(s.has(BUTTON));
      assert.deepEqual(s.opened, []);
    });

    test(`${at}: a row whose files name only some of its paths draws every path once`, async () => {
      const partial = (u) => {
        u.rows[0].paths = ["tests/test_frame.py", "src/frame.rs", "docs/frame.md"];
        u.rows[0].files = [{ path: "tests/test_frame.py", url: F1, why: W.why }];
      };
      const s = await open(model(lang, partial), width);
      const text = s.reading();
      for (const x of ["tests/test_frame.py", "src/frame.rs", "docs/frame.md", W.why]) assert.equal(count(text, x), 1, x);
      assert.ok(s.has(FILE_ID(0, 0, F1)));
      assert.ok(!s.has(FILE_ID(0, 1, F2)));
    });

    test(`${at}: an address not of the model's form draws no control and a mark; a missing reason or address draws nothing`, async () => {
      for (const [bad, field] of [
        [(u) => (u.rows[1].url = "https://example.com/loom/pull/7"), "rows[1].url"],
        [(u) => (u.rows[1].url = `${PR2}?x=1`), "rows[1].url"],
        [(u) => (u.rows[1].url = 7), "rows[1].url"],
        [(u) => (u.rows[0].files[0].url = `${PR2}/files#diff-${"a".repeat(64)}`), "rows[0].files[0].url"],
        [(u) => (u.rows[0].files[0].url = `${PR1}/files#diff-${"A".repeat(64)}`), "rows[0].files[0].url"],
        [(u) => (u.rows[0].files[0].url = `javascript:alert(1)`), "rows[0].files[0].url"],
      ]) {
        const s = await open(model(lang, bad), width);
        const text = s.reading();
        assert.ok(text.includes(`not readable: projects[0].unseen.${field}`), field);
        if (field === "rows[1].url") {
          assert.ok(!s.has(PR_ID(1, PR2)));
          assert.equal(count(text, "example-org/loom#7"), 1);
        } else {
          assert.equal(count(text, "tests/test_frame.py"), 1);
          assert.ok(!s.has(FILE_ID(0, 0, F1)));
        }
        assert.deepEqual(s.opened, []);
      }
      const s = await open(
        model(lang, (u) => {
          delete u.rows[0].files[0].why;
          delete u.rows[0].files[1].url;
          delete u.rows[1].pr_title;
        }),
        width,
      );
      const text = s.reading();
      assert.ok(!text.includes(W.why) && !text.includes(W.second) && !text.includes("not readable"));
      assert.equal(count(text, "src/frame.rs"), 1);
      assert.ok(!s.has(FILE_ID(0, 1, F2)) && s.has(FILE_ID(0, 0, F1)) && s.has(PR_ID(1, PR2)));
    });
  }
}
