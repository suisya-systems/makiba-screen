// Issue #108: the sidebar's project entries are one dropdown. One control
// shows the current choice ("All repositories" or the chosen project); its
// press opens the list of every project with the words each entry carried;
// a choice filters exactly as Issue #69 did, at one column too, and sends
// nothing; the keyboard opens, moves, chooses and closes. What is read is
// pinned, not how the list is laid over the screen. main.js runs under
// tests/range-approve-click-stand-in/, used as it is.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

register("./range-approve-click-stand-in/loader.mjs", import.meta.url);
const host = await import("./range-approve-click-stand-in/host.mjs");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");
const { TAB_NEXT, TAB_PREV } = await import("../makiba-screen/conversation.js");
const { shownParts, filterStateText } = await import("../makiba-screen/project-filter.js");
const { readProjects, PROJECTS_GAP } = await import("../makiba-screen/projects.js");

const fixture = (name) => JSON.parse(readFileSync(new URL(`./fixtures/${name}.json`, import.meta.url), "utf8"));
const rows = (lang) => {
  const d = fixture(`model-interface-2-rows-${lang}`);
  for (const h of modelOf(d).ready?.held ?? []) h.blocked_by = [];
  return d;
};
const modelOf = (d) => d.model ?? d;
const THEME = { foreground: "#000", muted: "#666", blocked: "#a00", border: "#ccc", background: "#fff", hover: "#eee" };
const LANGS = { en: { all: "All repositories", views: "Views" }, ja: { all: "すべてのリポジトリ", views: "その他" } };
const WIDTHS = [null, 900, 1440];
const MENU = "side-projects:menu";
const ALL = "side-projects:all";

function find(node, id) {
  if (!node || !node[host.TREE]) return null;
  if (node[host.TREE].id === id) return node;
  for (const k of node[host.TREE].kids) {
    const got = find(k, id);
    if (got !== null) return got;
  }
  return null;
}

async function open(data, width) {
  host.setModels(JSON.stringify(data));
  host.setTheme(THEME);
  host.calls.length = 0;
  host.inputs.length = 0;
  host.keyboard.holder = null;
  globalThis.localStorage = { getItem: () => JSON.stringify({ program: "/abs/stand-in-makiba", prefixText: "" }), setItem() {} };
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
  assert.equal(screen.state.phase, "ok", screen.state.message);
  host.focusHandle().focus();
  screen.screenWidth = width;
  let root = null;
  const render = () => {
    host.drawn.byId.clear();
    host.drawn.keyDown.length = 0;
    host.drawn.actions.clear();
    root = screen.render(cx);
    return host.placedTexts(root);
  };
  const press = (id) => {
    const f = host.drawn.byId.get(id);
    assert.equal(typeof f, "function", `${id} is drawn with a click handler`);
    f({}, cx);
    return render();
  };
  const click = (id) => press(`control-${id}`);
  const key = (name) => {
    for (const f of [...host.drawn.keyDown]) f({ key: name }, cx);
    return render();
  };
  const tab = (back = false) => {
    host.drawn.actions.get(back ? TAB_PREV : TAB_NEXT)({}, cx);
    return render();
  };
  // What one control reads.
  const reads = (id) => {
    const node = find(root, `control-${id}`);
    assert.ok(node !== null, `${id} is drawn`);
    return host.placedTexts(node);
  };
  const controls = () => screen.lineControls.map((c) => c.id).filter((id) => id.startsWith("side-project"));
  const cursor = () => screen.lineControls[screen.keyCursor].id;
  const texts = render();
  return { screen, cx, settle, render, press, click, key, tab, reads, controls, cursor, texts };
}

const everyEntry = (d) => [ALL, ...modelOf(d).projects.map((_, n) => `side-project:${n}`)];
const count = (texts, word) => texts.filter((x) => x === word).length;

const onlyReads = () =>
  assert.deepEqual([...new Set(host.calls.map((c) => c.args.join(" ")))], ["screen model"], "no makiba verb but the read");

async function tabTo(s, id) {
  for (let n = 0; s.cursor() !== id; n++) {
    assert.ok(n <= s.screen.lineControls.length, `Tab reaches ${id}`);
    s.tab();
  }
}

