// Issue #62: the screen opens wide enough for its three columns. The
// command palette's entry opens the screen in a tab of its own (herdr-app's
// tab.new with the mod), never as a split beside the focused pane, and
// mod.json docks no copy of its own (place "none"), so no fixed panel on the
// right takes width from the tab.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const mod = JSON.parse(readFileSync(new URL("../makiba-screen/mod.json", import.meta.url), "utf8"));
const entries = (Array.isArray(mod.palette) ? mod.palette : []).filter(
  (e) => e && typeof e === "object" && e.args && e.args.mod === "makiba-screen",
);

test("the palette opens the screen in a tab of its own", () => {
  assert.ok(entries.length >= 1, "a palette entry opens makiba-screen");
  for (const e of entries) assert.equal(e.command, "tab.new");
});

test("no palette entry opens the screen as a split", () => {
  assert.equal(entries.filter((e) => e.command === "pane.split").length, 0);
});

test("mod.json docks no copy of the screen", () => {
  assert.equal(mod.place, "none");
});
