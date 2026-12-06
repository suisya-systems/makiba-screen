// Issue #103, diff review round 1: the keyboard stops of the merge cards
// stand where the cards are drawn, after the answer card's controls and
// before the ranges', at one column and at 1440 px (each control is a stop
// in the order it is built: main.js control()). The model is the recorded
// range approval's with the hand-built merges and the answer entry 307; the
// stand-in is tests/merge-approve-click-stand-in/, used as it is.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

register("./merge-approve-click-stand-in/loader.mjs", import.meta.url);
const host = await import("./merge-approve-click-stand-in/host.mjs");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");

const read = (name) => JSON.parse(readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8"));
const THEME = { foreground: "#000", muted: "#666", blocked: "#a00", border: "#ccc", background: "#fff", hover: "#eee" };

function model() {
  const d = read("model-range-approve-eaa95bb-en.json");
  d.model.merges = read("model-merges-c51dc2f-en.json").model.merges;
  d.model.answers.entries = read("model-interface-2-answers-ranges.json").model.answers.entries;
  return d;
}

const flush = async () => {
  for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r));
};

for (const width of [null, 1440]) {
  test(`width ${width}: the merge cards' stops come after the answer card's and before the ranges', each once`, async () => {
    host.setModels(JSON.stringify(model()));
    host.setTheme(THEME);
    host.calls.length = 0;
    host.inputs.length = 0;
    globalThis.localStorage = { getItem: () => JSON.stringify({ program: "/abs/stand-in-makiba", prefixText: "" }), setItem() {} };
    const cx = {
      notify() {},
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
    screen.render(cx);
    const ids = screen.lineControls.map((c) => c.id);
    const at = (id) => {
      assert.equal(ids.filter((x) => x === id).length, 1, `${id} is one stop`);
      return ids.indexOf(id);
    };
    assert.ok(at("answer-no:307") < at("merge-approve:512"), "after the answer card's controls");
    assert.ok(at("merge-approve:512") < at("merge-approve:513"), "in the cards' order");
    assert.ok(at("merge-approve:513") < at("range-approve:118"), "before the ranges' controls");
  });
}
