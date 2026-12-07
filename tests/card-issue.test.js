// Issue #117: an answer card and a merge card name the Issue their task works
// on (`issue` {repo, number, title} on the entry, makiba#1437). An entry with
// no `issue` draws as before; one that cannot be read draws no Issue and a
// mark. A card whose title makiba put in the person's words (`original`,
// makiba#1532) names the Issue by OWNER/NAME#N alone. Drawn by main.js through the stand-in, at one column and at 1440 px,
// in English and in Japanese.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";
import { scrub } from "../reference/makiba/scrub.js";

register("./range-waiting-stand-in/loader.mjs", import.meta.url);
const host = await import("./range-waiting-stand-in/host.mjs");
const { default: MakibaScreen } = await import("../makiba-screen/main.js");

const THEME = { foreground: "#000000", muted: "#666666", blocked: "#aa0000", border: "#cccccc", background: "#ffffff", hover: "#eeeeee" };
const read = (name) => JSON.parse(readFileSync(new URL(`./fixtures/${name}.json`, import.meta.url), "utf8"));
const REPO = "example-org/loom";
const TITLE = { en: "Name the Issue on the card", ja: "カードに Issue を表示する" };
const ISSUE = { repo: REPO, number: 117 };

// The rows fixture of `lang` (one answer, entry 402) with one merge entry;
// `change` gets both entries.
function model(lang, change) {
  const d = read(`model-interface-2-rows-${lang}`);
  d.model.merges = [structuredClone(read("model-merges-c51dc2f-en").model.merges[0])];
  const [answer] = d.model.answers.entries;
  const [merge] = d.model.merges;
  merge.project = answer.project;
  change(answer, merge);
  return d;
}

// The screen after its first read: `texts()` is every text it draws, in
// order; `press(id)` clicks a drawn control.
async function open(d, width) {
  host.setModels(JSON.stringify(d));
  host.setTheme(THEME);
  globalThis.localStorage = { getItem: () => JSON.stringify({ program: "/abs/stand-in-makiba", prefixText: "" }), setItem() {} };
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
  for (let done = 1; done < spawned.length; ) {
    const now = spawned.length;
    await Promise.all(spawned.slice(done, now));
    done = now;
  }
  screen.screenWidth = width;
  const texts = () => {
    host.drawn.byId.clear();
    return host.placedTexts(screen.render(cx));
  };
  const press = (id) => {
    const click = host.drawn.byId.get(`control-${id}`);
    assert.ok(click, `control ${id} is drawn`);
    click({}, cx);
  };
  return { texts, press };
}

const drawn = async (d, width) => (await open(d, width)).texts();

const count = (texts, part) => texts.filter((x) => x.includes(part)).length;
const marks = (texts) => texts.filter((x) => /^(not readable|not in the model): .*\.issue(\.|$)/.test(x));

const MALFORMED = [
  ["issue is text", () => "example-org/loom#117", "not readable: AT.issue"],
  ["issue is null", () => null, "not readable: AT.issue"],
  ["number is text", (t) => ({ ...ISSUE, title: t, number: "117" }), "not readable: AT.issue.number"],
  ["number is 0", (t) => ({ ...ISSUE, title: t, number: 0 }), "not readable: AT.issue.number"],
  ["repo is not OWNER/NAME", (t) => ({ ...ISSUE, title: t, repo: "loom" }), "not readable: AT.issue.repo"],
  ["title is a number", () => ({ ...ISSUE, title: 5 }), "not readable: AT.issue.title"],
  ["title is not sent", () => ({ ...ISSUE }), "not in the model: AT.issue.title"],
];

// A merge entry with makiba's card words (Issue #123): the pull request's
// title is in the card's bold line.
const PR_TITLE = "Weave the long selvedge";
const card = () => ({ title: PR_TITLE, ask_words: "Merge #1217?", gate_words: "Gate words", warnings_words: "2 warnings", reason_words: "The gate's full text" });

// The re-recording this task commits: the secretary's row is makiba's own
// words, so scrub.js keeps it and never rewrites that word elsewhere.
test("scrub keeps the secretary's row as makiba's words", () => {
  const out = scrub({ model: { conv: { row: { title: "窓口", detail: "端末 secretary" }, words: { sent: "窓口 が作業中" } } } });
  assert.deepEqual(out.model.conv, { row: { title: "窓口", detail: "端末 secretary" }, words: { sent: "窓口 が作業中" } });
});

