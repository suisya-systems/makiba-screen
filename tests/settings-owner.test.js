// Issue #197, host check: herdr-app refuses a task owned by another view
// ("opts.owner must be the view that is running, or null; a task cannot yet
// be owned by another view"). The Settings dialog and its screen are two
// views, so each must do its own work in its own tasks.
//
// This file's contexts are as strict as herdr-app 0.1.21 was seen to be:
// spawn() throws on another view's owner, and whatever a view's call starts
// (a task, a sleep, a run) is that view's, though the code that starts it is
// another view's task which the call woke. What is a view's ends with it:
// nothing that waits for it goes on.
import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

register("./settings-stand-in/loader.mjs", import.meta.url);
const host = await import("./settings-stand-in/host.mjs");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");

const read = (name) => JSON.parse(readFileSync(new URL(name, import.meta.url), "utf8"));
const PROGRAM = "/abs/stand-in-makiba";
const THEME = { foreground: "#000000", muted: "#666666", blocked: "#aa0000", border: "#cccccc", background: "#ffffff", hover: "#eeeeee" };
const REFUSED = "opts.owner must be the view that is running, or null; a task cannot yet be owned by another view";

function model(level) {
  const d = read("./fixtures/model-update-en.json");
  d.model.settings = read("./settings-stand-in/model-settings-en.json").model.settings;
  for (const c of d.model.settings.groups[1].main[1].choices) c.now = c.value === level;
  return JSON.stringify(d);
}

const screens = [];
afterEach(() => {
  for (const s of screens.splice(0)) s.close();
});

async function open() {
  host.setModels(model("every"), model("fewest"));
  host.setTheme(THEME);
  host.setApprove(() => ({ code: 0, stdout: "{}\n", stderr: "" }));
  host.setConfirm(() => ({ code: 0, stdout: '{"interface":2,"line":null}', stderr: "" }));
  host.calls.length = 0;
  host.overlays.opened.length = 0;
  host.overlays.closed.length = 0;
  const store = { value: JSON.stringify({ program: PROGRAM, prefixText: "" }) };
  globalThis.localStorage = { getItem: () => store.value, setItem: (_k, v) => (store.value = v) };
  let running = null;
  const gone = new Set();
  // A promise of view `own` that resolves after `until`, unless that view has gone.
  const ofView = (own, until) =>
    new Promise((r) => {
      until.then((value) =>
        setImmediate(() => {
          if (gone.has(own)) return;
          running = own;
          r(value);
          setImmediate(() => {
            if (running === own) running = null;
          });
        }),
      );
    });
  const tasks = [];
  const errors = [];
  const settle = async () => {
    for (let i = 0; i < 60; i += 1) await new Promise((r) => setImmediate(r));
    assert.deepEqual(errors, []);
  };
  // One call of the host into a view, with the microtasks it leaves.
  const call = async (view, f) => {
    running = view;
    try {
      f();
      for (let i = 0; i < 200; i += 1) await Promise.resolve();
    } finally {
      running = null;
    }
    await settle();
  };
  const make = async (props) => {
    const view = new MakibaScreen();
    const cx = {
      redraws: 0,
      notify: () => (cx.redraws += 1),
      focus_handle: () => host.focusHandle(),
      timer: { every() {} },
      bind_keys() {},
      stop_propagation() {},
      sleep: () => ofView(running ?? view, Promise.resolve()),
      spawn(f, opts) {
        const now = running ?? view;
        if (opts?.owner && opts.owner !== now) throw new TypeError(REFUSED);
        tasks.push({ owner: now });
        f(cx).catch((e) => errors.push(e.message));
      },
    };
    host.setCx(cx);
    host.overlays.props = props;
    await call(view, () => view.init({}, cx));
    host.overlays.props = {};
    const copy = {
      view,
      cx,
      draw() {
        host.drawn.byId.clear();
        const root = view.render(cx);
        return { ids: [...host.drawn.byId.keys()], fields: host.drawnInputs(root) };
      },
      press: async (id) => {
        const { ids } = copy.draw();
        assert.ok(ids.includes(id), `${id} is drawn (${ids.join(", ")})`);
        const f = host.drawn.byId.get(id);
        await call(view, () => f({}, cx));
      },
    };
    return copy;
  };
  const screen = await make({});
  await screen.press("side-settings");
  const dialog = await make({ ...host.overlays.opened[0].props, overlay: "overlay-1" });
  screens.push(screen.view);
  const leave = () => {
    gone.add(dialog.view);
    dialog.view.close(dialog.cx);
  };
  // A run ends for the view whose call started it.
  const approve = (f) => host.setApprove(() => ofView(running ?? screen.view, Promise.resolve(f())));
  approve(() => ({ code: 0, stdout: "{}\n", stderr: "" }));
  const runs = () => host.calls.map((c) => c.args).filter((a) => a.at(-1) !== "model");
  const reads = () => host.calls.filter((c) => c.args.at(-1) === "model").length;
  return { screen, dialog, tasks, call, settle, runs, reads, store, leave, approve, make };
}

