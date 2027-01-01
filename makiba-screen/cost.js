// What the work costs (Issue #274): model.usage, read for the cost window
// (cost-view.js) and for the amount on a running task's row.
//
// Plain JavaScript with no herdr-app import, so it runs under node. An
// amount is a number makiba gives (`cost`, or `cost_priced` where `cost` is
// not known), written with two decimals. Two alone are worked out here
// (restOf): a task's work after its first review, and what the review of a
// round under way cost so far. A sum that leaves calls out is marked, never
// written as complete, and one that is not known is said to be so, never zero.
//
// The amounts drawn side by side on a task add up, in cents, to the task's
// amount (Issue #285): where rounding each by itself leaves cents over, those
// go to the amounts they fit best (spread), none further than one cent from
// its own number. Amounts that do not add up so are drawn as they are, and
// what is missing or too much is said (`off`).
import { modelLanguage } from "./hand-merges.js";
import { STATE_TONES } from "./oneoff.js";

/** The model part this module draws. */
export const COST_PARTS = Object.freeze(["usage"]);

/** The groups of a day's parts by the bar's colour, from the bottom up; the last colour is of the rest. */
export const BAR_GROUPS = Object.freeze({
  worker: "worker",
  secretary: "secretary",
  reviews: "reviews",
  curator: "rest",
  makibad: "rest",
  other: "rest",
});
const GROUP_ORDER = Object.freeze(Object.keys(BAR_GROUPS));

/** The days a page of the chart shows, by the window's width, and the tasks shown at first and added by a press. */
export const DAYS_WIDE = 14;
export const DAYS_NARROW = 7;
export const TASKS_STEP = 20;
/** From this width of the window (px at zoom 1) it is drawn wide. */
export const COST_WIDE_FROM = 900;

