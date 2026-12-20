// Issue #107: the issues entry's two lines, "not ready N" and "projects not
// checked: N", are buttons that open the Issues and the projects they count,
// in place, each with why. A press sends nothing and runs no verb. Drawn by
// main.js through the waiting ranges' stand-in of herdr-app (used as it is),
// at one column and at 1440 px, in English and in Japanese.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

register("./range-waiting-stand-in/loader.mjs", import.meta.url);
const host = await import("./range-waiting-stand-in/host.mjs");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");
const { TAB_NEXT } = await import("../makiba-screen/conversation.js");
const { screenTheme } = await import("../makiba-screen/look.js");

const THEME = { foreground: "#000000", muted: "#666666", blocked: "#aa0000", border: "#cccccc", background: "#ffffff", hover: "#eeeeee" };
const WIDTHS = [null, 1440];
const RED = screenTheme(THEME).blocked;
const GREY = screenTheme(THEME).muted;
// Ten Issues not ready, three projects not checked.
const recorded = (lang) => {
  const d = JSON.parse(readFileSync(new URL(`./fixtures/model-range-approve-eaa95bb-${lang}.json`, import.meta.url), "utf8"));
  // At interface 3 a not-ready row carries blocked_by (Issue #264); an empty list draws one line, "none".
  for (const e of d.model.ready.not_ready) e.blocked_by = [];
  return d;
};
// #264's words of an empty blocked_by list, spelled here on their own, by the language of the recording.
const NONE = {
  [recorded("en").model.views.issues.not_ready_words]: "Blocking Issues: none",
  [recorded("ja").model.views.issues.not_ready_words]: "待ち先の Issue: なし",
};

// The two lines of a model: the line's words, its count, and what its list reads as.
function linesOf(d) {
  const { ready, views } = d.model;
  return {
    not_ready: {
      words: views.issues.not_ready_words,
      count: views.issues.not_ready,
      want: ready.not_ready.map((e) => [`${e.ref} · ${e.title} · ${e.words}`, e.reason, NONE[views.issues.not_ready_words]]),
    },
    unchecked: {
      words: views.issues.unchecked_words,
      count: views.issues.unchecked,
      want: ready.unranked.map((e) => [`${e.projects[0]} · ${e.words}`, e.reason]),
    },
  };
}

async function open(d, width) {
  host.setModels(JSON.stringify(d));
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
  host.focusHandle().focus();
  const render = () => {
    host.drawn.byId.clear();
    host.drawn.keyDown.length = 0;
    host.drawn.actions.clear();
    return screen.render(cx);
  };
  const clickId = (id) => {
    const f = host.drawn.byId.get(id);
    assert.equal(typeof f, "function", `${id} is drawn with a click handler`);
    f({}, cx);
  };
  const enter = () => {
    for (const f of host.drawn.keyDown) f({ key: "enter" }, cx);
  };
  const tab = () => host.drawn.actions.get(TAB_NEXT)({}, cx);
  return { screen, settle, render, clickId, enter, tab, opened };
}

// Every placed text in drawn order, with its ancestors, outermost first.
function texts(root) {
  const out = [];
  const walk = (x, up) => {
    if (typeof x === "string") out.push({ text: x, up });
    else if (x && (typeof x === "function" || typeof x === "object") && x[host.TREE]) for (const k of x[host.TREE].kids) walk(k, [...up, x[host.TREE]]);
  };
  walk(root, []);
  return out;
}

const colour = (n) => [...n.up].reverse().find((a) => a.color !== null)?.color ?? null;
const controlAt = (n) => [...n.up].reverse().find((a) => typeof a.id === "string" && a.id.startsWith("control-")) ?? null;

// The one place a text is drawn.
function the(root, text) {
  const found = texts(root).filter((n) => n.text === text);
  assert.equal(found.length, 1, `"${text}" is drawn once`);
  return found[0];
}

// The button drawn with these words.
function button(root, words) {
  const b = controlAt(the(root, words));
  assert.notEqual(b, null, `"${words}" is a button`);
  return b;
}

// The n texts right after the line with these words.
function under(root, words, n) {
  const all = texts(root);
  const i = all.findIndex((x) => x.text === words);
  assert.ok(i >= 0, `"${words}" is drawn`);
  return all.slice(i + 1, i + 1 + n);
}

// The list of a line is open right under it: each entry with why, as many as the count, none a button.
function assertOpen(root, line) {
  assert.equal(line.want.length, line.count, "the recording's count is its list's length");
  const got = under(root, line.words, line.want.flat().length);
  assert.deepEqual(got.map((n) => n.text), line.want.flat(), `${line.words}: its list right under it`);
  for (const [i, n] of got.entries()) {
    assert.equal(controlAt(n), null, `${n.text} is text, not a button`);
    if (i % line.want[0].length === 1) assert.equal(colour(n), GREY, `${n.text}: the reason in grey`);
  }
  for (const [text] of line.want) the(root, text);
}

function assertFolded(root, line) {
  const all = texts(root).map((n) => n.text);
  for (const [text] of line.want) assert.ok(!all.includes(text), `${line.words} is folded: ${text} is not drawn`);
}

const click = (w, words) => w.clickId(button(w.render(), words).id);

// Tab onto the button with these words.
function tabTo(w, words) {
  const id = button(w.render(), words).id;
  for (let k = 0; k <= w.screen.lineControls.length; k += 1) {
    if (`control-${w.screen.lineControls[w.screen.keyCursor].id}` === id) return;
    w.tab();
    w.render();
  }
  assert.fail(`Tab reaches "${words}"`);
}

