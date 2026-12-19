// Issue #213: a proposed range can be turned down. Its waiting card has
// "Turn it down"; the press opens a confirmation and runs nothing; "Turn down
// now" reads the model once more and, only if the range is still proposed
// with the same read, runs `makiba range end <id> --reason <constant>
// --if-proposed` once (Issue #216: makiba refuses it for a range no longer
// proposed, and the refusal is shown).
// Then the card is gone from what waits for the person. Drawn by main.js
// through the stand-in, at one column and at 1440 px.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

register("./range-end-stand-in/loader.mjs", import.meta.url);
const host = await import("./range-end-stand-in/host.mjs");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");

const recorded = (lang) => JSON.parse(readFileSync(new URL(`./fixtures/model-range-approve-eaa95bb-${lang}.json`, import.meta.url), "utf8"));
const THEME = { foreground: "#000000", muted: "#666666", blocked: "#aa0000", border: "#cccccc", background: "#ffffff", hover: "#eeeeee" };
const PROGRAM = "/abs/stand-in-makiba";
const ID = 118;
const REASON = "turned-down-by-the-person-on-the-screen";
const END = [PROGRAM, "range", "end", String(ID), "--reason", REASON, "--if-proposed"];
const READ = [PROGRAM, "screen", "model"];
const WIDTHS = [null, 1440];
const WORDS = {
  en: {
    button: "Turn it down",
    title: `Turn down range ${ID}`,
    says: "The proposal ends and stops waiting for you.",
    cancel: "Cancel",
    send: "Turn down now",
    checking: `Checking range ${ID}…`,
    running: `Turning down range ${ID}…`,
    ok: `Turned down range ${ID}.`,
    failed: "Could not turn it down: ",
    changed: `Range ${ID} changed since it was shown: nothing was run.`,
    unread: `Could not check range ${ID}, so nothing was run: `,
    approve: "Approve exactly this",
  },
  ja: {
    button: "見送る",
    title: `範囲 #${ID} を見送る`,
    says: "この提案を終了し、承認待ちから外します。",
    cancel: "キャンセル",
    send: "今すぐ見送る",
    checking: `範囲 #${ID} を確認しています…`,
    running: `範囲 #${ID} を見送っています…`,
    ok: `範囲 #${ID} を見送りました。`,
    failed: "見送れませんでした: ",
    changed: `範囲 #${ID} は表示した内容から変わったため、何もしていません。`,
    unread: `範囲 #${ID} を確認できないため、何もしていません: `,
    approve: "この内容で承認する",
  },
};

const rangeOf = (d, id) => d.model.ranges.find((g) => g.id === id);
const changedModel = (d, change) => {
  const x = structuredClone(d);
  change(rangeOf(x, ID), x.model);
  return JSON.stringify(x);
};
const ended = (d) => changedModel(d, (g) => Object.assign(g, { status: "ended", approve: null, proposal: null }));

async function open(d, width, answers = {}) {
  host.setMakiba({ model: JSON.stringify(d), after: ended(d), ...answers });
  host.setTheme(THEME);
  host.calls.length = 0;
  host.inputs.length = 0;
  host.keyboard.holder = null;
  globalThis.localStorage = { getItem: () => JSON.stringify({ program: PROGRAM, prefixText: "" }), setItem() {} };
  const spawned = [];
  const cx = {
    notify() {},
    focus_handle: () => host.focusHandle(),
    timer: { every() {} },
    bind_keys() {},
    stop_propagation() {},
    spawn(f) {
      spawned.push(f(cx));
    },
  };
  host.setCx(cx);
  const screen = new MakibaScreen();
  screen.init({}, cx);
  // The first task spawned waits on herdr-app's next command forever.
  let done = 1;
  const settle = async () => {
    while (done < spawned.length) {
      const now = spawned.length;
      await Promise.all(spawned.slice(done, now));
      done = now;
    }
  };
  await settle();
  screen.screenWidth = width;
  const render = () => {
    host.drawn.byId.clear();
    host.drawn.keyDown.length = 0;
    host.drawn.actions.clear();
    return screen.render(cx);
  };
  const click = (id) => {
    const f = host.drawn.byId.get(`control-${id}`);
    assert.equal(typeof f, "function", `${id} is drawn with a click handler`);
    f({}, cx);
  };
  render();
  host.calls.length = 0;
  return { screen, settle, render, click };
}

const count = (root, s) => host.placedTexts(root).filter((x) => x === s).length;
const countStart = (root, s) => host.placedTexts(root).filter((x) => x.startsWith(s)).length;
const has = (id) => host.drawn.byId.has(`control-${id}`);
const runs = () => host.calls.map((c) => [c.program, ...c.args]);
const ends = () => runs().filter((r) => r[1] === "range");

// The monospace command is drawn one character per element.
const drawnText = (root) => host.placedTexts(root).join("");

