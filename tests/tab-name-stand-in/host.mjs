// The stand-in of tests/conversation-failed-stand-in/, with herdr-app's
// spaces() too, which tests/tab-name.test.js sets.
export * from "../conversation-failed-stand-in/host.mjs";

export const model = { spaces: () => [] };
export const spaces = () => model.spaces();
