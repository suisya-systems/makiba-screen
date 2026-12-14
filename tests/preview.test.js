// Issue #223: the screen makes a preview of a card from its own code.
// `node tools/preview.js` reads a recorded model, lets makiba-screen/main.js
// draw it, and writes one standalone HTML page of the part asked for. The
// preview of the recorded range that waits for approval (the fixture of
// tests/range-waiting.test.js) shows that card alone: the badge, the title
// and the button words as the recorded model and the screen's own words
// give them, the badge on the screen's "your turn" ground, and no colour
// that is not the screen's; in English and Japanese, in one column and
// wide. A sample field merged into the recording is drawn too. Runs the
// command under node, with no herdr-app.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { screenTheme } from "../makiba-screen/look.js";
import { RANGE_END_WORDS } from "../makiba-screen/range-end.js";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const fixture = (lang) => join(ROOT, `tests/fixtures/model-range-approve-eaa95bb-${lang}.json`);
const recorded = (lang) => JSON.parse(readFileSync(fixture(lang), "utf8"));
const THEME = { background: "#ffffff", foreground: "#1c1917", border: "#e7e5e4", muted: "#78716c", hover: "#f5f5f4", input: "#d6d3d1" };
const ID = 118;
const DETAIL = "#118 · loom-2 · Would start: 1";

function run(args) {
  const got = spawnSync(process.execPath, [join(ROOT, "tools/preview.js"), ...args], { encoding: "utf8", cwd: ROOT });
  assert.equal(got.status, 0, `preview exits 0: ${got.stderr}`);
  return got.stdout;
}

// The words the page shows, each with the grounds and text colours it
// stands on (innermost last). The page holds only <div> and <span>; a
// box with display:none or visibility:hidden hides what is in it.
function shownWords(html) {
  const body = html.slice(html.indexOf("<body>"));
  const out = [];
  const stack = [];
  const re = /<(\/?)(div|span)(?: style="([^"]*)")?>|([^<]+)/g;
  let m;
  while ((m = re.exec(body)) !== null) {
    if (m[4] !== undefined) {
      if (stack.length > 0 && !stack.some((s) => s.hidden)) {
        const text = m[4].replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
        out.push({ text, grounds: stack.map((s) => s.bg).filter(Boolean), colors: stack.map((s) => s.color).filter(Boolean) });
      }
      continue;
    }
    if (m[1] === "/") {
      stack.pop();
      continue;
    }
    const style = (m[3] ?? "").replace(/&quot;/g, '"');
    const prop = (p) => {
      const hit = new RegExp(`(?:^|;)${p}:([^;]+)`).exec(style);
      return hit ? hit[1] : null;
    };
    stack.push({ hidden: /display:none|visibility:hidden/.test(style), bg: prop("background"), color: prop("color") });
  }
  return out;
}

const want = (d, lang) => {
  const g = d.model.ranges.find((r) => r.id === ID);
  return { badge: g.status_words, title: g.row.title, approve: g.approve.words, end: RANGE_END_WORDS[lang].button };
};

for (const lang of ["en", "ja"]) {
  for (const width of ["one", "wide"]) {
    test(`${lang}, ${width}: the preview of the recorded range card shows its badge, title and button words alone`, () => {
      const html = run(["--model", fixture(lang), "--part", "waitingCards", "--width", width, "--theme", JSON.stringify(THEME)]);
      assert.ok(html.startsWith("<!doctype html>"), "a standalone HTML page");
      assert.ok(!/<script|<link|<img|<title/i.test(html), "nothing loaded or named by the page itself");
      const w = want(recorded(lang), lang);
      const words = shownWords(html);
      assert.deepEqual(
        words.map((x) => x.text),
        [w.badge, w.title, DETAIL, w.end, w.approve],
        "the card's words, as the recorded model and the screen give them, and nothing else",
      );
      const t = screenTheme(THEME);
      const badge = words.find((x) => x.text === w.badge);
      assert.equal(badge.grounds.at(-1), t.accent_ground, "the badge stands on the screen's your-turn ground");
      assert.equal(badge.colors.at(-1), t.accent_foreground, "in the screen's colour for it");
      const approve = words.find((x) => x.text === w.approve);
      assert.equal(approve.grounds.at(-1), t.solid, "the approve button is the card's solid one");
      const colours = new Set(html.match(/#[0-9a-fA-F]{6}\b/g));
      const screens = new Set(Object.values(t));
      assert.deepEqual([...colours].filter((c) => !screens.has(c)), [], "every colour is one of the screen's theme");
    });
  }
}

test("a sample field merged into the recording is drawn in the card", () => {
  const d = recorded("en");
  const ranges = structuredClone(d.model.ranges);
  const g = ranges.find((r) => r.id === ID);
  g.row.title = "A sample title";
  g.status_words = "a sample badge";
  const dir = mkdtempSync(join(tmpdir(), "preview-"));
  try {
    const sample = join(dir, "sample.json");
    writeFileSync(sample, JSON.stringify({ model: { ranges } }));
    const html = run(["--model", fixture("en"), "--merge", sample, "--part", "waitingCards", "--width", "one", "--theme", JSON.stringify(THEME)]);
    assert.deepEqual(
      shownWords(html).map((x) => x.text),
      ["a sample badge", "A sample title", DETAIL, RANGE_END_WORDS.en.button, g.approve.words],
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
