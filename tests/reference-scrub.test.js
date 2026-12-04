// Edge cases of reference/makiba/scrub.js (Issue #68): names as object
// keys, a project named like a placeholder, an owner and a project of the
// same name, a schema key equal to a value, and names next to non-ASCII
// letters. Runs under `node --test` with no herdr-app.
import { test } from "node:test";
import assert from "node:assert/strict";
import { scrub } from "../reference/makiba/scrub.js";

test("project names used as keys of top.failed_in are replaced; organization is kept", () => {
  const out = scrub({ model: { top: { failed_in: { harbor: 1, organization: 2 } } } });
  assert.deepEqual(out.model.top.failed_in, { loom: 1, organization: 2 });
});

test("a project already named like a placeholder keeps its own placeholder in words", () => {
  const out = scrub({
    model: { projects: [{ slug: "harbor", heading_words: "harbor, shared with loom" }, { slug: "loom" }] },
  });
  assert.equal(out.model.projects[0].slug, "loom");
  assert.equal(out.model.projects[1].slug, "loom-2");
  assert.equal(out.model.projects[0].heading_words, "loom, shared with loom-2");
});

test("an owner and a project of the same name stay apart in words", () => {
  const out = scrub({ model: { projects: [{ slug: "acme", repo: "acme/acme", heading_words: "acme/acme, acme" }] } });
  assert.equal(out.model.projects[0].repo, "example-org/loom");
  assert.equal(out.model.projects[0].heading_words, "example-org/loom, loom");
});

test("a schema key equal to a raw value is not taken for a surviving name", () => {
  assert.deepEqual(scrub({ model: { project: "project" } }), { model: { project: "loom" } });
});

test("the model's enums are never searched for names", () => {
  const out = scrub({ model: { projects: [{ slug: "open" }], pull_requests: [{ state: "open", ci: "open" }] } });
  assert.equal(out.model.projects[0].slug, "loom");
  assert.deepEqual(out.model.pull_requests[0], { state: "open", ci: "open" });
});

test("a project named like a kept key of failed_in does not stop the scrub", () => {
  const out = scrub({ model: { projects: [{ slug: "organization" }], top: { failed_in: { organization: 2 } } } });
  assert.deepEqual(out.model.top.failed_in, { organization: 2 });
  assert.equal(out.model.projects[0].slug, "loom");
});

test("a placeholder or fixed value that contains a raw value is not taken for a survivor", () => {
  assert.deepEqual(scrub({ model: { pull_requests: [{ title: "1" }] } }), {
    model: { pull_requests: [{ title: "Title 1" }] },
  });
  const out = scrub({ model: { projects: [{ slug: "secretary" }], conv: { name: "secretary" } } });
  assert.equal(out.model.projects[0].slug, "loom");
  assert.equal(out.model.conv.name, "secretary");
});

test("a name inside a Latin word is left alone; next to Japanese it is replaced", () => {
  const out = scrub({ model: { projects: [{ slug: "caf", heading_words: "café caf", ja: { words: "cafで1件" } }] } });
  assert.equal(out.model.projects[0].heading_words, "café loom");
  assert.equal(out.model.projects[0].ja.words, "loomで1件");
});
