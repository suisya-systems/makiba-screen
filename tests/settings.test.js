// Issue #197: the Settings button opens a dialog with the settings a person
// may change (model.settings, makiba#1729) and the screen's own program,
// prefix and machine. Only the dialog's Send changes anything, once, and a
// setting that loosens what is asked of the person says so before it is sent.
//
// main.js drawn through tests/settings-stand-in/: the screen and its dialog
// are two copies of the mod, each with a context of its own (its redraws are
// counted apart), and a task runs with its owner's context. The settings and
// the answers of `makiba screen confirm` are recordings of makiba.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

register("./settings-stand-in/loader.mjs", import.meta.url);
const host = await import("./settings-stand-in/host.mjs");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");
const settings = await import("../makiba-screen/settings.js");

const json = (name) => JSON.parse(readFileSync(new URL(`./fixtures/${name}.json`, import.meta.url), "utf8"));
const PROGRAM = "/abs/stand-in-makiba";
const THEME = { foreground: "#000000", muted: "#666666", blocked: "#aa0000", border: "#cccccc", background: "#ffffff", hover: "#eeeeee", selected: "#dddddd" };
const FIELDS = ["makiba program (absolute path)", "prefix (JSON array, or empty)", "machine"];
const recorded = (name) => JSON.parse(readFileSync(new URL(`./settings-stand-in/${name}.json`, import.meta.url), "utf8"));
const RECORDED = { en: recorded("model-settings-en").model.settings, ja: recorded("model-settings-ja").model.settings };
const CONFIRMS = recorded("confirm-settings").map((r) => ({ control: JSON.parse(r.argv[4]), text: r.argv[6], result: { code: r.exit, stdout: r.stdout, stderr: r.stderr } }));

// A whole model with the recorded settings in it.
function model(lang = "en", change = () => {}) {
  const d = json(`model-update-${lang}`);
  d.model.settings = structuredClone(RECORDED[lang]);
  change(d.model.settings, d.model);
  return d;
}
const entryOf = (s, key) => s.groups.flatMap((g) => [...g.main, ...g.rest]).find((e) => e.key === key);
// The level of "How much you are asked" that is now in force.
const asking = (value) => (s) => {
  for (const c of entryOf(s, "asking").choices) c.now = c.value === value;
};

const ASK = (value) => `setting-choice:${value}:example/asking`;
const CHANGE = (key, project = "") => `setting-change:${project}/${key}`;
const ok = () => ({ code: 0, stdout: "{}\n", stderr: "" });

async function open({ models = [model()], width = 1440, stored = {}, fail = false } = {}) {
  if (fail) host.setModels("not JSON");
  else host.setModels(...models.map((m) => JSON.stringify(m)));
  host.setTheme(THEME);
  host.setApprove(ok);
  host.setConfirm((text) => CONFIRMS.find((c) => c.text === text)?.result ?? { code: 0, stdout: '{"interface":2,"line":null}', stderr: "" });
  host.setChecking(false);
  host.calls.length = 0;
  host.inputs.length = 0;
  host.overlays.opened.length = 0;
  host.overlays.closed.length = 0;
  host.overlays.props = {};
  const store = { value: JSON.stringify({ program: PROGRAM, prefixText: "", ...stored }) };
  globalThis.localStorage = { getItem: () => store.value, setItem: (_k, v) => (store.value = v) };
  const spawned = [];
  // A view's own context; a task's is its owner's.
  const contexts = new Map();
  const contextOf = (view) => {
    if (contexts.has(view)) return contexts.get(view);
    const cx = {
      redraws: 0,
      notify: () => (cx.redraws += 1),
      focus_handle: () => host.focusHandle(),
      timer: { every: (_ms, f) => (cx.timers ??= []).push(f) },
      bind_keys() {},
      stop_propagation() {},
      spawn(f, opts) {
        spawned.push(f(opts?.owner ? contextOf(opts.owner) : cx));
      },
    };
    contexts.set(view, cx);
    return cx;
  };
  const make = (props) => {
    const view = new MakibaScreen();
    const cx = contextOf(view);
    host.setCx(cx);
    host.overlays.props = props;
    const before = host.inputs.length;
    view.init({}, cx);
    const copy = {
      view,
      cx,
      inputs: host.inputs.slice(before),
      draw() {
        host.drawn.byId.clear();
        const root = view.render(cx);
        return { texts: host.placedTexts(root), ids: [...host.drawn.byId.keys()], colors: colors(root), fields: host.drawnInputs(root) };
      },
      has(id) {
        return copy.draw().ids.some((x) => x === id || x === `control-${id}`);
      },
      async press(id) {
        const { ids } = copy.draw();
        const key = ids.includes(id) ? id : `control-${id}`;
        assert.ok(ids.includes(key), `${id} is drawn (${ids.join(", ")})`);
        host.drawn.byId.get(key)({}, cx);
        await settle();
      },
    };
    return copy;
  };
  let done = 0;
  const waiting = new Set();
  const settle = async () => {
    // Each task is waited for until nothing moves: one held by the test stays out.
    for (; done < spawned.length; done += 1) {
      const p = spawned[done];
      waiting.add(p);
      p.finally(() => waiting.delete(p));
    }
    for (let i = 0; i < 40; i += 1) await new Promise((r) => setImmediate(r));
  };
  const screen = make({});
  await settle();
  screen.view.screenWidth = width;
  const dialog = async () => {
    await screen.press("side-settings");
    const spec = host.overlays.opened.at(-1);
    const d = make({ ...spec.props, overlay: `overlay-${host.overlays.opened.length}` });
    host.overlays.props = {};
    await settle();
    return d;
  };
  const runs = () => host.calls.map((c) => c.args).filter((a) => a.at(-1) !== "model");
  const reads = () => host.calls.filter((c) => c.args.includes("model")).length;
  return { screen, dialog, settle, runs, reads, store };
}

