// Issue #280: a task's row in the cost window says what was spent before the
// first review, and an open task what each later amount was spent on, by the
// order of its rounds. Through the real screen on tests/cost-stand-in/, with
// one task a model, so that a test reads all that the task's card says.
// Every number and name here is made up.
import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

register("./cost-stand-in/loader.mjs", import.meta.url);
const host = await import("./cost-stand-in/host.mjs");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");

const BASE = JSON.parse(readFileSync(new URL("../docs/screenshot/model.json", import.meta.url), "utf8"));

const WORDS = {
  en: {
    needsYou: "Needs you",
    first: "Work up to the first review",
    later: "Work after that",
    reviews: "Reviews",
    soFar: "The review so far",
    leftOut: (n) => `${n} ${n === 1 ? "call is" : "calls are"} not in the amount`,
    other: "Other",
    none: (amount) => `No review yet (so far ${amount})`,
    building: "Building, after the design review",
    mending: "Mending, after the review before",
    between: "Work since the review before",
    review: "The review",
    after: "Work since the last round",
    work: "Work",
    design: (n) => `Design review, round ${n}`,
    diff: (n) => `Code review, round ${n}`,
    another: (n) => `another, round ${n}`,
    done: "review done",
    notDone: "review not completed",
    notReached: "reviewer not reached",
    noResult: "no result recorded",
    running: "● still running",
    plus: "+ not known",
    unknown: "not known",
    noCalls: "none",
    noRounds: "This makiba does not give the review rounds.",
    shown: "1 of 1 tasks, the latest first",
  },
  ja: {
    needsYou: "あなたの番",
    first: "最初のレビューまでの作業",
    later: "その後の作業",
    reviews: "レビュー",
    soFar: "レビュー（ここまで）",
    leftOut: (n) => `${n} 回の呼び出しは金額に入っていません`,
    other: "そのほか",
    none: (amount) => `レビューはまだありません（ここまで ${amount}）`,
    building: "設計レビューのあとの作り込み",
    mending: "前のレビューのあとの直し",
    between: "前のレビューのあとの作業",
    review: "レビュー",
    after: "最後のレビューのあとの作業",
    work: "作業",
    design: (n) => `設計レビュー ${n} 回目`,
    diff: (n) => `コードレビュー ${n} 回目`,
    another: (n) => `another ${n} 回目`,
    done: "レビュー済み",
    notDone: "レビュー不成立",
    notReached: "レビュー担当につながらず",
    noResult: "結果の記録なし",
    running: "● 進行中",
    plus: "＋不明分",
    unknown: "不明",
    noCalls: "なし",
    noRounds: "この makiba は、レビューごとの費用を出していません。",
    shown: "全 1 件のうち新しい順に 1 件",
  },
};

/** A sum: `n` the priced amount, `out` the calls it leaves out. */
const sum = (n, out = 0) => ({ cost: out > 0 ? null : n, cost_priced: n, left_out: { calls: out, models: [] }, price_basis_words: "made-up basis" });
const round = (mode, n, worker, reviews, verdict = "passed") => ({ mode, round: n, verdict, running: false, worker, reviews });
const underWay = (mode, n, worker) => ({ ...round(mode, n, worker, null, null), running: true });
const task = (more) => ({ task_id: "t-made-up", ...sum(99.99), newest_at: "2031-03-01T00:00:00.000Z", roles: { worker: sum(66.66), reviews: sum(33.33), other: null }, rounds: [], since_last_round: null, ...more });

const open = [];
afterEach(() => {
  for (const v of open.splice(0)) v.close();
});

async function settle() {
  for (let i = 0; i < 40; i += 1) await new Promise((r) => setImmediate(r));
}

