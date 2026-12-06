// Issue #131: a range that waits for the person's approval has a card of its
// own with the answer cards, above the ranges: the model's status words in
// the filled "your turn" tag, the range's id, project and how many Issues it
// would start, and the approve act of #96, which stands only there. A range
// that is active, paused, ended or gone has none. Drawn by main.js through
// the stand-in, at one column and at 1440 px, in English and in Japanese.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

register("./range-waiting-stand-in/loader.mjs", import.meta.url);
const host = await import("./range-waiting-stand-in/host.mjs");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");
const { SCREEN_LIGHT } = await import("../makiba-screen/look.js");

const recorded = (lang) => JSON.parse(readFileSync(new URL(`./fixtures/model-range-approve-eaa95bb-${lang}.json`, import.meta.url), "utf8"));
const THEME = { foreground: "#000000", muted: "#666666", blocked: "#aa0000", border: "#cccccc", background: "#ffffff", hover: "#eeeeee" };
const PROGRAM = "/abs/stand-in-makiba";
const ID = 118;
const WORDS = {
  en: { ask: "needs your approval", approve: "Approve exactly this", type: "Type 118 to show its line." },
  ja: { ask: "承認待ち", approve: "この内容で承認する", type: "118 と入力すると、実行する行を表示します。" },
};
const DETAIL = "#118 · loom-2 · Would start: 1";
const WIDTHS = [null, 1440];

const rangeOf = (d, id) => d.model.ranges.find((g) => g.id === id);

async function open(d, width, after = null) {
  host.setModels(JSON.stringify(d), ...(after === null ? [] : [JSON.stringify(after)]));
  host.setTheme(THEME);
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
  const render = () => {
    host.drawn.byId.clear();
    host.drawn.keyDown.length = 0;
    host.drawn.actions.clear();
    return screen.render(cx);
  };
  const click = (id) => {
    const f = host.drawn.byId.get(`control-${id}`);
    assert.equal(typeof f, "function", `${id} is drawn with a click handler`);
    f({}, cx);
  };
  return { screen, settle, render, click };
}

// Every placed node in drawn order, with its ancestors, outermost first.
function nodes(root) {
  const out = [];
  const walk = (x, up) => {
    if (typeof x === "string") out.push({ text: x, own: null, up });
    else if (x && (typeof x === "function" || typeof x === "object") && x[host.TREE]) {
      const own = x[host.TREE];
      out.push({ text: null, own, el: x, up });
      for (const k of own.kids) walk(k, [...up, x]);
    }
  };
  walk(root, []);
  return out;
}

