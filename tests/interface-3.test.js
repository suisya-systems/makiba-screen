// Issue #261: the frame accepts interface 2 and interface 3 of `makiba screen
// model` and refuses any other number. A model of interface 3 carries
// `blocked_by` on the rows of ready.not_ready[], ready.unranked[] and
// ready.held[] (null when the scan did not read them); the screen draws the
// ready part the same as at interface 2. Runs under `node --test` with no
// herdr-app.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

import { readAnswer, ACCEPTED_INTERFACES } from "../makiba-screen/answer.js";

register("./render-stand-in/loader.mjs", import.meta.url);
const host = await import("./render-stand-in/host.mjs");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");

const FIXTURE = readFileSync(new URL("./fixtures/model-interface-2-rows-en.json", import.meta.url), "utf8");
const THEME = { background: "#fafaf9", foreground: "#1c1917", border: "#e7e5e4", muted: "#78716c" };
const WIDTHS = [null, 900, 1100, 1440];

// The same model as interface 3: the number raised, blocked_by on the three lists.
function interface3() {
  const doc = JSON.parse(FIXTURE);
  doc.interface = 3;
  const ready = doc.model.ready;
  for (const list of [ready.not_ready, ready.unranked, ready.held]) {
    list.forEach((row, i) => {
      row.blocked_by = i % 2 === 0 ? null : [{ repo: "example-org/loom", issue: 7, open: true, alone: false }];
    });
  }
  return doc;
}

const ran = (doc) => ({ code: 0, stdout: JSON.stringify(doc), stderr: "" });
// Issue #265: the range cards draw each held row's blocker lines (a grey and
// its text); the ready part and everything else are drawn as at interface 2.
const HELD_LINES = new Set(["Waits for example-org/loom#7 · open", "Blocking Issues: not read"]);
function withoutHeldLines(texts) {
  return texts.filter((t, i) => !HELD_LINES.has(t) && !(t === "#8a8a8a" && HELD_LINES.has(texts[i + 1])));
}
// A held row without blocked_by is marked on its range card item (Issue #265): the model without it draws that mark.
const NO_KEY = / · unreadable: no blocked_by$/;
function withoutHeldMarks(texts) {
  return texts.filter((t, i) => !NO_KEY.test(t) && !(t === "#dc2626" && NO_KEY.test(texts[i + 1] ?? "")));
}

async function screenOf(doc) {
  host.setAnswer(JSON.stringify(doc));
  host.setTheme(THEME);
  globalThis.localStorage = { getItem: () => JSON.stringify({ program: "/abs/makiba", prefixText: "" }), setItem() {} };
  const spawned = [];
  const cx = {
    notify() {},
    stop_propagation() {},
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
  return { screen, cx };
}

function drawn(screen, cx, width) {
  screen.screenWidth = width;
  host.counts.texts.length = 0;
  screen.render(cx);
  return {
    texts: [...host.counts.texts],
    controls: screen.lineControls.map((c) => c.id),
  };
}

test("the frame accepts interface 3 only", () => {
  assert.deepEqual([...ACCEPTED_INTERFACES], [3]);
  const doc = JSON.parse(FIXTURE);
  doc.interface = 3;
  const a = readAnswer(ran(doc));
  assert.equal(a.ok, true);
  assert.equal(a.interface, 3);
});

test("the frame refuses any other number, interface 2 included", () => {
  for (const n of [0, 1, 2, 4, 99]) {
    const doc = JSON.parse(FIXTURE);
    doc.interface = n;
    const a = readAnswer(ran(doc));
    assert.equal(a.ok, false, `interface ${n}`);
    assert.equal(a.kind, "interface");
    assert.equal(a.message, `interface ${n}, this screen reads 3`);
  }
});

test("a model whose rows carry blocked_by draws the ready part as one without it does, at every width", async () => {
  const two = await screenOf(JSON.parse(FIXTURE));
  const three = await screenOf(interface3());
  assert.equal(three.screen.state.phase, "ok", three.screen.state.message);
  for (const width of WIDTHS) {
    const a = drawn(two.screen, two.cx, width);
    const b = drawn(three.screen, three.cx, width);
    assert.ok(b.controls.some((id) => id.startsWith("start:")), `width ${width}: the ready rows are drawn`);
    assert.deepEqual(b.controls, a.controls, `width ${width}: the same controls`);
    assert.deepEqual(withoutHeldLines(b.texts), withoutHeldMarks(a.texts), `width ${width}: the same words, but for the held rows' lines`);
  }
});