// The colour each placed text is drawn in.
function colors(root) {
  const out = new Map();
  const walk = (x, color) => {
    if (typeof x === "string") out.set(x, color);
    else if (x && (typeof x === "function" || typeof x === "object") && x[host.TREE]) for (const k of x[host.TREE].kids) walk(k, x[host.TREE].color ?? color);
  };
  walk(root, null);
  return out;
}

function held() {
  let release;
  const p = new Promise((r) => (release = r));
  return { p, release };
}

test("reading: the recordings have no mark, and the levels of 'how much to be asked' are the model's", () => {
  for (const lang of ["en", "ja"]) {
    const got = settings.readSettings(model(lang).model);
    assert.equal(got.ok, true);
    assert.equal(got.lang, lang);
    for (const g of got.groups) for (const e of [...g.main, ...g.rest]) assert.deepEqual(e.marks, [], e.id);
    const ask = settings.findEntry(got, "example/asking");
    const sent = entryOf(RECORDED[lang], "asking").choices;
    assert.deepEqual(ask.choices.map((c) => c.label), sent.map((c) => `${c.number}. ${c.words}`));
    assert.deepEqual(ask.choices.map((c) => c.warn), sent.map((c) => c.confirm_words));
  }
  assert.equal(settings.readSettings({}), null, "an older makiba sends none");
  assert.equal(settings.readSettings({ settings: null }).ok, false);
});

test("reading: what cannot be read is marked and never offered", () => {
  const read = (change) => settings.readSettings(model("en", change).model);
  const ask = (change) => settings.findEntry(read((s) => change(entryOf(s, "asking").choices[2])), "example/asking");
  for (const [why, change] of [
    ["it loosens with no words", (c) => (c.confirm_words = null)],
    ["loosens is not a boolean", (c) => delete c.loosens],
    ["another line", (c) => (c.line = "makiba config set phase early --project example")],
    ["another project's line", (c) => (c.line = "makiba config set asking fewest --project other")],
  ]) {
    const e = ask(change);
    assert.equal(e.choices[2].args, null, why);
    assert.equal(e.marks.length, 1, why);
    assert.notEqual(e.choices[0].args, null, "the others stay");
  }
  for (const change of [(e) => (e.confirm_words = null), (e) => (e.confirm.key = "phase"), (e) => (e.confirm.project = "other")]) {
    const e = settings.findEntry(read((s) => change(entryOf(s, "network_hosts"))), "example/network_hosts");
    assert.equal(e.typed, false);
    assert.equal(e.marks.length, 1);
  }
  const broken = read((s) => (s.groups[1].main[0] = 7));
  assert.deepEqual(broken.groups[1].main[0].marks, ["not readable: settings.groups[1].main[0]"]);
  assert.equal(broken.groups[1].main[1].id, "example/asking");
  assert.equal(read((s) => delete s.words.send).mark, "not readable: settings.words.send");
});