for (const [lang, L] of Object.entries(LANGS)) {
  for (const width of WIDTHS) {
    const at = `${lang}, width ${width}`;

    test(`${at}: one control reads "all repositories"; its press lists every project`, async () => {
      const d = rows(lang);
      for (const p of modelOf(d).projects) delete p.line;
      const s = await open(d, width);
      assert.deepEqual(s.controls(), [MENU]);
      assert.deepEqual(s.reads(MENU), [L.all, "▾"]);
      s.click(MENU);
      assert.deepEqual(s.controls(), [MENU, ...everyEntry(d)]);
      assert.deepEqual(s.reads(MENU), [L.all, "▴"]);
      assert.deepEqual(s.reads(ALL), [L.all]);
      modelOf(d).projects.forEach((p, n) => {
        const entry = s.reads(`side-project:${n}`);
        for (const word of [p.slug, p.repo, p.no_repo_words, p.range_words, p.status_words, p.budget_words, p.state_words]) {
          if (word !== null) assert.ok(entry.includes(word), `${p.slug}: ${word}`);
        }
      });
      s.click(MENU);
      assert.deepEqual(s.controls(), [MENU], "a second press closes");
      assert.equal(s.screen.state.slug, null);
      onlyReads();
    });

    test(`${at}: a choice filters as before, closes the list and sends nothing`, async () => {
      const d = rows(lang);
      const s = await open(d, width);
      const before = s.texts;
      const head = before.slice(0, before.indexOf("▾") - 1);
      s.click(MENU);
      assert.deepEqual(s.reads("side-project:2"), ["loom", "1"], "the entry's name and count");
      const texts = s.click("side-project:2");
      assert.deepEqual(s.controls(), [MENU]);
      assert.deepEqual(s.reads(MENU), ["loom", "1", "▾"]);
      assert.equal(s.screen.state.slug, "loom");
      const model = s.screen.state.model;
      assert.deepEqual(s.screen.state.shownModel, shownParts(model, { slug: "loom", pickId: s.screen.pick.id, pickPrev: s.screen.pickPrev }).model);
      assert.deepEqual(s.screen.state.shownModel.top, model.top);
      assert.deepEqual(s.screen.state.shownModel.band, model.band);
      assert.ok(texts.includes(filterStateText(readProjects(model), "loom")), "the state line");
      // The header and the top line read as without a filter.
      assert.deepEqual(texts.slice(0, head.length), head);
      s.click(MENU);
      assert.equal(s.cursor(), "side-project:2", "the cursor opens on the current choice");
      s.click(ALL);
      assert.deepEqual(s.reads(MENU), [L.all, "▾"]);
      assert.deepEqual(s.render(), before, "everything again");
      onlyReads();
    });

    test(`${at}: the keyboard opens, moves, chooses and closes`, async () => {
      const d = rows(lang);
      const s = await open(d, width);
      await tabTo(s, MENU);
      s.key("enter");
      assert.deepEqual(s.controls(), [MENU, ...everyEntry(d)]);
      assert.equal(s.cursor(), ALL);
      for (const id of ["side-project:0", "side-project:1", "side-project:2", ALL]) {
        s.key("down");
        assert.equal(s.cursor(), id);
      }
      s.key("up");
      assert.equal(s.cursor(), "side-project:2");
      s.tab();
      assert.equal(s.cursor(), ALL, "Tab stays in the list");
      s.tab(true);
      assert.equal(s.cursor(), "side-project:2", "so does Shift-Tab");
      s.key("tab");
      assert.equal(s.cursor(), "side-project:2", "the Tab key alone moves nothing twice");
      s.key("escape");
      assert.deepEqual(s.controls(), [MENU]);
      assert.equal(s.cursor(), MENU);
      assert.equal(s.screen.state.slug, null, "Escape chooses nothing");
      for (const k of ["up", "down", "escape"]) {
        s.key(k);
        assert.equal(s.cursor(), MENU, `${k} on the closed control`);
        assert.deepEqual(s.controls(), [MENU]);
      }
      s.key("space");
      s.key("down");
      s.key("down");
      s.key("enter");
      assert.equal(s.screen.state.slug, "loom-3");
      assert.deepEqual(s.controls(), [MENU]);
      assert.equal(s.cursor(), MENU);
      s.key("enter");
      assert.equal(s.cursor(), "side-project:1");
      s.key("up");
      s.key("up");
      s.key("space");
      assert.equal(s.screen.state.slug, null);
      assert.equal(s.cursor(), MENU);
      onlyReads();
    });
  }

  test(`${lang}: an unreadable project row is read under the closed control`, async () => {
    const d = rows(lang);
    modelOf(d).projects.push({ repo: "example-org/nameless", shared_with: [] });
    for (const width of WIDTHS) {
      const s = await open(d, width);
      assert.equal(count(s.texts, "project row 4 unreadable: no slug"), 1, `width ${width}`);
      assert.equal(count(s.click(MENU), "project row 4 unreadable: no slug"), 1, `width ${width}: open`);
    }
  });

  test(`${lang}, one column: "${L.all}" stands over what stays the whole organization's`, async () => {
    const choose = async (d) => {
      const s = await open(d, null);
      s.click(MENU);
      return s.click("side-project:2");
    };
    const clean = await choose(rows(lang));
    assert.equal(count(clean, L.all), 1);
    assert.equal(clean[clean.indexOf(L.all) + 1], L.views, "over the views' counts");
    const failures = rows(lang);
    modelOf(failures).failures.words.more = 42;
    assert.equal(count(await choose(failures), L.all), 2, "over failures that cannot be cut");
    const ranges = rows(lang);
    delete modelOf(ranges).ranges[0].budget_words;
    assert.equal(count(await choose(ranges), L.all), 2, "over ranges that cannot be cut");
    // The same for a model with no rows, drawn as before.
    for (const [part, spoil] of [["failures", (m) => (m.failures.words.more = 42)], ["ranges", (m) => delete m.ranges[0].budget_words]]) {
      const d = rows(lang);
      const strip = (v) => {
        if (v === null || typeof v !== "object") return;
        if (!Array.isArray(v)) delete v.row;
        Object.values(v).forEach(strip);
      };
      strip(d);
      spoil(modelOf(d));
      assert.equal(count(await choose(d), L.all), 2, `no rows: over ${part}`);
    }
  });
}

