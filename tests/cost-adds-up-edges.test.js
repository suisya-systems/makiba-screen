// Issue #285 (diff review): the smallest differences between makiba's amounts
// of a task. makiba rounds each sum by itself to 6 decimals, so a few
// millionths are rounding; half a cent or more is said on the card; and a
// review under way has "nothing recorded yet" only where nothing is left.
// Made-up numbers only.
import { test } from "node:test";
import assert from "node:assert/strict";
import { COST_WORDS, costTask, indexCostTasks, readCostRounds, readCostTask } from "../makiba-screen/cost.js";

const sum = (n) => ({ cost: n, cost_priced: n, left_out: { calls: 0, models: [] } });
const ended = (worker, reviews) => ({ mode: "diff", round: 1, verdict: "passed", running: false, worker, reviews });
const underWay = (worker) => ({ mode: "diff", round: 2, verdict: null, running: true, worker, reviews: null });

/** The task as its card is drawn, not open and open. */
const cards = (total, worker, reviews, rounds, w) => drawnOf({ task_id: "t", ...sum(total), roles: { worker, reviews, other: null }, rounds, since_last_round: null }, w);
function drawnOf(entry, w) {
  const [task] = indexCostTasks({ tasks: [entry] }, {}).tasks;
  const card = readCostTask(task, w);
  return { closed: costTask(task, card, null, w), opened: costTask(task, card, readCostRounds(task, w), w) };
}

for (const [language, w] of Object.entries(COST_WORDS)) {
  test(`half a cent that makiba's numbers miss or have too much is said, and less is not (${language})`, () => {
    const off = (total, worker) => {
      const { closed, opened } = cards(total, sum(worker), null, [ended(sum(worker), null)], w);
      assert.equal(opened.off, closed.off);
      return closed.off;
    };
    // Each pair is drawn with the same cents, and floating point makes the difference of some less than it is.
    for (const n of [1, 2, 8, 16, 1024]) {
      for (const half of [n + 0.005, n - 0.005]) assert.notEqual(off(half, n), null, `${half} for ${n}`);
      for (const less of [n + 0.004999, n - 0.004999]) assert.equal(off(less, n), null, `${less} for ${n}`);
    }
    assert.equal(off(1.005, 1), w.missing(w.under));
  });

  test(`a sum that is null takes no part in makiba's rounding: a millionth beside it is an amount (${language})`, () => {
    const { opened } = cards(1.000001, sum(1), sum(0.000001), [ended(sum(1), null), underWay(null)], w);
    assert.equal(opened.rounds[1].review.text, w.under);
    const { closed } = cards(0.000001, sum(0.000001), null, [ended(null, null)], w);
    assert.equal(closed.later.text, w.under);
  });

  test(`an open task whose amounts add up is never said to be off where its work or its reviews cannot be fitted alone (${language})`, () => {
    const entry = { task_id: "t", ...sum(2.0202), roles: { worker: sum(1.0151), reviews: sum(1.0051), other: null }, rounds: [ended(sum(1.005101), sum(1.0051))], since_last_round: sum(0.01) };
    const { closed, opened } = drawnOf(entry, w);
    assert.deepEqual([closed.off, opened.off], [null, null]);
    assert.equal(opened.first.sum.text, closed.first.sum.text);
  });

  test(`costs that add up before makiba rounds them add up on the card, however small they are (${language})`, () => {
    let x = 7;
    const next = (most) => {
      x = (x * 48271) % 2147483647;
      return (x / 2147483647) * most;
    };
    const round6 = (n) => Math.round(n * 1e6) / 1e6;
    const total = (list) => list.reduce((n, c) => n + c, 0);
    for (let i = 0; i < 3000; i += 1) {
      const some = () => next([0.006, 0.02, 0.3, 40][Math.floor(next(4))]);
      const work = Array.from({ length: 1 + Math.floor(next(6)) }, some);
      const reviews = work.map(some);
      const [since, other] = [some(), some()];
      const last = i % 2 === 0 ? work.length - 1 : -1;
      const of = (list) => sum(round6(total(list)));
      const entry = {
        task_id: "t",
        ...of([...work, ...reviews, since, other]),
        roles: { worker: of([...work, since]), reviews: of(reviews), other: of([other]) },
        rounds: work.map((n, k) => (k === last ? underWay(of([n])) : ended(of([n]), of([reviews[k]])))),
        since_last_round: of([since]),
      };
      const { closed, opened } = drawnOf(entry, w);
      assert.deepEqual([closed.off, opened.off], [null, null], `${i}: ${JSON.stringify(entry)}`);
      const drawn = (s) => (s.none || s.text === w.under ? 0 : Number(s.text.replaceAll(",", "")));
      const near = (s, n) => assert.ok(Math.abs(drawn(s) - n) <= 0.01 + 1e-5, `${i}: ${s.text} for ${n}`);
      near(opened.first.sum, work[0]);
      opened.rounds.forEach((r, k) => (near(r.before, work[k]), near(r.review, reviews[k])));
      near(opened.since, since);
    }
  });

  test(`where the cents drawn and makiba's numbers miss in opposite directions, the numbers are said (${language})`, () => {
    // Drawn 1.00, under 0.01 and under 0.01 of 1.01: a cent seems to be missing.
    const over = cards(1.01, sum(1.009), sum(0.009), [ended(sum(1), sum(0.009))], w);
    assert.equal(over.closed.off, w.over(w.under));
    // Drawn 1.01 three times of 3.02: a cent seems to be too much.
    const missing = cards(3.024, sum(2.012), sum(1.006), [ended(sum(1.006), sum(1.006))], w);
    assert.equal(missing.closed.off, w.missing(w.under));
  });

  test(`a review under way whose recorded calls cost nothing has cost 0.00 so far (${language})`, () => {
    const soFar = (...rounds) => cards(1, sum(1), sum(0), rounds, w).opened.rounds.at(-1).review.text;
    assert.equal(soFar(underWay(sum(1))), "0.00");
    assert.equal(soFar(ended(sum(1), null), underWay(null)), "0.00");
    // The calls may be all of the ended review's.
    assert.equal(soFar(ended(sum(1), sum(0)), underWay(null)), w.notYet);
  });

  test(`nothing is said to be recorded yet only where the ended reviews are all of the task's (${language})`, () => {
    const soFar = (all, one) => cards(1 + all, sum(1), sum(all), [ended(sum(1), sum(one)), underWay(null)], w).opened.rounds[1].review.text;
    assert.equal(soFar(1, 1), w.notYet);
    assert.equal(soFar(1, 1.000001), w.notYet, "a millionth less is rounding");
    assert.equal(soFar(1, 1.000002), w.unknown, "more is not");
    assert.equal(soFar(1, 1.004), w.unknown);
  });
}
