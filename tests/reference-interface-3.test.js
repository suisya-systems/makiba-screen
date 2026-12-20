// Issue #176: the recordings in reference/makiba/ are at interface 3 of
// `makiba screen model` (blocked_by on the rows of ready.not_ready[] and
// ready.held[]), and scrub.js knows the keys such a recording carries. Runs
// under `node --test` with no herdr-app.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { scrub } from "../reference/makiba/scrub.js";

const read = (f) => JSON.parse(readFileSync(new URL(`../reference/makiba/${f}`, import.meta.url), "utf8"));

for (const lang of ["en", "ja"]) {
  test(`model-${lang}.json is at interface 3 and holds blocked_by as a list, an empty list and null`, () => {
    const doc = read(`model-${lang}.json`);
    assert.equal(doc.interface, 3);
    assert.equal(read("manifest.json").interface, 3);
    const rows = [...doc.model.ready.not_ready, ...doc.model.ready.held];
    assert.ok(rows.every((r) => Object.hasOwn(r, "blocked_by")), "every row carries blocked_by");
    assert.ok(rows.some((r) => Array.isArray(r.blocked_by) && r.blocked_by.length > 0), "a list");
    assert.ok(rows.some((r) => Array.isArray(r.blocked_by) && r.blocked_by.length === 0), "an empty list");
    assert.ok(rows.some((r) => r.blocked_by === null), "null");
    const one = rows.find((r) => Array.isArray(r.blocked_by) && r.blocked_by.length > 0).blocked_by[0];
    assert.deepEqual(Object.keys(one).sort(), ["alone", "issue", "open", "repo"]);
  });
}

test("a short title is not searched for inside the model's own words; a word equal to a title is replaced whole", () => {
  const out = scrub({
    model: {
      answers: { entries: [{ title: "Ask" }], explain_words: { asked: "You Ask: {text}" } },
      projects: [{ range_words: "Ask" }],
    },
  });
  assert.equal(out.model.answers.explain_words.asked, "You Ask: {text}");
  assert.equal(out.model.projects[0].range_words, "Title 1");
});

test("scrub knows the keys of the interface 3 recordings and replaces their free text", () => {
  const out = scrub({
    interface: 3,
    model: {
      answers: { entries: [{ lines: { explain: "makiba answer 7 explain", yes: "a", no: "b" } }] },
      ranges: {
        report: {
          at: "2026-12-01T10:00:00Z",
          language: "en",
          trigger: "ended",
          landed: [{ text: "secret landed" }],
          unlanded: [{ text: "secret unlanded" }],
        },
      },
      ready: { needs_person: { what: "secret need", words: "secret need, in words" } },
      settings: {
        groups: [
          {
            main: [{ kind: "choice", name: "Language", does: "Sets it.", confirm: { act: "setting", key: "language", project: null }, value: "ja", value_words: "Japanese", choices: [{ value: "en", words: "English" }] }],
            rest: [{ kind: "path", name: "Program", does: "Names it.", confirm: { act: "setting", key: "program", project: null }, value: "/some/where/prog", value_words: "/some/where/prog" }],
          },
        ],
      },
    },
  });
  const m = out.model;
  assert.match(m.answers.entries[0].lines.explain, /^Text \d+$/);
  assert.equal(m.ranges.report.at, "2026-01-01T00:00:00.000Z");
  assert.equal(m.ranges.report.language, "en");
  assert.equal(m.ranges.report.trigger, "ended");
  assert.match(m.ranges.report.landed[0].text, /^Text \d+$/);
  assert.match(m.ranges.report.unlanded[0].text, /^Text \d+$/);
  assert.match(m.ready.needs_person.what, /^Text \d+$/);
  assert.match(m.ready.needs_person.words, /^Text \d+$/);
  const [main, rest] = [m.settings.groups[0].main[0], m.settings.groups[0].rest[0]];
  assert.equal(main.name, "Language");
  assert.equal(main.value, "ja");
  assert.equal(main.value_words, "Japanese");
  assert.equal(main.confirm.act, "setting");
  assert.match(rest.value, /^Text \d+$/);
  assert.match(rest.value_words, /^Text \d+$/);
  assert.equal(JSON.stringify(out).includes("/some/where"), false);
});
