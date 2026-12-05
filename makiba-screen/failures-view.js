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
// controls. A control that presses (act.ask_look, failures.js) is the
// screen's own control (screen.control), so the keys reach it and its press
// goes through pressControl, the screen's one send path. The others are
// labels with no click and no place in the keys' list. Under the rows, the
// fold lines (failures.js fold: "N more" muted, "N stuck (...)" and any mark
// blocked). A null heading draws no heading.

// Issue #65: the state's mark before the words, when the screen
// draws marks (the stand-ins of the tests do not).
function marked(screen, look, el, h_flex) {
  const m = typeof screen.mark === "function" ? screen.mark(look) : null;
  return m === null ? el : h_flex().min_w(0).gap(4).child(m).child(el);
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
  const label = (text) =>
    div().px(8).py(4).rounded(4).border(1).border_color(t.border).text_color(t.muted).child(String(text));
  const row = (r) => {
    const color = r.blocked ? t.blocked : t.foreground;
    return v_flex()
      .gap(2)
      .when(r.head !== null, (el) => el.child(marked(screen, r.blocked ? "unattended" : "failed", screen.line(r.head, color), h_flex)))
      .when(r.text !== null, (el) => el.child(screen.line(r.text, color)))
      .children(r.marks.map((m) => screen.line(m, t.blocked)))
      .when(r.reason !== null, (el) => el.child(screen.line(r.reason, t.muted)))
      .when(r.controls.length > 0, (el) =>
        el.child(
          h_flex()
            .gap(4)
            .flex_wrap()
            .items_center()
            .children(r.controls.map((c) => (c.press !== null ? screen.control(c.press, c.label, false) : label(c.label)))),
        ),
      );
  };
  return v_flex()
    .gap(4)
    .p(10)
    .rounded_lg()
    .border(1)
    .border_color(t.border)
    .when(typeof t.background === "string", (el) => el.bg(t.background))
    .when(failures.heading !== null, (el) =>
      el.child(marked(screen, "failed", div().font_family("Geist Mono").text_xs().font_weight(600).text_color(t.blocked).child(String(failures.heading)), h_flex)),
    )
    .children(failures.rows.map(row))
    .children(failures.fold.map((l) => screen.line(l.text, l.tone === "blocked" ? t.blocked : t.muted)));
}
