// Tests of Issue #42: the failures band draws its heading and its fold lines
// from model.failures.words (heading, more, more_stuck) in place of the marks
// "not in the model: fail.title" and the screen's own "and N more, M
// unattended".
//
// The fixtures are the failures part of a recorded `makiba screen model`
// answer of makiba 10705f3 (after 3e1262d), en and ja. The recording has no
// failure row, so its more and more_stuck are null; the rows below are
// placeholders, and the fold words are the Issue's words with {n} and {x}
// filled ("1 more", "1 stuck (loom)"). Runs under `node --test` with no
// herdr-app: the view is drawn with stand-in builders.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { readAnswer } from "../makiba-screen/answer.js";
import { readFailures } from "../makiba-screen/failures.js";
import { renderFailures } from "../makiba-screen/failures-view.js";

const here = dirname(fileURLToPath(import.meta.url));

const LANGS = {
  en: { heading: "Failures", more: "1 more", stuck: "1 stuck (loom)" },
  ja: { heading: "失敗", more: "ほか 1 件", stuck: "停止中 1 件（loom）" },
};

function recorded(lang) {
  const text = readFileSync(join(here, "fixtures", `model-failures-words-${lang}.json`), "utf8");
  const a = readAnswer({ code: 0, stdout: text, stderr: "" });
  assert.equal(a.ok, true);
  return a.model;
}

function row(n, unattended) {
  return {
    project: "loom",
    ref: `loom#${n}`,
    task_id: `r3-${n}`,
    title: `Stand-in title ${n}`,
    words: "did not start",
    who_words: [],
    age_s: 60,
    unattended,
    reason: null,
    controls: [],
  };
}

// The recorded part with three failures: two shown, one folded and stuck.
function withFolded(lang) {
  const model = recorded(lang);
  const f = model.failures;
  const rows = [row(1, false), row(2, false), row(3, true)];
  f.rows = rows;
  f.shown = rows.slice(0, 2);
  f.more = 1;
  f.more_unattended = 1;
  f.words.more = LANGS[lang].more;
  f.words.more_stuck = LANGS[lang].stuck;
  return model;
}

function standIn() {
  const make = () => {
    const el = { kids: [], color: null, text: [] };
    const proxy = new Proxy(el, {
      get(target, name) {
        if (name in target) return target[name];
        if (name === "child") return (c) => (typeof c === "string" ? target.text.push(c) : target.kids.push(c), proxy);
        if (name === "children") return (cs) => (cs.forEach((c) => target.kids.push(c)), proxy);
        if (name === "when") return (cond, f) => (cond ? f(proxy) : proxy);
        if (name === "text_color") return (c) => ((target.color = c), proxy);
        return () => proxy;
      },
    });
    return proxy;
  };
  const screen = {
    control: (id, label) => ({ kids: [], color: "control", text: [label] }),
    line: (text, color) => ({ kids: [], color, text: [String(text)] }),
  };
  const theme = { blocked: "blocked", muted: "muted", border: "border", foreground: "foreground" };
  return { ui: { div: make, v_flex: make, h_flex: make, theme }, screen };
}

function lines(model) {
  const { ui, screen } = standIn();
  const out = [];
  const walk = (el) => {
    for (const t of el.text) out.push([t, el.color]);
    el.kids.forEach(walk);
  };
  walk(renderFailures(screen, readFailures(model, () => null), ui));
  return out;
}

for (const lang of Object.keys(LANGS)) {
  const want = LANGS[lang];

  test(`${lang}: the heading and the fold lines are the model's words, not the marks`, () => {
    const drawn = lines(withFolded(lang));
    const find = (t) => drawn.find(([x]) => x === t);
    assert.ok(find(want.heading), `the heading ${want.heading} is drawn`);
    assert.deepEqual(find(want.more), [want.more, "muted"]);
    assert.deepEqual(find(want.stuck), [want.stuck, "blocked"]);
    assert.ok(!drawn.some(([x]) => x.includes("fail.title")), "no heading mark");
    assert.ok(!drawn.some(([x]) => x.includes("not in the model")), "no mark at all");
    assert.ok(!drawn.some(([x]) => x.includes("and 1 more")), "no screen-made fold line");
  });

  test(`${lang}: with nothing folded, the recorded null words draw no fold line`, () => {
    const model = recorded(lang);
    const rows = [row(1, false)];
    model.failures.rows = rows;
    model.failures.shown = rows;
    const drawn = lines(model).map(([x]) => x);
    assert.ok(drawn.includes(want.heading));
    assert.ok(!drawn.some((x) => x === "null" || x.includes("more") || x.includes("not in the model")), drawn.join("\n"));
  });

  test(`${lang}: a null heading draws no heading`, () => {
    const model = withFolded(lang);
    model.failures.words.heading = null;
    const drawn = lines(model).map(([x]) => x);
    assert.ok(!drawn.includes(want.heading));
    assert.ok(!drawn.some((x) => x === "null" || x.includes("fail.title") || x.includes("not in the model")));
    assert.ok(drawn.includes(want.more) && drawn.includes(want.stuck));
  });

  test(`${lang}: an absent or unreadable word keeps a visible mark`, () => {
    const absent = withFolded(lang);
    delete absent.failures.words.heading;
    delete absent.failures.words.more;
    delete absent.failures.words.more_stuck;
    const a = lines(absent).map(([x]) => x);
    for (const name of ["heading", "more", "more_stuck"]) {
      assert.ok(a.includes(`not in the model: failures.words.${name}`), `${name} absent is marked`);
    }
    const bad = withFolded(lang);
    bad.failures.words.heading = 7;
    bad.failures.words.more = ["x"];
    bad.failures.words.more_stuck = {};
    const b = lines(bad).map(([x]) => x);
    for (const name of ["heading", "more", "more_stuck"]) {
      assert.ok(b.includes(`unreadable: failures.words.${name}`), `${name} unreadable is marked`);
    }
  });

  test(`${lang}: an older makiba with no failures.words keeps today's marks`, () => {
    const model = withFolded(lang);
    delete model.failures.words;
    const drawn = lines(model).map(([x]) => x);
    assert.ok(drawn.includes("not in the model: fail.title"));
    assert.ok(drawn.includes("and 1 more, 1 unattended"));
    assert.ok(!drawn.includes(want.more) && !drawn.includes(want.stuck));
  });
}
