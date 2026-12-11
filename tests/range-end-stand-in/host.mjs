// A stand-in of herdr-app's modules for tests/range-end.test.js (Issue #213):
// the elements, keyboard and inputs of tests/range-waiting-stand-in/host.mjs,
// with an `exec` of its own, which answers `screen model` and `range end`.
// The local exports below stand in the place of that file's.
import { calls } from "../range-waiting-stand-in/host.mjs";

export * from "../range-waiting-stand-in/host.mjs";

const makiba = { model: "", after: null, read: null, end: null };

const OK = () => ({ code: 0, stdout: "", stderr: "" });

/**
 * What makiba answers from now on: `model` to `screen model`; `after`, when
 * given, to every `screen model` once a `range end` has succeeded; `read`,
 * when given, in the place of `screen model`'s answer; `end` to `range end`.
 */
export function setMakiba({ model, after = null, read = null, end = OK }) {
  Object.assign(makiba, { model, after, read, end });
}

export const exec = async (program, args, opts) => {
  calls.push({ program, args: [...(args || [])], opts: { ...(opts || {}) } });
  const a = Array.isArray(args) ? args : [];
  if (a[0] === "screen" && a[1] === "model") {
    return makiba.read !== null ? makiba.read() : { code: 0, stdout: makiba.model, stderr: "" };
  }
  if (a[0] === "range" && a[1] === "end") {
    const got = await makiba.end();
    if (got.code === 0 && makiba.after !== null) makiba.model = makiba.after;
    return got;
  }
  return { code: 2, stdout: "", stderr: `stand-in: not a verb this test answers: ${JSON.stringify(args)}` };
};
