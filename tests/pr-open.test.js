// Issue #109: a pull request row's page, built only from its repo and pr
// (makiba-screen/pr-open.js). A valid row gives
// https://github.com/<repo>/pull/<pr>; a malformed repo or pr gives no URL,
// a "Not opened: ..." line naming the field, and no open_url call at the
// press; the press finds the row again by its repo and number, so a row a
// re-read removed opens nothing and a reordered list opens the pressed row.
// Runs under `node --test` with no herdr-app.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { prPage, prOpenAction, openPress, PR_OPEN_WORDS } from "../makiba-screen/pr-open.js";
import { readPullRequests } from "../makiba-screen/prs.js";

const FIXTURE = JSON.parse(readFileSync(new URL("./fixtures/model-pull-requests-words-en.json", import.meta.url), "utf8"));
const MODEL = FIXTURE.model ?? FIXTURE;

// A spy for gpui-kit's cx.open_url.
function spy() {
  const urls = [];
  const f = (url) => urls.push(url);
  f.urls = urls;
  return f;
}

test("a valid row gives https://github.com/<repo>/pull/<pr>, and every fixture row its own", () => {
  const row = MODEL.pull_requests.find((r) => r.repo === "example-org/loom" && r.pr === 1205);
  assert.ok(row, "the fixture holds example-org/loom#1205");
  assert.deepEqual(prPage(row), { ok: true, url: "https://github.com/example-org/loom/pull/1205", id: "pr-open:example-org/loom#1205" });
  for (const r of MODEL.pull_requests) {
    const page = prPage(r);
    assert.equal(page.ok, true, `${r.ref} opens`);
    assert.equal(page.url, `https://github.com/${r.repo}/pull/${r.pr}`);
    const open = spy();
    assert.deepEqual(openPress(prOpenAction(page.id), MODEL.pull_requests, open), { opened: page.url });
    assert.deepEqual(open.urls, [page.url], "open_url is called once with the row's page");
  }
  // The read rows carry the page (prs.js), in the model's order.
  const read = readPullRequests(MODEL);
  assert.deepEqual(
    read.rows.map((r) => r.open.url),
    MODEL.pull_requests.map((r) => `https://github.com/${r.repo}/pull/${r.pr}`),
  );
});

test("the URL is built from repo and pr only: no other field reaches it", () => {
  const page = prPage({ repo: "a/b", pr: 7, ref: "evil#1", title: "https://evil.example/", words: "x", task_id: "t", url: "https://evil.example/" });
  assert.deepEqual(page, { ok: true, url: "https://github.com/a/b/pull/7", id: "pr-open:a/b#7" });
});

const BAD_REPOS = [
  ["a scheme", "https://github.com/a/b"],
  ["a second slash", "a/b/c"],
  ["a parent step as name", "a/.."],
  ["a parent step as owner", "../b"],
  ["two dots inside the name", "a/b..c"],
  ["a space", "a b/c"],
  ["a space in the name", "a/b c"],
  ["empty", ""],
  ["no slash", "ab"],
  ["a dot as name", "a/."],
  ["a query", "a/b?x=1"],
  ["a fragment", "a/b#1"],
  ["a percent", "a/b%2F"],
  ["a host", "evil.example/b"],
  ["a control character", "a/b\n"],
  ["null", null],
  ["a number", 12],
];
const BAD_PRS = [
  ["zero", 0],
  ["a negative number", -1],
  ["a non-integer", 1.5],
  ["text", "12"],
  ["NaN", NaN],
  ["past a safe integer", 2 ** 53],
  ["null", null],
];

for (const [name, repo] of BAD_REPOS) {
  test(`repo with ${name}: no URL, a mark naming repo, no open_url call`, () => {
    const row = { repo, pr: 12 };
    const page = prPage(row);
    assert.equal(page.ok, false);
    assert.equal(page.url, undefined);
    assert.equal(page.why.length, 1);
    assert.ok(page.why[0].startsWith(`${PR_OPEN_WORDS.notOpened}repo `), page.why[0]);
    assert.ok(!/[\u0000-\u001f]/.test(page.why[0]), "the mark is one line");
    const open = spy();
    // A press of the only id the row could stand for opens nothing either.
    const action = typeof repo === "string" ? prOpenAction(`pr-open:${repo}#12`) : null;
    assert.equal(action, null, "no press can name this repo");
    assert.deepEqual(openPress({ repo, pr: 12 }, [row], open), { opened: null });
    assert.deepEqual(open.urls, []);
  });
}

