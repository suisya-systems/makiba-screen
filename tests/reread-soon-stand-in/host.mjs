// The re-read stand-in (tests/reread-stand-in/host.mjs) with herdr-app's
// `window()` added, for tests/reread-soon.test.js (Issue #220).
export * from "../reread-stand-in/host.mjs";

let win = null;
/** What `window()` answers: null, or an object with `visible`. */
export function setWindow(w) {
  win = w;
}
export const window = () => win;
