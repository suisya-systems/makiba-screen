// Drawing the pull requests band (Issue #30) from what prs.js
// readPullRequests() returns.
//
// This module imports nothing of herdr-app: main.js passes the element
// builders (gpui-kit's div, gpui-base's v_flex and h_flex) and the theme in
// `ui`, so tests/pull-requests.test.js can draw it under node with
// stand-ins.
//
// The heading, then the rows (more than boxes.js PR_BOX_ROWS in a box of
// fixed height that scrolls, Issue #74; fewer with no box): `ref · title` at the
// left, the words at the right (the blocked colour when the row's checks
// failed on an open pull request, else muted), under the row the model's
// said lines (merge state, merge order, "also under"; Issue #44) muted, and
// its marks of what the model does not word, in the blocked colour. With no
// row, the sentence for an empty list. The heading and that sentence are in
// the blocked colour only while they are marks. Each row's one control is
// "Open on GitHub" (Issue #109, pr-open.js), drawn through screen.control
// when the screen has one (the stand-in screens of the band's tests do
// not); a row whose repo or pr cannot be used has no control and draws its
// "Not opened: ..." lines in the blocked colour.
import { NOT_IN } from "./prs.js";
import { PR_OPEN_WORDS } from "./pr-open.js";
import { prRowsBoxed } from "./boxes.js";

// Issue #65: the state's mark before the words, when the screen
// draws marks (the stand-ins of the tests do not).
function marked(screen, look, el, h_flex) {
  const m = typeof screen.mark === "function" ? screen.mark(look) : null;
  return m === null ? el : h_flex().min_w(0).gap(4).child(m).child(el);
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
  const row = (r) =>
    v_flex()
      .gap(2)
      .child(
        h_flex()
          .gap(8)
          .justify_between()
          .items_center()
          .child(screen.line(r.left, t.foreground))
          .child(marked(screen, r.look, screen.line(r.words, r.blocked ? t.blocked : t.muted), h_flex))
          .children(open(r)),
      )
      .children((r.said || []).map((s) => screen.line(s, t.muted)))
      .children(r.marks.map((m) => screen.line(m, t.blocked)))
      .children(notOpened(r).map((m) => screen.line(m, t.blocked)));
  return v_flex()
    .gap(4)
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
    // A box capped by max_h alone never scrolls on the host (Issue #66).
    .when(prRowsBoxed(prs), (el) => el.child(v_flex().id("pr-rows").gap(4).h(320).overflow_y_scrollbar().children(prs.rows.map(row))))
    .when(!prRowsBoxed(prs), (el) => el.children(prs.rows.map(row)));
}
