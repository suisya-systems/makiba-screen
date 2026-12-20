// The selected range's card below its open-tasks line (Issue #106): the
// range's open tasks (ranges[].active), then the model's groups of the
// other Issues (ranges[].groups), each a folded control with its count that
// opens its Issues in place and folds them again.
//
// Plain JavaScript with no herdr-app import, so it runs under node (see
// tests/range-card.test.js). The fold is the screen's memory only: a press
// sends nothing to makiba and runs no verb, as "and N more ranges" (#57).
// A count the screen draws is the model's own, and only when the model's
// counts agree with each other; where they do not, a mark in the blocked
// colour says so, and nothing read is dropped.

import { blockerWords, readOpenBlockedBy } from "./issue-lists.js";

function isPlainObject(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

function isCount(v) {
  return Number.isInteger(v) && v >= 0;
}

function own(obj, key) {
  return Object.prototype.hasOwnProperty.call(obj, key);
}

// One Issue of a range: ref · title · words as the model gives them, or,
// when one of the three is not text, a mark that names what is missing
// (its ref when that is readable, else its place in the list), so one
// unreadable Issue never hides the range or the other Issues (Issue #16).
export function readItem(it, k) {
  const fields = isPlainObject(it) ? it : {};
  const missing = ["ref", "title", "words"].filter((f) => typeof fields[f] !== "string");
  if (missing.length === 0) {
    const place = typeof it.place === "string" ? it.place : null;
    return { ref: it.ref, title: it.title, words: it.words, text: [it.ref, it.title, it.words].join(" · "), unreadable: false, place };
  }
  const ref = typeof fields.ref === "string" ? fields.ref : null;
  const name = ref ?? `item ${k + 1}`;
  return { ref, title: null, words: null, text: `${name} · unreadable: no ${missing.join(", ")}`, unreadable: true, place: null };
}

const KEY = /^[a-z][a-z0-9_.]{0,63}$/;
const FOLD = /^fold:(0|[1-9][0-9]{0,9}):([a-z][a-z0-9_.]{0,63})$/;

/** The control id of a range's group: "fold:<range id>:<group key>". */
export function foldId(rangeId, key) {
  return `fold:${rangeId}:${key}`;
}

/** A pressed control's fold, or null when the id is not a group's control. */
export function foldAction(id) {
  if (typeof id !== "string" || !FOLD.test(id)) return null;
  return { id };
}

/** The open folds after a press on `id`: opened when folded, folded when open. */
export function foldToggle(open, id) {
  const list = Array.isArray(open) ? open.filter((x) => typeof x === "string") : [];
  if (typeof id !== "string") return list;
  return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
}

const issueOf = (e) => (isPlainObject(e) && isCount(e.issue) ? e.issue : null);

// One group of groups.open / groups.folded, read on its own: {group} or {mark}.
function readGroup(x, where) {
  if (!isPlainObject(x)) return { mark: `${where} unreadable: not an object` };
  if (typeof x.key !== "string" || !KEY.test(x.key)) return { mark: `${where} unreadable: key` };
  if (typeof x.words !== "string" || x.words === "") return { mark: `${where} unreadable: words` };
  if (!isCount(x.count)) return { mark: `${where} unreadable: count` };
  if (!Array.isArray(x.issues) || !x.issues.every(isCount)) return { mark: `${where} unreadable: issues` };
  return { group: { key: x.key, words: x.words, count: x.count, issues: x.issues } };
}

// Issue #265: what holds a held row (model.ready.held[], interface 3), drawn
// under the range card's item of the same range_id and issue, with the
// not-ready list's reader and words (issue-lists.js readOpenBlockedBy): only
// the blockers still open, and every mark. A held row the card cannot draw
// under an item is never dropped: it is marked, with its lines under the mark.
// One held row's lines: its open blockers, or a mark when it lacks blocked_by.
function heldLines(row, iface, words, name) {
  const read = readOpenBlockedBy(row, iface, words, name);
  return read.absent ? [{ text: `${name} · unreadable: no blocked_by`, unreadable: true }] : read.lines;
}

/**
 * The held rows of the model (model.ready.held) read at the answer's
 * interface `iface`: those whose range_id names a range of `rangeIds`, by
 * range and issue, for readRangeCard; the others, each a mark with its
 * lines, for the range part. Null when `iface` is not given (the caller
 * reads no held row); any value but 3 marks each row (readOpenBlockedBy).
 * @returns {{byRange: Map<number, Map<number, {name: string, lines: object[]}[]>>,
 *   loose: {text: string, unreadable: true, blockers: {text: string, unreadable: boolean}[]}[]} | null}
 */
export function readHeld(model, iface, rangeIds) {
  if (iface === undefined) return null;
  const ready = isPlainObject(model) ? model.ready : undefined;
  const byRange = new Map();
  const loose = [];
  if (!isPlainObject(ready) || !own(ready, "held")) return { byRange, loose };
  if (!Array.isArray(ready.held)) {
    loose.push({ text: `ready.held · unreadable: ${JSON.stringify(ready.held)}`, unreadable: true, blockers: [] });
    return { byRange, loose };
  }
  const words = blockerWords(model);
  const ids = new Set(rangeIds);
  ready.held.forEach((row, k) => {
    const name = isPlainObject(row) && typeof row.ref === "string" && row.ref !== "" ? row.ref : `item ${k + 1} of ready.held`;
    const lines = isPlainObject(row) ? heldLines(row, iface, words, name) : [];
    const r = isPlainObject(row) ? row : {};
    let why = null;
    if (!isPlainObject(row)) why = `held · unreadable: ${JSON.stringify(row)}`;
    else if (!isCount(r.issue)) why = `held · unreadable: issue ${JSON.stringify(r.issue)}`;
    else if (!own(r, "range_id")) why = "held · unreadable: no range_id";
    else if (!isCount(r.range_id)) why = `held · range_id ${JSON.stringify(r.range_id)}: no range card`;
    else if (!ids.has(r.range_id)) why = `held · range ${r.range_id} is not in the model's ranges`;
    if (why !== null) {
      loose.push({ text: `${name} · ${why}`, unreadable: true, blockers: lines });
      return;
    }
    if (!byRange.has(r.range_id)) byRange.set(r.range_id, new Map());
    const at = byRange.get(r.range_id);
    if (!at.has(r.issue)) at.set(r.issue, []);
    at.get(r.issue).push({ name, lines });
  });
  return { byRange, loose };
}

/**
 * The card of one range (ranges[] entry g) below its open-tasks line.
 * `held` (Issue #265): the range's held rows by issue (readHeld's byRange
 * entry), or undefined. A task or Issue drawn from the first entry of its
 * issue in g.items then carries `blockers`, its held rows' lines; a held
 * row with no such entry is in `held`, a mark with its lines.
 * @returns {{
 *   active: {ref: string|null, title: string|null, words: string|null, text: string, unreadable: boolean,
 *            place: string|null, issue: number|null, itemIndex: number, taskId: string|null, key: string}[],
 *   groups: {id: string, key: string, words: string, count: number, text: string,
 *            items: {ref: string|null, title: string|null, words: string|null, text: string, unreadable: boolean,
 *                    place: string|null, issue: number, itemIndex: number}[]}[],
 *   loose: (the same shape as a group's items)[],
 *   marks: string[]}}
 *   itemIndex: the entry's index in g.items (its row in the rows layout), or -1.
 *   loose: the entries of g.items in no readable group and not open tasks
 *   (and any later copy of an Issue listed twice in g.items).
 */
export function readRangeCard(g, held) {
  const r = isPlainObject(g) ? g : {};
  const id = isCount(r.id) ? r.id : null;
  const marks = [];
  const mark = (text) => marks.push(`range ${id ?? "?"} · ${text}`);
  const items = Array.isArray(r.items) ? r.items : [];
  const itemAt = new Map();
  items.forEach((e, k) => {
    const n = issueOf(e);
    if (n !== null && !itemAt.has(n)) itemAt.set(n, k);
  });

  // The open tasks, in the model's order.
  const active = [];
  if (!own(r, "active")) mark("not in the model: active");
  else if (!Array.isArray(r.active)) mark("active unreadable: not a list");
  else {
    r.active.forEach((e, j) => {
      const n = issueOf(e);
      const itemIndex = n !== null && itemAt.has(n) ? itemAt.get(n) : -1;
      const it = readItem(e, j);
      if (itemIndex < 0) mark(`active task ${it.ref ?? `active ${j + 1}`} not in items`);
      // The task's own entry in items is read too: its mark is never hidden
      // behind a readable copy in active.
      else {
        const copy = readItem(items[itemIndex], itemIndex);
        if (copy.unreadable) mark(`items: ${copy.text}`);
      }
      // Issue #122: the task's id, which ties it to its pull request (pr-open.js taskPage).
      const taskId = isPlainObject(e) && own(e, "task_id") && typeof e.task_id === "string" ? e.task_id : null;
      // Its name among the open tasks: its Issue, or its place when that is unreadable or taken.
      const key = n !== null && !active.some((a) => a.issue === n) ? String(n) : `x${j}`;
      active.push({ ...it, issue: n, itemIndex, taskId, key });
    });
  }
  const listed = new Set(active.map((a) => a.issue).filter((n) => n !== null));

  // The groups, open then folded, each read on its own.
  const read = [];
  let openSum = null;
  if (!own(r, "groups")) mark("not in the model: groups");
  else if (!isPlainObject(r.groups)) mark("groups unreadable: not an object");
  else {
    for (const side of ["open", "folded"]) {
      const list = r.groups[side];
      if (!own(r.groups, side)) {
        mark(`not in the model: groups.${side}`);
        continue;
      }
      if (!Array.isArray(list)) {
        mark(`groups.${side} unreadable: not a list`);
        continue;
      }
      if (side === "open") openSum = 0;
      list.forEach((x, k) => {
        const got = readGroup(x, `groups.${side}[${k}]`);
        if (got.mark) {
          mark(got.mark);
          if (side === "open") openSum = null;
          return;
        }
        if (side === "open" && openSum !== null) openSum += got.group.count;
        read.push(got.group);
      });
    }
  }

  const groups = [];
  const seenKeys = new Set();
  const grouped = new Set();
  for (const x of read) {
    if (seenKeys.has(x.key)) {
      mark(`groups key ${x.key} listed twice`);
      continue;
    }
    seenKeys.add(x.key);
    for (const n of x.issues) grouped.add(n);
    const found = x.issues.filter((n) => itemAt.has(n));
    if (x.count !== x.issues.length || found.length !== x.issues.length) {
      mark(`${x.key}: count ${x.count}, ${found.length} Issues found`);
    }
    if (x.count === 0 && x.issues.length === 0) continue;
    if (x.issues.length > 0 && x.issues.every((n) => listed.has(n))) continue;
    groups.push({
      id: foldId(id ?? 0, x.key),
      key: x.key,
      words: x.words,
      count: x.count,
      text: `${x.words} · ${x.count}`,
      items: found.map((n) => {
        const k = itemAt.get(n);
        return { ...readItem(items[k], k), issue: n, itemIndex: k };
      }),
    });
  }

  if (openSum !== null && Array.isArray(r.active) && r.active.length !== openSum) {
    mark(`active lists ${r.active.length}, groups.open counts ${openSum}`);
  }
  // The Issues in no readable group and not an open task (a group the
  // screen cannot read, no groups at all, an Issue the model put nowhere):
  // drawn one line each under the groups, and named in a mark, so that no
  // Issue read is hidden.
  const loose = items
    .map((e, k) => ({ n: issueOf(e), k }))
    // An Issue listed twice in items: its later copies are drawn here too.
    .filter(({ n, k }) => n === null || itemAt.get(n) !== k || (!grouped.has(n) && !listed.has(n)))
    .map(({ n, k }) => ({ ...readItem(items[k], k), issue: n, itemIndex: k }));
  if (loose.length > 0) mark(`in no group: ${loose.map((it) => it.ref ?? `item ${it.itemIndex + 1}`).join(", ")}`);
  if (!(held instanceof Map)) return { active, groups, loose, marks };
  // Issue #265: each held row's lines go under the item drawn from its
  // issue's first entry in items, wherever the card draws it.
  const drawn = new Set();
  const attach = (it) => {
    if (it.issue === null || it.itemIndex < 0 || itemAt.get(it.issue) !== it.itemIndex || !held.has(it.issue)) return it;
    drawn.add(it.issue);
    return { ...it, blockers: held.get(it.issue).flatMap((h) => h.lines) };
  };
  const card = { active: active.map(attach), groups: groups.map((x) => ({ ...x, items: x.items.map(attach) })), loose: loose.map(attach), marks };
  card.held = [...held.entries()]
    .filter(([n]) => !drawn.has(n))
    .flatMap(([, rows]) => rows.map((h) => ({ text: `range ${id ?? "?"} · ${h.name} · held, not among the range's Issues`, unreadable: true, blockers: h.lines })));
  return card;
}