// Press "Turn it down", then "Turn down now", and wait for the runs.
async function turnDown(s) {
  s.click(`range-end:${ID}`);
  s.render();
  s.click("range-end-send");
  await s.settle();
  return s.render();
}

for (const lang of ["en", "ja"]) {
  for (const width of WIDTHS) {
    const W = WORDS[lang];

    test(`${lang}, width ${width}: turned down from its card, the range ends and its card is gone`, async () => {
      const s = await open(recorded(lang), width);
      let root = s.render();
      assert.ok(has(`range-end:${ID}`), "the proposed range's card has the control");
      assert.equal(count(root, W.button), 1, "drawn once");

      s.click(`range-end:${ID}`);
      root = s.render();
      assert.deepEqual(runs(), [], "the first press runs nothing");
      for (const line of [W.title, W.says, W.cancel, W.send]) assert.equal(count(root, line), 1, `${line} drawn once`);
      assert.ok(drawnText(root).includes(`makibarangeend${ID}--reason${REASON}--if-proposed`), "the command is shown");

      s.click("range-end-send");
      root = s.render();
      assert.equal(count(root, W.checking), 1);
      assert.ok(!has("range-end-send") && !has(`range-end:${ID}`) && !has(`range-approve:${ID}`), "no other press while it is out");
      await s.settle();
      root = s.render();

      assert.deepEqual(runs(), [READ, END, READ], "read, end once, read");
      assert.equal(count(root, W.approve), 0, "the card is gone from what waits");
      assert.ok(!has(`range-end:${ID}`) && !has(`range-approve:${ID}`));
      assert.equal(count(root, W.ok), 2, "the outcome above the ranges and in the foot");
    });

    test(`${lang}, width ${width}: Cancel runs nothing`, async () => {
      const s = await open(recorded(lang), width);
      s.click(`range-end:${ID}`);
      s.render();
      s.click("range-end-cancel");
      const root = s.render();
      assert.equal(count(root, W.says), 0);
      assert.ok(has(`range-end:${ID}`));
      assert.deepEqual(runs(), []);
    });

    test(`${lang}, width ${width}: a range no longer proposed, or read again, is not ended`, async () => {
      const d = recorded(lang);
      const changes = [
        changedModel(d, (g) => Object.assign(g, { status: "active", approve: null, proposal: null })),
        changedModel(d, (g) => {
          g.proposal.read_id += 1;
          g.approve.confirm.read_id += 1;
        }),
        changedModel(d, (g, m) => {
          m.ranges = m.ranges.filter((x) => x !== g);
          m.others = m.others.filter((x) => x !== ID);
        }),
      ];
      for (const now of changes) {
        const s = await open(d, width);
        s.click(`range-end:${ID}`);
        s.render();
        host.setMakiba({ model: now });
        s.click("range-end-send");
        await s.settle();
        const root = s.render();
        assert.deepEqual(ends(), [], "nothing is ended");
        assert.ok(count(root, W.changed) >= 1, "and the screen says so");
        assert.equal(count(root, W.ok), 0);
      }
    });

    test(`${lang}, width ${width}: a check that cannot be read ends nothing`, async () => {
      const s = await open(recorded(lang), width);
      s.click(`range-end:${ID}`);
      s.render();
      host.setMakiba({ model: "", read: () => ({ code: 1, stdout: "", stderr: "makiba: no\n" }) });
      s.click("range-end-send");
      await s.settle();
      const root = s.render();
      assert.deepEqual(ends(), []);
      assert.ok(countStart(root, W.unread) >= 1);
    });

    test(`${lang}, width ${width}: makiba's refusal is shown in the card, which stays`, async () => {
      const d = recorded(lang);
      const refused = `makiba: range ${ID} has ended already`;
      const s = await open(d, width, { after: null, end: () => ({ code: 5, stdout: "", stderr: `${refused}\n` }) });
      const root = await turnDown(s);
      assert.deepEqual(ends(), [END], "run once, not retried");
      assert.equal(count(root, `${W.failed}${refused}`), 2, "in the card and in the foot");
      assert.ok(has(`range-end:${ID}`));
      assert.equal(count(root, W.approve), 1);
    });
  }
}

test("the other confirmation closes: one act at a time", async () => {
  const s = await open(recorded("en"), null);
  s.click(`range-approve:${ID}`);
  s.render();
  s.click(`range-end:${ID}`);
  let root = s.render();
  assert.equal(count(root, "Send approval"), 0, "the approval's confirmation closed");
  assert.equal(count(root, "Turn down now"), 1);
  s.click(`range-approve:${ID}`);
  root = s.render();
  assert.equal(count(root, "Turn down now"), 0, "and the other way round");
  assert.equal(count(root, "Send approval"), 1);
  assert.deepEqual(runs(), []);
});
