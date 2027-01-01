// Issue #285: the amounts drawn side by side on a task in the cost window add
// up to the task's amount, as they are drawn, in cents. Through the real
// screen on tests/cost-stand-in/, with one task a model: a test reads every
// amount on the task's card and adds them up as a person would. Where makiba's
// own numbers do not add up, the card says by how much.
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
    shown: "1 of 1 tasks, the latest first",
    first: "Work up to the first review",
    later: "Work after that",
    reviews: "Reviews",
    other: "Other",
    work: "Work",
    after: "Work since the last round",
    review: "The review",
    soFar: "The review so far",
    notYet: "nothing recorded yet",
    running: "● still running",
    none: (amount) => `No review yet (so far ${amount})`,
    noCalls: "none",
    plus: "+ not known",
    unknown: "not known",
    under: "under 0.01",
    missing: (amount) => `${amount} of the task's amount is in none of these amounts`,
    over: (amount) => `These amounts are ${amount} more than the task's amount`,
  },
  ja: {
    needsYou: "あなたの番",
    shown: "全 1 件のうち新しい順に 1 件",
    first: "最初のレビューまでの作業",
    later: "その後の作業",
    reviews: "レビュー",
    other: "そのほか",
    work: "作業",
    after: "最後のレビューのあとの作業",
    review: "レビュー",
    soFar: "レビュー（ここまで）",
    notYet: "まだ記録なし",
    running: "● 進行中",
    none: (amount) => `レビューはまだありません（ここまで ${amount}）`,
    noCalls: "なし",
    plus: "＋不明分",
    unknown: "不明",
    under: "0.01 未満",
    missing: (amount) => `タスクの金額のうち ${amount} は、この内訳に入っていません`,
    over: (amount) => `内訳の合計が、タスクの金額より ${amount} 多くなっています`,
  },
};

// The form of makiba's answer: each sum is rounded by itself to 6 decimals; a
// part with no recorded call is null; a round under way has `reviews` null,
// and what its review cost so far is in the task's reviews alone; with no
// round, `since_last_round` is all of the worker's.
const millionth = (n) => (n === null ? null : Math.round(n * 1e6) / 1e6);
/** A sum: `n` the priced amount, `out` the calls it leaves out. */
const sum = (exact, out = 0, n = millionth(exact)) => ({ cost: out > 0 ? null : n, cost_priced: n, left_out: { calls: out, models: [] }, price_basis_words: "made-up basis" });
const ended = (mode, n, worker, reviews) => ({ mode, round: n, verdict: "passed", running: false, worker, reviews });
const underWay = (mode, n, worker) => ({ ...ended(mode, n, worker, null), verdict: null, running: true });
const task = (total, worker, reviews, other, rounds, since) => ({ task_id: "t-made-up", ...total, newest_at: "2031-03-01T00:00:00.000Z", roles: { worker, reviews, other }, rounds, since_last_round: since });

const open = [];
afterEach(() => {
  for (const v of open.splice(0)) v.close();
});

async function settle() {
  for (let i = 0; i < 40; i += 1) await new Promise((r) => setImmediate(r));
}

/** What the card of the one task says: its own amount, and all after it, not open and open. */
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
  const said = () => {
    const words = win.words();
    const at = words.indexOf(WORDS[language].shown);
    assert.ok(at >= 0, `the list of tasks is drawn in ${JSON.stringify(words)}`);
    assert.equal(words[at + 2], entry.task_id);
    return { total: words[at + 3], parts: words.slice(at + 4) };
  };
  const closed = said();
  await win.press(`cost-task:${entry.task_id}`);
  return { closed, opened: said() };
}

/** The cents of every amount in `words`, one after another; "under 0.01" is less than a cent and counts as none. */
function centsIn(words, w) {
  return words.flatMap((x) => (x.includes(w.under) ? [] : (x.match(/\d[\d,]*\.\d\d/g) ?? []))).map((x) => Number(x.replace(/[,.]/g, "")));
}
const added = (list) => list.reduce((n, x) => n + x, 0);

