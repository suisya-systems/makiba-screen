// Issue #122: an open task of the range card whose task has a pull request
// in the model (the same task_id) has one "Open on GitHub", which opens that
// pull request's page through gpui-kit's cx.open_url and runs no makiba verb,
// by click and by Tab then Enter or Space, at one column and at 1440 px, with
// the model's rows and without them. A task with no pull request has none;
// one whose pull request's repo cannot be used has none and says why; an
// Issue inside a group has none. Over the recorded ranges 88 (two open tasks,
// loom#77 and loom#76) and 90 (three, no pull request). main.js runs under
// tests/range-approve-click-stand-in/, used as it is.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

register("./range-approve-click-stand-in/loader.mjs", import.meta.url);
const host = await import("./range-approve-click-stand-in/host.mjs");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");
const { TAB_NEXT } = await import("../makiba-screen/conversation.js");
const prOpen = await import("../makiba-screen/pr-open.js");
const { readRangeCard } = await import("../makiba-screen/range-card.js");

const RECORDED = readFileSync(new URL("./fixtures/model-interface-2-rows-en.json", import.meta.url), "utf8");
const THEME = { foreground: "#000", muted: "#666", blocked: "#a00", border: "#ccc", background: "#fff", hover: "#eee" };
const URL_77 = "https://github.com/example-org/loom/pull/77";
const URL_76 = "https://github.com/example-org/loom/pull/76";
const NOT_OPENED = 'Not opened: repo is not OWNER/NAME · "a/b/c"';

const modelOf = (d) => d.model ?? d;
const rangeOf = (d, id) => modelOf(d).ranges.find((g) => g.id === id);

function recorded(rows) {
  const d = JSON.parse(RECORDED);
  if (!rows) {
    const strip = (v) => {
      if (v === null || typeof v !== "object") return;
      if (!Array.isArray(v)) delete v.row;
      Object.values(v).forEach(strip);
    };
    strip(d);
  }
  return d;
}

