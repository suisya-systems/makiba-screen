// Tests of where the host checks live (Issue #55): each part of the screen
// keeps its checks in its own file under docs/host-checks/, numbered from 1,
// so two pull requests for different parts never edit the same lines. A
// pull request that appends a check to a shared numbered list (the README,
// the folder's README or the stand-in) fails here. Reads the repository's
// text only; runs under `node --test` with no herdr-app.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const root = new URL("../", import.meta.url);
const dir = new URL("docs/host-checks/", root);
const SHARED = ["README.md", "stand-in.md"];
const ITEM = /^(\d+)\. /;

const lines = (url) => readFileSync(url, "utf8").split("\n");

// Lines outside fenced code blocks, with their index.
function prose(text) {
  const out = [];
  let fenced = false;
  text.forEach((l, i) => {
    if (/^\s*```/.test(l)) {
      fenced = !fenced;
      return;
    }
    if (!fenced) out.push([i, l]);
  });
  return out;
}

test("the README has no numbered list outside Install and points to docs/host-checks/", () => {
  const text = lines(new URL("README.md", root));
  let section = "";
  const stray = [];
  for (const [i, l] of prose(text)) {
    if (/^## /.test(l)) section = l;
    if (ITEM.test(l) && section !== "## Install") stray.push(`${i + 1}: ${l}`);
  }
  assert.deepEqual(stray, [], "numbered items outside ## Install");
  assert.ok(text.some((l) => l.includes("docs/host-checks/")), "README names docs/host-checks/");
});

test("the folder's README and the stand-in hold no numbered list", () => {
  for (const name of SHARED) {
    const stray = prose(lines(new URL(name, dir)))
      .filter(([, l]) => ITEM.test(l))
      .map(([i, l]) => `${i + 1}: ${l}`);
    assert.deepEqual(stray, [], name);
  }
});

test("each part file has one heading and numbers its own checks from 1", () => {
  const parts = readdirSync(dir).filter((f) => f.endsWith(".md") && !SHARED.includes(f));
  assert.ok(parts.length > 0, "at least one part file");
  for (const name of parts) {
    const text = prose(lines(new URL(name, dir)));
    const heads = text.filter(([, l]) => /^# /.test(l));
    assert.equal(heads.length, 1, `${name}: one "# " heading`);
    assert.equal(heads[0][0], 0, `${name}: the heading is the first line`);
    const numbers = text.map(([, l]) => l.match(ITEM)).filter(Boolean).map((m) => Number(m[1]));
    assert.ok(numbers.length > 0, `${name}: at least one check`);
    assert.deepEqual(numbers, numbers.map((_, k) => k + 1), `${name}: checks numbered 1..n`);
  }
});