test("the checked line runs only when it is exactly that key, text and project", () => {
  for (const c of CONFIRMS) {
    const entry = { key: c.control.key, project: c.control.confirm.project };
    assert.deepEqual(JSON.parse(settings.settingCheckVector(entry, c.text)[3]), c.control);
    const line = JSON.parse(c.result.stdout).line;
    const want = line === null ? null : ["config", "set", entry.key, c.text, ...(entry.project === null ? [] : ["--project", entry.project])];
    assert.deepEqual(settings.settingVector(line, entry, c.text), want, c.text);
  }
  const e = { key: "notify_command", project: null };
  for (const line of [
    "makiba config set notify_command '/a' --project x",
    "makiba config set other '/a'",
    "makiba config set notify_command '/b'",
    "makiba config set notify_command '/a'; rm x",
    "makiba config set notify_command $(x)",
    "makiba config set  notify_command '/a'",
    "makiba config set notify_command '/a",
    'makiba config set notify_command "/a"',
    "",
    undefined,
  ]) {
    assert.equal(settings.settingVector(line, e, "/a"), null, String(line));
  }
});

test("the screen draws one Settings button and none of the three fields, at every width and in a read error", async () => {
  for (const [width, fail] of [[null, false], [900, false], [1100, false], [1440, false], [1440, true]]) {
    const o = await open({ width, fail });
    const { texts, ids, fields } = o.screen.draw();
    assert.equal(ids.filter((x) => x === "side-settings").length, 1, `${width}`);
    assert.ok(texts.includes("Settings"));
    for (const f of FIELDS) assert.ok(!texts.includes(f), `${width}: ${f}`);
    assert.deepEqual(fields, []);
    const before = host.calls.length;
    await o.screen.press("side-settings");
    assert.equal(host.overlays.opened.length, 1);
    assert.equal(host.overlays.opened[0].kind, "dialog");
    assert.equal(host.overlays.opened[0].mod, "makiba-screen");
    assert.equal(host.calls.length, before, "the press runs nothing");
  }
  const ja = await open({ models: [model("ja")] });
  assert.ok(ja.screen.draw().texts.includes("設定"));
});

test("herdr-app's check opens nothing", async () => {
  const o = await open();
  host.setChecking(true);
  await o.screen.press("side-settings");
  host.setChecking(false);
  assert.deepEqual(host.overlays.opened, []);
});

test("the dialog draws the settings a person changes first, and the rest and the three fields once unfolded", async () => {
  for (const lang of ["en", "ja"]) {
    const o = await open({ models: [model(lang)] });
    const reads = o.reads();
    const d = await o.dialog();
    const s = RECORDED[lang];
    const names = (part) => s.groups.flatMap((g) => g[part].map((e) => e.name));
    let { texts } = d.draw();
    const at = [s.words.main, s.words.organization, ...s.groups[0].main.map((e) => e.name), "example", ...s.groups[1].main.map((e) => e.name)].map((x) => texts.indexOf(x));
    assert.ok(at.every((x, i) => x >= 0 && (i === 0 || x > at[i - 1])), `${lang}: ${at}`);
    for (const x of [...names("rest"), ...FIELDS]) assert.ok(!texts.includes(x), `${lang}: ${x} is folded`);
    await d.press("settings-rest");
    texts = d.draw().texts;
    for (const x of [...names("main"), ...names("rest"), ...FIELDS]) assert.ok(texts.includes(x), `${lang}: ${x}`);
    assert.equal(o.reads(), reads, "the dialog reads nothing itself");
    assert.deepEqual(o.runs(), []);
    await d.press("settings-close");
    assert.deepEqual(host.overlays.closed, ["overlay-1"]);
  }
});