for (const [name, pr] of BAD_PRS) {
  test(`pr ${name}: no URL, a mark naming pr, no open_url call`, () => {
    const row = { repo: "a/b", pr };
    const page = prPage(row);
    assert.equal(page.ok, false);
    assert.equal(page.why.length, 1);
    assert.ok(page.why[0].startsWith(`${PR_OPEN_WORDS.notOpened}pr `), page.why[0]);
    const open = spy();
    assert.deepEqual(openPress({ repo: "a/b", pr }, [row], open), { opened: null });
    // The valid id of the same number opens nothing over a row whose pr is not that number.
    assert.deepEqual(openPress(prOpenAction("pr-open:a/b#12"), [row], open), { opened: null });
    assert.deepEqual(open.urls, []);
  });
}

test("an absent repo or pr, or a row that is not a record, is marked and opens nothing", () => {
  for (const [row, field] of [
    [{ pr: 1 }, "repo"],
    [{ repo: "a/b" }, "pr"],
  ]) {
    const page = prPage(row);
    assert.equal(page.ok, false);
    assert.deepEqual(page.why, [`${PR_OPEN_WORDS.notOpened}${field} ${field === "repo" ? "is not OWNER/NAME" : "is not a positive whole number"} · (absent)`]);
  }
  assert.equal(prPage({}).why.length, 2, "both fields are marked, each on its own");
  for (const row of [null, "a/b#1", 3, ["a/b", 1]]) assert.equal(prPage(row).ok, false);
  const open = spy();
  assert.deepEqual(openPress(prOpenAction("pr-open:a/b#1"), [{ pr: 1 }, { repo: "a/b" }, null, "a/b#1"], open), { opened: null });
  assert.deepEqual(open.urls, []);
});

test("prOpenAction reads only a well-formed id", () => {
  assert.deepEqual(prOpenAction("pr-open:a/b#12"), { repo: "a/b", pr: 12 });
  assert.deepEqual(prOpenAction("pr-open:example-org/loom-3#1227"), { repo: "example-org/loom-3", pr: 1227 });
  for (const id of [
    "pr-open:a/b/c#1",
    "pr-open:https://x/y#1",
    "pr-open:a/..#1",
    "pr-open:a b/c#1",
    "pr-open:a/b#0",
    "pr-open:a/b#-1",
    "pr-open:a/b#1.5",
    "pr-open:a/b#01",
    "pr-open:a/b",
    "pr-open:a/b#",
    "pr-open:#1",
    "pr-open:a/b#99999999999999999",
    "open:a/b#1",
    "pick:1",
    null,
    undefined,
    12,
  ]) {
    assert.equal(prOpenAction(id), null, `${String(id)} is not a press`);
  }
});

test("a press after a re-read: a removed row opens nothing, a reordered list opens the pressed row", () => {
  const rows = [
    { repo: "a/b", pr: 1 },
    { repo: "a/b", pr: 2 },
    { repo: "c/d", pr: 1 },
  ];
  const drawn = rows.map((r) => prPage(r).id);
  // The re-read removed a/b#2.
  let open = spy();
  assert.deepEqual(openPress(prOpenAction(drawn[1]), [rows[0], rows[2]], open), { opened: null });
  assert.deepEqual(open.urls, []);
  // The re-read reordered the rows: the index of a/b#2 now holds c/d#1.
  open = spy();
  assert.deepEqual(openPress(prOpenAction(drawn[1]), [rows[0], rows[2], rows[1]], open), { opened: "https://github.com/a/b/pull/2" });
  assert.deepEqual(open.urls, ["https://github.com/a/b/pull/2"]);
  // The re-read made the row's repo unusable: nothing opens.
  open = spy();
  assert.deepEqual(openPress(prOpenAction(drawn[2]), [{ repo: "c/d", pr: "1" }], open), { opened: null });
  assert.deepEqual(open.urls, []);
});
