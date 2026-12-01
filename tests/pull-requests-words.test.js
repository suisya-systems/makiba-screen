// The pull requests band draws the words makiba sends (Issue #44): the
// heading and the empty-list sentence from `pull_requests_words`, each row's
// `merge_state_words` and `also_words`, and each merge order entry's `words`
// and `landed_words`, in place of the "not in the model" marks of #30.
// Over scrubbed recordings of `makiba screen model` at a makiba after
// 3e1262d, in en and ja (tests/fixtures/model-pull-requests-words-*.json:
// four of the recorded rows, names and titles replaced). Cases the
// recording does not hold are built from a recorded row by changing one
// field. Runs under `node --test` with no herdr-app.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { readAnswer } from "../makiba-screen/answer.js";
import { readPullRequests } from "../makiba-screen/prs.js";
import { renderPullRequests } from "../makiba-screen/prs-view.js";

const here = dirname(fileURLToPath(import.meta.url));
const NOT_IN = "not in the model: ";

const LANGS = {
  en: { heading: "Pull requests", blocked: "GitHub blocks its merge", order: "after pull request #37", landed: "merged" },
  ja: {
    heading: "プルリクエスト",
    blocked: "GitHub がマージを止めている",
    order: "プルリクエスト #37 の後",
    landed: "マージ済み",
  },
};
// Words the recording does not hold, as the Issue gives them.
const ISSUE_WORDS = {
  en: { none: "No pull request", also: "also under loom-screen" },
  ja: { none: "プルリクエストはありません", also: "loom-screen にも該当" },
};

function recorded(lang) {
  const raw = readFileSync(join(here, "fixtures", `model-pull-requests-words-${lang}.json`), "utf8");
  const a = readAnswer({ code: 0, stdout: raw, stderr: "" });
  assert.equal(a.ok, true, "the fixture is a readable answer");
  return a.model;
}

// Stand-in element builders: each records its text, colour and children.
function standIns() {
  const el = () => {
    const e = { color: null, kids: [] };
    const self = new Proxy(e, {
      get(target, key) {
        if (key in target) return target[key];
        if (key === "child") return (c) => (target.kids.push(c), self);
        if (key === "children") return (cs) => (target.kids.push(...cs), self);
        if (key === "text_color") return (c) => ((target.color = c), self);
        if (key === "when") return (cond, f) => (cond ? f(self) : self);
        return () => self;
      },
    });
    return self;
  };
  const theme = { foreground: "fg", muted: "muted", blocked: "blocked", border: "border" };
  const screen = { line: (text, color) => ({ text: String(text), color }) };
  return { screen, ui: { div: el, v_flex: el, h_flex: el, theme } };
}

// Every drawn text with its colour: a line, or a plain child of an element
// (the heading), which takes the element's colour.
function drawn(node, color = null, out = []) {
  if (typeof node === "string") out.push({ text: node, color });
  else if (node && typeof node.text === "string") out.push({ text: node.text, color: node.color });
  else if (node && Array.isArray(node.kids)) node.kids.forEach((k) => drawn(k, node.color ?? color, out));
  return out;
}

function draw(model) {
  const { screen, ui } = standIns();
  return drawn(renderPullRequests(screen, readPullRequests(model), ui));
}