test("with no settings to read, the dialog draws the three fields at once", async () => {
  const older = model("en", (_s, m) => delete m.settings);
  for (const o of [await open({ models: [older] }), await open({ fail: true }), await open({ models: [model("en", (_s, m) => (m.settings = 3))] })]) {
    const d = await o.dialog();
    const { texts, fields } = d.draw();
    for (const x of ["Settings", "Close", ...FIELDS]) assert.ok(texts.includes(x), x);
    assert.equal(fields.length, 2);
    assert.ok(!d.has("settings-rest"));
  }
});

test("a setting that loosens says so before it is sent, and only Send runs it, once", async () => {
  const o = await open({ models: [model("en", asking("every")), model("en", asking("fewest"))] });
  const d = await o.dialog();
  const warning = entryOf(RECORDED.en, "asking").choices[2].confirm_words;
  assert.ok(!d.draw().texts.includes(warning));
  await d.press(ASK("every"));
  assert.ok(!d.has("setting-send"), "the level in force changes nothing");
  await d.press(ASK("fewest"));
  assert.equal(d.draw().colors.get(warning), "#dc2626");
  await d.press("setting-cancel");
  assert.ok(!d.draw().texts.includes(warning));
  assert.deepEqual(o.runs(), []);
  await d.press(ASK("fewest"));
  const reads = o.reads();
  const redraws = d.cx.redraws;
  await d.press("setting-send");
  assert.deepEqual(o.runs(), [["config", "set", "asking", "fewest", "--project", "example"]]);
  assert.equal(o.reads(), reads + 1, "one read follows it");
  assert.ok(d.cx.redraws > redraws, "the dialog is redrawn");
  assert.equal(settings.findEntry(o.screen.view.settingsRead, "example/asking").choices[2].now, true);
  assert.ok(!d.draw().texts.includes(warning) && !d.has("setting-send"));
  for (const f of o.screen.cx.timers) f(o.screen.cx);
  await o.settle();
  assert.equal(o.runs().length, 1);
});

test("the entry of a loosening list says so too, and its text goes through the check", async () => {
  const o = await open();
  const d = await o.dialog();
  await d.press("settings-rest");
  await d.press(CHANGE("network_hosts", "example"));
  const e = entryOf(RECORDED.en, "network_hosts");
  const drawn = d.draw();
  assert.equal(drawn.colors.get(e.confirm_words), "#dc2626");
  const field = drawn.fields.find((f) => f.value() === e.value);
  assert.ok(field, "the field holds the value");
  field.edit("a.example.com,b.example.com");
  await d.press("setting-send");
  assert.deepEqual(o.runs().map((a) => a.slice(0, 2).join(" ")), ["screen confirm", "config set"]);
  assert.deepEqual(o.runs()[0].slice(4), ["--typed", "a.example.com,b.example.com"]);
  assert.deepEqual(o.runs()[1], ["config", "set", "network_hosts", "a.example.com,b.example.com", "--project", "example"]);
});

test("a typed value: cleared, with quotes, refused, and only where no shell reads it", async () => {
  const send = async (text, opts) => {
    const o = await open(opts);
    const d = await o.dialog();
    await d.press(CHANGE("notify_command"));
    d.draw().fields[0].edit(text);
    await d.press("setting-send");
    return { o, d, runs: o.runs() };
  };
  for (const text of ["", "/home/you/it's", '/home/you/my "own" notify']) assert.deepEqual((await send(text)).runs[1], ["config", "set", "notify_command", text], text);
  for (const text of ["-x", "a\u0007b", "x".repeat(2001)]) {
    const got = await send(text);
    assert.deepEqual(got.runs, [], JSON.stringify(text));
    assert.ok(got.d.draw().texts.includes("This can no longer be applied. Nothing was run."));
  }
  const shell = await send("/home/you/it's", { stored: { prefixText: '["ssh", "-e"]' } });
  assert.deepEqual(shell.runs, []);
  const wsl = await send("/home/you/it's", { stored: { prefixText: '["wsl.exe", "-e"]' } });
  assert.deepEqual(wsl.runs[1], ["-e", PROGRAM, "config", "set", "notify_command", "/home/you/it's"]);
});

