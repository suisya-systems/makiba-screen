// Issue #97 (slice A): the pending merges of `makiba screen model`
// (model.merges, makiba#1414 at c51dc2f) read into cards (merges.js), kept
// to the filtered project (project-filter.js), and drawn by main.js after
// the answer cards in one column and in columns. Drawing runs nothing: the
// model's "Approve exactly this" is the one control a card adds, on a card
// that offers the approval (Issue #103, tests/merge-approve-click.test.js
// for what its press does).
// The fixture is built by hand from the producer's row (no recording with
// merges exists yet), placeholders only; it is spliced into the rows
// fixture of interface 2. render() runs under node through the stand-in
// (tests/merges-stand-in/), which keeps each element's children and handlers.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

register("./merges-stand-in/loader.mjs", import.meta.url);
const host = await import("./merges-stand-in/host.mjs");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");
const { readMerges } = await import("../makiba-screen/merges.js");
const { filterModel, shownParts } = await import("../makiba-screen/project-filter.js");
const { scrub } = await import("../reference/makiba/scrub.js");

const read = (name) => JSON.parse(readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8"));
const MERGES = read("model-merges-c51dc2f-en.json").model.merges;
const THEME = { foreground: "#000", muted: "#666", blocked: "#a00", border: "#ccc", background: "#fff", hover: "#eee" };

// The rows fixture with the merges list (or without any).
function doc(merges = MERGES) {
  // null: the model of an older makiba, with no merges.
  const d = read("model-interface-2-rows-en.json");
  if (merges !== null) d.model.merges = structuredClone(merges);
  return d;
}

test("readMerges: each entry a card in the model's order, every field or its mark", () => {
  const got = readMerges({ merges: MERGES });
  assert.equal(got.ok, true);
  assert.deepEqual(got.cards.map((c) => c.id), [512, 513, 514, 515]);
  const [a, b, c, d] = got.cards;
  // 512: a row whose title is the pull request: the line keeps the method only.
  assert.equal(a.row.title, "example-org/loom-3#1217");
  assert.equal(a.ref, "example-org/loom-3#1217");
  assert.equal(a.line, "squash");
  assert.equal(a.reason, "Gate: Text 21");
  assert.deepEqual(a.warnings, ["Text 22", "Text 23"]);
  assert.equal(a.approve, "Approve exactly this");
  assert.deepEqual(a.marks, []);
  assert.equal(a.project, "loom-3");
  // 513: no warning.
  assert.equal(b.line, "merge");
  assert.deepEqual(b.warnings, []);
  assert.equal(b.approve, "Approve exactly this");
  assert.deepEqual(b.marks, []);
  // 514: no row: the pull request heads the card and the line says both;
  // an approve control of another key is a mark and no label.
  assert.equal(c.row, null);
  assert.equal(c.heading, "example-org/loom-3#1220");
  assert.equal(c.line, "example-org/loom-3#1220 · rebase");
  assert.equal(c.reason, null);
  assert.equal(c.approve, null);
  assert.deepEqual(c.marks, ["not readable: merges[2].approve"]);
  // 515: nothing dropped: each unreadable or missing field is a mark.
  assert.equal(d.row, null);
  assert.equal(d.rowMark, "not readable: merges[3].row.title");
  assert.equal(d.heading, "#515");
  assert.equal(d.line, null);
  assert.equal(d.reason, "Gate: Text 26");
  assert.deepEqual(d.warnings, ["Text 27"]);
  assert.deepEqual(d.marks, ["not readable: merges[3].pr", "not readable: merges[3].warnings[1]", "not in the model: merges[3].approve"]);
});

test("readMerges: no merges from an older makiba draws nothing; a list that is not one is a mark", () => {
  assert.deepEqual(readMerges({}), { ok: true, cards: [] });
  assert.deepEqual(readMerges({ merges: [] }), { ok: true, cards: [] });
  assert.deepEqual(readMerges({ merges: {} }), { ok: false, error: "not readable: merges" });
  const odd = readMerges({ merges: ["x"] });
  assert.deepEqual(odd.cards[0].marks, ["not readable: merges[0]"]);
});

test("the project filter keeps the project's merges and those naming no project", () => {
  const m = doc().model;
  assert.deepEqual(filterModel(m, "loom-3").model.merges.map((e) => e.id), [512, 514, 515]);
  assert.deepEqual(filterModel(m, "loom-2").model.merges.map((e) => e.id), [513, 515]);
  assert.deepEqual(shownParts(m, { slug: "loom-3" }).merges.cards.map((c) => c.id), [512, 514, 515]);
  assert.deepEqual(shownParts(m, { slug: null }).merges.cards.map((c) => c.id), [512, 513, 514, 515]);
});

async function readScreen(answer) {
  host.setModel(JSON.stringify(answer));
  host.setTheme(THEME);
  host.calls.length = 0;
  globalThis.localStorage = { getItem: () => JSON.stringify({ program: "/abs/makiba", prefixText: "" }), setItem() {} };
  const spawned = [];
  const cx = {
    notify() {},
    focus_handle: () => ({ is_focused: () => false, focus() {} }),
    timer: { every() {} },
    bind_keys() {},
    stop_propagation() {},
    spawn(f) {
      spawned.push(f(cx));
    },
  };
  const screen = new MakibaScreen();
  screen.init({}, cx);
  await Promise.all(spawned.slice(1));
  const render = () => {
    host.drawn.byId.clear();
    host.drawn.keyDown.length = 0;
    return host.placedTexts(screen.render(cx));
  };
  return { screen, render };
}

const MERGE_TEXTS = ["example-org/loom-3#1217", "squash", "Gate: Text 21", "Text 22", "Text 23", "Approve exactly this", "example-org/loom-3#1220 · rebase", "not readable: merges[2].approve", "#515", "not readable: merges[3].pr"];

for (const width of [null, 1440]) {
  test(`width ${width}: the merge cards are drawn after the answer cards and run nothing; the offering cards add their Approve control`, async () => {
    const { screen, render } = await readScreen(doc());
    screen.screenWidth = width;
    const texts = render();
    for (const t of MERGE_TEXTS) assert.ok(texts.includes(t), `${t} is drawn`);
    assert.equal(texts.filter((t) => t === "Approve exactly this").length, 2, "one label on each card that offers it");
    // After the answer card (its question), before the ranges' heading.
    const question = texts.indexOf("Text 7");
    assert.ok(question >= 0 && question < texts.indexOf("example-org/loom-3#1217"), "after the answer card");
    assert.ok(texts.indexOf("#515") < texts.lastIndexOf("Ranges") || !texts.includes("Ranges"), "before the ranges");
    // Nothing run but the read; the controls of no merges, plus the Approve
    // control of each card that offers it (512 and 513, Issue #103).
    const ids = [...host.drawn.byId.keys()].sort();
    assert.ok(host.calls.length > 0 && host.calls.every((c) => c.args[0] === "screen" && c.args[1] === "model"), "no verb but the read");
    const without = await readScreen(doc(null));
    without.screen.screenWidth = width;
    const plain = without.render();
    assert.deepEqual([...[...host.drawn.byId.keys()], "control-merge-approve:512", "control-merge-approve:513"].sort(), ids, "the merge cards add only their Approve controls");
    for (const t of ["Gate: Text 21", "Approve exactly this", "#515"]) assert.ok(!plain.includes(t), `${t} is not drawn without merges`);
  });
}

test("in columns under the project filter, only the project's merges (and those naming none) are drawn", async () => {
  const { screen, render } = await readScreen(doc());
  screen.screenWidth = 1440;
  screen.filter = { slug: "loom-3" };
  screen.derive();
  const texts = render();
  for (const t of ["example-org/loom-3#1217", "example-org/loom-3#1220 · rebase", "#515"]) assert.ok(texts.includes(t), t);
  for (const t of ["example-org/loom-2#1219", "Gate: Text 24"]) assert.ok(!texts.includes(t), `${t} is filtered out`);
});

test("scrub decides every key of a merge entry: head a placeholder, text replaced, words and enums kept", () => {
  const raw = {
    interface: 2,
    model: {
      merges: [
        {
          ...structuredClone(MERGES[0]),
          repo: "acme/harbor",
          head: "abcdef0123456789abcdef0123456789abcdef01",
          reason: "Gate: harbor secret",
          warnings: ["harbor warning"],
          approval: "Approval to sign: harbor text",
        },
      ],
    },
  };
  const out = scrub(raw).model.merges[0];
  assert.equal(out.head, "0000000000000000000000000000000000000000");
  assert.match(out.repo, /^example-org\/loom(-[0-9]+)?$/);
  assert.equal(out.method, "squash");
  assert.equal(out.verdict, "warn");
  assert.equal(out.approve.words, "Approve exactly this");
  assert.equal(out.approve.confirm.act, "merge_approve");
  assert.equal(out.approve.confirm.id, "512");
  assert.ok(!JSON.stringify(out).includes("harbor") && !JSON.stringify(out).includes("acme"));
  const bad = structuredClone(raw);
  bad.model.merges[0].approve.confirm.id = "x512";
  assert.throws(() => scrub(bad), /merges\.approve\.confirm\.id/);
  const fixture = read("model-merges-c51dc2f-en.json");
  assert.deepEqual(scrub(scrub(fixture)), scrub(fixture), "scrub is idempotent on the fixture");
});
