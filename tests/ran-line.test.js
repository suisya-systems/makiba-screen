// Issue #228: a model that is read draws no "interface … · ran:" line; the
// failure view says what was run and which interface was expected. At one
// column, two and three (tests/merge-line-stand-in/ readLines). The stand-in
// is wrapped so that the text of a markdown view, where those lines are, is
// drawn too.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

const asUrl = (code) => `data:text/javascript,${encodeURIComponent(code)}`;
const HOST_FILE = new URL("./merge-line-stand-in/host.mjs", import.meta.url).href;
const HOST = asUrl(`export * from ${JSON.stringify(HOST_FILE)};
  import { div } from ${JSON.stringify(HOST_FILE)};
  export const TextView = { markdown: (_id, md) => div().child(md) };`);
register(
  asUrl(`export async function resolve(spec, ctx, next) {
    if (spec === "gpui-kit" || spec === "gpui-base" || spec === "herdr") return { url: ${JSON.stringify(HOST)}, shortCircuit: true };
    return next(spec, ctx);
  }`),
);
const host = await import(HOST_FILE);
const { default: MakibaScreen } = await import("../makiba-screen/main.js");

const FIXTURE = readFileSync(new URL("./fixtures/model-interface-2-answers-ranges.json", import.meta.url), "utf8");
const THEME = { foreground: "#000", muted: "#666", blocked: "#a00", border: "#ccc", background: "#fff", hover: "#eee" };
const PROGRAM = "/abs/stand-in-makiba";
const RUN_LINE = `interface 2 or 3 · ran: ${PROGRAM} screen model`;
const WIDTHS = [440, 1100, 1440];

const flush = () => new Promise((r) => setImmediate(r));

// The lines the screen draws at `width` when `screen model` prints `stdout`.
async function drawn(width, stdout) {
  host.setModels(stdout);
  host.setTheme(THEME);
  globalThis.localStorage = { getItem: () => JSON.stringify({ program: PROGRAM, prefixText: "" }), setItem() {} };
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
  host.drawn.byId.clear();
  // Without the markdown escapes main.js writes (plain).
  return host.readLines(screen.render(cx)).map((l) => l.text.replace(/\\([\\`*_{}[\]()#+\-.!|<>~])/g, "$1"));
}

for (const width of WIDTHS) {
  test(`width ${width}: a read model draws no interface and command line`, async () => {
    const lines = await drawn(width, FIXTURE);
    assert.ok(lines.some((t) => t.includes("Answer yes")), "the model was read");
    assert.deepEqual(lines.filter((t) => /ran:|interface \d/i.test(t)), []);
  });

  for (const [name, stdout, why] of [
    ["an answer that cannot be read", "not json", "the answer is not JSON"],
    ["another interface", JSON.stringify({ interface: 1, model: {} }), "interface 1, this screen reads 2 or 3"],
  ]) {
    test(`width ${width}: ${name} says what was run and which interface was expected`, async () => {
      const lines = await drawn(width, stdout);
      assert.ok(lines.includes("Could not read makiba screen model"));
      assert.ok(lines.includes(why), why);
      assert.deepEqual(lines.filter((t) => /ran:/i.test(t)), [RUN_LINE]);
    });
  }
}