/** The screen's own words. */
export const COST_WORDS = Object.freeze({
  en: Object.freeze({
    open: "Cost",
    title: "What the work costs",
    close: "Close",
    byDay: "By day",
    byTask: "By task",
    basis: "at API prices, not what was paid",
    soFar: (amount) => `So far ${amount}`,
    unknown: "not known",
    plus: "+ not known",
    under: "under 0.01",
    noCalls: "none",
    undated: "no date",
    rest: (names) => `The rest (${names.join(", ")})`,
    leftOut: (n) => `${n} ${n === 1 ? "call is" : "calls are"} not in the amount`,
    leftModels: (names) => `no price known for: ${names.join(", ")}`,
    markMeans: "An empty box and “+ not known”: calls are left out, so the amount is not complete.",
    gapMeans: "An empty box without “not known”: the day's amount is complete, but a part of it cannot be read.",
    older: "Previous",
    newer: "Next",
    span: (from, to) => `${from} to ${to}`,
    table: "The same numbers as a table",
    day: "Day",
    total: "Total",
    task: "Task",
    first: "Work up to the first review",
    later: "Work after that",
    reviews: "Reviews",
    other: "Other",
    building: "Building, after the design review",
    mending: "Mending, after the review before",
    between: "Work since the review before",
    review: "The review",
    reviewSoFar: "The review so far",
    notYet: "nothing recorded yet",
    missing: (amount) => `${amount} of the task's amount is in none of these amounts`,
    over: (amount) => `These amounts are ${amount} more than the task's amount`,
    after: "Work since the last round",
    work: "Work",
    noRounds: (amount) => `No review yet (so far ${amount})`,
    design: "Design review",
    diff: "Code review",
    round: (mode, n) => (n === null ? mode : `${mode}, round ${n}`),
    running: "still running",
    verdicts: Object.freeze({ passed: "review done", "not-established": "review not completed", unavailable: "reviewer not reached" }),
    noVerdict: "no result recorded",
    moreTasks: (n) => `Show ${n} more`,
    tasksShown: (n, all) => `${n} of ${all} tasks, the latest first`,
    absent: "makiba gives no cost here: no call is recorded yet, or this makiba does not give the cost.",
    noDays: "This makiba does not give the cost by day.",
    noTasks: "This makiba does not give the cost by task.",
    noRoles: "This makiba does not give the review rounds.",
    notRead: "makiba's state is not read now.",
  }),
  ja: Object.freeze({
    open: "費用",
    title: "作業の費用",
    close: "閉じる",
    byDay: "日ごと",
    byTask: "タスクごと",
    basis: "API 価格での換算。実際に払った額ではありません",
    soFar: (amount) => `ここまで ${amount}`,
    unknown: "不明",
    plus: "＋不明分",
    under: "0.01 未満",
    noCalls: "なし",
    undated: "日付不明",
    rest: (names) => `そのほか（${names.join("・")}）`,
    leftOut: (n) => `${n} 回の呼び出しは金額に入っていません`,
    leftModels: (names) => `価格の分からないモデル: ${names.join("、")}`,
    markMeans: "枠だけの箱と「＋不明分」: 金額に入っていない呼び出しがあり、合計は完全ではありません。",
    gapMeans: "枠だけの箱で「不明」の字がない日: 合計は完全ですが、内訳の一部を読めません。",
    older: "前へ",
    newer: "次へ",
    span: (from, to) => `${from} 〜 ${to}`,
    table: "同じ数字を表で見る",
    day: "日",
    total: "合計",
    task: "タスク",
    first: "最初のレビューまでの作業",
    later: "その後の作業",
    reviews: "レビュー",
    other: "そのほか",
    building: "設計レビューのあとの作り込み",
    mending: "前のレビューのあとの直し",
    between: "前のレビューのあとの作業",
    review: "レビュー",
    reviewSoFar: "レビュー（ここまで）",
    notYet: "まだ記録なし",
    missing: (amount) => `タスクの金額のうち ${amount} は、この内訳に入っていません`,
    over: (amount) => `内訳の合計が、タスクの金額より ${amount} 多くなっています`,
    after: "最後のレビューのあとの作業",
    work: "作業",
    noRounds: (amount) => `レビューはまだありません（ここまで ${amount}）`,
    design: "設計レビュー",
    diff: "コードレビュー",
    round: (mode, n) => (n === null ? mode : `${mode} ${n} 回目`),
    running: "進行中",
    verdicts: Object.freeze({ passed: "レビュー済み", "not-established": "レビュー不成立", unavailable: "レビュー担当につながらず" }),
    noVerdict: "結果の記録なし",
    moreTasks: (n) => `さらに ${n} 件を表示`,
    tasksShown: (n, all) => `全 ${all} 件のうち新しい順に ${n} 件`,
    absent: "makiba の答えに費用がありません。呼び出しの記録がまだないか、費用を出さない版の makiba です。",
    noDays: "この makiba は、日ごとの費用を出していません。",
    noTasks: "この makiba は、タスクごとの費用を出していません。",
    noRoles: "この makiba は、レビューごとの費用を出していません。",
    notRead: "いまは makiba の状態を読めていません。",
  }),
});

