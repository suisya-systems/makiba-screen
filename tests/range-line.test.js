// Issue #140: while a proposed range's confirmation holds exactly the range's
// id, the line the approval runs (`makiba range approve <id> --read <r>
// --mode <m> --yes`) is drawn in monospace right under the field; any other
// text draws none, and typing runs nothing. Read as a person reads it, as in
// tests/merge-line.test.js, whose stand-in this uses as it is. The model is
// the recorded proposed range 118 and a second one made from it, 119, with a
// read and a mode of its own; at one column and at 1440 px.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

register("./merge-line-stand-in/loader.mjs", import.meta.url);
const host = await import("./merge-line-stand-in/host.mjs");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");

const read = (name) => JSON.parse(readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8"));
const THEME = { foreground: "#000", muted: "#666", blocked: "#a00", border: "#ccc", background: "#fff", hover: "#eee" };
const LINES = {
  118: "makiba range approve 118 --read 100629 --mode acceptance --yes",
  119: "makiba range approve 119 --read 100700 --mode human --yes",
};

const flush = async () => {
  for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r));
};

async function open(width) {
  const d = read("model-range-approve-eaa95bb-en.json");
  const other = structuredClone(d.model.ranges.find((g) => g.id === 118));
  other.id = 119;
  Object.assign(other.approve.confirm, { id: "119", read_id: 100700, mode: "human", type_words: "Type 119 to show its line." });
  Object.assign(other.proposal, { read_id: 100700, approves_under: "human", replaces: null });
  d.model.ranges.push(other);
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
    return host.readLines(screen.render(cx));
  };
  const click = (id) => {
    const f = host.drawn.byId.get(`control-${id}`);
    assert.equal(typeof f, "function", `${id} is drawn with a click handler`);
    f({}, cx);
  };
  // The fields: the program, the prefix, then the range's id.
  return { render, click, seen, field: host.inputs[2] };
}

// Where a line a person would read as the one the approval runs, or as a
// piece of it, is drawn.
const runLines = (lines) => lines.flatMap((x, i) => (/makiba ?range ?approve|--\s*(read|mode|yes)/.test(x.text) ? [i] : []));

// Where the one such line is: the whole of it, its words apart, in monospace.
function lineAt(lines, id, why) {
  const found = runLines(lines);
  assert.deepEqual(found.map((i) => lines[i].text), [LINES[id]], `the line ${why}`);
  const { fonts } = lines[found[0]];
  assert.ok(fonts.length > 0 && fonts.every((f) => /\bmono\b/i.test(String(f))), `it is in monospace ${why}: ${fonts}`);
  return found[0];
}

for (const width of [null, 1440]) {
  test(`width ${width}: the line is drawn only while the field holds exactly the range's id, and typing runs nothing`, async () => {
    const { render, click, seen, field } = await open(width);
    assert.deepEqual(runLines(render()), [], "none before the press");
    click("range-approve:118");
    let drawn = render();
    assert.equal(drawn.some((x) => x.text === "<field>"), true, "the field is drawn");
    assert.deepEqual(runLines(drawn), [], 'none for ""');
    const ran = host.calls.length;
    for (const text of ["1", "11", "118", "1180", " 118", "118 ", "0118", "119", "118"]) {
      const redraws = seen.redraws;
      field.edit(text);
      assert.ok(seen.redraws > redraws, `typing ${JSON.stringify(text)} redraws the screen`);
      drawn = render();
      const why = `for ${JSON.stringify(text)}`;
      if (text === "118") lineAt(drawn, 118, why);
      else assert.deepEqual(runLines(drawn), [], why);
    }
    // Right under the field of the confirmation, before its buttons.
    const at = lineAt(drawn, 118, "under the field");
    assert.equal(drawn[at - 1].text, "<field>");
    assert.ok(drawn.findIndex((x) => x.text.includes("Cancel")) > at, "above Cancel");
    click("range-cancel");
    assert.deepEqual(runLines(render()), [], "gone after Cancel");
    click("range-approve:118");
    assert.deepEqual(runLines(render()), [], "none when the confirmation opens again");
    field.edit("118");
    click("range-approve:119");
    assert.deepEqual(runLines(render()), [], "none when another range's confirmation opens");
    field.edit("118");
    assert.deepEqual(runLines(render()), [], "nor there for 118's id");
    field.edit("119");
    lineAt(render(), 119, "of the other range, with its own read and mode");
    click("range-cancel");
    assert.deepEqual(runLines(render()), [], "gone after Cancel there too");
    await flush();
    assert.equal(host.calls.length, ran, "nothing ran");
  });
}