async function readScreen(data) {
  host.setModels(JSON.stringify(data));
  host.setTheme(THEME);
  host.calls.length = 0;
  host.inputs.length = 0;
  host.keyboard.holder = null;
  globalThis.localStorage = { getItem: () => JSON.stringify({ program: "/abs/stand-in-makiba", prefixText: "" }), setItem() {} };
  const spawned = [];
  const opened = [];
  const cx = {
    notify() {},
    focus_handle: () => host.focusHandle(),
    timer: { every() {} },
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
  await Promise.all(spawned.slice(1));
  assert.equal(screen.state.phase, "ok", screen.state.message);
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
  const key = (name) => {
    for (const f of host.drawn.keyDown) f({ key: name }, cx);
  };
  const tab = () => host.drawn.actions.get(TAB_NEXT)({}, cx);
  return { screen, render, click, key, tab, opened };
}

// The card of range 88 shown, as the person's press of its line does.
async function range88(data, width) {
  const s = await readScreen(data);
  s.screen.screenWidth = width;
  s.render();
  s.click("pick:88");
  return { ...s, texts: s.render() };
}

// The opening controls of the card (not the pull request rows' own).
const taskIds = (screen) => screen.lineControls.map((c) => c.id).filter((id) => id.includes("pr-open:") && !id.startsWith("pr-open:"));
const count = (texts, s) => texts.filter((x) => x === s).length;

for (const width of [null, 1440]) {
  for (const rows of [true, false]) {
    const name = `width ${width}, ${rows ? "with rows" : "no rows"}`;

    test(`${name}: each open task with a pull request has one Open on GitHub, with an id of its own`, async () => {
      const { screen } = await range88(recorded(rows), width);
      const ids = taskIds(screen);
      assert.equal(ids.length, 2);
      assert.ok(ids[0].endsWith("pr-open:example-org/loom#77"), ids[0]);
      assert.ok(ids[1].endsWith("pr-open:example-org/loom#76"), ids[1]);
      for (const id of ids) assert.equal(screen.lineControls.find((c) => c.id === id).label, "Open on GitHub");
      const all = screen.lineControls.map((c) => c.id);
      assert.equal(new Set(all).size, all.length, "no two drawn controls share an id");
    });

    test(`${name}: a click opens the task's pull request once and runs no verb`, async () => {
      const { screen, render, click, opened } = await range88(recorded(rows), width);
      const before = host.calls.length;
      click(taskIds(screen)[0]);
      render();
      assert.deepEqual(opened, [URL_77]);
      assert.equal(host.calls.length, before, "no makiba verb");
    });

    test(`${name}: Tab to the control, then Enter, then Space, opens it and runs no verb`, async () => {
      const { screen, render, key, tab, opened } = await range88(recorded(rows), width);
      const id = taskIds(screen)[1];
      for (let n = 0; screen.lineControls[screen.keyCursor].id !== id && n <= screen.lineControls.length; n++) {
        tab();
        render();
      }
      assert.equal(screen.lineControls[screen.keyCursor].id, id, "the cursor reached the control");
      const before = host.calls.length;
      key("enter");
      render();
      key("space");
      assert.deepEqual(opened, [URL_76, URL_76]);
      assert.equal(host.calls.length, before, "no makiba verb");
    });

    test(`${name}: open tasks with no pull request have none, and no line says so`, async () => {
      const { screen, render } = await readScreen(recorded(rows));
      screen.screenWidth = width;
      const texts = render();
      assert.equal(rangeOf(recorded(rows), 90).active.length, 3, "range 90, the model's own selection, has open tasks");
      assert.deepEqual(taskIds(screen), []);
      assert.deepEqual(texts.filter((x) => x.startsWith("Not opened")), []);
    });

    test(`${name}: a pull request whose repo cannot be used: no control, the line; the other still opens`, async () => {
      const d = recorded(rows);
      modelOf(d).pull_requests.find((r) => r.task_id === "t4").repo = "a/b/c";
      const { screen, click, texts, opened } = await range88(d, width);
      const ids = taskIds(screen);
      assert.equal(ids.length, 1);
      // At one column the pull request's own row says it once more.
      assert.equal(count(texts, NOT_OPENED), width === null ? 2 : 1);
      click(ids[0]);
      assert.deepEqual(opened, [URL_76]);
    });

    test(`${name}: an Issue inside an opened group has none`, async () => {
      const d = recorded(rows);
      const { screen, render, click, texts } = await range88(d, width);
      const merged = rangeOf(d, 88).groups.folded.find((x) => x.key === "landed" || x.words === "merged");
      click(`fold:88:${merged.key}`);
      const after = render();
      assert.ok(after.length > texts.length, "the group is open");
      assert.equal(taskIds(screen).length, 2);
    });

    test(`${name}: tasks whose Issue numbers cannot be read have a working control each`, async () => {
      const d = recorded(rows);
      for (const e of rangeOf(d, 88).active) e.issue = null;
      const { screen, render, click, opened } = await range88(d, width);
      const ids = taskIds(screen);
      assert.equal(new Set(ids).size, 2);
      for (const id of ids) {
        click(id);
        render();
      }
      assert.deepEqual(opened, [URL_77, URL_76]);
    });
  }
}

test("under a project filter that leaves the ranges whole, a task still opens a pull request the filter hides", async () => {
  const d = recorded(true);
  // A mark on one range: the filter then copies the ranges as sent (project-filter.js).
  delete rangeOf(d, 87).budget_words;
  const s = await range88(d, 1440);
  const n = modelOf(d).projects.findIndex((p) => p.slug === "loom-2");
  s.click("side-projects:menu");
  s.render();
  s.click(`side-project:${n}`);
  s.render();
  assert.equal(s.screen.state.slug, "loom-2");
  assert.deepEqual(s.screen.state.shownModel.pull_requests, [], "the filter hides every pull request");
  const ids = taskIds(s.screen);
  assert.equal(ids.length, 2);
  s.click(ids[0]);
  assert.deepEqual(s.opened, [URL_77]);
});

test("the tie is the task_id alone, the first row of several; a row gone at the press opens nothing", () => {
  const { taskPage, prOpenAction, openPress } = prOpen;
  const rows = [null, { task_id: "t2", repo: "a/b", pr: 1 }, { task_id: "t1", repo: "a/b", pr: 2 }, { task_id: "t1", repo: "a/b", pr: 3 }];
  const card = (e) => readRangeCard({ id: 5, items: [], active: [e], groups: { open: [], folded: [] } }).active[0];
  const task = { issue: 9, ref: "b#9", title: "T", words: "w", pr: null };
  const page = taskPage(5, card({ ...task, task_id: "t1" }), rows);
  assert.equal(page.url, "https://github.com/a/b/pull/2");
  for (const task_id of [undefined, null, "", 7, ["t1"]]) {
    assert.equal(taskPage(5, card({ ...task, task_id }), [...rows, { repo: "a/b", pr: 4 }, { task_id, repo: "a/b", pr: 5 }]), null, String(task_id));
  }
  assert.equal(taskPage(5, card({ ...task, task_id: "t3" }), rows), null, "no row is the task's");
  assert.equal(taskPage(5, card({ ...task, task_id: "t1" }), undefined), null);
  const opened = [];
  const action = prOpenAction(page.id);
  assert.deepEqual(openPress(action, [rows[1], rows[3]], (u) => opened.push(u)), { opened: null });
  assert.deepEqual(openPress(action, rows, (u) => opened.push(u)), { opened: page.url });
  assert.deepEqual(opened, [page.url]);
});
