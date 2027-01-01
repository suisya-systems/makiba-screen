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
function cards(total, worker, reviews, rounds, w) {
  const entry = { task_id: "t", ...sum(total), roles: { worker, reviews, other: null }, rounds, since_last_round: null };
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

  test(`nothing is said to be recorded yet only where the ended reviews are all of the task's (${language})`, () => {
    const soFar = (all, one) => cards(1 + all, sum(1), sum(all), [ended(sum(1), sum(one)), underWay(null)], w).opened.rounds[1].review.text;
    assert.equal(soFar(1, 1), w.notYet);
    assert.equal(soFar(1, 1.000001), w.notYet, "a millionth less is rounding");
    assert.equal(soFar(1, 1.000002), w.unknown, "more is not");
    assert.equal(soFar(1, 1.004), w.unknown);
  });
}