test("a check that gives no line, or fails, runs nothing and says so, in both languages", async () => {
  const said = {
    en: ["This can no longer be applied. Nothing was run.", "Could not check, so nothing was run: no base"],
    ja: ["この内容はもう適用できません。何も実行していません。", "確認できなかったため、何も実行していません: no base"],
  };
  for (const lang of ["en", "ja"]) {
    for (const [i, answer] of [{ code: 0, stdout: '{"interface":2,"line":null}', stderr: "" }, { code: 6, stdout: "", stderr: "no base\n" }].entries()) {
      const o = await open({ models: [model(lang)] });
      const out = held();
      host.setConfirm(async () => {
        await out.p;
        return answer;
      });
      const d = await o.dialog();
      await d.press(CHANGE("notify_command"));
      await d.press("setting-send");
      assert.ok(d.draw().texts.includes({ en: "Checking…", ja: "確認中…" }[lang]));
      const redraws = d.cx.redraws;
      out.release();
      await o.settle();
      assert.ok(d.cx.redraws > redraws, "the dialog is redrawn when the check ends");
      assert.equal(d.draw().colors.get(said[lang][i]), "#dc2626", said[lang][i]);
      assert.equal(o.runs().length, 1);
    }
  }
});

test("a number is typed only when the model sends its confirm", async () => {
  let o = await open();
  let d = await o.dialog();
  assert.ok(d.draw().texts.includes("It cannot be changed here yet."));
  assert.ok(!d.has(CHANGE("max_concurrent_workers")));
  const number = (s) => Object.assign(entryOf(s, "max_concurrent_workers"), { confirm: { act: "setting", key: "max_concurrent_workers", project: null }, hint_words: "A whole number, 1 or more." });
  o = await open({ models: [model("en", number)] });
  host.setConfirm((text) => ({ code: 0, stdout: JSON.stringify({ interface: 2, line: `makiba config set max_concurrent_workers '${text}'` }), stderr: "" }));
  d = await o.dialog();
  await d.press(CHANGE("max_concurrent_workers"));
  d.draw().fields[0].edit("6");
  await d.press("setting-send");
  assert.deepEqual(o.runs()[1], ["config", "set", "max_concurrent_workers", "6"]);
});

test("a refusal shows makiba's line in the setting; nothing is tried again", async () => {
  const o = await open({ models: [model("en", asking("every"))] });
  host.setApprove(() => ({ code: 4, stdout: "", stderr: "makiba: denied: not yours\n" }));
  const d = await o.dialog();
  await d.press(ASK("flagged"));
  const redraws = d.cx.redraws;
  await d.press("setting-send");
  assert.ok(d.cx.redraws > redraws);
  assert.equal(d.draw().colors.get("makiba: denied: not yours"), "#dc2626");
  for (const f of o.screen.cx.timers) f(o.screen.cx);
  await o.settle();
  assert.equal(o.runs().length, 1);
  assert.ok(d.draw().texts.includes("makiba: denied: not yours"), "a read of the same keeps it");
  await d.press(ASK("flagged"));
  assert.ok(!d.draw().texts.includes("makiba: denied: not yours"));
});

test("the read after the change is taken though another act's confirmation is open, and one already out is not", async () => {
  const o = await open({ models: [model("en", asking("every")), model("en", asking("flagged"))] });
  const now = () => settings.findEntry(o.screen.view.settingsRead, "example/asking").choices.find((c) => c.now).value;
  o.screen.view.restartState = { ...o.screen.view.restartState, phase: "confirming" };
  const out = held();
  const d = await o.dialog();
  await d.press(ASK("flagged"));
  // A read is out when Send runs; it answers only after the run ended.
  host.holdRead(out.p);
  o.screen.view.readInPlace(o.screen.cx);
  await o.settle();
  const reads = o.reads();
  await d.press("setting-send");
  assert.equal(o.runs().length, 1);
  assert.equal(o.reads(), reads, "the read that is out is not doubled");
  assert.equal(now(), "every");
  out.release();
  await o.settle();
  assert.equal(o.reads(), reads + 1, "one more follows it");
  assert.equal(now(), "flagged");
});

test("a read that shows the setting another way withdraws its confirmation", async () => {
  const o = await open({ models: [model("en", asking("every"))] });
  const d = await o.dialog();
  await d.press(ASK("fewest"));
  host.setModels(JSON.stringify(model("en", asking("flagged"))));
  for (const f of o.screen.cx.timers) f(o.screen.cx);
  await o.settle();
  assert.ok(!d.has("setting-send"));
  o.screen.view.settingsEvent({ type: "send", text: "" }, o.screen.cx);
  await o.settle();
  assert.deepEqual(o.runs(), []);
});

