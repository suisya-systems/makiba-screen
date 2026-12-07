// Drawing the pull requests band (Issue #30) from what prs.js
// readPullRequests() returns.
//
// This module imports nothing of herdr-app: main.js passes the element
// builders (gpui-kit's div, gpui-base's v_flex and h_flex) and the theme in
// `ui`, so tests/pull-requests.test.js can draw it under node with
// stand-ins.
//
// The heading, then the rows (all of them, with no box of their own: the
// column or the screen scrolls, Issue #134): the words (the
// blocked colour when the row's checks failed on an open pull request, else
// muted) with the row's control at the right end, then `ref · title` across
// the row (Issue #126), under it the model's
// said lines (merge state, merge order, "also under"; Issue #44) muted, and
// its marks of what the model does not word, in the blocked colour. With no
// row, the sentence for an empty list. The heading and that sentence are in
// the blocked colour only while they are marks. Each row's one control is
// "Open on GitHub" (Issue #109, pr-open.js), drawn through screen.control
// when the screen has one (the stand-in screens of the band's tests do
// not); a row whose repo or pr cannot be used has no control and draws its
// "Not opened: ..." lines in the blocked colour.
import { NOT_IN } from "./prs.js";
import { labelRow } from "./card-actions.js";
import { SPACE } from "./parts.js";
import { PR_OPEN_WORDS } from "./pr-open.js";

// Issue #65: the state's mark before the words, when the screen
// draws marks (the stand-ins of the tests do not).
function marked(screen, look, el, h_flex) {
  const m = typeof screen.mark === "function" ? screen.mark(look) : null;
  return m === null ? el : h_flex().min_w(0).gap(SPACE.rows).child(m).child(el);
}

/**
 * @param {{line: Function}} screen the MakibaScreen (its line())
 * @param {object} prs readPullRequests()'s result
 * @param {{div: Function, v_flex: Function, h_flex: Function, theme: object}} ui
 */
export function renderPullRequests(screen, prs, ui) {
  const { div, v_flex, h_flex, theme: t } = ui;
  if (!prs || prs.ok !== true) {
    const error = prs && typeof prs.error === "string" ? prs.error : "no reading";
    return screen.line(`${NOT_IN}pull_requests · ${error}`, t.blocked);
  }
  const controls = typeof screen.control === "function";
  const open = (r) => (controls && r.open && r.open.ok === true ? [screen.control(r.open.id, PR_OPEN_WORDS.open, false)] : []);
  const notOpened = (r) => (controls && r.open && r.open.ok === false ? r.open.why : []);
  // Issue #167: the fold at the end of `ref · title`, when the screen draws folds.
  const under = (i, el) => (typeof screen.prLines === "function" ? screen.prLines(i, el) : [el]);
  const row = (r, i) =>
    v_flex()
      .gap(SPACE.lines)
      .children(labelRow(h_flex, div, [marked(screen, r.look, screen.line(r.words, r.blocked ? t.blocked : t.muted), h_flex)], open(r)[0] ?? null))
      .children(under(i, screen.line(r.left, t.foreground)))
      .children((r.said || []).map((s) => screen.line(s, t.muted)))
      .children(r.marks.map((m) => screen.line(m, t.blocked)))
      .children(notOpened(r).map((m) => screen.line(m, t.blocked)));
  return v_flex()
    .gap(SPACE.rows)
    .child(
      div()
        .font_family("Geist Mono")
        .text_xs()
        .font_weight(600)
        .text_color(prs.headingMark === false ? t.foreground : t.blocked)
        .child(String(prs.heading)),
    )
    .children((prs.marks || []).map((m) => screen.line(m, t.blocked)))
    .when(prs.empty !== null, (el) => el.child(screen.line(prs.empty, prs.emptyMark === false ? t.muted : t.blocked)))
    .children(prs.rows.map(row));
}