/** One test a case, in both languages: the words drawn where `want` gives them, and that the amounts add up. */
function addsUp(name, entry, want) {
  for (const language of ["en", "ja"])
    test(`${name}: the amounts drawn add up (${language})`, async () => {
      const w = WORDS[language];
      const got = await cardOf(entry(), language);
      if (want !== undefined) {
        const { closed, opened } = want(w);
        assert.deepEqual(got.closed.parts, closed, "not open");
        assert.deepEqual(got.opened.parts, opened, "open");
      }
      for (const [where, card] of Object.entries(got)) {
        const [total] = centsIn([card.total], w);
        assert.equal(added(centsIn(card.parts, w)), total, `${where}: ${JSON.stringify(card)}`);
      }
    });
}
const head = (language, mode, n) => (language === WORDS.en ? `${mode === "design" ? "Design" : "Code"} review, round ${n}` : `${mode === "design" ? "設計レビュー" : "コードレビュー"} ${n} 回目`);
const done = (w) => (w === WORDS.en ? "review done" : "レビュー済み");
const building = (w) => (w === WORDS.en ? "Building, after the design review" : "設計レビューのあとの作り込み");
const mending = (w) => (w === WORDS.en ? "Mending, after the review before" : "前のレビューのあとの直し");

addsUp(
  "no review yet",
  () => task(sum(41.41), sum(41.41), null, null, [], sum(41.41)),
  (w) => ({ closed: [w.none("41.41"), w.reviews, w.noCalls], opened: [w.none("41.41")] }),
);

addsUp(
  "the first review under way",
  () => task(sum(36.5), sum(31.3), sum(5.2), null, [underWay("diff", 1, sum(31.3))], null),
  (w) => ({
    closed: [w.first, "31.30", w.later, "0.00", w.reviews, "5.20"],
    opened: [w.first, "31.30", head(w, "diff", 1), w.running, w.soFar, "5.20"],
  }),
);

addsUp(
  "the first review under way with no call recorded yet",
  () => task(sum(31.3), sum(31.3), null, null, [underWay("diff", 1, sum(31.3))], null),
  (w) => ({
    closed: [w.first, "31.30", w.later, "0.00", w.reviews, w.noCalls],
    opened: [w.first, "31.30", head(w, "diff", 1), w.running, w.soFar, w.notYet],
  }),
);

addsUp(
  "a later review under way with no call recorded yet",
  // The task's reviews are a millionth off the one round's: rounding, not a cost.
  () => task(sum(65.000001), sum(60), sum(5.000001), null, [ended("diff", 1, sum(40), sum(5)), underWay("diff", 2, sum(20))], null),
  (w) => ({
    closed: [w.first, "40.00", w.later, "20.00", w.reviews, "5.00"],
    opened: [w.first, "40.00", head(w, "diff", 1), done(w), w.review, "5.00", head(w, "diff", 2), w.running, mending(w), "20.00", w.soFar, w.notYet],
  }),
);

addsUp(
  "a later review under way",
  () => task(sum(67.75), sum(60.25), sum(7.5), null, [ended("diff", 1, sum(40), sum(5)), underWay("diff", 2, sum(20))], sum(0.25)),
  (w) => ({
    closed: [w.first, "40.00", w.later, "20.25", w.reviews, "7.50"],
    opened: [
      ...[w.first, "40.00"],
      ...[head(w, "diff", 1), done(w), w.review, "5.00"],
      ...[head(w, "diff", 2), w.running, mending(w), "20.00", w.soFar, "2.50"],
      ...[w.after, w.work, "0.25"],
    ],
  }),
);

addsUp(
  "a design review first, several rounds and an Other amount",
  () =>
    task(
      sum(1087.4),
      sum(1050.25),
      sum(36),
      sum(1.15),
      [ended("design", 1, sum(100.1), sum(6)), ended("diff", 1, sum(900.05), sum(20)), ended("diff", 2, sum(30.1), sum(10))],
      sum(20),
    ),
  (w) => ({
    closed: [w.first, "100.10", w.later, "950.15", w.reviews, "36.00", w.other, "1.15"],
    opened: [
      ...[w.first, "100.10"],
      ...[head(w, "design", 1), done(w), w.review, "6.00"],
      ...[head(w, "diff", 1), done(w), building(w), "900.05", w.review, "20.00"],
      ...[head(w, "diff", 2), done(w), mending(w), "30.10", w.review, "10.00"],
      ...[w.after, w.work, "20.00"],
      ...[w.other, "1.15"],
    ],
  }),
);

