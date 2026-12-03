// Issue #59: removing a band's words from a recorded `makiba screen model`
// never hides a key without a mark.
//
// For every band that reads model words (failures, one-off tasks, pull
// requests, views, projects, other ranges with its full list), over the
// recorded fixtures in en and ja under tests/fixtures/:
//   (a) with the band's whole words object removed (an older makiba), the
//       band-level lines are the older makiba's marks, the older makiba's
//       record (the per-row keys the band's words Issue added removed as
//       well) draws them too, and no row's words are dropped;
//   (b) with each band-level and per-row words key removed in turn, and in
//       turn set to null, the band draws a mark naming that key where the
//       band's rules mark a missing word (RULES below), and every other words
//       text is still drawn in its own place (the band's lines for a
//       band-level word, the row's own lines for a row's word).
// A words key is any key named `words` or ending in `_words`, found by
// walking the band's words object and its rows; a key with no rule in RULES
// fails the test, so a words key makiba adds later must be given one.
//
// The test reads the bands' own reader functions, never main.js's text.
// Where a recording has no row (failures, one-off tasks, a range's Issues, a
// project's proposal), placeholder rows are added in the producer's row
// shape. Runs under `node --test` with no herdr-app.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { readAnswer } from "../makiba-screen/answer.js";
import { readRanges } from "../makiba-screen/cards.js";
import { FAILURES_HEADING_KEY, readFailures } from "../makiba-screen/failures.js";
import { moreWords } from "../makiba-screen/frame.js";
import { MISSING, readOneOff } from "../makiba-screen/oneoff.js";
import { readRangeBand } from "../makiba-screen/others.js";
import { PROJECTS_GAP, readProjects } from "../makiba-screen/projects.js";
import { readPullRequests } from "../makiba-screen/prs.js";
import { rangeList } from "../makiba-screen/range-pick.js";
import { readViews } from "../makiba-screen/views.js";

const here = dirname(fileURLToPath(import.meta.url));
const LANGS = ["en", "ja"];
const NOT_IN = "not in the model: ";

// A text is a mark when it says what the model did not send or sent unreadable.
const GAP = /not in the model|unreadable|not readable|absent from the model/;

function recorded(name, lang) {
  const raw = readFileSync(join(here, "fixtures", `${name}-${lang}.json`), "utf8");
  const a = readAnswer({ code: 0, stdout: raw, stderr: "" });
  assert.equal(a.ok, true, `${name} ${lang} is a readable answer`);
  return a.model;
}

const isWordsKey = (k) => k === "words" || k.endsWith("_words");
const texts = (...xs) => xs.flat().filter((t) => typeof t === "string");

// Placeholder rows where a recording has none (the producers' row shapes).
const FOLD = {
  en: { more: "1 more", stuck: "1 stuck (loom)", ranges: "1 more" },
  ja: { more: "ほか 1 件", stuck: "停止中 1 件（loom）", ranges: "ほか 1 件" },
};
function failureRow(n, unattended) {
  return {
    project: "loom",
    ref: `loom#${n}`,
    task_id: `r3-${n}`,
    title: `Stand-in title ${n}`,
    words: `stand-in words ${n}`,
    who_words: [`stand-in who ${n}`],
    age_s: 60,
    unattended,
    reason: null,
    controls: [
      { key: "act.ask_look", words: `stand-in ask ${n}`, line: null, confirm: null },
      { key: "act.history", words: `stand-in history ${n}`, line: null, confirm: null },
    ],
  };
}
const ONE_OFF_WORDS = {
  en: { code: "code task", history: "Show its history" },
  ja: { code: "コードタスク", history: "経過を見る" },
};
function oneOffRow(lang, n) {
  return {
    task_id: `loom-fix-${n}`,
    project: "loom",
    title: `Stand-in title ${n}`,
    ref: `example-org/loom#${n}`,
    words: `stand-in words ${n}`,
    age_s: 600,
    status: "in_use",
    state: "other",
    kind: "code",
    kind_words: `${ONE_OFF_WORDS[lang].code} ${n}`,
    history: { key: "act.history", words: `${ONE_OFF_WORDS[lang].history} ${n}`, line: null, confirm: null },
  };
}
function rangeItem(n) {
  return {
    issue: n,
    ref: `loom#${n}`,
    title: `Stand-in item ${n}`,
    words: `stand-in item words ${n}`,
    place: "landed",
    task_id: null,
    pr: null,
    pr_title: null,
    age_s: null,
    detail: null,
    did_not_start: false,
  };
}

