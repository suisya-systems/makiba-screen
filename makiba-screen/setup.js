// Registering a new repository on the person's press (Issue #112): the
// proposals of `makiba setup` (model.setups, makiba#1426, #1580).
//
// Plain JavaScript with no herdr-app import, so it runs under node (see
// tests/setup.test.js). main.js draws what readSetups and setupDraw give,
// feeds setupReduce its events and runs the commands it gives through
// createSetupRunner, with herdr's exec.
//
// Two vectors, both through the makiba program, the prefix and the machine of
// `makiba screen model` (answer.js planVerb), with the settings copied at the
// press:
//   1. `screen confirm --control <C>`, read-only: C is built here from the
//      snapshot's checked slug and read;
//   2. only when (1) gave exactly `makiba setup <repo> --slug <slug> --read
//      <read>` for the snapshot: those words after `makiba`, then the one
//      constant `--yes`.
// No other argument, no shell line. One run at a time, never retried; nothing
// runs on render, refresh, timer or focus.
import { planVerb } from "./answer.js";
import { modelLanguage } from "./hand-merges.js";
import { readCheck } from "./merge-approve.js";
import { exitDetail, rejectionDetail } from "./send.js";

/** The check's cap in ms (as acts.js ACT_TIMEOUT_MS). */
export const SETUP_CHECK_TIMEOUT_MS = 60000;
/** The apply's cap in ms (as restart.js RESTART_TIMEOUT_MS). */
export const SETUP_RUN_TIMEOUT_MS = 120000;

/**
 * The screen's own words (the model sends the button's, the reasons and the
 * notes). `tag` is what the model's rows say in the other cards' filled tag;
 * a proposal has no row to send it.
 */
export const SETUP_WORDS = Object.freeze({
  en: Object.freeze({
    tag: "Needs you",
    title: "New repository to register",
    repo: "Repository",
    project: "Project",
    owner: "Owner",
    hosts: "Network hosts",
    notes: "Notes",
    none: "none",
    ask: "Register this repository as shown above?",
    cancel: "Cancel",
    send: "Register",
    checking: "Checking…",
    running: "Registering…",
    ok: (repo) => `Registered ${repo}.`,
    gone: "This can no longer be applied. Nothing was run.",
    checkFailed: "Could not check, so nothing was run: ",
    failed: "Registration failed: ",
  }),
  ja: Object.freeze({
    tag: "判断待ち",
    title: "新しいリポジトリの登録",
    repo: "リポジトリ",
    project: "プロジェクト",
    owner: "オーナー",
    hosts: "接続先ホスト",
    notes: "補足",
    none: "なし",
    ask: "上の内容でこのリポジトリを登録しますか？",
    cancel: "キャンセル",
    send: "登録する",
    checking: "確認中…",
    running: "登録中…",
    ok: (repo) => `${repo} を登録しました。`,
    gone: "この内容はもう適用できません。何も実行していません。",
    checkFailed: "確認できなかったため、何も実行していません: ",
    failed: "登録に失敗しました: ",
  }),
});

// A slug, and each side of a repository's one "/", as makiba checks them.
const NAME = /^[A-Za-z0-9._][A-Za-z0-9._-]*$/;