for (const lang of ["en", "ja"]) {
  for (const width of [null, 1440]) {
    const at = `${lang}, width ${width}`;
    for (const [where, rows] of [["rows", true], ["no rows", false]]) {
      const strip = (answer, merge) => {
        if (rows) return;
        delete answer.row;
        delete merge.row;
      };

      test(`${at}, ${where}: each card names its Issue with the title`, async () => {
        const texts = await drawn(
          model(lang, (answer, merge) => {
            strip(answer, merge);
            answer.issue = { ...ISSUE, title: TITLE[lang] };
            merge.issue = { ...ISSUE, number: 118, title: `${TITLE[lang]} 2` };
          }),
          width,
        );
        assert.equal(count(texts, `Issue ${REPO}#117 · ${TITLE[lang]}`), 1);
        assert.equal(count(texts, `Issue ${REPO}#118 · ${TITLE[lang]} 2`), 1);
        assert.deepEqual(marks(texts), []);
      });

      test(`${at}, ${where}: an entry with no Issue draws as before`, async () => {
        const texts = await drawn(model(lang, strip), width);
        assert.equal(count(texts, "Issue example-org/"), 0);
        assert.deepEqual(marks(texts), []);
      });

      for (const [name, issue, mark] of MALFORMED) {
        test(`${at}, ${where}: ${name}: no Issue is drawn, and a mark`, async () => {
          const plain = await drawn(model(lang, strip), width);
          const texts = await drawn(
            model(lang, (answer, merge) => {
              strip(answer, merge);
              answer.issue = issue(TITLE[lang]);
              merge.issue = issue(TITLE[lang]);
            }),
            width,
          );
          const want = ["answers.entries[0]", "merges[0]"].map((x) => mark.replace("AT", x));
          assert.deepEqual(marks(texts).sort(), want.sort());
          // Nothing else of either card changes, and no part of the Issue shows.
          assert.deepEqual(texts.filter((x) => !want.includes(x)), plain);
        });
      }
    }

    for (const [where, rows] of [["rows", true], ["no rows", false]]) {
      const withCard = (title) =>
        model(lang, (_answer, merge) => {
          if (!rows) delete merge.row;
          merge.card = card();
          merge.issue = { ...ISSUE, number: 118, title };
        });

      test(`${at}, ${where}, card words: the Issue stays while the confirmation is open and after it closes`, async () => {
        const line = `Issue ${REPO}#118 · ${TITLE[lang]}`;
        const screen = await open(withCard(TITLE[lang]), width);
        const before = screen.texts();
        assert.equal(count(before, line), 1);
        screen.press("merge-approve:512");
        const during = screen.texts();
        assert.ok(host.drawn.byId.has("control-merge-send"), "the confirmation is open");
        assert.equal(count(during, line), 1);
        screen.press("merge-cancel");
        assert.equal(count(screen.texts(), line), 1);
      });

      test(`${at}, ${where}, card words: a title the bold line already says is not drawn twice`, async () => {
        const texts = await drawn(withCard(PR_TITLE), width);
        assert.equal(texts.filter((x) => x === `Issue ${REPO}#118`).length, 1);
        assert.equal(count(texts, `#118 · ${PR_TITLE}`), 0);
      });
    }

    // makiba#1532 sets `original` on an answer entry, on either entry's
    // `issue`, or on a merge entry's `card`.
    const ORIGINAL = "The English title";
    const PLACES = [
      ["the answer entry", 117, (answer) => (answer.original = ORIGINAL)],
      ["the answer's issue", 117, (answer) => (answer.issue.original = ORIGINAL)],
      ["the merge's issue", 118, (_answer, merge) => (merge.issue.original = ORIGINAL)],
      ["the merge's card", 118, (_answer, merge) => (merge.card.original = ORIGINAL)],
    ];
    for (const [place, number, set] of PLACES) {
      for (const [where, rows] of [["rows", true], ["no rows", false]]) {
        test(`${at}, ${where}: original on ${place}: the line holds no title`, async () => {
          const texts = await drawn(
            model(lang, (answer, merge) => {
              if (!rows) {
                delete answer.row;
                delete merge.row;
              }
              answer.issue = { ...ISSUE, title: TITLE[lang] };
              merge.card = card();
              merge.issue = { ...ISSUE, number: 118, title: TITLE[lang] };
              set(answer, merge);
            }),
            width,
          );
          const other = number === 117 ? 118 : 117;
          assert.deepEqual(
            texts.filter((x) => x.startsWith("Issue example-org/")).sort(),
            [`Issue ${REPO}#${number}`, `Issue ${REPO}#${other} · ${TITLE[lang]}`].sort(),
          );
          assert.deepEqual(marks(texts), []);
        });
      }
    }

    test(`${at}: a title the card's own title already says is not drawn twice`, async () => {
      let title;
      const texts = await drawn(
        model(lang, (answer) => {
          title = answer.row.title;
          answer.issue = { ...ISSUE, title };
        }),
        width,
      );
      assert.equal(texts.filter((x) => x === `Issue ${REPO}#117`).length, 1);
      assert.equal(count(texts, `#117 · ${title}`), 0);
    });

    test(`${at}: no title recorded, or no GitHub repository: the rest is still named`, async () => {
      const texts = await drawn(
        model(lang, (answer, merge) => {
          answer.issue = { ...ISSUE, title: null };
          merge.issue = { repo: null, number: 118, title: TITLE[lang] };
        }),
        width,
      );
      assert.equal(texts.filter((x) => x === `Issue ${REPO}#117`).length, 1);
      assert.equal(texts.filter((x) => x === `Issue #118 · ${TITLE[lang]}`).length, 1);
      assert.deepEqual(marks(texts), []);
    });
  }
}