function isPlainObject(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

function has(o, k) {
  return isPlainObject(o) && Object.prototype.hasOwnProperty.call(o, k);
}

const isText = (v) => typeof v === "string" && v !== "";
const isAmount = (v) => typeof v === "number" && Number.isFinite(v) && v >= 0;
const isCount = (v) => Number.isInteger(v) && v >= 0;

/** The words in the model's language. */
export function costWords(model) {
  return COST_WORDS[modelLanguage(model)];
}

/** A number of makiba's with two decimals and thousands apart; one too small for them is said so, not zero. */
export function amountText(n, w) {
  if (n > 0 && n < 0.01) return w.under;
  const [whole, part] = n.toFixed(2).split(".");
  return `${whole.replace(/\B(?=(\d{3})+$)/g, ",")}.${part}`;
}

/**
 * One sum of makiba's, for drawing.
 *   text: the amount, "not known", or "none" for no call (`calls` 0, or no sum)
 *   drawn: the number a bar's length stands for, or null
 *   partial: calls are left out or the cost is not known, so it is marked
 *   notes: what is left out, in words
 *   mark: a sum that cannot be read
 */
export function readSum(sum, at, w, calls = null) {
  // A role, a round's work or its review with no recorded call is null as a whole.
  if (sum === null) return { text: w.noCalls, drawn: null, partial: false, none: true, notes: [], mark: null };
  if (!isPlainObject(sum)) return { text: w.unknown, drawn: null, partial: true, none: false, notes: [], mark: `${sum === undefined ? "not in the model" : "not readable"}: ${at}` };
  const known = (k) => sum[k] === null || isAmount(sum[k]);
  const left = sum.left_out;
  if (!known("cost") || !known("cost_priced") || !isPlainObject(left) || !isCount(left.calls)) {
    const bad = !known("cost") ? "cost" : !known("cost_priced") ? "cost_priced" : "left_out";
    return { text: w.unknown, drawn: null, partial: true, none: false, notes: [], mark: `not readable: ${at}.${bad}` };
  }
  // No call: its count says so, or, with no count sent, nothing is known and nothing is left out.
  if (calls === 0 || (calls === null && sum.cost === null && sum.cost_priced === null && left.calls === 0)) return { text: w.noCalls, drawn: null, partial: false, none: true, notes: [], mark: null };
  const partial = sum.cost === null || left.calls > 0;
  const n = sum.cost ?? sum.cost_priced;
  const text = n === null ? w.unknown : partial ? `${amountText(n, w)} ${w.plus}` : amountText(n, w);
  const models = Array.isArray(left.models) ? left.models.filter(isText) : [];
  const notes = left.calls > 0 ? [w.leftOut(left.calls), ...(models.length > 0 ? [w.leftModels(models)] : [])] : [];
  // With nothing left out and no cost, makiba's own words say why.
  if (sum.cost === null && notes.length === 0 && isText(sum.cost_words)) notes.push(sum.cost_words);
  return { left: left.calls, text, amount: n === null ? null : amountText(n, w), drawn: n, partial, none: false, notes, mark: null };
}

/** Numbers of makiba's that differ by less than this are the same amount. */
const HALF_A_CENT = 0.005;

// The cents a sum is drawn with; what is under one, none or not known counts as 0.
const centsOf = (s) => s.cents ?? (s.drawn === null || s.drawn < 0.01 ? 0 : Math.round(Number(s.drawn.toFixed(2)) * 100));
// The cents the parts of `s` are to add up to; null where `s` is not known or not drawn.
const targetOf = (s) => (s === null || (s.drawn === null && !s.none) ? null : centsOf(s));

// The sum `s` drawn with `cents`, which spread() may have moved by one.
function drawnWith(s, cents, w) {
  const amount = cents === 0 ? w.under : amountText(cents / 100, w);
  return { ...s, cents, amount, text: s.partial ? `${amount} ${w.plus}` : amount };
}

/**
 * The sums `parts` so that the cents they are drawn with add up to `whole`'s.
 * Each is rounded by itself; the cents that leaves over go one each to the
 * sums that are nearest to their own number with it. None ends further than
 * one cent from its number, a zero stays zero, and an amount of a cent or more
 * is never drawn as less than one. Only the cents of rounding are moved: where
 * the numbers themselves do not add up, be it for a part that is not known or
 * not in the model, or the whole is not known, every sum stays as it was.
 * `kept` are parts of the whole too, whose cents are not to change.
 */
function spread(parts, whole, w, kept = []) {
  const target = targetOf(whole);
  const all = [...parts, ...kept];
  if (target === null || Math.abs(missed(whole, all)) >= HALF_A_CENT) return parts;
  const over = all.reduce((n, s) => n + centsOf(s), 0) - target;
  if (over === 0) return parts;
  const step = over > 0 ? -1 : 1;
  const takers = parts
    .map((s, i) => ({ i, to: centsOf(s) + step, off: Math.abs(centsOf(s) + step - s.drawn * 100) }))
    .filter(({ i, to, off }) => parts[i].drawn > 0 && to >= (parts[i].drawn < 0.01 ? 0 : 1) && off < 1 + 1e-6)
    .sort((a, b) => a.off - b.off)
    .slice(0, Math.abs(over));
  if (takers.length < Math.abs(over)) return parts;
  const out = [...parts];
  for (const { i, to } of takers) out[i] = drawnWith(parts[i], to, w);
  return out;
}

// What makiba's numbers in `parts` miss of the number of `whole`; less than
// zero: what they have too much. To a millionth, as makiba gives them, so that
// what floating point leaves does not decide whether it is half a cent.
const missed = (whole, parts) => Math.round((whole.drawn - parts.reduce((n, s) => n + s.drawn, 0)) * 1e6) / 1e6;
// The most that numbers which add up can miss: makiba rounds each by itself to
// a millionth. A sum with no recorded call has no number to round.
const roundingOf = (sums) => Math.floor(sums.filter((s) => !s.none).length / 2) / 1e6;

// What the amounts drawn miss of the task's amount or have too much, in
// words; null where they add up or the task's amount is not known. Where
// rounding alone makes them look as if they did, or as if they missed the other
// way, it is what the numbers miss.
function offWords(total, parts, w) {
  const target = targetOf(total);
  if (target === null) return null;
  const drawn = (target - parts.reduce((n, s) => n + centsOf(s), 0)) / 100;
  const given = missed(total, parts);
  const off = Math.abs(given) >= HALF_A_CENT && given * drawn <= 0 ? given : drawn;
  return off === 0 ? null : (off > 0 ? w.missing : w.over)(amountText(Math.abs(off), w));
}

const notKnown = (w, mark = null) => ({ text: w.unknown, drawn: null, partial: true, none: false, notes: [], mark });

// What is left of the sum `whole` without the sums `parts` of it: the one way
// an amount is worked out here. No recorded call counts as zero. The rest is
// marked where one of them leaves calls out, and not known where one is not
// known, where the parts are more than the whole, or where nothing is left
// while calls are left out.
function restOf(whole, parts, w) {
  const all = [whole, ...parts];
  if (all.every((s) => s.none)) return whole;
  const partial = all.some((s) => s.partial);
  const rest = missed(whole, parts);
  const n = rest <= roundingOf(all) ? 0 : rest;
  if (all.some((s) => targetOf(s) === null) || rest <= -HALF_A_CENT || (partial && n === 0)) return notKnown(w, all.find((s) => s.mark !== null)?.mark);
  const amount = amountText(n, w);
  return { text: partial ? `${amount} ${w.plus}` : amount, amount, drawn: n, partial, none: false, notes: [], mark: null };
}

// The reviews of the rounds read. makiba gives a round under way no sum
// (`reviews` null), while the task's reviews hold the calls recorded so far:
// what the other rounds' reviews leave of those is that round's. With a round
// that cannot be read, or two without a sum, whose it is is not known.
function reviewsOf({ rounds, whole }, reviews, w) {
  const open = rounds.filter((r) => r.review === null);
  if (open.length === 0) return rounds.map((r) => r.review);
  const others = rounds.filter((r) => r.review !== null).map((r) => r.review);
  // Others that are more than all of the reviews, by more than rounding, say nothing of this one.
  const known = whole && open.length === 1 && missed(reviews, others) >= -roundingOf([reviews, ...others]);
  const rest = known ? restOf(reviews, others, w) : notKnown(w, reviews.mark);
  // Nothing is left: no call of it is recorded yet, which is not "none". A
  // recorded zero that no other round can have is its own.
  const own = rest.none || (rest.drawn === 0 && !others.every((s) => s.none)) ? { ...rest, text: w.notYet, none: true, drawn: null } : rest;
  return rounds.map((r) => r.review ?? own);
}

// The basis words makiba gives on a sum, else the screen's own.
const basisOf = (sum, w) => (isPlainObject(sum) && isText(sum.price_basis_words) ? sum.price_basis_words : w.basis);

/** The days as the window draws them, the oldest first, the undated one last; null: not given. */
export function readDays(usage, w) {
  if (!has(usage, "days")) return null;
  if (!Array.isArray(usage.days)) return { days: [], marks: ["not readable: usage.days"] };
  const marks = [];
  const days = [];
  const seen = new Set();
  usage.days.forEach((d, i) => {
    const at = `usage.days[${i}]`;
    if (!isPlainObject(d) || !(d.day === null || (isText(d.day) && /^\d{4}-\d{2}-\d{2}$/.test(d.day))) || !isCount(d.calls)) {
      marks.push(`not readable: ${at}`);
      return;
    }
    const total = readSum(d, at, w, d.calls);
    if (total.mark !== null) marks.push(total.mark);
    const parts = [];
    const before = marks.length;
    if (!Array.isArray(d.parts)) marks.push(`not in the model: ${at}.parts`);
    else {
      // Each part by its group in the bar's order; one of a group the screen
      // does not know is drawn with the rest, under its own label.
      const read = d.parts.map((p, k) => {
        const pat = `${at}.parts[${k}]`;
        if (!isPlainObject(p) || !isText(p.group) || d.parts.findIndex((q) => q?.group === p.group) !== k) return void marks.push(`not readable: ${pat}`);
        // Without its count, no call and not known cannot be told apart.
        const s = isCount(p.calls) ? readSum(p, pat, w, p.calls) : { ...readSum(undefined, `${pat}.calls`, w), mark: `${p.calls === undefined ? "not in the model" : "not readable"}: ${pat}.calls` };
        if (s.mark !== null) marks.push(s.mark);
        const n = GROUP_ORDER.indexOf(p.group);
        return { ...s, group: p.group, color: n < 0 ? "rest" : BAR_GROUPS[p.group], order: n < 0 ? GROUP_ORDER.length : n, label: isText(p.words?.label) ? p.words.label : p.group };
      });
      parts.push(...read.filter(Boolean).sort((a, b) => a.order - b.order));
      for (const g of GROUP_ORDER) if (!d.parts.some((p) => p?.group === g)) marks.push(`not in the model: ${at}.parts ${g}`);
    }
    // gap: a part is missing or cannot be read, so the bar's pieces are not all of the day.
    const gap = !total.none && (marks.length > before || (total.drawn > 0 && !parts.some((p) => p.drawn > 0)));
    // A day listed twice is marked, and each keeps a key of its own for a press.
    const twice = seen.has(d.day);
    seen.add(d.day);
    if (twice) marks.push(`listed twice: ${at}.day`);
    days.push({ gap, key: `${d.day ?? "undated"}${twice ? `:${i}` : ""}`, day: d.day, label: d.day === null ? w.undated : d.day, short: d.day === null ? w.undated : `${Number(d.day.slice(5, 7))}/${Number(d.day.slice(8))}`, total, parts, basis: basisOf(d, w) });
  });
  return { days, marks };
}

// Every group any of the days has, once, in the bar's order, with the newest day's label.
function groupsOf(days) {
  const groups = new Map();
  for (const d of days) for (const p of d.parts) groups.set(p.group, p);
  return [...groups.values()].sort((a, b) => a.order - b.order);
}

/** The bar colours' names, the newest labels makiba gave: [{color, words}], the bar's order. */
export function legendOf(days, w) {
  const parts = groupsOf(days);
  const own = parts.filter((p) => p.color !== "rest").map((p) => ({ color: p.color, words: p.label }));
  const rest = parts.filter((p) => p.color === "rest").map((p) => p.label);
  return rest.length === 0 ? own : [...own, { color: "rest", words: w.rest(rest) }];
}

/** The tasks' names the rest of the model holds: task id -> {title, ref}. */
export function taskNames(model) {
  const names = new Map();
  for (const e of taskEntries(model)) if (isText(e.title) && !names.has(e.task_id)) names.set(e.task_id, { title: e.title, ref: isText(e.ref) ? e.ref : null });
  return names;
}

// The entries of the model's lists that are a task's: the ranges', then the one-off ones.
function taskEntries(model) {
  const list = (v) => (Array.isArray(v) ? v : []);
  return [...list(model?.ranges).flatMap((g) => [...list(g?.active), ...list(g?.items)]), ...list(model?.one_off)].filter((e) => isPlainObject(e) && isText(e.task_id));
}

// A task that did not start: a range's says so, a one-off one by its state,
// or by its status where its state is none oneoff.js knows (as its row is read).
const notStarted = (e) => e.did_not_start === true || (isText(e.state) && has(STATE_TONES, e.state) ? e.state === "launch_failed" : e.status === "failed");

// What the work between two rounds was spent on, by the two rounds' modes and
// no more: after a review that was not done, and in any order but the two
// known, it is only the work since.
function betweenWords(last, mode, w) {
  const from = isPlainObject(last) && last.running === false && last.verdict === "passed" ? last.mode : null;
  if (from === "design" && mode === "diff") return w.building;
  return from === mode && (mode === "design" || mode === "diff") ? w.mending : w.between;
}

// The round `k` of a task's `rounds`. `spent` names what the work before it
// was spent on; null for the first round, whose work has a line of its own.
function readRound(rounds, k, at, w, marks) {
  const r = rounds[k];
  if (!isPlainObject(r)) {
    marks.push(`not readable: ${at}`);
    return null;
  }
  const mode = r.mode === "design" ? w.design : r.mode === "diff" ? w.diff : isText(r.mode) ? r.mode : w.review;
  const running = r.running === true;
  const ended = r.running === false;
  if (!running && !ended) marks.push(`${r.running === undefined ? "not in the model" : "not readable"}: ${at}.running`);
  // A key of the table is looked up only for text: anything else has no result to name.
  const state = running ? w.running : !ended ? w.unknown : !isText(r.verdict) ? w.noVerdict : has(w.verdicts, r.verdict) ? w.verdicts[r.verdict] : r.verdict;
  const sum = (k) => {
    const s = readSum(r[k], `${at}.${k}`, w);
    if (s.mark !== null) marks.push(s.mark);
    return s;
  };
  // The review of a round that is not known to have ended is what it cost so
  // far, and says so; left unsaid, the task's amounts would not add up (Issue
  // #285). A sum makiba gives for it is used; with none (null) reviewsOf() works it out.
  return {
    name: w.round(mode, isCount(r.round) ? r.round : null),
    state,
    running,
    spent: k === 0 ? null : betweenWords(rounds[k - 1], r.mode, w),
    before: sum("worker"),
    reviewed: ended ? w.review : w.reviewSoFar,
    review: !ended && r.reviews === null ? null : sum("reviews"),
  };
}

/**
 * What takes a look at every task, and no amount of any: the tasks in the
 * window's order, the latest first (`newest_at`), one with no time last, each
 * with its name, its own key and whether it is listed twice; null: not given.
 * A task's amounts are read by readCostTask and readCostRounds, when drawn.
 */
export function indexCostTasks(usage, model) {
  if (!has(usage, "tasks")) return null;
  if (!Array.isArray(usage.tasks)) return { tasks: [], marks: ["not readable: usage.tasks"] };
  const names = taskNames(model);
  const marks = [];
  const tasks = [];
  const ids = new Set();
  const keys = new Set();
  usage.tasks.forEach((e, i) => {
    const at = `usage.tasks[${i}]`;
    if (!isPlainObject(e) || !isText(e.task_id)) {
      marks.push(`not readable: ${at}`);
      return;
    }
    const id = e.task_id;
    const name = names.get(id) ?? null;
    const twice = ids.has(id);
    ids.add(id);
    // Each entry has a key no other one has, whatever the task ids are.
    let key = id;
    while (keys.has(key)) key += `:${i}`;
    keys.add(key);
    tasks.push({ key, id, at, entry: e, twice, title: name?.title ?? id, detail: name === null ? null : [name.ref, id].filter(Boolean).join(" · "), newest: isText(e.newest_at) ? e.newest_at : "" });
  });
  tasks.sort((a, b) => (a.newest === b.newest ? 0 : a.newest < b.newest ? 1 : -1));
  return { tasks, marks };
}

/**
 * The amounts on one task's card: {total, first, work, later, reviews, other,
 * off, since, marks, after}; an amount that is not drawn is null.
 * `first` is the work up to the first review, {reviewed, sum}: what makiba has
 * before the first round, also while that round is under way, or, with no
 * round yet (`reviewed` false), the work so far; null where makiba gives no
 * rounds, and then `work` is all of the work. `off` says what these amounts
 * miss of the task's or have too much, else null. The marks stand around those
 * of the rounds: `marks` before them, `after` behind.
 */
export function readCostTask(task, w) {
  const { entry: e, at } = task;
  const marks = [];
  const total = readSum(e, at, w);
  if (total.mark !== null) marks.push(total.mark);
  const role = (k) => {
    const s = readSum(e.roles[k], `${at}.roles.${k}`, w);
    if (s.mark !== null) marks.push(s.mark);
    return s;
  };
  const roles = isPlainObject(e.roles) ? { worker: role("worker"), reviews: role("reviews"), other: e.roles.other == null ? null : role("other") } : null;
  const since = e.since_last_round == null ? null : readSum(e.since_last_round, `${at}.since_last_round`, w);
  const after = [];
  if (since !== null && since.mark !== null) after.push(since.mark);
  if (task.twice) after.push(`listed twice: ${at}.task_id`);
  return { total, ...cardAmounts(total, roles, firstWork(e, at, since, w), w), since, marks, after };
}

// The amounts side by side on a task that is not open.
function cardAmounts(total, roles, first, w) {
  const reviewed = first !== null && first.reviewed;
  const other = roles?.other ?? null;
  const sums = {
    first: first?.sum ?? null,
    work: first === null ? (roles?.worker ?? null) : null,
    later: reviewed ? restOf(roles?.worker ?? notKnown(w), [first.sum], w) : null,
    reviews: roles?.reviews ?? (reviewed ? notKnown(w) : null),
    // Only where it is not zero: one that leaves calls out or cannot be read is not.
    other: other === null || other.none || (other.drawn === 0 && !other.partial) ? null : other,
  };
  const keys = Object.keys(sums).filter((k) => sums[k] !== null);
  const drawn = spread(keys.map((k) => sums[k]), total, w);
  keys.forEach((k, i) => (sums[k] = drawn[i]));
  return { ...sums, first: first === null ? null : { reviewed, sum: sums.first }, off: keys.length === 0 ? null : offWords(total, drawn, w) };
}

function firstWork(e, at, since, w) {
  if (!Array.isArray(e.rounds)) return null;
  if (e.rounds.length === 0) return { reviewed: false, sum: since ?? readSum(e.since_last_round, `${at}.since_last_round`, w) };
  const round = e.rounds[0];
  const sum = isPlainObject(round) ? readSum(round.worker, `${at}.rounds[0].worker`, w) : { ...readSum(undefined, at, w), mark: `not readable: ${at}.rounds[0]` };
  return { reviewed: true, sum };
}

/** The review rounds of one task, read for the open one: {rounds, whole, marks}; rounds null: not given; whole: every round can be read. */
export function readCostRounds(task, w) {
  const { entry: e, at } = task;
  const marks = [];
  const rounds = Array.isArray(e.rounds) ? e.rounds.map((_, k) => readRound(e.rounds, k, `${at}.rounds[${k}]`, w, marks)).filter(Boolean) : null;
  return { rounds, whole: rounds !== null && rounds.length === e.rounds.length, marks };
}

/**
 * One task as it is drawn, of its card's amounts (readCostTask) and, for the
 * open one, its rounds (readCostRounds; else null). The amounts of an open
 * task are those of its card taken apart: the work after the first review by
 * round and the work since, the reviews by round. So the first work and Other
 * have the same cents both ways, and `off` is of the amounts drawn.
 */
export function costTask(task, card, inner, w) {
  const { key, id, title, detail, newest } = task;
  const marks = [...card.marks, ...(inner?.marks ?? []), ...card.after];
  const out = { key, id, title, detail, newest, ...card, rounds: inner?.rounds ?? null, marks };
  if (out.rounds === null) return out;
  // With no review yet, the work since the last round is the first work.
  const since = card.first.reviewed ? card.since : null;
  const later = out.rounds.filter((r) => r.spent !== null);
  const fitted = [
    ...spread([...later.map((r) => r.before), ...(since === null ? [] : [since])], card.later, w),
    ...spread(reviewsOf(inner, card.reviews, w), card.reviews, w),
  ];
  // Where makiba's rounding leaves the work or the reviews no way to fit alone,
  // they fit the task's amount together.
  const kept = [card.first.sum, ...(card.other === null ? [] : [card.other])];
  const sums = spread(fitted, card.total, w, kept);
  const work = sums.slice(0, sums.length - out.rounds.length);
  const reviews = sums.slice(work.length);
  const before = new Map(later.map((r, i) => [r, work[i]]));
  return {
    ...out,
    rounds: out.rounds.map((r, i) => ({ ...r, before: before.get(r) ?? card.first.sum, review: reviews[i] })),
    since: since === null ? null : work[work.length - 1],
    off: offWords(card.total, [...kept, ...sums], w),
  };
}

/** Every task read whole, as if each were open. The window does not read this way: it grows with the model. */
export function readCostTasks(usage, model, w) {
  const read = indexCostTasks(usage, model);
  return read === null ? null : { tasks: read.tasks.map((task) => costTask(task, readCostTask(task, w), readCostRounds(task, w), w)), marks: read.marks };
}

/** The line of a running task's row: the amount so far and what it is, or null when makiba gives none for it or it did not start. */
export function taskCostLine(model, taskId) {
  const list = model?.usage?.tasks;
  if (!isText(taskId) || !Array.isArray(list)) return null;
  const i = list.findIndex((e) => isPlainObject(e) && e.task_id === taskId);
  if (i < 0 || taskEntries(model).some((e) => e.task_id === taskId && notStarted(e))) return null;
  const w = costWords(model);
  const s = readSum(list[i], `usage.tasks[${i}]`, w);
  if (s.mark !== null) return { text: s.mark, blocked: true };
  return { text: `${w.soFar(s.text)} · ${basisOf(list[i], w)}`, blocked: false };
}

// ---- The window's own state: which view, which day and task are open, how far back.

export const COST_START = Object.freeze({ view: "day", day: null, task: null, back: 0, tasks: TASKS_STEP, table: false });

/** The state after a press of the control `id` (null: not the window's). */
export function costReduce(s, id) {
  if (id === "cost-by-day") return { ...s, view: "day" };
  if (id === "cost-by-task") return { ...s, view: "task" };
  if (id === "cost-older") return { ...s, back: s.back + 1, day: null };
  if (id === "cost-newer") return { ...s, back: Math.max(0, s.back - 1), day: null };
  if (id === "cost-table") return { ...s, table: !s.table };
  if (id === "cost-more") return { ...s, tasks: s.tasks + TASKS_STEP };
  if (id.startsWith("cost-day:")) return { ...s, day: s.day === id.slice(9) ? null : id.slice(9) };
  if (id.startsWith("cost-task:")) return { ...s, task: s.task === id.slice(10) ? null : id.slice(10) };
  return null;
}

/** The days of the page `back` pages before the newest: {days, older, newer}. */
export function dayPage(days, back, size) {
  const at = Math.min(back, Math.max(0, Math.ceil(days.length / size) - 1));
  const end = days.length - at * size;
  const start = Math.max(0, end - size);
  return { days: days.slice(start, end), older: start > 0, newer: at > 0, back: at };
}

/**
 * The table of some days (the oldest first), a row a day, the newest first:
 * the heads are every group any of them has, in the bar's order, and each
 * row's parts stand under their own group's head; a group a day does not have
 * is not known there.
 */
export function dayTable(days, w) {
  const heads = groupsOf(days);
  const missing = (label) => ({ text: w.unknown, drawn: null, partial: false, none: false, notes: [], mark: null, label });
  const rows = days.map((d) => ({ label: d.label, total: d.total, parts: heads.map((h) => d.parts.find((p) => p.group === h.group) ?? missing(h.label)) }));
  return { heads: heads.map((h) => h.label), rows: rows.reverse() };
}

/**
 * The bar of a day for a height of `high` px at the page's largest day `top`:
 * its pieces from the bottom up, and `rest`, the px of the day's amount that
 * no readable part holds (a day with a `gap`). Pieces and rest together are as
 * high as the scale says for the day's own amount (1 px at least), so a
 * cheaper day never stands taller; the pixels go to the parts by their share,
 * and a part too small for one has no piece. A day whose total is not known
 * has neither: the scale does not hold it.
 */
export function barPieces(day, top, high) {
  const total = day.total.drawn;
  if (!(top > 0) || !(total > 0)) return { pieces: [], rest: 0 };
  const whole = Math.max(1, Math.round((total / top) * high));
  const parts = day.parts.filter((p) => p.drawn > 0);
  const held = parts.reduce((n, p) => n + p.drawn, 0);
  const filled = !day.gap ? whole : Math.round(whole * Math.min(1, held / total));
  const list = parts.map((p) => {
    const exact = (p.drawn / held) * filled;
    return { color: p.color, group: p.group, h: Math.floor(exact), over: exact - Math.floor(exact) };
  });
  // The pixels the rounding down left over, to the parts that lost the most.
  const left = filled - list.reduce((n, p) => n + p.h, 0);
  for (const p of [...list].sort((a, b) => b.over - a.over).slice(0, left)) p.h += 1;
  return { pieces: list.filter((p) => p.h > 0).map(({ color, group, h }) => ({ color, group, h })), rest: whole - filled };
}