const PRESSES = {
  click,
  "Tab + Enter": (w, words) => {
    tabTo(w, words);
    w.enter();
  },
};

for (const lang of ["en", "ja"]) {
  for (const width of WIDTHS) {
    for (const [how, press] of Object.entries(PRESSES)) {
      for (const [field, other] of [["not_ready", "unchecked"], ["unchecked", "not_ready"]]) {
        test(`${lang}, width ${width}, ${how}: the ${field} line opens its list under it and sends nothing`, async () => {
          const d = recorded(lang);
          const L = linesOf(d);
          const w = await open(d, width);
          let root = w.render();
          assertFolded(root, L.not_ready);
          assertFolded(root, L.unchecked);
          const ground = button(root, L[field].words).bg;
          const calls = host.calls.length;

          press(w, L[field].words);
          await w.settle();
          root = w.render();
          assertOpen(root, L[field]);
          assertFolded(root, L[other]);
          assert.notEqual(button(root, L[field].words).bg, ground, "the open line's button is highlighted");
          assert.equal(button(root, L[other].words).bg, ground, "the other button is not");
          assert.equal(host.calls.length, calls, "no verb is run");
          assert.deepEqual(w.opened, [], "no page is opened");
          assert.ok(texts(root).every((n) => colour(n) !== RED || !/views\.issues|unreadable/.test(n.text)), "no mark");

          if (how !== "click") return;
          // A Refresh keeps it open; the other line opens beside it; a second press folds it.
          w.clickId("refresh");
          await w.settle();
          assertOpen(w.render(), L[field]);
          press(w, L[other].words);
          root = w.render();
          assertOpen(root, L[field]);
          assertOpen(root, L[other]);
          press(w, L[field].words);
          root = w.render();
          assertFolded(root, L[field]);
          assertOpen(root, L[other]);
          assert.equal(button(root, L[field].words).bg, ground, "the folded line's button is plain again");
        });
      }
    }
  }
}

for (const width of WIDTHS) {
  test(`width ${width}: a line whose list the model does not send is plain text`, async () => {
    for (const [field, from, other] of [["not_ready", "not_ready", "unchecked"], ["unchecked", "unranked", "not_ready"]]) {
      const d = recorded("en");
      const L = linesOf(d);
      delete d.model.ready[from];
      const root = (await open(d, width)).render();
      assert.equal(controlAt(the(root, L[field].words)), null, `${field}: not a button`);
      button(root, L[other].words);
    }
  });

  test(`width ${width}: a count that is not its list's length is marked in red, and the list still opens`, async () => {
    const d = recorded("en");
    d.model.ready.not_ready.pop();
    d.model.ready.unranked.push({ ...d.model.ready.unranked[0], projects: ["loom-9"] });
    const L = linesOf(d);
    const w = await open(d, width);
    const marks = ["views.issues.not_ready: count 10, ready.not_ready lists 9", "views.issues.unchecked: count 3, ready.unranked lists 4"];
    for (const m of marks) assert.equal(colour(the(w.render(), m)), RED, m);
    click(w, L.not_ready.words);
    click(w, L.unchecked.words);
    const root = w.render();
    for (const m of marks) the(root, m);
    for (const line of [L.not_ready, L.unchecked]) {
      assert.deepEqual(under(root, line.words, line.want.flat().length).map((n) => n.text), line.want.flat());
    }
  });

  test(`width ${width}: an entry that cannot be read is marked in red and hides no other`, async () => {
    const d = recorded("en");
    const L = linesOf(d);
    const { not_ready, unranked } = d.model.ready;
    delete not_ready[1].title;
    delete not_ready[1].words;
    delete not_ready[3].ref;
    not_ready[5] = null;
    unranked[0].projects = [];
    delete unranked[2].words;
    const w = await open(d, width);
    click(w, L.not_ready.words);
    click(w, L.unchecked.words);
    const root = w.render();
    for (const m of [
      /^loom-2#1134 · unreadable: no title, words$/,
      /^item 4 · unreadable: no ref$/,
      /^item 6 · unreadable: no ref, title, words/,
      /^item 1 · unreadable: no projects$/,
      /^loom-3 · unreadable: no words$/,
    ]) {
      const found = texts(root).filter((n) => m.test(n.text));
      assert.equal(found.length, 1, String(m));
      assert.equal(colour(found[0]), RED, String(m));
    }
    const rest = [...L.not_ready.want.filter((_e, k) => ![1, 3, 5].includes(k)), L.unchecked.want[1]];
    for (const [text, reason] of rest) assert.equal(under(root, text, 1)[0]?.text, reason, `${text} with its reason`);
    assert.ok(!texts(root).some((n) => n.text.startsWith("views.issues.")), "the counts still agree");
  });
}

test("width 1440: with a project filtered, both lists stay the whole organization's", async () => {
  const d = recorded("en");
  const L = linesOf(d);
  const w = await open(d, 1440);
  w.render();
  const n = d.model.projects.findIndex((p) => p.slug === "loom");
  assert.ok(n >= 0, "the recording has the project");
  w.clickId("control-side-projects:menu");
  w.render();
  w.clickId(`control-side-project:${n}`);
  w.render();
  assert.equal(w.screen.state.slug, "loom", "the project is filtered");
  click(w, L.not_ready.words);
  click(w, L.unchecked.words);
  const root = w.render();
  assertOpen(root, L.not_ready);
  assertOpen(root, L.unchecked);
});