test("closing the dialog drops its confirmation; a run goes on, and a reopened dialog starts no second one", async () => {
  const o = await open({ models: [model("en", asking("every"))] });
  let d = await o.dialog();
  await d.press(ASK("flagged"));
  await d.view.close(d.cx);
  assert.equal(o.screen.view.settingsState.phase, "idle");
  d = await o.dialog();
  const out = held();
  host.setApprove(async () => {
    await out.p;
    return { code: 4, stdout: "", stderr: "makiba: denied: late\n" };
  });
  await d.press(ASK("flagged"));
  await d.press("setting-send");
  assert.equal(o.runs().length, 1);
  await d.view.close(d.cx);
  const again = await o.dialog();
  for (const id of [ASK("every"), ASK("flagged"), ASK("fewest"), CHANGE("notify_command")]) assert.ok(!again.has(id), id);
  o.screen.view.settingsEvent({ type: "open", id: "example/asking", choice: "fewest" }, o.screen.cx);
  o.screen.view.settingsEvent({ type: "send", text: "" }, o.screen.cx);
  assert.equal(o.runs().length, 1);
  const redraws = d.cx.redraws;
  out.release();
  await o.settle();
  assert.equal(d.cx.redraws, redraws, "a closed dialog is not redrawn");
  assert.ok(again.draw().texts.includes("makiba: denied: late"));
});

test("no restart or update starts while a setting is sent, and no setting while one of them runs", async () => {
  const o = await open({ models: [model("en", asking("every"))] });
  const d = await o.dialog();
  const out = held();
  host.setApprove(async () => {
    await out.p;
    return ok();
  });
  await d.press(ASK("flagged"));
  const v = o.screen.view;
  assert.notEqual(v.state.update.offer, null);
  assert.ok(o.screen.has("update-open"));
  await d.press("setting-send");
  assert.ok(!o.screen.has("update-open"));
  v.updateEvent({ type: "press", offer: v.state.update.offer, settings: v.runSettings }, o.screen.cx);
  assert.equal(v.updateState.phase, "idle");
  v.restartEvent({ type: "press" }, o.screen.cx);
  v.restartEvent({ type: "yes" }, o.screen.cx);
  assert.equal(v.restartState.phase, "idle");
  out.release();
  await o.settle();
  assert.equal(o.runs().length, 1);

  const p = await open({ models: [model("en", asking("every"))] });
  const e = await p.dialog();
  await e.press(ASK("flagged"));
  assert.ok(e.has("setting-send"));
  const check = held();
  host.setConfirm(async () => {
    await check.p;
    return { code: 6, stdout: "", stderr: "no base\n" };
  });
  const w = p.screen.view;
  w.updateEvent({ type: "press", offer: w.state.update.offer, settings: w.runSettings }, p.screen.cx);
  let redraws = e.cx.redraws;
  w.updateEvent({ type: "send", typed: w.state.update.offer.id }, p.screen.cx);
  await p.settle();
  assert.ok(e.cx.redraws > redraws);
  assert.ok(!e.has("setting-send"), "the update is being checked");
  w.settingsEvent({ type: "send", text: "" }, p.screen.cx);
  assert.equal(p.runs().filter((a) => a[0] === "config").length, 0);
  redraws = e.cx.redraws;
  check.release();
  await p.settle();
  assert.ok(e.cx.redraws > redraws, "the dialog is redrawn when the check fails");
  assert.ok(e.has("setting-send"));
});

