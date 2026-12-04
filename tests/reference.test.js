// Tests of the reference folder (Issue #68): herdr-app's mod API files and
// the recordings of `makiba screen model` are carried in reference/, pinned
// by a manifest per folder. A partial replacement (a file new, its manifest
// old, or a file dropped) fails here, and the recordings carry placeholders
// only. Reads the repository's files; runs under `node --test` with no
// herdr-app.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";

const root = new URL("../", import.meta.url);
const ref = new URL("reference/", root);

// The files each folder must hold, named here and not read from a manifest.
const HERDR = ["LICENSE", "gpui-kit.d.ts", "herdr-app-AGENTS.md", "herdr.d.ts", "manifest.json"];
const MAKIBA = ["manifest.json", "model-en.json", "model-ja.json", "scrub.js"];
const UNPINNED = new Set(["manifest.json", "scrub.js"]);

const read = (url) => readFileSync(url);
const json = (url) => JSON.parse(readFileSync(url, "utf8"));
const sha256 = (buf) => createHash("sha256").update(buf).digest("hex");
const scrubModule = () => import(new URL("makiba/scrub.js", ref).href);

function checkFolder(name, required) {
  const dir = new URL(`${name}/`, ref);
  assert.deepEqual(readdirSync(dir).sort(), [...required].sort(), `${name}: exactly the required files`);
  const manifest = json(new URL("manifest.json", dir));
  const pinned = required.filter((f) => !UNPINNED.has(f)).sort();
  assert.deepEqual(Object.keys(manifest.files).sort(), pinned, `${name}: manifest names every pinned file`);
  for (const f of pinned) {
    assert.equal(sha256(read(new URL(f, dir))), manifest.files[f].sha256, `${name}/${f}: sha256 matches the manifest`);
  }
  return manifest;
}

test("reference/herdr-app holds the three API files and LICENSE, each matching its manifest", () => {
  const m = checkFolder("herdr-app", HERDR);
  assert.match(m.herdr_app, /^[0-9]+\.[0-9]+\.[0-9]+/, "herdr-app version");
  assert.equal(m.files["herdr-app-AGENTS.md"].original, "AGENTS.md");
});

test("the manifest's gpui-shell version is the one gpui-kit.d.ts names", () => {
  const m = json(new URL("herdr-app/manifest.json", ref));
  const head = readFileSync(new URL("herdr-app/gpui-kit.d.ts", ref), "utf8").split("\n").slice(0, 10).join("\n");
  const named = /for gpui-shell ([0-9][0-9A-Za-z.+-]*[0-9A-Za-z])\.?\s*$/m.exec(head);
  assert.ok(named, "gpui-kit.d.ts names its gpui-shell version");
  assert.equal(m.gpui_shell, named[1]);
});

test("reference/makiba holds the two recordings, each matching its manifest and interface", () => {
  const m = checkFolder("makiba", MAKIBA);
  assert.ok(typeof m.makiba === "string" && m.makiba.length > 0, "makiba version");
  for (const f of ["model-en.json", "model-ja.json"]) {
    assert.equal(json(new URL(`makiba/${f}`, ref)).interface, m.interface, `${f}: interface`);
  }
});

test("the recordings carry only placeholders: scrubbing them changes nothing", async () => {
  const { scrub } = await scrubModule();
  for (const f of ["model-en.json", "model-ja.json"]) {
    const rec = json(new URL(`makiba/${f}`, ref));
    assert.deepEqual(scrub(rec), rec, f);
  }
});

test("scrub knows every string key of the recorded fixtures", async () => {
  const { scrub } = await scrubModule();
  const dir = new URL("tests/fixtures/", root);
  const files = readdirSync(dir).filter((f) => f.endsWith(".json"));
  assert.ok(files.length > 0);
  for (const f of files) assert.doesNotThrow(() => scrub(json(new URL(f, dir))), f);
});

test("scrub stops on a string under a key it does not know", async () => {
  const { scrub } = await scrubModule();
  assert.throws(() => scrub({ interface: 2, model: { surprise: "text" } }), /model\.surprise/);
});

test("scrub replaces names inside the model's words and keeps the words", async () => {
  const { scrub } = await scrubModule();
  const raw = {
    interface: 2,
    model: {
      projects: [{ slug: "harbor", repo: "acme/harbor", shared_with: [], heading_words: "acme/harbor, shared with harbor" }],
      failures: { words: { more_stuck: "2 more stuck in harbor", ja: "harborで他に2件" } },
    },
  };
  const out = scrub(raw);
  assert.equal(out.model.projects[0].slug, "loom");
  assert.equal(out.model.projects[0].repo, "example-org/loom");
  assert.equal(out.model.projects[0].heading_words, "example-org/loom, shared with loom");
  assert.equal(out.model.failures.words.more_stuck, "2 more stuck in loom");
  assert.equal(out.model.failures.words.ja, "loomで他に2件");
  assert.ok(!JSON.stringify(out).includes("harbor") && !JSON.stringify(out).includes("acme"));
});
