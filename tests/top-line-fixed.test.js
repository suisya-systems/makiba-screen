// Issue #33: the header row and the top line stay in view while the body
// scrolls. main.js cannot be imported under node (herdr-app's modules), so
// its layout is read from its text: the root is no scroll container, the
// header and the top line are drawn before the one scrolling area, and the
// settings and the body are drawn inside it, in that order.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { BODY_SCROLL_INDEX } from "../makiba-screen/top.js";

const main = readFileSync(new URL("../makiba-screen/main.js", import.meta.url), "utf8");

// The text of render(), from its start to the end of the file's class.
function renderText() {
  const at = main.indexOf("  render(_cx) {");
  assert.ok(at >= 0, "main.js has render()");
  return main.slice(at);
}

test("the root itself does not scroll", () => {
  const render = renderText();
  const root = render.slice(render.indexOf('.id("root")'));
  // The root's own chain: up to its first child.
  const rootChain = root.slice(0, root.indexOf(".child("));
  assert.doesNotMatch(rootChain, /\.overflow_y_scroll/);
  assert.doesNotMatch(rootChain, /\.track_scroll\(/);
});

test("the header and the top line come before the scrolling area, settings and body inside it", () => {
  const render = renderText();
  const header = render.indexOf('"makiba screen"');
  const top = render.indexOf("this.renderTop(");
  const scroll = render.indexOf(".overflow_y_scrollbar()");
  const tracked = render.indexOf(".track_scroll(this.bodyScroll)");
  const settings = render.indexOf("this.renderSettings()");
  const body = render.indexOf("this.renderBody()");
  for (const [name, at] of Object.entries({ header, top, scroll, tracked, settings, body })) {
    assert.ok(at >= 0, `render() draws ${name}`);
  }
  assert.ok(header < scroll, "the header is drawn outside the scrolling area");
  assert.ok(top < scroll, "the top line is drawn outside the scrolling area");
  assert.ok(scroll < settings && tracked < settings, "the settings are inside the scrolling area");
  assert.ok(settings < body, "the body follows the settings inside the scrolling area");
  assert.equal((render.match(/\.overflow_y_scrollbar\(\)/g) || []).length, 1, "render() has one scrolling area");
});

test("an Ask to start press reveals the body inside the scrolling area", () => {
  const at = main.indexOf("  revealBody() {");
  assert.ok(at >= 0);
  const reveal = main.slice(at, main.indexOf("  }", at));
  assert.match(reveal, /this\.bodyScroll\.scroll_to_item\(BODY_SCROLL_INDEX\)/);
  // The scrolling area's children: the settings (0), then the body (1).
  assert.equal(BODY_SCROLL_INDEX, 1);
});