// The others band, as each range's own lines: the selected range (its line,
// change, open line, Issues, its marks), an other line (its line, change,
// open line, its marks), or, for a folded range, its line of the full list.
function othersDrawn(m) {
  const ranges = readRanges(m);
  const b = readRangeBand(m, ranges);
  if (!b.ok) return { band: [`error: ${b.error}`], rows: m.ranges.map(() => []) };
  const mine = (marks, id) => marks.filter((t) => t.startsWith(`range ${id} `));
  const list = rangeList(m, ranges, b);
  const rows = m.ranges.map((g) => {
    const s = b.selected.find((r) => r.id === g.id);
    if (s) {
      return texts(s.text, s.changeWords, s.open?.text, s.items.map((it) => it.text), s.moreWords, mine(b.selectedMarks, g.id));
    }
    const o = b.others.find((r) => r.id === g.id);
    if (o) return texts(o.text, o.change ? o.changeWords : null, o.open?.text, mine(b.partMarks, g.id));
    return texts(list.find((l) => l.id === g.id)?.text);
  });
  const band = texts(
    b.partMarks.filter((t) => !/^range \d+ /.test(t)),
    b.selectedMarks.filter((t) => !/^range \d+ /.test(t)),
    b.runsMark,
    b.more?.text,
  );
  return { band, rows };
}

// The full list "and N more ranges" opens: each listed range's line.
function listDrawn(m) {
  const ranges = readRanges(m);
  const b = readRangeBand(m, ranges);
  if (!b.ok) return { band: [`error: ${b.error}`], rows: m.ranges.filter((g) => g.selected !== true).map(() => []) };
  const list = rangeList(m, ranges, b);
  return { band: [], rows: m.ranges.filter((g) => g.selected !== true).map((g) => texts(list.find((l) => l.id === g.id)?.text)) };
}

const PR_ADDED = ["merge_state_words", "also_words", "merge_order[].words", "merge_order[].landed_words"];

// The bands. object(m): [container, key] of the band's words object; rows(m):
// the records whose words keys are read; drawn(m): {band, rows} the texts the
// band draws, band-level and per row (rows[i] for rows(m)[i]); added: the
// per-row keys the band's words Issue added; older(m): the band-level texts
// an older makiba is drawn with; only: the row keys a view draws, when not all.
const PRS = {
  rules: "prs",
  fixture: "model-pull-requests-words",
  object: (m) => [m, "pull_requests_words"],
  rows: (m) => m.pull_requests,
  drawn: (m) => {
    const p = readPullRequests(m);
    if (!p.ok) return { band: [`error: ${p.error}`], rows: m.pull_requests.map(() => []) };
    return { band: texts(p.heading, p.empty, p.marks), rows: p.rows.map((r) => texts(r.left, r.words, r.said, r.marks)) };
  },
  added: PR_ADDED,
  older: (m) => [`${NOT_IN}tab.prs · ${m.pull_requests.length}`],
};
const ONE_OFF = {
  rules: "one_off",
  fixture: "model-10705f3-one-off",
  object: (m) => [m, "one_off_words"],
  rows: (m) => m.one_off,
  drawn: (m) => {
    const o = readOneOff(m);
    if (!o.ok) return { band: [`error: ${o.error}`], rows: m.one_off.map(() => []) };
    return { band: texts(o.heading, o.empty), rows: o.rows.map((r) => texts(r.text, r.words, r.age, r.kind, r.history, r.marks)) };
  },
  added: ["state", "kind_words", "history"],
};
const OTHERS = {
  rules: "others",
  fixture: "model-10705f3-others",
  object: (m) => [m, "others_words"],
  rows: (m) => m.ranges,
  drawn: othersDrawn,
  added: ["open_runs_words"],
  prepare: (m) => {
    m.ranges.find((g) => g.selected === true).items = [1, 2].map(rangeItem);
  },
  older: (m) => (m.others_more > 0 ? [`others_more: ${m.others_more} · ${NOT_IN}words for "and N more ranges"`] : []),
};
// Fold range 84 (as a newer recording folds one range): others [80, 82], others_more 1.
const fold = (m, lang) => {
  OTHERS.prepare(m);
  m.others = m.others.filter((id) => id !== 84);
  m.others_more = 1;
  m.others_words.more = FOLD[lang].ranges;
  // The folded range has open tasks, so its open-tasks words must reach the list.
  const g = m.ranges.find((r) => r.id === 84);
  g.open_runs = 1;
  g.open_runs_words = lang === "en" ? "1 task not closed" : "未完了のタスク 1 件";
};

