"use strict";
// A probe, removed by the next commit: it shows that a failing test made for
// Windows fails the job `windows`.
const test = require("node:test");

test("probe of job windows", () => {
  throw new Error("PROBE-283: this test is meant to fail");
});
