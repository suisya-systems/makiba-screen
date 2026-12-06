// Opening a pull request's page from its row (Issue #109).
//
// Plain JavaScript with no herdr-app import, so it runs under node (see
// tests/pr-open.test.js). prs.js gives each pull_requests row prPage()'s
// result; main.js and prs-view.js draw the row's "Open on GitHub" control
// from it, or its "Not opened: ..." lines; main.js's pressControl hands a
// press to openPress(), whose openUrl is gpui-kit's cx.open_url.
//
// The URL is built from the row's own `repo` and `pr` only, and only when
// `repo` is exactly OWNER/NAME in GitHub's name characters and `pr` is a
// positive whole number (a JSON number). At the press the row is found
// again in the shown model by its repo and number, and the URL is built
// again from it: a URL kept from the draw is never opened. The press sends
// nothing to makiba and runs no verb.

/** The screen's own words (the model sends none for this), approved with #109's design. */
export const PR_OPEN_WORDS = Object.freeze({
  open: "Open on GitHub",
  notOpened: "Not opened: ",
});

const REPO = /^[A-Za-z0-9][A-Za-z0-9-]{0,38}\/[A-Za-z0-9._-]{1,100}$/;
const ID = /^pr-open:(.+)#([1-9][0-9]{0,15})$/;

function isPlainObject(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

/** Whether `v` is exactly OWNER/NAME: GitHub name characters, one slash, no "..". */
export function isRepo(v) {
  if (typeof v !== "string" || !REPO.test(v)) return false;
  const name = v.slice(v.indexOf("/") + 1);
  return name !== "." && !name.includes("..");
}

/** Whether `v` is a pull request number: a positive safe integer (a JSON number). */
export function isPr(v) {
  return Number.isSafeInteger(v) && v > 0;
}

// A value as written, on one line (control characters become spaces).
function value(v) {
  if (v === undefined) return "(absent)";
  let s;
  try {
    s = typeof v === "string" ? JSON.stringify(v) : String(JSON.stringify(v) ?? v);
  } catch {
    s = String(v);
  }
  return s.replace(/[\u0000-\u001f\u007f]/g, " ");
}

/**
 * The page of a pull_requests row: its URL and control id, or the lines
 * that say why it is not opened (one per field that cannot be used).
 * @returns {{ok: true, url: string, id: string} | {ok: false, why: string[]}}
 */
export function prPage(row) {
  const W = PR_OPEN_WORDS.notOpened;
  if (!isPlainObject(row)) return { ok: false, why: [`${W}row is not a record`] };
  const repo = Object.hasOwn(row, "repo") ? row.repo : undefined;
  const pr = Object.hasOwn(row, "pr") ? row.pr : undefined;
  const why = [];
  if (!isRepo(repo)) why.push(`${W}repo is not OWNER/NAME · ${value(repo)}`);
  if (!isPr(pr)) why.push(`${W}pr is not a positive whole number · ${value(pr)}`);
  if (why.length > 0) return { ok: false, why };
  return { ok: true, url: `https://github.com/${repo}/pull/${pr}`, id: `pr-open:${repo}#${pr}` };
}

/** The press of a control id `pr-open:<repo>#<pr>`: {repo, pr}, or null for any other id. */
export function prOpenAction(id) {
  if (typeof id !== "string") return null;
  const m = ID.exec(id);
  if (!m) return null;
  const pr = Number(m[2]);
  if (!isRepo(m[1]) || !isPr(pr)) return null;
  return { repo: m[1], pr };
}

/**
 * A press: the first of `rows` (the shown model's pull_requests) whose own
 * repo and pr are the pressed ones, its page built again, and openUrl
 * called once with it. A row that is gone or no longer valid opens nothing.
 * @returns {{opened: string|null}}
 */
export function openPress(action, rows, openUrl) {
  if (!action || !Array.isArray(rows)) return { opened: null };
  const row = rows.find((r) => isPlainObject(r) && Object.hasOwn(r, "repo") && Object.hasOwn(r, "pr") && r.repo === action.repo && r.pr === action.pr);
  if (row === undefined) return { opened: null };
  const page = prPage(row);
  if (!page.ok) return { opened: null };
  openUrl(page.url);
  return { opened: page.url };
}