const BANDS = [
  {
    band: "failures",
    rules: "failures",
    fixture: "model-failures-words",
    prepare: (m, lang) => {
      const f = m.failures;
      const rows = [failureRow(1, false), failureRow(2, false), failureRow(3, true)];
      f.rows = rows;
      f.shown = rows.slice(0, 2);
      f.more = 1;
      f.more_unattended = 1;
      f.words.more = FOLD[lang].more;
      f.words.more_stuck = FOLD[lang].stuck;
    },
    object: (m) => [m.failures, "words"],
    rows: (m) => m.failures.shown,
    drawn: (m) => {
      const f = readFailures(m, () => null);
      if (!f.ok) return { band: [`error: ${f.error}`], rows: m.failures.shown.map(() => []) };
      return {
        band: texts(f.heading, f.fold.map((x) => x.text), f.moreWords),
        rows: f.rows.map((r) => texts(r.head, r.text, r.reason, r.controls.map((c) => c.label), r.marks)),
      };
    },
    added: [],
    older: (m) => [`${NOT_IN}${FAILURES_HEADING_KEY}`, moreWords(m.failures.more, m.failures.more_unattended)],
  },
  {
    ...ONE_OFF,
    band: "one_off",
    // makiba sends none as null while the list has rows (as pull_requests_words.none).
    prepare: (m, lang) => {
      m.one_off = [oneOffRow(lang, 1), oneOffRow(lang, 2)];
      m.one_off_words.none = null;
    },
    older: (m) => [`${MISSING.heading} · ${m.one_off.length}`],
  },
  { ...ONE_OFF, band: "one_off_empty", older: () => [`${MISSING.heading} · 0`, MISSING.empty] },
  { ...PRS, band: "prs" },
  // The rows under no project (projects []): no "also under" mark of #30 stands in.
  { ...PRS, band: "prs_alone", prepare: (m) => m.pull_requests.forEach((r) => (r.projects = [])) },
  {
    band: "views",
    rules: "views",
    fixture: "model-10705f3-views",
    object: (m) => [m, "views_words"],
    rows: (m) => Object.values(m.views),
    drawn: (m) => {
      const v = readViews(m);
      if (!v.ok) return { band: [`error: ${v.error}`], rows: Object.keys(m.views).map(() => []) };
      return {
        band: texts(v.heading?.text, v.tail.map((x) => x.text)),
        rows: Object.keys(m.views).map((k) => {
          const e = v.entries.find((x) => x.key === k);
          return texts(e.name.text, e.count.text, e.mark?.text, e.extras.map((x) => x.text));
        }),
      };
    },
    added: ["words", "not_ready_words", "unchecked_words"],
    older: () => [`${NOT_IN}col.more`, `${NOT_IN}the Task history view`],
  },
  {
    band: "projects",
    rules: "projects",
    fixture: "model-3e1262d-projects",
    // A proposal (null in these recordings), in the shape a newer recording shows.
    prepare: (m, lang) => {
      const words = lang === "en" ? ["Approved work #90", "needs a decision"] : ["まとめて任せた仕事 #90", "判断待ち"];
      m.projects[1].proposal = { range_id: 90, range_words: words[0], status_words: words[1] };
    },
    object: (m) => [m, "projects_words"],
    rows: (m) => m.projects,
    drawn: (m) => {
      const p = readProjects(m);
      if (!p.ok) return { band: [`error: ${p.error}`], rows: m.projects.map(() => []) };
      return {
        band: texts(p.heading?.text),
        rows: p.entries.map((e) =>
          e.unreadable ? [e.text] : texts(e.slug, e.detail, e.mark, e.spans.map((s) => s.text), (e.proposal ?? []).map((s) => s.text)),
        ),
      };
    },
    added: ["no_repo_words", "range_id", "range_words", "status_words", "budget_words", "proposal", "state_words"],
    older: () => [PROJECTS_GAP],
  },
  { ...OTHERS, band: "others" },
  // A folded range's change control is drawn once it is picked (#57), not in the list.
  { ...OTHERS, band: "others_folded", prepare: fold, drawsKey: (m, i, rule) => rule !== "row.change.words" || m.ranges[i].id !== 84 },
  {
    ...OTHERS,
    band: "others_list",
    rows: (m) => m.ranges.filter((g) => g.selected !== true),
    drawn: listDrawn,
    prepare: fold,
    only: ["status_words", "budget_words", "open_runs_words"],
    older: () => [],
  },
];