/** What the card of the one task says after its title and its amount: not open, and open. */
async function cardOf(entry, language) {
  const doc = structuredClone(BASE);
  doc.model.top.words.needs_you = WORDS[language].needsYou;
  doc.model.usage = { period: null, days: [], tasks: [entry] };
  host.answer.model = JSON.stringify(doc);
  host.colours.theme = { background: "#ffffff", foreground: "#1c1917" };
  host.overlays.opened.length = 0;
  globalThis.localStorage = { getItem: () => JSON.stringify({ program: "/abs/stand-in-makiba", prefixText: "" }), setItem() {} };
  const make = async (props) => {
    const view = new MakibaScreen();
    const cx = { notify() {}, focus_handle: () => host.focusHandle(), timer: { every() {} }, bind_keys() {}, stop_propagation() {}, spawn: (f) => void f(cx) };
    host.overlays.props = props;
    view.init({}, cx);
    host.overlays.props = null;
    await settle();
    const draw = () => host.nodes(view.render(cx));
    return {
      view,
      words: () => draw().filter((n) => typeof n === "string"),
      press: async (id) => {
        draw().find((n) => n.id === id).on.on_click({}, cx);
        await settle();
      },
    };
  };
  const screen = await make(null);
  open.push(screen.view);
  await screen.press("side-cost");
  const win = await make({ ...host.overlays.opened[0].props, overlay: "overlay-1" });
  await win.press("cost-by-task");
  const said = (arrow) => {
    const words = win.words();
    const at = words.indexOf(WORDS[language].shown);
    assert.ok(at >= 0, `the list of tasks is drawn in ${JSON.stringify(words)}`);
    assert.deepEqual(words.slice(at + 1, at + 3), [arrow, entry.task_id]);
    return words.slice(at + 4);
  };
  const closed = said("▸");
  await win.press(`cost-task:${entry.task_id}`);
  return { closed, opened: said("▾") };
}

/** One test a case, in both languages. */
function both(name, entry, want) {
  for (const language of ["en", "ja"])
    test(`${name} (${language})`, async () => {
      const { closed, opened } = want(WORDS[language]);
      const got = await cardOf(entry(), language);
      assert.deepEqual(got.closed, closed, "not open");
      assert.deepEqual(got.opened, opened, "open");
    });
}

both(
  "first round a design review: the building comes after it, and the mending after a review of the same kind",
  () =>
    task({
      ...sum(76.52),
      roles: { worker: sum(65.65), reviews: sum(10.1), other: sum(0.77) },
      rounds: [
        round("design", 1, sum(11.11), sum(1.01)),
        round("design", 2, sum(12.12), sum(2.02)),
        round("diff", 1, sum(13.13), sum(3.03)),
        round("diff", 2, sum(14.14), sum(4.04)),
      ],
      since_last_round: sum(15.15),
    }),
  (w) => ({
    closed: [w.first, "11.11", w.later, "54.54", w.reviews, "10.10", w.other, "0.77"],
    opened: [
      ...[w.first, "11.11"],
      ...[w.design(1), w.done, w.review, "1.01"],
      ...[w.design(2), w.done, w.mending, "12.12", w.review, "2.02"],
      ...[w.diff(1), w.done, w.building, "13.13", w.review, "3.03"],
      ...[w.diff(2), w.done, w.mending, "14.14", w.review, "4.04"],
      ...[w.after, w.work, "15.15"],
      ...[w.other, "0.77"],
    ],
  }),
);

both(
  "first round a code review; an order of rounds that says nothing of the work has words that claim nothing",
  () =>
    task({
      ...sum(117.16),
      roles: { worker: sum(90.9), reviews: sum(26.26), other: null },
      rounds: [
        round("diff", 1, sum(21.21), sum(5.05)),
        round("design", 1, sum(22.22), sum(6.06)),
        round("another", 1, sum(23.23), sum(7.07)),
        round("another", 2, sum(24.24), sum(8.08)),
      ],
    }),
  (w) => ({
    closed: [w.first, "21.21", w.later, "69.69", w.reviews, "26.26"],
    opened: [
      ...[w.first, "21.21"],
      ...[w.diff(1), w.done, w.review, "5.05"],
      ...[w.design(1), w.done, w.between, "22.22", w.review, "6.06"],
      ...[w.another(1), w.done, w.between, "23.23", w.review, "7.07"],
      ...[w.another(2), w.done, w.between, "24.24", w.review, "8.08"],
    ],
  }),
);

both(
  "after a review that was not done, the work is neither the building nor the mending",
  () =>
    task({
      ...sum(303),
      roles: { worker: sum(292.9), reviews: sum(10.1), other: null },
      rounds: [
        round("design", 1, sum(71.71), sum(1.01), "not-established"),
        round("diff", 1, sum(72.72), sum(2.02), "unavailable"),
        round("diff", 2, sum(73.73), sum(3.03), null),
        round("diff", 3, sum(74.74), sum(4.04)),
      ],
    }),
  (w) => ({
    closed: [w.first, "71.71", w.later, "221.19", w.reviews, "10.10"],
    opened: [
      ...[w.first, "71.71"],
      ...[w.design(1), w.notDone, w.review, "1.01"],
      ...[w.diff(1), w.notReached, w.between, "72.72", w.review, "2.02"],
      ...[w.diff(2), w.noResult, w.between, "73.73", w.review, "3.03"],
      ...[w.diff(3), w.done, w.between, "74.74", w.review, "4.04"],
    ],
  }),
);

