// The projects band's drawing (Issue #32): the lines projects.js
// projectsLines() gives, each span as plain text in its theme color.
import { div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { theme } from "herdr";
import { projectsLines } from "./projects.js";

export function projectsElement(projects) {
  const t = theme();
  return v_flex()
    .gap(2)
    .children(
      projectsLines(projects).map((spans) =>
        h_flex()
          .gap(6)
          .flex_wrap()
          .children(spans.map((s) => div().text_color(t[s.tone]).child(String(s.text)))),
      ),
    );
}