function isPlainObject(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

function isText(v) {
  return typeof v === "string" && v !== "";
}

function isName(v) {
  return typeof v === "string" && NAME.test(v);
}

function isRepo(v) {
  if (typeof v !== "string") return false;
  const parts = v.split("/");
  return parts.length === 2 && parts.every(isName);
}

function isRead(v) {
  return Number.isSafeInteger(v) && v >= 0;
}

// One entry as what is drawn, with a mark for each field that cannot be
// read; `whole` is false when anything that would be applied is not drawn.
function readEntry(e, i) {
  const at = `setups[${i}]`;
  const out = { repo: null, slug: null, read: null, owner: null, hosts: [], noHosts: false, notes: [], marks: [], whole: false };
  if (!isPlainObject(e)) return { ...out, marks: [`not readable: ${at}`] };
  const marks = [];
  const bad = (k) => marks.push(`${Object.hasOwn(e, k.split(/[.[]/)[0]) ? "not readable" : "not in the model"}: ${at}.${k}`);
  if (isRepo(e.repo)) out.repo = e.repo;
  else bad("repo");
  if (isName(e.slug)) out.slug = e.slug;
  else if (e.slug !== null) bad("slug");
  if (isRead(e.read)) out.read = e.read;
  else bad("read");
  const o = e.owner;
  if (isPlainObject(o) && isText(o.name) && isText(o.reason)) out.owner = Object.freeze({ name: o.name, reason: o.reason });
  else if (o !== null) bad("owner");
  // "none" is said only of a list makiba sent empty.
  out.noHosts = Array.isArray(e.hosts) && e.hosts.length === 0;
  if (!Array.isArray(e.hosts)) bad("hosts");
  else
    e.hosts.forEach((h, k) => {
      if (isPlainObject(h) && isText(h.host) && isText(h.reason)) out.hosts.push(Object.freeze({ host: h.host, reason: h.reason }));
      else marks.push(`not readable: ${at}.hosts[${k}]`);
    });
  if (!Array.isArray(e.notes)) bad("notes");
  else
    e.notes.forEach((n, k) => {
      if (isText(n)) out.notes.push(n);
      else marks.push(`not readable: ${at}.notes[${k}]`);
    });
  return { ...out, marks, whole: marks.length === 0 };
}

// The approve control of a wholly read entry, or the field that cannot be read.
function badControl(a, card) {
  if (!isPlainObject(a)) return "approve";
  if (a.key !== "setup.approve") return "approve.key";
  if (!isText(a.words)) return "approve.words";
  if (a.line !== null) return "approve.line";
  const c = a.confirm;
  if (!isPlainObject(c)) return "approve.confirm";
  if (c.act !== "setup") return "approve.confirm.act";
  if (card.slug === null || c.id !== card.slug) return "approve.confirm.id";
  if (c.read_id !== card.read) return "approve.confirm.read_id";
  return null;
}

/**
 * The proposals of model.setups, in the model's order: what each card draws,
 * its marks, and its offer (null when it cannot be approved). `approve: null`
 * is makiba's answer: no offer and no mark. A model without `setups` has
 * none.
 * @returns {{ok: true, lang: "en"|"ja", cards: object[]} | {ok: false, error: string}}
 */
export function readSetups(model) {
  const lang = modelLanguage(model);
  if (!isPlainObject(model) || !Object.hasOwn(model, "setups")) return { ok: true, lang, cards: [] };
  if (!Array.isArray(model.setups)) return { ok: false, error: "not readable: setups" };
  const entries = model.setups.map(readEntry);
  const cards = entries.map((c, i) => {
    const e = model.setups[i];
    const card = { ...c, offer: null };
    if (!isPlainObject(e)) return card;
    if (c.repo !== null && entries.filter((x) => x.repo === c.repo).length > 1) {
      return { ...card, marks: [...c.marks, `not readable: setups[${i}].repo`] };
    }
    if (!c.whole || e.approve === null) return card;
    const bad = badControl(e.approve, c);
    if (bad !== null) return { ...card, marks: [`not readable: setups[${i}].${bad}`] };
    const offer = Object.freeze({
      lang,
      repo: c.repo,
      slug: c.slug,
      read: c.read,
      owner: c.owner,
      hosts: Object.freeze([...c.hosts]),
      noHosts: c.noHosts,
      notes: Object.freeze([...c.notes]),
      words: e.approve.words,
    });
    return { ...card, offer };
  });
  return { ok: true, lang, cards };
}

/** The offer for one repository, or null. */
export function setupOffer(read, repo) {
  if (!read || read.ok !== true) return null;
  return read.cards.find((c) => c.repo === repo && c.offer !== null)?.offer ?? null;
}

/**
 * What a card says of a proposal (a card of readSetups, or the snapshot):
 * the fields in order, each a label and its values with their reasons.
 * @returns {{label: string, values: {text: string, reason: string|null}[]}[]}
 */
export function setupFields(entry, lang) {
  const W = SETUP_WORDS[lang] ?? SETUP_WORDS.en;
  const one = (text, reason = null) => ({ text, reason });
  const out = [];
  if (entry.repo !== null) out.push({ label: W.repo, values: [one(entry.repo)] });
  if (entry.slug !== null) out.push({ label: W.project, values: [one(entry.slug)] });
  if (entry.owner !== null) out.push({ label: W.owner, values: [one(entry.owner.name, entry.owner.reason)] });
  const hosts = entry.noHosts ? [one(W.none)] : entry.hosts.map((h) => one(h.host, h.reason));
  if (hosts.length > 0) out.push({ label: W.hosts, values: hosts });
  if (entry.notes.length > 0) out.push({ label: W.notes, values: entry.notes.map((n) => one(n)) });
  return out;
}

function isOffer(o) {
  return (
    isPlainObject(o) &&
    isRepo(o.repo) &&
    isName(o.slug) &&
    isRead(o.read) &&
    isText(o.words) &&
    Array.isArray(o.hosts) &&
    Array.isArray(o.notes)
  );
}

/** Whether two offers show and apply the same thing. */
export function sameOffer(a, b) {
  return isOffer(a) && isOffer(b) && JSON.stringify(a) === JSON.stringify(b);
}

/** The line `makiba screen confirm` must give for a snapshot. */
export function setupLine(snap) {
  return `makiba setup ${snap.repo} --slug ${snap.slug} --read ${snap.read}`;
}

/** The control passed to `makiba screen confirm`, built from the snapshot. */
export function setupControl(snap) {
  return JSON.stringify({ key: "setup.approve", confirm: { act: "setup", id: snap.slug, read_id: snap.read } });
}

/** The check's arguments after the makiba program, or null. */
export function setupCheckVector(snap) {
  return isOffer(snap) ? ["screen", "confirm", "--control", setupControl(snap)] : null;
}

/** The apply's arguments after the makiba program, from the checked line, or null. */
export function setupApplyVector(line, snap) {
  if (!isOffer(snap) || line !== setupLine(snap)) return null;
  return [...line.split(" ").slice(1), "--yes"];
}

function isCheckVector(args) {
  if (!Array.isArray(args) || args.length !== 4 || args[0] !== "screen" || args[1] !== "confirm" || args[2] !== "--control") return false;
  let c;
  try {
    c = JSON.parse(args[3]);
  } catch {
    return false;
  }
  return c?.key === "setup.approve" && c.confirm?.act === "setup" && isName(c.confirm.id) && isRead(c.confirm.read_id);
}

function isApplyVector(args) {
  return (
    Array.isArray(args) &&
    args.length === 7 &&
    args[0] === "setup" &&
    isRepo(args[1]) &&
    args[2] === "--slug" &&
    isName(args[3]) &&
    args[4] === "--read" &&
    /^[0-9]+$/.test(args[5]) &&
    args[6] === "--yes"
  );
}

/**
 * The two runs, each once per call, never a retry, with the snapshot's copy
 * of the settings.
 */
export function createSetupRunner({ exec }) {
  const go = async (settings, args, timeout) => {
    const plan = planVerb(settings, [...args]);
    if (!plan.ok) return { rejected: plan.error };
    const opts = { timeout };
    if (plan.run.on !== null) opts.on = plan.run.on;
    try {
      return { result: await exec(plan.run.program, plan.run.args, opts) };
    } catch (err) {
      return { rejected: rejectionDetail(err && typeof err.message === "string" ? err.message : String(err)) };
    }
  };
  return {
    async check(settings, args) {
      if (!isCheckVector(args)) return { ok: false, detail: "not a check the screen runs" };
      const got = await go(settings, args, SETUP_CHECK_TIMEOUT_MS);
      return "rejected" in got ? { ok: false, detail: got.rejected } : readCheck(got.result);
    },
    async run(settings, args) {
      if (!isApplyVector(args)) return { ok: false, detail: "not an apply the screen runs" };
      const got = await go(settings, args, SETUP_RUN_TIMEOUT_MS);
      if ("rejected" in got) return { ok: false, detail: got.rejected };
      const r = got.result;
      if (!!r && r.code === 0) return { ok: true, detail: "" };
      // stderr's first line, never stdout.
      return { ok: false, detail: exitDetail({ code: r && r.code, stderr: r && r.stderr, stdout: "" }) };
    },
  };
}

const PRESS = /^setup-approve:(.+)$/;

/** The reducer event of a drawn control's id, or null. */
export function setupAction(id) {
  if (typeof id !== "string") return null;
  if (id === "setup-cancel") return { type: "cancel" };
  if (id === "setup-send") return { type: "send" };
  const m = PRESS.exec(id);
  return m ? { type: "press", repo: m[1] } : null;
}

export const SETUP_START = Object.freeze({
  phase: "idle",
  snap: null,
  settings: null,
  snapRevision: null,
  n: null,
  nextN: 1,
  revision: 0,
  shown: null,
  // Issue #121: as merge-approve.js.
  shownWait: 0,
  shownLater: false,
  readOut: false,
  readQueued: false,
});

const NO_SHOWN = Object.freeze({ shown: null, shownWait: 0, shownLater: false });

/** Whether a check or a run is out. */
export function setupBusy(state) {
  const s = state || SETUP_START;
  return s.phase === "checking" || s.phase === "running";
}

function closed(s) {
  return { ...s, phase: "idle", snap: null, settings: null, snapRevision: null, n: null };
}

// The act ended (a refused check or the run): its outcome, and the one read after.
function ended(s, outcome) {
  const base = closed(s);
  if (s.snapRevision !== s.revision) return { state: base, commands: [] };
  const shown = { ...outcome, repo: s.snap.repo, lang: s.snap.lang };
  if (s.readOut) return { state: { ...base, shown, shownWait: 2, shownLater: false, readQueued: true }, commands: [] };
  return { state: { ...base, shown, shownWait: 1, shownLater: false }, commands: [{ type: "read" }] };
}

/** The memory; its events are merge-approve.js mergeApproveReduce's, with no typed text. */
export function setupReduce(state, event) {
  const s = state || SETUP_START;
  const none = { state: s, commands: [] };
  if (!event || typeof event !== "object") return none;
  switch (event.type) {
    case "press": {
      if (setupBusy(s) || event.otherBusy === true || !isOffer(event.offer) || !isPlainObject(event.settings)) return none;
      const v = event.settings;
      const settings = Object.freeze({ program: v.program, on: v.on === undefined ? null : v.on, prefix: Array.isArray(v.prefix) ? [...v.prefix] : v.prefix });
      return { state: { ...s, phase: "confirming", snap: event.offer, settings, snapRevision: s.revision, n: null, ...NO_SHOWN }, commands: [] };
    }
    case "cancel":
      return s.phase === "confirming" ? { state: closed(s), commands: [] } : none;
    case "send": {
      if (s.phase !== "confirming" || event.otherBusy === true || s.snapRevision !== s.revision) return none;
      const n = s.nextN;
      return { state: { ...s, phase: "checking", n, nextN: n + 1 }, commands: [{ type: "check", n, settings: s.settings, args: setupCheckVector(s.snap) }] };
    }
    case "checked": {
      if (s.phase !== "checking" || event.n !== s.n || s.snapRevision !== s.revision) return none;
      if (event.ok !== true) return ended(s, { ok: false, kind: "check_failed", detail: String(event.detail ?? "") });
      const args = setupApplyVector(event.line, s.snap);
      if (args === null) return ended(s, { ok: false, kind: "gone", detail: "" });
      if (event.otherBusy === true) return { state: closed(s), commands: [] };
      return { state: { ...s, phase: "running" }, commands: [{ type: "run", n: s.n, settings: s.settings, args }] };
    }
    case "done": {
      if (s.phase !== "running" || event.n !== s.n) return none;
      return ended(s, event.ok === true ? { ok: true, kind: "ok", detail: "" } : { ok: false, kind: "failed", detail: String(event.detail ?? "") });
    }
    case "read_start":
      return { state: { ...s, readOut: true, shownLater: s.shownLater || (s.shown !== null && s.shownWait === 0) }, commands: [] };
    case "read_end": {
      const shownWait = Math.max(0, s.shownWait - 1);
      if (s.readQueued) return { state: { ...s, readOut: false, readQueued: false, shownWait }, commands: [{ type: "read" }] };
      return { state: { ...s, readOut: false, shownWait }, commands: [] };
    }
    case "seen": {
      const sh = s.shown;
      if (!sh || sh.ok !== true || s.shownLater !== true || !Array.isArray(event.repos) || event.repos.includes(sh.repo)) return none;
      return { state: { ...s, ...NO_SHOWN }, commands: [] };
    }
    case "read": {
      if (s.phase !== "confirming" && s.phase !== "checking") return none;
      const offer = setupOffer(event.read, s.snap.repo);
      return offer !== null && sameOffer(offer, s.snap) ? none : { state: closed(s), commands: [] };
    }
    case "settings_changed": {
      const open = s.phase === "confirming" || s.phase === "checking";
      return { state: { ...(open ? closed(s) : s), revision: s.revision + 1, ...NO_SHOWN, readQueued: false }, commands: [] };
    }
    default:
      return none;
  }
}

/** The repositories the model lists (for `seen`), or null when it cannot be read. */
export function setupRepos(model) {
  const r = readSetups(model);
  return r.ok ? r.cards.map((c) => c.repo) : null;
}

/**
 * What one card draws for the act: null, the button, the confirmation (the
 * snapshot, its question, Cancel then Register), or the snapshot with the
 * line while a check or the run is out.
 */
export function setupDraw(state, repo, offer, otherBusy = false) {
  const s = state || SETUP_START;
  const mine = s.snap !== null && s.snap.repo === repo;
  if (mine) {
    const W = SETUP_WORDS[s.snap.lang];
    if (s.phase === "checking") return { kind: "line", snap: s.snap, text: W.checking };
    if (s.phase === "running") return { kind: "line", snap: s.snap, text: W.running };
    if (s.phase === "confirming") {
      return { kind: "confirm", snap: s.snap, text: W.ask, controls: [{ id: "setup-cancel", words: W.cancel }, { id: "setup-send", words: W.send }] };
    }
  }
  if (setupBusy(s) || otherBusy || !isOffer(offer) || offer.repo !== repo) return null;
  return { kind: "button", control: { id: `setup-approve:${repo}`, words: offer.words } };
}

/** Where the last outcome is drawn, besides the foot: "card", "top" or null. */
export function setupShownPlace(shown, drawnRepos) {
  if (!shown) return null;
  return drawnRepos.includes(shown.repo) ? "card" : "top";
}

/** The outcome line of the last act, or null. */
export function setupShownText(shown) {
  if (!shown) return null;
  const W = SETUP_WORDS[shown.lang] ?? SETUP_WORDS.en;
  if (shown.kind === "ok") return W.ok(shown.repo);
  if (shown.kind === "gone") return W.gone;
  if (shown.kind === "check_failed") return `${W.checkFailed}${shown.detail}`;
  return `${W.failed}${shown.detail}`;
}
