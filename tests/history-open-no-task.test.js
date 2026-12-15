// Issue #207: a one-off row that names no task has its history words as text
// only: no control, so no history of some other task (such as one spelled
// "null") is read. main.js's render() runs under node through the stand-in of
// herdr-app (tests/render-stand-in/).
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

register("./render-stand-in/loader.mjs", import.meta.url);
const host = await import("./render-stand-in/host.mjs");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");

const FIXTURE = readFileSync(new URL("./fixtures/model-interface-2-rows-en.json", import.meta.url), "utf8");

for (const rows of [true, false]) {
  for (const [name, change] of [
    ["no task_id", (r) => delete r.task_id],
    ["a null task_id", (r) => (r.task_id = null)],
    ["a number for task_id", (r) => (r.task_id = 7)],
    ["a task_id that is no id", (r) => (r.task_id = "not a task id")],
  ]) {
    test(`${rows ? "rows" : "no rows"}, ${name}: the history words are drawn and are no control`, async () => {
      const d = JSON.parse(FIXTURE);
      d.model.one_off.forEach((r) => {
        change(r);
        if (!rows) delete r.row;
      });
      host.setAnswer(JSON.stringify(d));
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
      screen.screenWidth = null;
      host.counts.texts.length = 0;
      screen.render(cx);
      assert.ok(host.counts.texts.includes("Show its history"));
      assert.deepEqual(screen.lineControls.filter((c) => c.id.startsWith("history:one:")), []);
    });
  }
}
