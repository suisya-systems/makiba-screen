// Issue #109: pressing a pull request row's "Open on GitHub" opens its page
// through gpui-kit's cx.open_url, pressed through the drawn control's own
// click handler and through the root's keys (Tab to it, then Enter), the
// way herdr-app delivers a press, at one column and at 1440 px, in the rows
// form and in today's form (no rows). The press runs no makiba verb and
// sends nothing; a row whose repo is malformed draws no control and its
// "Not opened: ..." line. At 1440 px the pull requests view is picked
// from the sidebar, the view the columns draw the rows in. main.js runs under the range approval's stand-in
// of herdr-app (tests/range-approve-click-stand-in/), used as it is.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

register("./range-approve-click-stand-in/loader.mjs", import.meta.url);
const host = await import("./range-approve-click-stand-in/host.mjs");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");
const { TAB_NEXT } = await import("../makiba-screen/conversation.js");

const ROWS = JSON.parse(readFileSync(new URL("./fixtures/model-interface-2-rows-en.json", import.meta.url), "utf8"));
const WORDS = JSON.parse(readFileSync(new URL("./fixtures/model-pull-requests-words-en.json", import.meta.url), "utf8"));
const THEME = { foreground: "#000", muted: "#666", blocked: "#a00", border: "#ccc", background: "#fff", hover: "#eee" };
const PROGRAM = "/abs/stand-in-makiba";

const modelOf = (d) => d.model ?? d;
// The rows model with every pull_requests row deleted (today's form).
function withoutRows(d) {
  const e = structuredClone(d);
  for (const r of modelOf(e).pull_requests) delete r.row;
  return e;
}

async function readScreen(data) {
  host.setModels(JSON.stringify(data));
  host.setTheme(THEME);
  host.calls.length = 0;
  host.inputs.length = 0;
  host.keyboard.holder = null;
  globalThis.localStorage = { getItem: () => JSON.stringify({ program: PROGRAM, prefixText: "" }), setItem() {} };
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
  // The first task spawned waits on herdr-app's next command forever (as in tests/range-approve-click.test.js).
  let done = 1;
  const settle = async () => {
    while (done < spawned.length) {
      const now = spawned.length;
      await Promise.all(spawned.slice(done, now));
      done = now;
    }
  };
  await settle();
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
  return { screen, cx, settle, render, click, key, tab, opened };
}

// At a width: in columns the centre draws the selected view, so the
// pull requests view is picked from the sidebar (Issue #63) first.
function atWidth(s, width) {
  s.screen.screenWidth = width;
  s.render();
  if (width !== null) {
    s.click("side-view:pull_requests");
    s.render();
  }
}

const count = (texts, s) => texts.filter((x) => x === s).length;
const prIds = (screen) => screen.lineControls.map((c) => c.id).filter((id) => id.startsWith("pr-open:"));

const FORMS = [
  { name: "rows form", data: ROWS, rows: true },
  { name: "today's form", data: withoutRows(ROWS), rows: false },
  { name: "today's form (pull requests words fixture)", data: WORDS, rows: false },
];

for (const width of [null, 1440]) {
  for (const form of FORMS) {
    const name = `width ${width}, ${form.name}`;
    const prs = modelOf(form.data).pull_requests;
    const first = prs[0];
    const id = `pr-open:${first.repo}#${first.pr}`;
    const url = `https://github.com/${first.repo}/pull/${first.pr}`;

    test(`${name}: every row has its control; a click opens its page once and runs no verb`, async () => {
      const s = await readScreen(form.data);
      const { screen, settle, render, click, opened } = s;
      atWidth(s, width);
      const texts = render();
      if (form.rows) {
        assert.equal(count(texts, first.row.detail), 1, "the rows form is the one drawn");
      } else {
        assert.equal(count(texts, `${first.ref} · ${first.title}`), 1, "today's form is the one drawn");
      }
      assert.deepEqual(
        prIds(screen),
        prs.map((r) => `pr-open:${r.repo}#${r.pr}`),
        "one Open on GitHub per row, in the model's order",
      );
      assert.equal(count(texts, "Open on GitHub"), prs.length);
      const callsBefore = host.calls.length;
      click(id);
      await settle();
      assert.deepEqual(opened, [url], "open_url is called once with the row's page");
      assert.equal(host.calls.length, callsBefore, "the press runs no makiba verb and reads nothing");
      render();
      await settle();
      assert.deepEqual(opened, [url], "nothing opens again on a render");
    });

    test(`${name}: Tab to the control, then Enter, opens its page once and runs no verb`, async () => {
      const s = await readScreen(form.data);
      const { screen, settle, render, key, tab, opened } = s;
      atWidth(s, width);
      render();
      const at = screen.lineControls.findIndex((c) => c.id === id);
      assert.ok(at >= 0, "the control is among the keys' controls");
      for (let n = 0; screen.keyCursor !== at && n <= screen.lineControls.length; n++) {
        tab();
        render();
      }
      assert.equal(screen.lineControls[screen.keyCursor].id, id, "the cursor reached the control");
      const callsBefore = host.calls.length;
      key("enter");
      await settle();
      assert.deepEqual(opened, [url]);
      assert.equal(host.calls.length, callsBefore, "the press runs no makiba verb and reads nothing");
    });

    test(`${name}: a row whose repo has a second slash has no control and says why; the others open only their own pages`, async () => {
      const bad = structuredClone(form.data);
      modelOf(bad).pull_requests[0].repo = "a/b/c";
      const s = await readScreen(bad);
      const { screen, settle, render, click, opened } = s;
      atWidth(s, width);
      const texts = render();
      assert.equal(count(texts, 'Not opened: repo is not OWNER/NAME · "a/b/c"'), 1);
      assert.ok(!prIds(screen).some((x) => x.includes("a/b/c")), "no control for the malformed row");
      assert.equal(host.drawn.byId.has("control-pr-open:a/b/c#" + first.pr), false);
      const ids = prIds(screen);
      assert.equal(ids.length, prs.length - 1);
      const callsBefore = host.calls.length;
      for (const x of ids) {
        render();
        click(x);
      }
      await settle();
      assert.deepEqual(
        opened,
        prs.slice(1).map((r) => `https://github.com/${r.repo}/pull/${r.pr}`),
      );
      assert.ok(opened.every((u) => /^https:\/\/github\.com\/[A-Za-z0-9-]+\/[A-Za-z0-9._-]+\/pull\/[1-9][0-9]*$/.test(u)));
      assert.equal(host.calls.length, callsBefore, "no makiba verb");
    });
  }
}
