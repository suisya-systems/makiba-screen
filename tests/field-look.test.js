// Issue #100, host check: herdr-app's Input draws no frame of its own, so the
// owner could not see that the note can be typed into. Each confirmation's
// field stands in a box whose border and ground differ from the card's, and
// whose border shows that it holds the keyboard.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fieldPaint, screenTheme } from "../makiba-screen/look.js";

// WCAG's contrast of two #rrggbb colours.
function contrast(a, b) {
  const lum = (hex) => {
    const [r, g, bl] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

for (const [look, t] of Object.entries({ light: { background: "#fafaf9", foreground: "#1c1917" }, dark: { background: "#1e2230", foreground: "#e5e7eb" } })) {
  test(`${look}: the empty field has a border one sees on the card, and its own ground; focused, a bolder border`, () => {
    const own = screenTheme(t);
    const idle = fieldPaint(own);
    const keys = fieldPaint(own, true);
    assert.ok(idle.border >= 1);
    assert.ok(contrast(idle.borderColor, own.background) >= 3, "the border on the card");
    assert.notEqual(idle.bg, own.background);
    assert.ok(keys.border > idle.border);
    assert.notEqual(keys.borderColor, idle.borderColor);
    assert.ok(contrast(own.foreground, idle.bg) >= 4.5, "what is typed reads on the field's ground");
    assert.deepEqual([keys.px + keys.border, keys.py + keys.border], [idle.px + idle.border, idle.py + idle.border], "the box keeps its size");
  });
}

test("main.js draws the three confirmations' fields through field()", () => {
  const src = readFileSync(new URL("../makiba-screen/main.js", import.meta.url), "utf8");
  for (const name of ["noteInput", "rangeInput", "mergeInput"]) assert.ok(!src.includes(`Input.new(this.${name})`), name);
  assert.ok(src.includes("fieldPaint("));
});