addsUp(
  "an Other amount of zero is not drawn",
  () => task(sum(12), sum(10), sum(2), sum(0), [ended("diff", 1, sum(10), sum(2))], null),
  (w) => ({
    closed: [w.first, "10.00", w.later, "0.00", w.reviews, "2.00"],
    opened: [w.first, "10.00", head(w, "diff", 1), done(w), w.review, "2.00"],
  }),
);

// 10.004 + 10.004 + 10.004 is 30.012, 5.003 + 5.003 is 10.006, and 0.004: 40.022,
// so 40.02; by themselves they are 30.00, 10.00 and 0.00, two cents short.
const DOWN = () =>
  task(
    sum(40.022),
    sum(30.012),
    sum(10.006),
    sum(0.004),
    [ended("design", 1, sum(10.004), sum(5.003)), ended("diff", 1, sum(10.004), sum(5.003))],
    sum(10.004),
  );
addsUp("cents that rounding each by itself leaves over", DOWN);
// 5 x 1.006 is 5.03; by themselves they are 5 x 1.01, two cents too many.
addsUp("cents that rounding each by itself has too many of", () =>
  task(sum(5.03), sum(3.018), sum(2.012), null, [ended("diff", 1, sum(1.006), sum(1.006)), ended("diff", 2, sum(1.006), sum(1.006))], sum(1.006)),
);
addsUp("an amount under a cent", () => task(sum(20.004), sum(20.004), null, null, [ended("diff", 1, sum(20), null)], sum(0.004)), (w) => ({
  closed: [w.first, "20.00", w.later, w.under, w.reviews, w.noCalls],
  opened: [w.first, "20.00", head(w, "diff", 1), done(w), w.review, w.noCalls, w.after, w.work, w.under],
}));

/** A task of many rounds, the last under way, whose costs add up before makiba rounds them; `costs` in the order an open card draws them. */
function manyRounds(seed) {
  let x = seed;
  const next = (most) => {
    x = (x * 48271) % 2147483647;
    return (x / 2147483647) * most;
  };
  const last = 1 + (seed % 7);
  const pairs = Array.from({ length: last + 1 }, (_, i) => [next(i % 3 === 0 ? 0.02 : 90), next(7)]);
  const [since, other] = [next(30), next(0.03)];
  const rounds = pairs.map(([work, review], i) => (i === last ? underWay("diff", i + 1, sum(work)) : ended(i === 0 ? "design" : "diff", i + 1, sum(work), sum(review))));
  const worker = added(pairs.map(([work]) => work)) + since;
  const reviews = added(pairs.map(([, review]) => review));
  return { costs: [...pairs.flat(), since, other], entry: task(sum(worker + reviews + other), sum(worker), sum(reviews), sum(other), rounds, sum(since)) };
}

for (const language of ["en", "ja"])
  test(`whatever the cents are, they add up, and no amount is further than one cent from makiba's (${language})`, async () => {
    const w = WORDS[language];
    for (let seed = 1; seed <= 25; seed += 1) {
      const { entry, costs } = manyRounds(seed);
      const { closed, opened } = await cardOf(entry, language);
      const [total] = centsIn([closed.total], w);
      for (const card of [closed, opened]) assert.equal(added(centsIn(card.parts, w)), total, `seed ${seed}: ${JSON.stringify(card)}`);
      const amounts = opened.parts.filter((x) => x === w.under || /^[\d,]+\.\d\d$/.test(x)).map((x) => (x === w.under ? 0 : Number(x.replaceAll(",", ""))));
      assert.equal(amounts.length, costs.length, `seed ${seed}`);
      amounts.forEach((x, i) => assert.ok(Math.abs(x - costs[i]) <= 0.01 + 1e-5, `seed ${seed}: ${x} for ${costs[i]}`));
      // What is drawn both ways is the same amount.
      assert.deepEqual(opened.parts.slice(0, 2), closed.parts.slice(0, 2), `seed ${seed}`);
    }
  });