// The band's rule for each words key: absent names what a mark for the
// absent key must contain (the model key, or the record name the band's
// rules give the word); nullMarked: null is marked too (else null draws
// nothing of its own); bare: the band's rule shows the record name itself,
// not a gap mark (cards.js: a control the model has no words for shows its
// record name). Row keys are written "row.<path>", with [] for a list index.
const RULES = {
  failures: {
    "words.heading": { absent: ["failures.words.heading"] },
    "words.more": { absent: ["failures.words.more"], nullMarked: true },
    "words.more_stuck": { absent: ["failures.words.more_stuck"], nullMarked: true },
    "row.words": { absent: ["words"], nullMarked: true },
    "row.who_words": { absent: ["who_words"], nullMarked: true },
    "row.controls[].words": { absent: (c) => [c.key], nullMarked: true },
  },
  one_off: {
    "one_off_words.heading": { absent: ["tab.one_off"], nullMarked: true },
    "one_off_words.none": { absent: ["one_off_words.none", "the words for no one-off task"] },
    "row.words": { absent: ["words"], nullMarked: true },
    "row.kind_words": { absent: ["task.kind"] },
    "row.history.words": { absent: ["history"], nullMarked: true },
  },
  prs: {
    "pull_requests_words.heading": { absent: ["tab.prs"], nullMarked: true },
    "pull_requests_words.none": { absent: ["pull_requests_words none", "words for no pull requests"] },
    "row.words": { absent: ["words"], nullMarked: true },
    "row.merge_state_words": { absent: ["merge_state words", "merge_state_words"] },
    "row.also_words": { absent: ["shared.also", "also_words"] },
    "row.merge_order[].words": { absent: ["merge_order words"] },
    "row.merge_order[].landed_words": { absent: ["landed_words"] },
  },
  views: {
    "views_words.heading": { absent: ["col.more"] },
    "views_words.history": { absent: ["Task history"] },
    "row.words": { absent: (v, m, i) => [`tab.${["failures", "issues", "one_off", "prs"][i]}`] },
    "row.mark_words": { absent: ["mark_words"] },
    "row.not_ready_words": { absent: ["not_ready"] },
    "row.unchecked_words": { absent: ["issues.unchecked"] },
  },
  projects: {
    "projects_words.heading": { absent: ["projects_words.heading"] },
    "row.heading_words": { absent: ["heading_words"] },
    "row.no_repo_words": { absent: ["no_repo_words"] },
    "row.range_words": { absent: ["range_words"] },
    "row.status_words": { absent: ["status_words"] },
    "row.budget_words": { absent: ["budget_words"] },
    "row.state_words": { absent: ["state_words"] },
    "row.proposal.range_words": { absent: ["proposal.range_words"] },
    "row.proposal.status_words": { absent: ["proposal.status_words"] },
  },
  others: {
    "others_words.more": { absent: ["others_words.more"] },
    "row.status_words": { absent: ["status_words"], nullMarked: true },
    "row.budget_words": { absent: ["budget_words"] },
    "row.open_runs_words": { absent: ["open_runs_words", "runs not closed"] },
    "row.change.words": { absent: ["range.change"], bare: true, nullMarked: true },
    "row.items[].words": { absent: ["words"], nullMarked: true },
  },
};

// Every words key of a record: [container, key, rule path].
function wordKeys(v, path, out = []) {
  if (Array.isArray(v)) v.forEach((x) => wordKeys(x, `${path}[]`, out));
  else if (v !== null && typeof v === "object") {
    for (const k of Object.keys(v)) {
      if (isWordsKey(k)) out.push([v, k, `${path}.${k}`]);
      else wordKeys(v[k], `${path}.${k}`, out);
    }
  }
  return out;
}

const rowKeys = (b, m, i) =>
  wordKeys(b.rows(m)[i], "row").filter(([, k, rule]) => (!b.only || b.only.includes(k)) && (!b.drawsKey || b.drawsKey(m, i, rule)));

