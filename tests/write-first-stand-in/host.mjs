// The herdr-app stand-in of tests/write-first.test.js (Issue #137): the one of
// tests/range-waiting-stand-in, with `send` answered as the test sets and the
// secretary's terminal listed, so that the conversation panel can open.
import * as base from "../range-waiting-stand-in/host.mjs";
export * from "../range-waiting-stand-in/host.mjs";

let send = () => ({ code: 0, stdout: "", stderr: "" });
let listed = [];
/** Every layout command run ("terminal.keep" and so on). */
export const ran = [];
export function setSend(f) {
  send = f;
}
export function setTerminals(list) {
  listed = list;
}
export const exec = async (program, args, opts) => {
  const got = await base.exec(program, args, opts);
  const a = Array.isArray(args) ? args : [];
  const at = a.indexOf("send");
  return at >= 0 && a[at + 1] === "secretary" ? send(a) : a.includes("model") ? base.exec(program, a.slice(a.indexOf("screen")), opts).finally(() => base.calls.pop()) : got;
};
export const terminals = () => listed;
export const run = async (name) => {
  ran.push(name);
};