for (const language of ["en", "ja"]) {
  const w = WORDS[language];
  const rounds = (first) => [ended("diff", 1, first, sum(5))];

  test(`work after the first review that cannot be worked out whole has the same mark and words (${language})`, async () => {
    const later = async (total, worker, first) => {
      const { parts } = (await cardOf(task(total, worker, sum(5), null, rounds(first), null), language)).closed;
      assert.equal(parts[2], w.later);
      return parts[3];
    };
    assert.equal(await later(sum(35, 2), sum(30, 2), sum(20)), `10.00 ${w.plus}`, "the worker's sum leaves calls out");
    assert.equal(await later(sum(35, 2), sum(30, 2), sum(20, 2)), `10.00 ${w.plus}`, "both do");
    assert.equal(await later(sum(25, 2), sum(20, 2), sum(20)), w.unknown, "never zero where calls are left out");
    assert.equal(await later(sum(5, 2), sum(null, 2), sum(20)), w.unknown, "the worker's sum is not known");
    assert.equal(await later(sum(35, 2), sum(30, 2), sum(null, 2)), w.unknown, "the work up to the first review is not known");
    assert.equal(await later(sum(35), undefined, sum(20)), w.unknown, "the worker's sum is absent");
    assert.equal(await later(sum(35), sum(30), undefined), w.unknown, "the work up to the first review is absent");
    assert.equal(await later(sum(35), sum(30), sum(40)), w.unknown, "the part is more than the whole");
    assert.equal(await later(sum(35), sum(30), sum(30.01)), w.unknown, "by a cent");
    assert.equal(await later(sum(35), sum(30), sum(30.004)), "0.00", "by less than half a cent");
    assert.equal(await later(sum(6.000003), sum(1.000003), sum(1)), w.under, "a few millionths are an amount");
    assert.equal(await later(sum(6.000001), sum(1.000001), sum(1)), "0.00", "one is what makiba's rounding can leave");
    assert.equal(await later(sum(35), sum(30), null), "30.00", "no work recorded before the first review");
  });

  test(`what a review under way cost so far is what the ended rounds leave of the task's reviews, by the same rules (${language})`, async () => {
    const soFar = async (reviews, one, out = 0, more = []) => {
      const list = [ended("diff", 1, sum(20), one), ...more, underWay("diff", 2, sum(10))];
      const { parts } = (await cardOf(task(sum(30 + (reviews?.cost_priced ?? 0), out), sum(30), reviews, null, list, null), language)).opened;
      return parts.flatMap((x, i) => (x === w.soFar ? [parts[i + 1]] : []));
    };
    assert.deepEqual(await soFar(sum(7), sum(5)), ["2.00"]);
    assert.deepEqual(await soFar(sum(7), null), ["7.00"], "an ended review with no recorded call");
    assert.deepEqual(await soFar(sum(7, 2), sum(5), 2), [`2.00 ${w.plus}`], "the reviews leave calls out");
    assert.deepEqual(await soFar(sum(5, 2), sum(5, 2), 2), [w.unknown], "never nothing where calls are left out");
    assert.deepEqual(await soFar(sum(7, 2), sum(null, 2), 2), [w.unknown], "an ended review is not known");
    assert.deepEqual(await soFar(undefined, sum(5)), [w.unknown], "the task's reviews are absent");
    assert.deepEqual(await soFar(null, sum(5)), [w.unknown], "the ended review is more than all of them");
    assert.deepEqual(await soFar(sum(7), sum(5), 0, [7]), [w.unknown], "a round cannot be read");
    assert.deepEqual(await soFar(sum(7), sum(5), 0, [underWay("design", 1, null)]), [w.unknown, w.unknown], "two are under way");
    // A sum makiba gives for the round itself is the one drawn.
    assert.deepEqual(await soFar(sum(8), sum(5), 0, [{ ...underWay("design", 1, null), reviews: sum(1) }]), ["1.00", "2.00"]);
  });

  test(`two reviews under way: what both cost so far is said as missing, and not split (${language})`, async () => {
    const { opened } = await cardOf(task(sum(37), sum(30), sum(7), null, [ended("diff", 1, sum(20), sum(5)), underWay("design", 1, null), underWay("diff", 2, sum(10))], null), language);
    assert.equal(opened.parts.at(-1), w.missing("2.00"));
  });

  test(`an Other amount that is not complete is drawn, also where what is known of it is zero (${language})`, async () => {
    for (const [other, text] of [[sum(0, 2), `0.00 ${w.plus}`], [sum(null, 2), w.unknown]]) {
      const { closed, opened } = await cardOf(task(sum(35, 2), sum(30), sum(5), other, rounds(sum(30)), null), language);
      for (const { parts } of [closed, opened]) assert.equal(parts[parts.indexOf(w.other) + 1], text);
    }
  });

  test(`no cent is moved to hide one that makiba's own numbers miss (${language})`, async () => {
    const one = [ended("diff", 1, sum(1), sum(1))];
    const short = async (entry, where) => {
      const got = await cardOf(entry, language);
      for (const state of where) {
        const { parts } = got[state];
        assert.equal(parts[parts.indexOf(w.first) + 1], "1.00");
        assert.ok(parts.includes(w.missing("0.01")), `${state}: ${JSON.stringify(parts)}`);
      }
    };
    await short(task(sum(2.01), sum(1), sum(1), null, one, null), ["closed", "opened"]);
    await short(task(sum(2.01), sum(1), sum(1), undefined, one, null), ["closed", "opened"]);
    await short(task(sum(1.01), sum(1), undefined, null, [ended("diff", 1, sum(1), undefined)], null), ["closed", "opened"]);
    // Only the rounds miss it: the work since is absent, or a round cannot be read.
    await short(task(sum(2.01), sum(1.01), sum(1), null, one, undefined), ["opened"]);
    await short(task(sum(2.01), sum(1), sum(1.01), null, [...one, 7], null), ["opened"]);
    // 0.0151 is drawn 0.02, twice: the cents drawn add up to 0.04 with a cent missing.
    await short(task(sum(1.0402), sum(1), sum(0.0402), null, [ended("diff", 1, sum(1), sum(0.0151)), ended("diff", 2, null, sum(0.0151)), 7], null), ["opened"]);
  });

  test(`where makiba's amounts do not add up, the card says by how much, not open and open (${language})`, async () => {
    const both = async (entry) => {
      const { closed, opened } = await cardOf(entry, language);
      return [closed.parts.at(-1), opened.parts.at(-1)];
    };
    assert.deepEqual(await both(task(sum(50), sum(30), sum(5), null, rounds(sum(30)), null)), [w.missing("15.00"), w.missing("15.00")]);
    assert.deepEqual(await both(task(sum(1030), sum(2030), sum(5), null, rounds(sum(2030)), null)), [w.over("1,005.00"), w.over("1,005.00")]);
    // The roles add up and the rounds do not: only the open task is short.
    const short = await cardOf(task(sum(35), sum(30), sum(5), null, rounds(sum(20)), null), language);
    assert.deepEqual(short.closed.parts, [w.first, "20.00", w.later, "10.00", w.reviews, "5.00"]);
    assert.equal(short.opened.parts.at(-1), w.missing("10.00"));
    // The first work keeps the cent it took in the row, also where the rounds do not add up.
    const kept = await cardOf(task(sum(3.007), sum(1.004), sum(2.003), null, [ended("diff", 1, sum(1.004), sum(1))], null), language);
    assert.deepEqual(kept.closed.parts, [w.first, "1.01", w.later, "0.00", w.reviews, "2.00"]);
    assert.deepEqual(kept.opened.parts.slice(0, 2), [w.first, "1.01"]);
    assert.equal(kept.opened.parts.at(-1), w.missing("1.00"));
    // No roles at all: what is not given is not known, and not left out in silence.
    const bare = { ...task(sum(35), null, null, null, rounds(sum(20)), null), roles: undefined };
    assert.deepEqual((await cardOf(bare, language)).closed.parts, [w.first, "20.00", w.later, w.unknown, w.reviews, w.unknown, w.missing("15.00")]);
    // A task's own amount that is not known is not said to be missed.
    const { closed } = await cardOf(task(sum(null, 3), sum(30), sum(5), null, rounds(sum(30)), null), language);
    assert.deepEqual(closed.parts.filter((x) => x === w.missing("35.00") || x === w.over("35.00")), []);
  });
}