for (const mode of ["design", "diff"])
  both(
    `first round under way, a ${mode} review: the amount up to it is shown, and its own so far`,
    () => task({ ...sum(40.4), roles: { worker: sum(31.31), reviews: sum(9.09), other: null }, rounds: [underWay(mode, 1, sum(31.31))] }),
    (w) => ({
      closed: [w.first, "31.31", w.later, "0.00", w.reviews, "9.09"],
      opened: [w.first, "31.31", w[mode](1), w.running, w.soFar, "9.09"],
    }),
  );

both(
  "no review yet: said together with the work so far",
  () => task({ ...sum(41.41), roles: { worker: sum(41.41), reviews: null, other: null }, since_last_round: sum(41.41) }),
  (w) => ({
    closed: [w.none("41.41"), w.reviews, w.noCalls],
    opened: [w.none("41.41")],
  }),
);

both(
  "an amount that leaves calls out is marked, before the first review and after it",
  () =>
    task({
      ...sum(54.54, 5),
      roles: { worker: sum(51.51, 5), reviews: sum(3.03), other: null },
      rounds: [round("design", 1, sum(51.51, 2), sum(1.01)), round("diff", 1, sum(null, 3), sum(2.02))],
    }),
  (w) => ({
    closed: [w.first, `51.51 ${w.plus}`, w.later, w.unknown, w.reviews, "3.03", w.leftOut(5)],
    opened: [
      w.leftOut(5),
      ...[w.first, `51.51 ${w.plus}`],
      ...[w.design(1), w.done, w.review, "1.01"],
      ...[w.diff(1), w.done, w.building, w.unknown, w.review, "2.02"],
    ],
  }),
);

both(
  "no review yet, and the work so far leaves calls out",
  () => task({ ...sum(61.61, 1), roles: { worker: sum(61.61, 1), reviews: null, other: null }, since_last_round: sum(61.61, 1) }),
  (w) => ({
    closed: [w.none(`61.61 ${w.plus}`), w.reviews, w.noCalls, w.leftOut(1)],
    opened: [w.leftOut(1), w.none(`61.61 ${w.plus}`)],
  }),
);

test("an amount up to the first review that is absent or cannot be read is marked once and named, never zero", async () => {
  const w = WORDS.en;
  const cases = [
    [{ rounds: [round("diff", 1, undefined, sum(1.01))] }, "not in the model: usage.tasks[0].rounds[0].worker"],
    [{ rounds: [underWay("diff", 1, [])] }, "not readable: usage.tasks[0].rounds[0].worker"],
    [{ rounds: [7] }, "not readable: usage.tasks[0].rounds[0]"],
    [{ since_last_round: undefined }, "not in the model: usage.tasks[0].since_last_round"],
    [{ since_last_round: 7 }, "not readable: usage.tasks[0].since_last_round"],
  ];
  for (const [more, mark] of cases) {
    const { closed, opened } = await cardOf(task(more), "en");
    for (const said of [closed, opened]) {
      if (more.rounds === undefined) assert.ok(said.includes(w.none(w.unknown)), mark);
      else assert.equal(said[said.indexOf(w.first) + 1], w.unknown, mark);
      assert.equal(said.filter((x) => x === mark).length, 1, `${mark} in ${JSON.stringify(said)}`);
    }
  }
  // Work with no recorded call before the round is none, as elsewhere.
  const { closed } = await cardOf(task({ rounds: [round("diff", 1, null, sum(1.01))] }), "en");
  assert.deepEqual(closed.slice(0, 2), [w.first, w.noCalls]);
});

both(
  "a task whose rounds makiba does not give says so, and nothing of a first review",
  () => task({ rounds: undefined, since_last_round: undefined }),
  (w) => ({
    closed: [w.work, "66.66", w.reviews, "33.33"],
    opened: [w.work, "66.66", w.reviews, "33.33", w.noRounds],
  }),
);
