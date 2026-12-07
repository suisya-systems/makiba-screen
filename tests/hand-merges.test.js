// Issue #129: a pull request the person merges by hand on GitHub has a card
// of its own after the answer cards: what to merge, the model's "your turn"
// tag and age, "Open on GitHub", why, and what follows. It has no answer
// control, its press opens the pull request's page and runs no makiba verb,
// and it is gone once the model no longer lists the entry. Drawn by main.js
// through the waiting ranges' stand-in of herdr-app (used as it is), at one
// column and at 1440 px, in English and in Japanese.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

register("./range-waiting-stand-in/loader.mjs", import.meta.url);
const host = await import("./range-waiting-stand-in/host.mjs");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");
const { TAB_NEXT } = await import("../makiba-screen/conversation.js");
const { SCREEN_LIGHT } = await import("../makiba-screen/look.js");

const THEME = { foreground: "#000000", muted: "#666666", blocked: "#aa0000", border: "#cccccc", background: "#ffffff", hover: "#eeeeee" };
const OPEN = "Open on GitHub";
const WIDTHS = [null, 1440];
const LANGS = {
  en: { ask: "Please merge by hand on GitHub", next: "Once merged, work goes on by itself.", tag: "Needs you", age: "12 min", detail: "Merge on GitHub", why: "It edits existing tests.", told: "One review finding is left." },
  ja: { ask: "GitHub で手動マージしてください", next: "マージすれば自動で次に進みます", tag: "判断待ち", age: "12 分前", detail: "GitHub でマージ", why: "既存のテストを変更しています。", told: "レビューの指摘が 1 件残っています。" },
};

const recorded = (lang) => JSON.parse(readFileSync(new URL(`./fixtures/model-interface-2-rows-${lang}.json`, import.meta.url), "utf8"));

function entry(lang, over = {}) {
  const w = LANGS[lang];
  return {
    row: { title: "Row title", detail: `loom · ${w.detail}`, state: "needs_you", state_words: w.tag, age_words: w.age, bar: null },
    id: 701, task_id: "t3", project: "loom", repo: "example-org/loom", pr: 1205, head: "0".repeat(40), age_s: 720,
    title: "Title 3", link: "https://github.com/example-org/loom/pull/1205", cause: "tests_edited", reason: w.why,
    ...over,
  };
}

// The second entry: no title, no link, the secretary's own line.
const told = (lang) => entry(lang, { id: 702, pr: 1211, title: null, link: null, cause: "told", reason: LANGS[lang].told });

function withEntries(lang, entries) {
  const d = recorded(lang);
  d.model.hand_merges = entries;
  return d;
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
  const handler = (id) => {
    const f = host.drawn.byId.get(`control-${id}`);
    assert.equal(typeof f, "function", `${id} is drawn with a click handler`);
    return () => f({}, cx);
  };
  const key = (name) => {
    for (const f of host.drawn.keyDown) f({ key: name }, cx);
  };
  const tab = () => host.drawn.actions.get(TAB_NEXT)({}, cx);
  // The person's Refresh, after which makiba prints `next`.
  const reread = async (next) => {
    host.setModels(JSON.stringify(next));
    host.drawn.byId.get("refresh")({}, cx);
    await settle();
  };
  return { screen, settle, render, handler, key, tab, reread, opened };
}

// Every placed node in drawn order, with its ancestors, outermost first.
function nodes(root) {
  const out = [];
  const walk = (x, up) => {
    if (typeof x === "string") out.push({ text: x, own: null, up });
    else if (x && (typeof x === "function" || typeof x === "object") && x[host.TREE]) {
      const own = x[host.TREE];
      out.push({ text: null, own, up });
      for (const k of own.kids) walk(k, [...up, x]);
    }
  };
  walk(root, []);
  return out;
}

