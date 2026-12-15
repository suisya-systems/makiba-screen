// Issue #207: a history opened under a row in one column is not shown again
// as current after a Refresh that did not read it: widen to columns, Refresh,
// narrow again. main.js's render() runs under node through the stand-in of
// herdr-app (tests/render-stand-in/).
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

register("./render-stand-in/loader.mjs", import.meta.url);
const host = await import("./render-stand-in/host.mjs");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");

const fixture = (name) => readFileSync(new URL(`./fixtures/${name}.json`, import.meta.url), "utf8");

test("one column, widen, Refresh, narrow: the old history is gone, not shown unread", async () => {
  const model = fixture("model-interface-2-rows-en");
  const history = JSON.parse(fixture("history-en"));
  const task = JSON.parse(model).model.one_off[0].task_id;
  host.setAnswer(model);
  host.setTheme({ background: "#fafaf9", foreground: "#1c1917", border: "#e7e5e4", muted: "#78716c" });
  globalThis.localStorage = { getItem: () => JSON.stringify({ program: "/abs/makiba", prefixText: "" }), setItem() {} };
  const spawned = [];
  const cx = {
    notify() {},
    focus_handle: () => ({ is_focused: () => false, focus() {} }),
    timer: { every() {} },
    bind_keys() {},
    spawn(f) {
      spawned.push(f(cx));
    },
  };
  const screen = new MakibaScreen();
  screen.init({}, cx);
  await Promise.all(spawned.slice(1));
  const draw = (width) => {
    screen.screenWidth = width;
    host.counts.texts.length = 0;
    screen.render(cx);
    return host.counts.texts.filter((x) => x === history.history[0].words).length;
  };

  draw(null);
  host.setAnswer(JSON.stringify({ ...history, task }));
  const before = spawned.length;
  screen.pressControl(`history:one:${task}`, cx);
  await Promise.all(spawned.slice(before));
  assert.ok(draw(null) > 0, "the history stands under the row");

  draw(1440);
  host.setAnswer(model);
  const again = spawned.length;
  screen.refresh(cx);
  await Promise.all(spawned.slice(again));
  assert.equal(screen.state.phase, "ok", screen.state.message);
  draw(1440);
  assert.equal(draw(null), 0);
});