test("one column, an older model: the views and the ranges say they are the whole organization's", async () => {
  const s = await open(fixture("model-interface-2-answers-ranges"), null);
  const mark = "not in the model: projects_words.heading";
  assert.deepEqual(s.reads(MENU), [PROJECTS_GAP, "▾"]);
  assert.equal(count(s.texts, mark), 0);
  s.click(MENU);
  const texts = s.click("side-project:1");
  assert.equal(s.screen.state.slug, "loom");
  assert.deepEqual(s.screen.state.unfiltered, ["ranges"]);
  assert.equal(count(texts, mark), 2);
});

test("a projects part that cannot be read is drawn as its line, with no dropdown", async () => {
  const d = rows("en");
  modelOf(d).projects = "x";
  for (const width of WIDTHS) {
    const s = await open(d, width);
    assert.deepEqual(s.controls(), []);
    assert.ok(s.texts.includes("Projects unreadable: the projects part is not a list"), `width ${width}`);
  }
});

for (const width of [null, 1440]) {
  test(`width ${width}: another press, a settings change, a Refresh and a new layout close the list`, async () => {
    const d = rows("en");
    const s = await open(d, width);
    const opened = () => {
      s.click(MENU);
      assert.equal(s.controls().length, 1 + everyEntry(d).length);
    };
    opened();
    s.click(s.screen.lineControls.find((c) => c.id.startsWith("pick:")).id);
    assert.deepEqual(s.controls(), [MENU], "another control's press");

    opened();
    s.screen.screenWidth = width === null ? 1440 : null;
    s.render();
    assert.deepEqual(s.controls(), [MENU], "another layout");
    s.screen.screenWidth = width;
    s.render();

    opened();
    s.press("refresh");
    await s.settle();
    s.render();
    assert.deepEqual(s.controls(), [MENU], "a Refresh");

    opened();
    s.screen.settingsChanged(s.cx);
    s.render();
    s.press("refresh");
    await s.settle();
    s.render();
    assert.deepEqual(s.controls(), [MENU], "a settings change");
    onlyReads();
  });

  test(`width ${width}: a long list keeps every project, in the model's order, reachable by the keys`, async () => {
    const d = rows("en");
    const projects = modelOf(d).projects;
    for (let i = 0; i < 20; i++) projects.push({ ...projects[0], slug: `extra-${i}`, line: { ...projects[0].line, name: `extra-${i}` } });
    const s = await open(d, width);
    s.click(MENU);
    assert.deepEqual(s.controls(), [MENU, ...everyEntry(d)]);
    s.key("up");
    assert.equal(s.cursor(), `side-project:${projects.length - 1}`);
    s.key("enter");
    assert.equal(s.screen.state.slug, "extra-19");
    assert.deepEqual(s.reads(MENU), ["extra-19", "0", "▾"]);
    onlyReads();
  });
}
