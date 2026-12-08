// Tests of the repository's licence (Issue #195): the root LICENSE is the MIT
// licence, and the README's License section says so and that
// reference/herdr-app/ keeps its own Apache-2.0 licence. Reads the
// repository's text only; runs under `node --test` with no herdr-app.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const root = new URL("../", import.meta.url);
// Line breaks are not part of what is claimed.
const flat = (text) => text.replace(/\s+/g, " ");
const read = (name) => readFileSync(new URL(name, root), "utf8");

test("the root LICENSE is the MIT licence", () => {
  const text = flat(read("LICENSE"));
  assert.match(text, /^MIT License /);
  assert.match(text, /Copyright \(c\) [0-9]{4}.*suisya-systems/);
  assert.ok(text.includes("Permission is hereby granted, free of charge"), "the grant");
  assert.ok(text.includes('THE SOFTWARE IS PROVIDED "AS IS"'), "the disclaimer");
});

test("the README's License section names MIT, and Apache-2.0 for reference/herdr-app/", () => {
  const found = /^## Licen[cs]e\n([\s\S]*?)(?=^## |(?![\s\S]))/m.exec(read("README.md"));
  assert.ok(found, "README has a License section");
  const section = flat(found[1]);
  assert.match(section, /\bMIT\b/);
  assert.ok(section.includes("reference/herdr-app/"), "names reference/herdr-app/");
  assert.match(section, /Apache(-| License,? (Version )?)2\.0/);
});
