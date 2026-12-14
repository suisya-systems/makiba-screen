// Issue #217: the screen's own tab keeps a name of the screen, so herdr-app
// does not call it after the focused terminal once the secretary's terminal
// is shown in it. The palette's entry opens the tab named (tab.new's name);
// a tab of the screen's own that nobody named is named by tab.rename. A tab
// someone named, or one that holds anything but the screen, is left alone.
// The real main.js runs under tests/tab-name-stand-in/. Runs under
// `node --test` with no herdr-app.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

register("./tab-name-stand-in/loader.mjs", import.meta.url);
const host = await import("./tab-name-stand-in/host.mjs");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");

const NAME = "makiba screen";
const AT = "makiba/t1";
const SCREEN = { pane: "p1", tab: "tab1", mod: "makiba-screen", terminal: null };
const SHELL = { pane: "p2", tab: "tab1", terminal: "t5" };
const unnamed = { id: "tab1", name: "1", named: false };
const spacesOf = (...tabs) => [{ id: "s1", tabs }];
const renamed = (ran) => ran.filter((c) => c.name === "tab.rename").map((c) => c.args);
const boom = () => {
  throw new Error("refused");
};

async function openScreen({ panes, tabs = spacesOf(unnamed), refuse = [] }) {
  host.setModel(readFileSync(new URL("./fixtures/model-range-approve-eaa95bb-en.json", import.meta.url), "utf8"));
  host.setTheme({ foreground: "#000", muted: "#666", blocked: "#a00", border: "#ccc", background: "#fff", hover: "#eee" });
  const ran = [];
  Object.assign(host.layout, {
    terminals: () => [{ name: "secretary", address: AT }],
    panes: () => panes,
    run: (name, args) => {
      ran.push({ name, args });
      if (refuse.includes(name)) boom();
      return null;
    },
  });
  host.model.spaces = () => tabs;
  globalThis.localStorage = { getItem: () => JSON.stringify({ program: "/abs/makiba", prefixText: "" }), setItem() {} };
  const spawned = [];
  const cx = {
    notify() {},
    focus_handle: () => ({ is_focused: () => false, focus() {} }),
    timer: { every() {} },
    bind_keys() {},
    stop_propagation() {},
    spawn: (f) => spawned.push(f(cx)),
  };
  const screen = new MakibaScreen();
  screen.init({}, cx);
  let done = 1; // The first spawn is the command loop, which never ends.
  const settle = async () => {
    while (done < spawned.length) await spawned[done++];
  };
  await settle();
  assert.equal(screen.state.phase, "ok", screen.state.message);
  screen.screenHeight = 600;
  return {
    ran,
    async pressOpen() {
      host.drawn.byId.clear();
      screen.render(cx);
      host.drawn.byId.get("control-open")({}, cx);
      await settle();
    },
  };
}

test("the palette opens the screen's tab under the screen's name", () => {
  const mod = JSON.parse(readFileSync(new URL("../makiba-screen/mod.json", import.meta.url), "utf8"));
  const entries = mod.palette.filter((e) => e.command === "tab.new" && e.args.mod === "makiba-screen");
  assert.ok(entries.length >= 1);
  for (const e of entries) assert.equal(e.args.name, NAME);
});

test("on open, a tab nobody named that holds only the screen is named", async () => {
  const s = await openScreen({ panes: [SCREEN] });
  assert.deepEqual(renamed(s.ran), [{ id: "tab1", name: NAME }]);
});

test("a tab someone named keeps its name", async () => {
  const s = await openScreen({ panes: [SCREEN], tabs: spacesOf({ id: "tab1", name: "mine", named: true }) });
  await s.pressOpen();
  assert.deepEqual(renamed(s.ran), []);
});

test("a tab that holds more than the screen, or no screen, is left alone", async () => {
  const other = { pane: "p3", tab: "tab2", terminal: "t6" };
  const s = await openScreen({
    panes: [SCREEN, SHELL, other],
    tabs: spacesOf(unnamed, { id: "tab2", name: "2", named: false }),
  });
  await s.pressOpen();
  assert.deepEqual(renamed(s.ran), []);
});

test("the tab is named before the secretary's terminal is kept in it", async () => {
  // herdr-app's panes may not list the screen yet when it starts.
  const panes = [];
  const s = await openScreen({ panes });
  assert.deepEqual(renamed(s.ran), []);
  panes.push(SCREEN);
  await s.pressOpen();
  assert.deepEqual(renamed(s.ran), [{ id: "tab1", name: NAME }]);
  const names = s.ran.map((c) => c.name);
  assert.ok(names.includes("terminal.keep"), names.join());
  assert.ok(names.indexOf("tab.rename") < names.indexOf("terminal.keep"), names.join());
});

test("a refused rename does not stop the conversation opening", async () => {
  const s = await openScreen({ panes: [SCREEN], refuse: ["tab.rename"] });
  await s.pressOpen();
  assert.ok(s.ran.some((c) => c.name === "terminal.keep"));
});
