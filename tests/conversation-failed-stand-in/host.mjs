// The click stand-in of herdr-app's modules (tests/acts-click-stand-in/),
// with a layout the test sets: the terminals, the panes and what a layout
// command does. tests/conversation-failed.test.js makes each fail.
export * from "../acts-click-stand-in/host.mjs";

export const layout = { terminals: () => [], panes: () => [], run: () => null };
export const terminals = () => layout.terminals();
export const panes = () => layout.panes();
export const run = (name, args) => layout.run(name, args);