test("typing in the dialog's fields is kept and the next Refresh uses it; a machine too", async () => {
  const o = await open();
  const d = await o.dialog();
  await d.press("settings-rest");
  const [program, prefix] = d.draw().fields;
  assert.equal(program.value(), PROGRAM);
  program.edit("/abs/other");
  await o.settle();
  assert.equal(JSON.parse(o.store.value).program, "/abs/other");
  assert.ok(o.screen.draw().texts.includes("Settings changed: press Refresh to read makiba with them."));
  assert.equal(o.reads(), 1);
  prefix.edit('["wsl.exe", "-e"]');
  await o.settle();
  await d.press("machine-1");
  assert.deepEqual(JSON.parse(o.store.value), { program: "/abs/other", on: "other", prefixText: '["wsl.exe", "-e"]' });
  await o.screen.press("refresh");
  const last = host.calls.at(-1);
  assert.deepEqual([last.program, ...last.args], ["wsl.exe", "-e", "/abs/other", "screen", "model"]);
  assert.equal(last.opts.on, "other");
});

test("a change of the program while a typed value is checked sends nothing more", async () => {
  const o = await open();
  const d = await o.dialog();
  const out = held();
  host.setConfirm(async (text) => {
    await out.p;
    return CONFIRMS.find((c) => c.text === text).result;
  });
  await d.press(CHANGE("notify_command"));
  await d.press("setting-send");
  o.screen.view.connectionTyped("program", "/abs/other", o.screen.cx);
  out.release();
  await o.settle();
  assert.deepEqual(o.runs().map((a) => a[0]), ["screen"]);
});

test("a screen that closes closes its dialog, and nothing more is run through it", async () => {
  const o = await open({ models: [model("en", asking("every"))] });
  const d = await o.dialog();
  await d.press(ASK("flagged"));
  const token = host.overlays.opened[0].props.settings;
  await o.screen.view.close(o.screen.cx);
  assert.deepEqual(host.overlays.closed, ["overlay-1"]);
  assert.equal(settings.screenOf(token), null);
  await d.press("setting-send");
  o.screen.view.settingsEvent({ type: "send", text: "" }, o.screen.cx);
  await o.settle();
  assert.deepEqual(o.runs(), []);
  // A dialog whose screen is gone closes itself.
  const lost = new MakibaScreen();
  host.overlays.props = { settings: token, overlay: "overlay-9" };
  lost.init({}, o.screen.cx);
  host.overlays.props = {};
  assert.ok(host.overlays.closed.includes("overlay-9"));
  lost.render(o.screen.cx);
});

test("the keys: the cursor stands on Cancel when a confirmation opens, so a doubled Enter sends nothing", async () => {
  const o = await open({ models: [model("en", asking("every"))] });
  const d = await o.dialog();
  await d.press(ASK("fewest"));
  d.draw();
  const key = async (k) => {
    d.view.dialog.key({ key: k }, d.cx);
    await o.settle();
    d.draw();
  };
  await key("enter");
  assert.equal(o.screen.view.settingsState.phase, "idle", "Enter cancelled");
  await key("enter");
  await key("right");
  await key("enter");
  assert.deepEqual(o.runs(), [["config", "set", "asking", "fewest", "--project", "example"]]);
  d.view.dialog.tab(false, d.cx);
  assert.equal(o.runs().length, 1);
});

test("the memory: a read begun before the run ended is not taken, and Send checks the setting once more", () => {
  const read = (value) => settings.readSettings(model("en", asking(value)).model);
  const at = { read: read("every"), settings: { program: PROGRAM, on: null, prefix: [] }, held: false };
  const step = (s, event) => settings.settingsReduce(s, { ...at, ...event });
  let s = step(settings.SETTINGS_START, { type: "open", id: "example/asking", choice: "flagged" }).state;
  const stale = step(s, { type: "send", text: "", read: read("fewest") });
  assert.deepEqual([stale.state.phase, stale.commands], ["idle", []]);
  assert.deepEqual(step(s, { type: "send", text: "", held: true }).commands, []);
  s = step(s, { type: "read_start" }).state;
  assert.equal(settings.settingsTakes(s), true, "an open confirmation holds no read back");
  s = step(s, { type: "send", text: "" }).state;
  assert.equal(settings.settingsTakes(s), false, "a run is out");
  const done = step(s, { type: "done", n: s.n, ok: true, detail: "" });
  assert.deepEqual(done.commands, [], "a read is out");
  assert.equal(settings.settingsTakes(done.state), false, "it began before the run ended");
  const ended = step(done.state, { type: "read_end" });
  assert.deepEqual(ended.commands, [{ type: "read" }]);
  assert.equal(settings.settingsTakes(ended.state), true);
});