// The hand-merge cards drawn, each the innermost box on a card's ground, found by the line that says what follows.
function cardsOf(root, lang) {
  return nodes(root)
    .filter((n) => n.text === LANGS[lang].next)
    .map((n) => [...n.up].reverse().find((a) => a[host.TREE].bg === SCREEN_LIGHT.background));
}
const linesOf = (root, lang) => cardsOf(root, lang).map((c) => host.placedTexts(c));
const idsIn = (el) => nodes(el).map((n) => n.own?.id).filter((id) => typeof id === "string" && id.startsWith("control-")).map((id) => id.slice("control-".length));
const at = (root, f) => nodes(root).findIndex(f);
const url = (pr) => `https://github.com/example-org/loom/pull/${pr}`;

for (const lang of Object.keys(LANGS)) {
  const W = LANGS[lang];
  const first = [W.tag, W.age, `${W.ask}: example-org/loom#1205 Title 3`, W.why, W.next, OPEN];
  const second = [W.tag, W.age, `${W.ask}: example-org/loom#1211`, W.told, W.next, OPEN];

  for (const width of WIDTHS) {
    test(`${lang}, width ${width}: each entry has its card, with its lines and only Open on GitHub`, async () => {
      const { render } = await open(withEntries(lang, [entry(lang), told(lang)]), width);
      const root = render();
      assert.deepEqual(linesOf(root, lang), [first, second], "the lines, in the model's order");
      const cards = cardsOf(root, lang);
      assert.deepEqual(cards.map(idsIn), [["hand-merge-open:example-org/loom#1205"], ["hand-merge-open:example-org/loom#1211"]], "no answer, discuss or approve control");
      for (const c of cards) {
        const onTag = nodes(c).filter((n) => n.text !== null && n.up.some((a) => a[host.TREE].bg === SCREEN_LIGHT.accent_ground)).map((n) => n.text);
        assert.deepEqual(onTag, [W.tag], "the filled tag");
      }
    });

    test(`${lang}, width ${width}: the cards stand after the answers, above the merges and the ranges`, async () => {
      const d = withEntries(lang, [entry(lang)]);
      const mergeTitle = "example-org/loom-3#1217";
      d.model.merges = [{ ...entry(lang), id: 512, row: { ...entry(lang).row, title: mergeTitle }, method: "squash", warnings: [], approve: null }];
      const { render } = await open(d, width);
      const root = render();
      const answer = at(root, (n) => n.own?.id === `control-discuss:${d.model.answers.entries[0].id}`);
      const card = at(root, (n) => n.text === first[2]);
      const merge = at(root, (n) => n.text === mergeTitle);
      const range = at(root, (n) => /^control-change:/.test(n.own?.id ?? ""));
      assert.ok(answer >= 0 && answer < card && card < merge && merge < range, `${[answer, card, merge, range]}`);
    });

    test(`${lang}, width ${width}: the card is gone once the model no longer lists the entry`, async () => {
      const s = await open(withEntries(lang, [entry(lang), told(lang)]), width);
      s.render();
      const kept = s.handler("hand-merge-open:example-org/loom#1205");
      await s.reread(withEntries(lang, [told(lang)]));
      assert.deepEqual(linesOf(s.render(), lang), [second]);
      kept();
      assert.deepEqual(s.opened, [], "a press kept from the old draw opens nothing");
      await s.reread(recorded(lang));
      const texts = host.placedTexts(s.render());
      assert.ok(!texts.some((x) => x.includes(W.ask) || x === W.next), "no card with no hand_merges");
    });
  }
}