const LEVEL = (value) => `setting-choice:${value}:example/asking`;
const RUN = ["config", "set", "asking", "fewest", "--project", "example"];

test("a choice and Set reach the screen, which runs once and reads once; each view is redrawn", async () => {
  const o = await open();
  const reads = o.reads();
  await o.dialog.press(LEVEL("fewest"));
  assert.ok(o.dialog.draw().ids.includes("setting-send"));
  const before = [o.screen.cx.redraws, o.dialog.cx.redraws];
  const from = o.tasks.length;
  await o.dialog.press("setting-send");
  assert.deepEqual(o.runs(), [RUN]);
  assert.equal(o.reads(), reads + 1);
  assert.ok(o.screen.cx.redraws > before[0], "the screen");
  assert.ok(o.dialog.cx.redraws > before[1], "the dialog");
  assert.ok(!o.dialog.draw().ids.includes("setting-send"));
  assert.ok(o.tasks.length > from && o.tasks.slice(from).every((t) => t.owner === o.screen.view), "the run and the read are the screen's, so they outlive the dialog");
});

test("several presses, one after the other, all reach the screen", async () => {
  const o = await open();
  for (let i = 0; i < 3; i += 1) {
    await o.dialog.press(LEVEL("flagged"));
    await o.dialog.press("setting-cancel");
    assert.ok(!o.dialog.draw().ids.includes("setting-send"));
  }
  assert.deepEqual(o.runs(), []);
});

test("the dialog's fields and machines reach the screen, every one of several keystrokes at once", async () => {
  const o = await open();
  await o.dialog.press("settings-rest");
  const [program, prefix] = o.dialog.draw().fields;
  await o.call(o.dialog.view, () => {
    program.edit("/abs/o");
    program.edit("/abs/other");
    prefix.edit('["wsl.exe", "-e"]');
  });
  await o.dialog.press("machine-1");
  assert.deepEqual(JSON.parse(o.store.value), { program: "/abs/other", on: "other", prefixText: '["wsl.exe", "-e"]' });
});

test("the dialog follows the screen, closes by its button, and is left alone once closed", async () => {
  const o = await open();
  let redraws = o.dialog.cx.redraws;
  await o.call(o.screen.view, () => o.screen.view.readInPlace(o.screen.cx));
  assert.ok(o.dialog.cx.redraws > redraws, "a read of the screen's redraws the dialog");
  await o.dialog.press("settings-close");
  assert.deepEqual(host.overlays.closed, ["overlay-1"]);
  await o.call(o.dialog.view, o.leave);
  redraws = o.dialog.cx.redraws;
  await o.call(o.screen.view, () => o.screen.view.readInPlace(o.screen.cx));
  assert.equal(o.dialog.cx.redraws, redraws);
});

test("a press and the dialog's close at once are taken in that order", async () => {
  for (const id of ["setting-send", LEVEL("flagged")]) {
    const o = await open();
    await o.dialog.press(LEVEL("fewest"));
    o.dialog.draw();
    const f = host.drawn.byId.get(id);
    await o.call(o.dialog.view, () => {
      f({}, o.dialog.cx);
      o.leave();
    });
    assert.deepEqual(o.runs(), id === "setting-send" ? [RUN] : [], id);
    assert.equal(o.screen.view.settingsState.phase, "idle", "no confirmation is left open");
  }
});

test("Set, then the dialog closes: the run goes on and the screen reads", async () => {
  const o = await open();
  let release;
  const out = new Promise((r) => (release = r));
  o.approve(async () => {
    await out;
    return { code: 0, stdout: "{}\n", stderr: "" };
  });
  await o.dialog.press(LEVEL("fewest"));
  await o.dialog.press("setting-send");
  await o.call(o.dialog.view, o.leave);
  const reads = o.reads();
  release();
  await o.settle();
  assert.deepEqual(o.runs(), [RUN]);
  assert.equal(o.reads(), reads + 1);
  assert.equal(o.screen.view.settingsState.phase, "idle", "the run has ended for the screen");
});

test("a dialog opened again after that works", async () => {
  const o = await open();
  await o.dialog.press(LEVEL("flagged"));
  o.dialog.draw();
  const send = host.drawn.byId.get("setting-send");
  await o.call(o.dialog.view, () => {
    send({}, o.dialog.cx);
    o.leave();
  });
  await o.settle();
  assert.equal(o.runs().length, 1);
  await o.screen.press("side-settings");
  const again = await o.make({ ...host.overlays.opened[1].props, overlay: "overlay-2" });
  await again.press(LEVEL("every"));
  await again.press("setting-send");
  assert.deepEqual(o.runs()[1], ["config", "set", "asking", "every", "--project", "example"]);
});
