// Drawing the failures band (Issue #27) from what failures.js readFailures()
// returns.
//
// This module imports nothing of herdr-app: main.js passes the element
// builders (gpui-kit's div, gpui-base's v_flex and h_flex) and the theme in
// `ui`, so tests/failures.test.js can draw it under node with stand-ins.
//
// A row: `ref · title`, then `words · who_words · age`, both in the blocked
// colour only when the row is unattended; the marks of what the frame could
// not read, in the blocked colour; the reason, muted; then the row's
// controls at the right (Issue #126). A control that presses (act.ask_look, failures.js) is the
// screen's own control (screen.control), so the keys reach it and its press
// goes through pressControl, the screen's one send path. act.history is the
// screen's history control where the screen has one (Issue #207), with what
// stands under the row. The others are labels with no click and no place in
// the keys' list. Under the rows, the
// fold lines (failures.js fold: "N more" muted, "N stuck (...)" and any mark
// blocked). A null heading draws no heading.

import { actionRow } from "./card-actions.js";
import { SPACE, card } from "./parts.js";

// Issue #65: the state's mark before the words, when the screen
// draws marks (the stand-ins of the tests do not).
function marked(screen, look, el, h_flex) {
  const m = typeof screen.mark === "function" ? screen.mark(look) : null;
  return m === null ? el : h_flex().min_w(0).gap(SPACE.rows).child(m).child(el);
}

/**
 * @param {{control: Function, line: Function}} screen the MakibaScreen (its control() and line())
 * @param {object} failures readFailures()'s result
 * @param {{div: Function, v_flex: Function, h_flex: Function, theme: object}} ui
 */
export function renderFailures(screen, failures, ui) {
  const { div, v_flex, h_flex, theme: t } = ui;
  if (!failures || failures.ok !== true) {
    const error = failures && typeof failures.error === "string" ? failures.error : "no reading";
    return screen.line(`Failures unreadable: ${error}`, t.blocked);
  }
  if (failures.hidden) return div();
  const label = (text) => div().text_color(t.muted).child(String(text));
  // Issue #167: the fold at the end of the row's first line, when the screen
  // draws folds (the stand-ins of the tests do not).
  const under = (i, el) => (typeof screen.failureLines === "function" ? screen.failureLines(i, el) : el === null ? [] : [el]);
  // Issue #207: the history control, when the screen makes one (the
  // stand-ins of the tests do not).
  const past = (c) => (c.task !== undefined && typeof screen.historyButton === "function" ? screen.historyButton("fail", c.task, c.label) : null);
  const under_row = (r) => (typeof screen.historyUnder === "function" ? r.controls.flatMap((c) => (c.task !== undefined ? screen.historyUnder("fail", c.task) : [])) : []);
  const row = (r, i) => {
    const color = r.blocked ? t.blocked : t.foreground;
    return v_flex()
      .gap(SPACE.lines)
      .children(under(i, r.head === null ? null : marked(screen, r.blocked ? "unattended" : "failed", screen.line(r.head, color), h_flex)))
      .when(r.text !== null, (el) => el.child(screen.line(r.text, color)))
      .children(r.marks.map((m) => screen.line(m, t.blocked)))
      .when(r.reason !== null, (el) => el.child(screen.line(r.reason, t.muted)))
      .children(actionRow(h_flex, r.controls.map((c) => (c.press !== null ? screen.control(c.press, c.label, false) : (past(c) ?? label(c.label))))))
      .children(under_row(r));
  };
  return card(v_flex(), t)
    .gap(SPACE.rows)
    .when(failures.heading !== null, (el) =>
      el.child(marked(screen, "failed", div().font_family("Geist Mono").text_xs().font_weight(600).text_color(t.blocked).child(String(failures.heading)), h_flex)),
    )
    .children(failures.rows.map(row))
    .children(failures.fold.map((l) => screen.line(l.text, l.tone === "blocked" ? t.blocked : t.muted)));
}