for (const width of WIDTHS) {
  test(`width ${width}: a click opens the pull request's page once, whatever the link, and runs no verb`, async () => {
    const s = await open(withEntries("en", [entry("en", { link: "https://example.com/other" }), told("en")]), width);
    s.render();
    const before = host.calls.length;
    s.handler("hand-merge-open:example-org/loom#1205")();
    assert.deepEqual(s.opened, [url(1205)]);
    s.handler("hand-merge-open:example-org/loom#1211")();
    await s.settle();
    s.render();
    assert.deepEqual(s.opened, [url(1205), url(1211)]);
    assert.equal(host.calls.length, before, "no makiba verb is run");
  });

  test(`width ${width}: Tab to the control, then Enter, opens the page once`, async () => {
    const s = await open(withEntries("en", [entry("en")]), width);
    s.render();
    const before = host.calls.length;
    const i = s.screen.lineControls.findIndex((c) => c.id === "hand-merge-open:example-org/loom#1205");
    assert.ok(i >= 0, "among the keys' controls");
    for (let n = 0; s.screen.keyCursor !== i && n <= s.screen.lineControls.length; n++) {
      s.tab();
      s.render();
    }
    assert.equal(s.screen.keyCursor, i);
    s.key("enter");
    await s.settle();
    assert.deepEqual(s.opened, [url(1205)]);
    assert.equal(host.calls.length, before);
  });

  test(`width ${width}: what cannot be read is a mark, and no card is dropped`, async () => {
    const W = LANGS.en;
    const bad = entry("en", { repo: "a/b/c" });
    const bare = { repo: "example-org/loom", pr: 7 };
    const odd = entry("en", { title: 5, reason: null, row: { ...entry("en").row, state: "odd" } });
    const s = await open(withEntries("en", [bad, bare, odd, 3]), width);
    const root = s.render();
    assert.deepEqual(linesOf(root, "en"), [
      [W.tag, W.age, `${W.ask}: Title 3`, W.why, W.next, 'Not opened: repo is not OWNER/NAME · "a/b/c"'],
      [`${W.ask}: example-org/loom#7`, W.next, "not in the model: hand_merges[1].title", "not in the model: hand_merges[1].reason", "not in the model: hand_merges[1].row", OPEN],
      [`${W.ask}: example-org/loom#1205`, W.next, "not readable: hand_merges[2].title", "not readable: hand_merges[2].reason", 'not readable: hand_merges[2].row.state = "odd"', OPEN],
      [W.ask, W.next, "not readable: hand_merges[3]"],
    ]);
    await s.reread(withEntries("en", {}));
    assert.ok(host.placedTexts(s.render()).includes("not readable: hand_merges"));
  });

  test(`width ${width}: two entries of one pull request each have a control of their own`, async () => {
    const s = await open(withEntries("en", [entry("en"), entry("en", { id: 703 })]), width);
    const root = s.render();
    const ids = cardsOf(root, "en").flatMap(idsIn);
    assert.equal(new Set(ids).size, 2);
    for (const id of ids) s.handler(id)();
    assert.deepEqual(s.opened, [url(1205), url(1205)]);
  });
}

test("the card's control and the pull request row's, of one pull request, both open its page", async () => {
  const d = recorded("en");
  const { repo, pr } = d.model.pull_requests[0];
  d.model.hand_merges = [entry("en", { repo, pr })];
  const s = await open(d, null);
  s.render();
  s.handler(`hand-merge-open:${repo}#${pr}`)();
  s.handler(`pr-open:${repo}#${pr}`)();
  const page = `https://github.com/${repo}/pull/${pr}`;
  assert.deepEqual(s.opened, [page, page]);
});

test("1440 px: the project filter hides another project's card; a sidebar view keeps the cards", async () => {
  const d = withEntries("en", [entry("en", { project: "loom-2", pr: 1 }), entry("en", { project: "loom-3", pr: 2 }), entry("en", { project: null, pr: 3 })]);
  const s = await open(d, 1440);
  const firsts = () => linesOf(s.render(), "en").map((x) => x[2]);
  const line = (n) => `${LANGS.en.ask}: example-org/loom#${n} Title 3`;
  assert.deepEqual(firsts(), [1, 2, 3].map(line));
  s.handler("side-view:pull_requests")();
  assert.deepEqual(firsts(), [1, 2, 3].map(line));
  s.handler("side-projects:menu")();
  s.render();
  s.handler(`side-project:${d.model.projects.findIndex((p) => p.slug === "loom-3")}`)();
  assert.deepEqual(firsts(), [2, 3].map(line));
});