// The cards that name a range: [{id, el}], found by their "#id · " line, each the innermost box on a card's ground.
function cardsOf(root) {
  return nodes(root)
    .filter((n) => n.text !== null && /^#[0-9]+ · /.test(n.text))
    .map((n) => {
      const el = [...n.up].reverse().find((a) => a[host.TREE].bg === SCREEN_LIGHT.background);
      assert.ok(el, `${n.text} stands in a card`);
      return { id: Number(/[0-9]+/.exec(n.text)[0]), text: n.text, el };
    });
}

// The one card drawn.
function cardOf(root) {
  const cards = cardsOf(root);
  assert.equal(cards.length, 1, "one card is drawn");
  return cards[0];
}

// The texts standing on the filled tag's ground under an element.
const onAccent = (root) => nodes(root).filter((n) => n.text !== null && n.up.some((a) => a[host.TREE].bg === SCREEN_LIGHT.accent_ground)).map((n) => n.text);
const count = (root, s) => host.placedTexts(root).filter((x) => x === s).length;
const inputsIn = (root, st) => nodes(root).filter((n) => n.own !== null && n.own.input === st).length;
const verbs = () => host.calls.filter((c) => !(c.args[0] === "screen" && c.args[1] === "model")).map((c) => [c.program, ...c.args]);

for (const lang of ["en", "ja"]) {
  for (const width of WIDTHS) {
    test(`${lang}, width ${width}: a proposed range is shown as waiting, above the ranges`, async () => {
      const d = recorded(lang);
      const { render } = await open(d, width);
      const root = render();
      const cards = cardsOf(root);
      assert.deepEqual(cards.map((c) => c.text), [DETAIL], "one card: the range's id, project and how many Issues it would start");
      const card = cards[0].el;
      assert.deepEqual(onAccent(card), [WORDS[lang].ask], "the model's words in the filled tag");
      const texts = host.placedTexts(card);
      assert.ok(texts.includes(rangeOf(d, ID).row.title), "the range's title");
      assert.ok(texts.includes(WORDS[lang].approve), "the model's approve button");
      assert.equal(count(root, WORDS[lang].approve), 1, "drawn once on the screen");
      const all = nodes(root);
      const at = all.findIndex((n) => n.text === DETAIL);
      const row = all.findIndex((n) => n.own !== null && n.own.id === `control-change:${ID}`);
      assert.ok(row >= 0, "the range's own row keeps Ask to change it");
      assert.ok(at < row, "the card stands above the ranges");
    });

    test(`${lang}, width ${width}: an active, paused, ended or absent range has no card`, async () => {
      for (const status of ["active", "paused", "ended", null]) {
        const d = recorded(lang);
        if (status === null) {
          d.model.ranges = d.model.ranges.filter((g) => g.id !== ID);
          d.model.others = d.model.others.filter((id) => id !== ID);
        } else Object.assign(rangeOf(d, ID), { status, approve: null });
        const { render } = await open(d, width);
        const root = render();
        assert.deepEqual(cardsOf(root), [], `${status}: no card`);
        assert.ok(!onAccent(root).includes(WORDS[lang].ask), `${status}: no filled tag`);
        assert.equal(count(root, WORDS[lang].approve), 0, `${status}: no approve button`);
      }
    });
  }
}

// Two proposed ranges; the second is folded into "and N more ranges".
function two() {
  const d = recorded("en");
  const g = structuredClone(rangeOf(d, ID));
  g.id = 121;
  g.selected = false;
  g.project = "loom";
  g.approve.confirm.id = "121";
  g.proposal.would_start = [1, 2, 3].map((n) => ({ ...g.proposal.would_start[0], issue: n, ref: `loom#${n}` }));
  d.model.ranges.push(g);
  d.model.others_more += 1;
  d.model.others_words.more = "and 1 more range";
  return d;
}

for (const width of WIDTHS) {
  test(`width ${width}: every proposed range has its card, also one folded out of the ranges part`, async () => {
    const { screen, render, click } = await open(two(), width);
    const want = [DETAIL, "#121 · loom · Would start: 3"];
    let root = render();
    assert.deepEqual(cardsOf(root).map((c) => c.text), want);
    if (width === null) return;
    // A sidebar view takes the ranges part's place in the centre.
    click("side-view:pull_requests");
    root = render();
    assert.equal(screen.centre.kind, "view");
    assert.ok(!screen.lineControls.some((c) => c.id === `change:${ID}`), "the ranges part is not drawn");
    assert.deepEqual(cardsOf(root).map((c) => c.text), want, "the cards stay");
    assert.ok(screen.lineControls.some((c) => c.id === "range-approve:121"), "with their approve buttons");
  });

  test(`width ${width}: approved in its card, with the typed id and the two runs of #96; then the card is gone`, async () => {
    const d = recorded("en");
    const after = structuredClone(d);
    Object.assign(rangeOf(after, ID), { status: "active", approve: null, proposal: null });
    const { settle, render, click } = await open(d, width, after);
    render();
    click(`range-approve:${ID}`);
    let root = render();
    const field = host.inputs[2];
    let card = cardOf(root).el;
    assert.deepEqual(verbs(), [], "Approve only opens the confirmation");
    assert.equal(inputsIn(card, field), 1, "the id field stands in the card");
    assert.equal(inputsIn(root, field), 1, "and nowhere else");
    for (const line of [`Approve range ${ID}`, WORDS.en.type, "Cancel", "Send approval"]) {
      assert.ok(host.placedTexts(card).includes(line), `${line} in the card`);
      assert.equal(count(root, line), 1, `${line} drawn once`);
    }
    // A wrong id approves nothing.
    field.type("1");
    click("range-send");
    await settle();
    root = render();
    card = cardOf(root).el;
    assert.deepEqual(verbs().map((v) => v[1]), ["screen"], "only the check ran");
    assert.ok(host.placedTexts(card).includes(`The id typed is not ${ID}: nothing was run.`));
    field.type(String(ID));
    click("range-send");
    await settle();
    root = render();
    assert.deepEqual(verbs().slice(1).map((v) => v.slice(0, 3)), [[PROGRAM, "screen", "confirm"], [PROGRAM, "range", "approve"]]);
    assert.deepEqual(verbs()[2], [PROGRAM, "range", "approve", String(ID), "--read", "100629", "--mode", "acceptance", "--yes"]);
    assert.deepEqual(cardsOf(root), [], "the card is gone once the range is active");
    assert.equal(count(root, `Approved range ${ID}.`), 2, "the outcome under the range's row and in the foot");
  });

  test(`width ${width}: a failed approval is shown in the card, which keeps its button`, async () => {
    const { settle, render, click } = await open(recorded("en"), width);
    host.setApprove(() => ({ code: 5, stdout: "", stderr: "makiba: stale\n" }));
    render();
    click(`range-approve:${ID}`);
    render();
    host.inputs[2].type(String(ID));
    click("range-send");
    await settle();
    const root = render();
    const texts = host.placedTexts(cardOf(root).el);
    assert.ok(texts.includes("Approval failed: makiba: stale"));
    assert.ok(texts.includes(WORDS.en.approve));
    assert.equal(count(root, "Approval failed: makiba: stale"), 2, "in the card and in the foot");
    host.setApprove(() => ({ code: 0, stdout: "", stderr: "" }));
  });
}
