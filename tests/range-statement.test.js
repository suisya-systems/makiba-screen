// Issue #218 (slice 1): the card of a range that waits for the person's
// approval shows the range's statement (ranges[].statement, makiba#1970):
// a muted heading, then one line per Issue, "#<issue> · <text>" as given,
// a line made from the Issue's title muted and marked so, above the card's
// buttons. Each "#<issue>" opens the Issue on GitHub (gpui-kit's open_url)
// when the project's repository is known, rebuilt from the model at the
// press. Null, absent or empty: nothing, no heading. A part that cannot be
// read: one line in the blocked colour in its place. Drawn by main.js
// through the stand-in, at one column and at 1440 px, in English and in
// Japanese.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

register("./range-waiting-stand-in/loader.mjs", import.meta.url);
const host = await import("./range-waiting-stand-in/host.mjs");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");
const { SCREEN_LIGHT, screenTheme } = await import("../makiba-screen/look.js");
const { readStatement } = await import("../makiba-screen/range-waiting.js");

const recorded = (lang) => JSON.parse(readFileSync(new URL(`./fixtures/model-range-approve-eaa95bb-${lang}.json`, import.meta.url), "utf8"));
// A statement of the shape makiba#1970 fixed (the Issue's comment), for
// range 118. Kept here, not under fixtures/: every JSON file there is a
// recording the reference test scrubs.
const SAMPLE = {
  en: {
    language: "en",
    lines: [
      { issue: 1422, text: "Adds a pause button to the list of work", from: "words" },
      { issue: 1423, text: "Title 104", from: "title" },
    ],
  },
  ja: {
    language: "ja",
    lines: [
      { issue: 1422, text: "作業一覧に一時停止ボタンが加わります", from: "words" },
      { issue: 1423, text: "Title 104", from: "title" },
    ],
  },
};

const THEME = { foreground: "#000000", muted: "#666666", blocked: "#aa0000", border: "#cccccc", background: "#ffffff", hover: "#eeeeee" };
const DRAWN = screenTheme(THEME);
const PROGRAM = "/abs/stand-in-makiba";
const ID = 118;
const WORDS = {
  en: { heading: "What it will change", title: "from its title", end: "Turn it down", approve: "Approve exactly this" },
  ja: { heading: "変わること", title: "タイトルより", end: "見送る", approve: "この内容で承認する" },
};
const URL_1422 = "https://github.com/example-org-2/loom-2/issues/1422";
const WIDTHS = [null, 1440];

const rangeOf = (d, id) => d.model.ranges.find((g) => g.id === id);
const withStatement = (lang, statement) => {
  const d = recorded(lang);
  rangeOf(d, ID).statement = statement;
  return d;
};
const lineOf = (lang, k) => `#${SAMPLE[lang].lines[k].issue} · ${SAMPLE[lang].lines[k].text}`;
const titleLine = (lang) => `${lineOf(lang, 1)} · ${WORDS[lang].title}`;

async function open(d, width) {
  host.setModels(JSON.stringify(d));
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
  return { screen, cx, settle, render, opened };
}

// Every placed text in drawn order, with the colour it is drawn in (the
// nearest element above it that sets one) and the ids of the elements above it.
function texts(root) {
  const out = [];
  const walk = (x, color, ids) => {
    if (typeof x === "string") out.push({ text: x, color, ids });
    else if (x && (typeof x === "function" || typeof x === "object") && x[host.TREE]) {
      const own = x[host.TREE];
      for (const k of own.kids) walk(k, own.color ?? color, own.id === null ? ids : [...ids, own.id]);
    }
  };
  walk(root, null, []);
  return out;
}

// The card of range 118: the innermost element on a card's ground above its "#118 · " line.
function cardOf(root) {
  let found = null;
  const walk = (x, up) => {
    if (typeof x === "string") {
      if (x.startsWith(`#${ID} · `) && found === null) found = [...up].reverse().find((a) => a[host.TREE].bg === SCREEN_LIGHT.background) ?? null;
    } else if (x && (typeof x === "function" || typeof x === "object") && x[host.TREE]) for (const k of x[host.TREE].kids) walk(k, [...up, x]);
  };
  walk(root, []);
  assert.ok(found, "range 118's card is drawn");
  return found;
}