// Every place of a words key in a band: band-level, then each row's.
function places(b, m) {
  const [c, k] = b.object(m);
  const out = b.only
    ? []
    : Object.keys(c[k]).map((key) => ({
        get: (mm) => {
          const [cc, kk] = b.object(mm);
          return [cc[kk], key];
        },
        rule: `${k}.${key}`,
        row: null,
      }));
  b.rows(m).forEach((r, i) => {
    rowKeys(b, m, i).forEach(([, key, rule], j) => {
      out.push({
        get: (mm) => {
          const w = rowKeys(b, mm, i)[j];
          return [w[0], w[1]];
        },
        rule,
        row: i,
      });
    });
  });
  return out;
}

const textsOf = (v) => (typeof v === "string" && v !== "" ? [v] : Array.isArray(v) ? v.flatMap(textsOf) : []);

// The words texts a record holds: band-level, and per row.
function wordsTexts(b, m) {
  const [c, k] = b.object(m);
  const band = b.only || !c[k] ? [] : Object.values(c[k]).flatMap(textsOf);
  const rows = b.rows(m).map((r, i) => rowKeys(b, m, i).flatMap(([cc, kk]) => textsOf(cc[kk])));
  return { band, rows };
}

function model(b, lang) {
  const m = recorded(b.fixture, lang);
  if (b.prepare) b.prepare(m, lang);
  return m;
}

// Every text of `want` is drawn in its own place of `got` (band or row i),
// but the texts of the key under test (`skip`).
function assertKept(want, got, skip) {
  const view = JSON.stringify(got);
  for (const t of want.band) {
    if (skip.row === null && skip.texts.includes(t)) continue;
    assert.ok(got.band.some((x) => x.includes(t)), `band word "${t}" is drawn: ${view}`);
  }
  want.rows.forEach((ts, i) => {
    for (const t of ts) {
      if (skip.row === i && skip.texts.includes(t)) continue;
      assert.ok(got.rows[i].some((x) => x.includes(t)), `row ${i + 1} word "${t}" is drawn in its row: ${view}`);
    }
  });
}

const NONE = { row: undefined, texts: [] };

for (const b of BANDS) {
  const rules = RULES[b.rules];
  for (const lang of LANGS) {
    test(`${b.band} ${lang}: the record is drawn whole, every words key has a rule`, () => {
      const m = model(b, lang);
      assertKept(wordsTexts(b, m), b.drawn(m), NONE);
      for (const p of places(b, m)) assert.ok(Object.hasOwn(rules, p.rule), `${b.band} has a rule for ${p.rule}`);
    });

    test(`${b.band} ${lang} (a): without the words object, the older makiba's band lines and every row word`, () => {
      const m = model(b, lang);
      const want = { band: [], rows: wordsTexts(b, m).rows };
      const [c, k] = b.object(m);
      delete c[k];
      const d = b.drawn(m);
      for (const t of b.older(m)) assert.ok(d.band.includes(t), `the older mark "${t}" is drawn: ${d.band.join(" | ")}`);
      assertKept(want, d, NONE);
      // The older makiba's record: also without the per-row keys its words Issue added.
      for (const r of b.rows(m)) {
        for (const key of b.added) {
          if (key.includes("[].")) {
            const [list, sub] = key.split("[].");
            if (Array.isArray(r[list])) for (const e of r[list]) if (e && typeof e === "object") delete e[sub];
          } else delete r[key];
        }
      }
      const od = b.drawn(m);
      for (const t of b.older(m)) assert.ok(od.band.includes(t), `the older record draws "${t}": ${od.band.join(" | ")}`);
    });

    for (const p of places(b, model(b, lang))) {
      const rule = rules[p.rule];
      if (!rule) continue;
      for (const how of ["absent", "null"]) {
        test(`${b.band} ${lang} (b): ${p.rule}${p.row === null ? "" : ` of row ${p.row + 1}`} ${how}`, () => {
          const m = model(b, lang);
          const [c, key] = p.get(m);
          const before = textsOf(c[key]);
          const want = wordsTexts(b, m);
          if (how === "absent") delete c[key];
          else c[key] = null;
          const d = b.drawn(m);
          if (how === "absent" || rule.nullMarked) {
            const names = typeof rule.absent === "function" ? rule.absent(c, m, p.row) : rule.absent;
            const where = p.row === null ? d.band : [...d.rows[p.row], ...d.band];
            const ok = where.some((t) => names.some((n) => t.includes(n)) && (rule.bare || GAP.test(t)));
            assert.ok(ok, `a mark naming ${names.join(" or ")}: ${JSON.stringify(d)}`);
          }
          assertKept(want, d, { row: p.row, texts: before });
        });
      }
    }
  }
}
