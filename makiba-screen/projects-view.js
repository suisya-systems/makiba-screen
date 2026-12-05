// The projects band's drawing (Issue #32): the lines projects.js
// projectsLines() gives, each span as plain text in its theme color.
import { div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { theme as hostTheme } from "herdr";
import { screenTheme } from "./look.js";

function theme() {
  return screenTheme(hostTheme());
}
import { projectsLines } from "./projects.js";
import { lookOf, markColor } from "./look.js";

// Issue #65: a project's needs-you words (its accent span) in a
// pill of the accent; a proposal line (after "↳") with the proposed mark.
export function span(s, i, spans, t) {
  if (s.tone === "accent") {
    return div().flex_none().px(8).rounded_full().bg(t.accent_ground).text_color(t.accent_foreground).child(String(s.text));
  }
  const words = div().min_w(0).text_color(t[s.tone]).child(String(s.text));
  if (i === 1 && spans[0] && spans[0].text === "↳") {
    return h_flex().min_w(0).gap(4).child(div().flex_none().text_color(markColor("proposed", t)).child(lookOf("proposed").mark)).child(words);
  }
  return words;
}

export function projectsElement(projects) {
  const t = theme();
  return v_flex()
    .gap(2)
    .children(
      projectsLines(projects).map((spans) =>
        h_flex()
          .gap(6)
          .flex_wrap()
          .children(spans.map((s, i) => span(s, i, spans, t))),
      ),
    );
}
