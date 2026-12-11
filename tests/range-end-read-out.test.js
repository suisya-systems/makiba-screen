// Issue #213: a turn-down that finishes while the screen's own re-read is out
// still reads the model once more when that re-read ends, so the ended range's
// card goes. The re-read is one that was already out when the card was
// pressed. Drawn by main.js through tests/range-end-stand-in/.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

register("./range-end-stand-in/loader.mjs", import.meta.url);
const host = await import("./range-end-stand-in/host.mjs");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");

const recorded = JSON.parse(readFileSync(new URL("./fixtures/model-range-approve-eaa95bb-en.json", import.meta.url), "utf8"));
const ID = 118;
const flush = () => new Promise((r) => setImmediate(r));

test("the read owed by a turn-down runs after a re-read that was out, and the card goes", async () => {
  const before = JSON.stringify(recorded);
  const after = structuredClone(recorded);
  Object.assign(after.model.ranges.find((g) => g.id === ID), { status: "ended", approve: null, proposal: null });
  host.setMakiba({ model: before, after: JSON.stringify(after) });
  host.setTheme({ foreground: "#000000", muted: "#666666", blocked: "#aa0000", border: "#cccccc", background: "#ffffff", hover: "#eeeeee" });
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
  const render = () => {
    host.drawn.byId.clear();
    host.drawn.keyDown.length = 0;
    host.drawn.actions.clear();
    return screen.render(cx);
  };
  const click = (id) => host.drawn.byId.get(`control-${id}`)({}, cx);
  render();

  // A re-read goes out and does not come back yet; it holds the old model.
  let release;
  const held = new Promise((r) => (release = r));
  host.setMakiba({ model: before, after: JSON.stringify(after), read: () => held });
  screen.readInPlace(cx);
  // The turn-down's own check and every later read answer at once.
  host.setMakiba({ model: before, after: JSON.stringify(after) });
  click(`range-end:${ID}`);
  render();
  click("range-end-send");
  await flush();
  host.calls.length = 0;

  release({ code: 0, stdout: before, stderr: "" });
  await flush();
  const root = render();
  assert.deepEqual(host.calls.map((c) => c.args), [["screen", "model"]], "the owed read runs, once");
  assert.ok(!host.drawn.byId.has(`control-range-end:${ID}`), "the card is gone");
  assert.equal(host.placedTexts(root).filter((x) => x === `Turned down range ${ID}.`).length, 2);
});