for (const [lang, w] of Object.entries(LANGS)) {
  test(`${lang}: the heading is the model's words with the count, not a mark`, () => {
    const p = readPullRequests(recorded(lang));
    assert.equal(p.ok, true);
    assert.equal(p.heading, `${w.heading} · 4`);
    const lines = draw(recorded(lang));
    const heading = lines.find((l) => l.text === `${w.heading} · 4`);
    assert.ok(heading, "the heading is drawn");
    assert.notEqual(heading.color, "blocked", "the heading is no longer drawn as a gap");
    assert.ok(!lines.some((l) => l.text.startsWith(`${NOT_IN}tab.prs`)));
  });

  test(`${lang}: an open row's merge state is the model's words in place of its mark`, () => {
    const r = readPullRequests(recorded(lang)).rows[0];
    assert.ok(r.said.includes(w.blocked), r.said.join(" | "));
    assert.ok(!r.marks.some((m) => m.startsWith(`${NOT_IN}merge_state`)), r.marks.join(" | "));
    const line = draw(recorded(lang)).find((l) => l.text === w.blocked);
    assert.ok(line, "the merge state words are drawn");
    assert.equal(line.color, "muted");
  });

  test(`${lang}: a merge order entry is drawn from its words and landed words, not its record values`, () => {
    const r = readPullRequests(recorded(lang)).rows[3];
    assert.ok(r.said.includes(`${w.order} · ${w.landed}`), r.said.join(" | "));
    assert.ok(!r.marks.some((m) => m.startsWith(`${NOT_IN}merge_order`)), r.marks.join(" | "));
    const lines = draw(recorded(lang)).map((l) => l.text);
    for (const raw of ["67811", "secretary", "Stand-in reason 1."]) {
      assert.ok(!lines.some((t) => t.includes(raw)), `${raw} is no longer drawn`);
    }
  });

  test(`${lang}: a null field draws nothing: no merge state, also or merge order line where the model sends null`, () => {
    const m = recorded(lang);
    const p = readPullRequests(m);
    m.pull_requests.forEach((row, i) => {
      const got = p.rows[i];
      assert.ok(!got.marks.some((mk) => mk.startsWith(`${NOT_IN}shared.also`)), `row ${i}: no also mark`);
      const want = [];
      if (row.merge_state_words !== null) want.push(row.merge_state_words);
      for (const e of row.merge_order) want.push(`${e.words} · ${e.landed_words}`);
      assert.deepEqual(got.said, want, `row ${i}: only the model's words that are not null`);
      assert.deepEqual(got.marks, [], `row ${i}: no mark`);
    });
    assert.ok(!draw(m).some((l) => l.text.startsWith(NOT_IN)), "no mark is drawn for the recording");
  });

  test(`${lang}: also_words and the empty-list sentence are the model's words`, () => {
    const m = recorded(lang);
    m.pull_requests[2] = {
      ...m.pull_requests[2],
      projects: ["loom", "loom-screen"],
      also_words: ISSUE_WORDS[lang].also,
    };
    const r = readPullRequests(m).rows[2];
    assert.ok(r.said.includes(ISSUE_WORDS[lang].also), r.said.join(" | "));
    assert.ok(!r.marks.some((mk) => mk.startsWith(`${NOT_IN}shared.also`)));

    const e = recorded(lang);
    e.pull_requests = [];
    e.pull_requests_words = { ...e.pull_requests_words, none: ISSUE_WORDS[lang].none };
    const p = readPullRequests(e);
    assert.equal(p.empty, ISSUE_WORDS[lang].none);
    assert.equal(p.heading, `${w.heading} · 0`);
    const line = draw(e).find((l) => l.text === ISSUE_WORDS[lang].none);
    assert.ok(line, "the empty-list sentence is drawn");
    assert.equal(line.color, "muted");
  });
}

test("an absent field keeps today's mark, so an older makiba still shows what is missing", () => {
  const m = recorded("en");
  delete m.pull_requests_words;
  const { merge_state_words: _s, ...open } = m.pull_requests[0];
  m.pull_requests[0] = open;
  const { also_words: _a, ...other } = m.pull_requests[2];
  m.pull_requests[2] = other;
  const { words: _w, ...entry } = m.pull_requests[3].merge_order[0];
  m.pull_requests[3] = { ...m.pull_requests[3], merge_order: [entry] };
  const p = readPullRequests(m);
  assert.ok(p.heading.startsWith(`${NOT_IN}tab.prs`), p.heading);
  assert.ok(p.rows[0].marks.includes(`${NOT_IN}merge_state words · blocked`), p.rows[0].marks.join(" | "));
  assert.ok(p.rows[2].marks.includes(`${NOT_IN}shared.also · loom-screen`), p.rows[2].marks.join(" | "));
  const order = p.rows[3].marks.filter((mk) => mk.startsWith(`${NOT_IN}merge_order`));
  assert.equal(order.length, 1);
  assert.ok(order[0].includes("event_id 67811"), order[0]);

  const e = recorded("en");
  e.pull_requests = [];
  delete e.pull_requests_words;
  assert.ok(readPullRequests(e).empty.startsWith(NOT_IN));
});

test("an unreadable field keeps its mark and its value", () => {
  const m = recorded("en");
  m.pull_requests_words = { heading: 7, none: null };
  m.pull_requests[0] = { ...m.pull_requests[0], merge_state_words: { w: 1 } };
  m.pull_requests[2] = { ...m.pull_requests[2], also_words: ["x"] };
  const p = readPullRequests(m);
  assert.ok(p.heading.startsWith(`${NOT_IN}tab.prs`), p.heading);
  assert.ok(p.marks.some((mk) => mk.startsWith(`${NOT_IN}pull_requests_words`) && mk.includes("7")), p.marks.join(" | "));
  assert.ok(p.rows[0].marks.includes(`${NOT_IN}merge_state words · blocked`));
  assert.ok(p.rows[0].marks.includes(`${NOT_IN}merge_state_words · {"w":1}`), p.rows[0].marks.join(" | "));
  assert.ok(p.rows[2].marks.includes(`${NOT_IN}also_words · ["x"]`), p.rows[2].marks.join(" | "));

  const e = recorded("en");
  e.pull_requests = [];
  e.pull_requests_words = { heading: "Pull requests", none: { bad: true } };
  const q = readPullRequests(e);
  assert.ok(q.empty.startsWith(NOT_IN), q.empty);
  assert.ok(q.marks.some((mk) => mk.includes('{"bad":true}')), q.marks.join(" | "));
  assert.ok(draw(e).some((l) => l.text.includes('{"bad":true}') && l.color === "blocked"));
});
