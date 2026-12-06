// Issue #136: while the merge confirmation's field holds exactly the entry's
// id, the line the approval runs (`makiba merge approve <id> --yes`) is drawn
// in monospace right under the field, word by word in a row with a gap, so
// that the space between two words is layout (as one string, herdr-app drew
// "512--yes"); any other text draws none, and typing runs nothing. The model is the hand-built merges
// (tests/fixtures/model-merges-c51dc2f-en.json) in the rows fixture of
// interface 2, at one column and at 1440 px.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

register("./merge-line-stand-in/loader.mjs", import.meta.url);
const host = await import("./merge-line-stand-in/host.mjs");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");

const read = (name) => JSON.parse(readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8"));
const THEME = { foreground: "#000", muted: "#666", blocked: "#a00", border: "#ccc", background: "#fff", hover: "#eee" };
const WORDS = ["makiba", "merge", "approve", "512", "--yes"];

const flush = async () => {
  for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r));
};

async function open(width) {
  const d = read("model-interface-2-rows-en.json");
  d.model.merges = read("model-merges-c51dc2f-en.json").model.merges;
  host.setModels(JSON.stringify(d));
  host.setTheme(THEME);
  host.calls.length = 0;
  host.inputs.length = 0;
  host.keyboard.holder = null;
  globalThis.localStorage = { getItem: () => JSON.stringify({ program: "/abs/stand-in-makiba", prefixText: "" }), setItem() {} };
  const seen = { redraws: 0 };
  const cx = {
    notify() {
      seen.redraws += 1;
    },
    focus_handle: () => host.focusHandle(),
    timer: { every() {} },
    bind_keys() {},
    stop_propagation() {},
    spawn(f) {
      f(cx);
    },
  };
  host.setCx(cx);
  const screen = new MakibaScreen();
  screen.init({}, cx);
  await flush();
  screen.screenWidth = width;
  const render = () => {
    host.drawn.byId.clear();
    return host.placed(screen.render(cx));
  };
  const click = (id) => {
    const f = host.drawn.byId.get(`control-${id}`);
    assert.equal(typeof f, "function", `${id} is drawn with a click handler`);
    f({}, cx);
  };
  // The fields: the program, the prefix, the range's id, then the merge's.
  return { render, click, seen, field: host.inputs[3] };
}

// Where the line is drawn: the place of its last word, and of any text that
// holds the line's start or "--yes" some other way.
const runLines = (drawn) => drawn.flatMap((x, i) => (x.text.includes("--yes") || /makiba\s+merge/.test(x.text) ? [i] : []));

// The line at the one place runLines found: the five words in order, each
// alone in its own Geist Mono element, all in one row of just them, with a gap.
function lineStart(drawn, why) {
  const found = runLines(drawn);
  assert.equal(found.length, 1, `one line ${why}`);
  const at = found[0] - (WORDS.length - 1);
  const words = drawn.slice(Math.max(at, 0), found[0] + 1);
  assert.deepEqual(words.map((x) => x.text), WORDS, `the five words in order ${why}`);
  for (const x of words) {
    assert.equal(x.font, "Geist Mono", `${x.text} is in monospace ${why}`);
    assert.ok(x.alone, `${x.text} has an element of its own ${why}`);
    assert.ok(x.row !== null && x.row === words[0].row, `${x.text} is in the line's row ${why}`);
  }
  assert.equal(words[0].row.count, WORDS.length, `the row holds only the words ${why}`);
  assert.ok(words[0].row.gap > 0, `the row has a gap ${why}`);
  return at;
}

for (const width of [null, 1440]) {
  test(`width ${width}: the line is drawn only while the field holds exactly the entry's id, and typing runs nothing`, async () => {
    const { render, click, seen, field } = await open(width);
    assert.deepEqual(runLines(render()), [], "none before the press");
    click("merge-approve:512");
    let drawn = render();
    assert.equal(drawn.filter((x) => x.text === "<field>").length > 0, true, "the field is drawn");
    assert.deepEqual(runLines(drawn), [], 'none for ""');
    const ran = host.calls.length;
    for (const text of ["5", "51", "512", "5120", " 512", "512 ", "0512", "513", "512"]) {
      const redraws = seen.redraws;
      field.edit(text);
      assert.ok(seen.redraws > redraws, `typing ${JSON.stringify(text)} redraws the screen`);
      drawn = render();
      const why = `for ${JSON.stringify(text)}`;
      if (text === "512") lineStart(drawn, why);
      else assert.deepEqual(runLines(drawn), [], why);
    }
    // Right under the field of the confirmation, before its buttons.
    const at = lineStart(drawn, "under the field");
    assert.equal(drawn[at - 1].text, "<field>");
    assert.ok(drawn.findIndex((x) => x.text === "Cancel") > at, "above Cancel");
    click("merge-cancel");
    assert.deepEqual(runLines(render()), [], "gone after Cancel");
    click("merge-approve:512");
    assert.deepEqual(runLines(render()), [], "none when the confirmation opens again");
    field.edit("512");
    click("merge-approve:513");
    assert.deepEqual(runLines(render()), [], "none in another entry's confirmation");
    field.edit("512");
    assert.deepEqual(runLines(render()), [], "nor there for 512's id");
    await flush();
    assert.equal(host.calls.length, ran, "nothing ran");
  });
}