// Where the person reads `line`: a text that is the line, or two texts in a
// row that make it (the Issue's number as a control, then the rest). Each
// place is {at, end}: the index of its first text and of its last.
function readsAt(list, line) {
  const out = [];
  for (let i = 0; i < list.length; i++) {
    if (list[i].text === line) out.push({ at: i, end: i });
    else if (i + 1 < list.length && list[i].text + list[i + 1].text === line) out.push({ at: i, end: i + 1 });
  }
  return out;
}

function readOnce(list, line, what) {
  const at = readsAt(list, line);
  assert.equal(at.length, 1, `${what}: "${line}" is read once`);
  return at[0];
}

const indexOf = (list, s) => list.findIndex((x) => x.text === s);
const verbs = () => host.calls.filter((c) => !(c.args[0] === "screen" && c.args[1] === "model"));

for (const lang of ["en", "ja"]) {
  for (const width of WIDTHS) {
    const W = WORDS[lang];

    test(`${lang}, width ${width}: the statement stands in the waiting card, above its buttons`, async () => {
      const { render } = await open(withStatement(lang, SAMPLE[lang]), width);
      const root = render();
      const all = texts(root);
      assert.equal(all.filter((x) => x.text === W.heading).length, 1, "the heading is drawn once on the screen");
      const one = readOnce(all, lineOf(lang, 0), "the line from the Issue's words");
      const two = readOnce(all, titleLine(lang), "the line from the Issue's title");
      const card = texts(cardOf(root));
      const detail = card.findIndex((x) => x.text.startsWith(`#${ID} · `));
      const heading = indexOf(card, W.heading);
      const a = readOnce(card, lineOf(lang, 0), "in the card");
      const b = readOnce(card, titleLine(lang), "in the card");
      const end = indexOf(card, W.end);
      const approve = indexOf(card, W.approve);
      assert.ok(detail >= 0 && heading > detail, "the heading is under the card's #118 line");
      assert.ok(a.at > heading && b.at > a.end, "the lines follow the heading, in the statement's order");
      assert.ok(end > b.end && approve > b.end, "both buttons stand under the statement");
      assert.equal(card[heading].color, DRAWN.muted, "the heading is muted");
      assert.equal(card[a.end].color, DRAWN.foreground, "the line from the Issue's words is in the foreground");
      assert.equal(card[b.end].color, DRAWN.muted, "the line from the Issue's title is muted");
      assert.ok(one.at >= 0 && two.at >= 0);
    });

    test(`${lang}, width ${width}: no statement, an absent one or one with no lines draws nothing`, async () => {
      const { render: plain } = await open(recorded(lang), width);
      const before = texts(plain()).map((x) => x.text);
      const cases = [
        ["null", withStatement(lang, null)],
        ["absent", recorded(lang)],
        ["no lines", withStatement(lang, { language: lang, lines: [] })],
      ];
      for (const [what, d] of cases) {
        const { render } = await open(d, width);
        const now = texts(render()).map((x) => x.text);
        assert.ok(!now.includes(W.heading), `${what}: no heading`);
        assert.deepEqual(now, before, `${what}: the screen reads as before`);
      }
    });

    test(`${lang}, width ${width}: a line that cannot be read is a mark in its place, the others stay`, async () => {
      const good = SAMPLE[lang].lines[0];
      const bad = [{ ...good, text: 5 }, { ...good, issue: "1422" }, { ...good, issue: 1.5 }, { ...good, from: "body" }, "a line"];
      const { render } = await open(withStatement(lang, { language: lang, lines: [good, ...bad] }), width);
      const card = texts(cardOf(render()));
      const heading = indexOf(card, W.heading);
      const kept = readOnce(card, lineOf(lang, 0), "the readable line");
      assert.equal(card[kept.end].color, DRAWN.foreground, "the readable line is in the foreground");
      assert.ok(heading >= 0 && kept.at > heading, "under the heading");
      let last = kept.end;
      bad.forEach((_, j) => {
        const mark = `not readable: ranges[id ${ID}].statement.lines[${j + 1}]`;
        const at = readOnce(card, mark, `line ${j + 1}`);
        assert.equal(card[at.at].color, DRAWN.blocked, `line ${j + 1}: in the blocked colour`);
        assert.ok(at.at > last, `line ${j + 1}: in its place`);
        last = at.at;
      });
    });

    test(`${lang}, width ${width}: a statement or its lines that cannot be read are marked under the heading`, async () => {
      const cases = [
        ["a string", "it changes things", `not readable: ranges[id ${ID}].statement`],
        ["a list", [SAMPLE[lang].lines[0]], `not readable: ranges[id ${ID}].statement`],
        ["no lines", { language: lang }, `not in the model: ranges[id ${ID}].statement.lines`],
        ["lines not a list", { language: lang, lines: "x" }, `not readable: ranges[id ${ID}].statement.lines`],
      ];
      for (const [what, statement, mark] of cases) {
        const { render } = await open(withStatement(lang, statement), width);
        const card = texts(cardOf(render()));
        const heading = indexOf(card, W.heading);
        assert.ok(heading >= 0, `${what}: the heading`);
        assert.equal(card[heading].color, DRAWN.muted, `${what}: the heading is muted`);
        const at = readOnce(card, mark, what);
        assert.ok(at.at > heading, `${what}: the mark under the heading`);
        assert.equal(card[at.at].color, DRAWN.blocked, `${what}: the mark in the blocked colour`);
      }
    });

    test(`${lang}, width ${width}: an Issue's number opens the Issue on GitHub, and only while the statement lists it`, async () => {
      const d = withStatement(lang, SAMPLE[lang]);
      const { screen, cx, settle, render, opened } = await open(d, width);
      render();
      const press = host.drawn.byId.get("control-issue-open:118:1422");
      assert.equal(typeof press, "function", "#1422 is a control");
      assert.equal(typeof host.drawn.byId.get("control-issue-open:118:1423"), "function", "#1423 is a control");
      press({}, cx);
      assert.deepEqual(opened, [URL_1422], "the Issue's page is opened once");
      assert.deepEqual(verbs(), [], "nothing is sent to makiba");

      // A read in which the statement no longer lists 1422: the control kept from before opens nothing.
      const gone = withStatement(lang, { language: lang, lines: [SAMPLE[lang].lines[1]] });
      host.setModels(JSON.stringify(gone));
      screen.refresh(cx);
      await settle();
      render();
      press({}, cx);
      // A read in which range 118 is no longer proposed.
      const active = withStatement(lang, SAMPLE[lang]);
      Object.assign(rangeOf(active, ID), { status: "active", approve: null });
      host.setModels(JSON.stringify(active));
      screen.refresh(cx);
      await settle();
      render();
      press({}, cx);
      assert.deepEqual(opened, [URL_1422], "nothing more is opened");
      assert.deepEqual(verbs(), [], "nothing is sent to makiba");
    });

    test(`${lang}, width ${width}: with no repository known, the number is plain text`, async () => {
      const d = withStatement(lang, SAMPLE[lang]);
      d.model.projects.find((p) => p.slug === rangeOf(d, ID).project).repo = null;
      const { render } = await open(d, width);
      const all = texts(render());
      readOnce(all, lineOf(lang, 0), "the line");
      assert.ok(!all.some((x) => x.ids.some((id) => id.startsWith("control-issue-open:"))), "no Issue control");
    });

    test(`${lang}, width ${width}: every control drawn has an id of its own, an Issue listed twice included`, async () => {
      const lines = [...SAMPLE[lang].lines, SAMPLE[lang].lines[0]];
      const { screen, render } = await open(withStatement(lang, { language: lang, lines }), width);
      const all = texts(render());
      const ids = screen.lineControls.map((c) => c.id);
      assert.deepEqual(ids, [...new Set(ids)], "no id twice");
      assert.equal(ids.filter((id) => id === "issue-open:118:1422").length, 1, "#1422 is one control");
      assert.equal(readsAt(all, lineOf(lang, 0)).length, 2, "both lines are read");
    });
  }
}

test("only the statement's own keys are read", () => {
  const g = { id: ID, statement: Object.create({ lines: SAMPLE.en.lines }) };
  assert.deepEqual(
    readStatement(g, "en", null).map((l) => l.text),
    [WORDS.en.heading, `not in the model: ranges[id ${ID}].statement.lines`],
  );
  const line = Object.create({ text: "inherited" });
  Object.assign(line, { issue: 1422, from: "words" });
  assert.deepEqual(
    readStatement({ id: ID, statement: { language: "en", lines: [line] } }, "en", null).map((l) => l.text),
    [WORDS.en.heading, `not readable: ranges[id ${ID}].statement.lines[0]`],
  );
});
