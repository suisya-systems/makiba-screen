// Drawing the views band (Issue #31): the rows views.js viewsRows() lays
// out, one element per row, the count on the right in plain figures. The
// rows are plain text (never markdown) and are not controls: no id, no
// click. This is the one column's drawing; in columns the sidebar draws
// the views as controls (Issue #63, main.js renderViewEntries).
import { div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { viewsRows } from "./views.js";

function text(p) {
  return div().text_color(p.color).child(String(p.text));
}

/**
 * @param {object} views what views.js readViews() returned
 * @param {Record<string, string>} t herdr's theme() colours
 */
export function viewsElement(views, t) {
  return v_flex()
    .gap(2)
    .children(
      viewsRows(views, t).map((r) => {
        if (r.heading) return text(r.left).font_semibold();
        if (r.right === null) return text(r.left);
        return h_flex().justify_between().gap(8).child(text(r.left)).child(text(r.right));
      }),
    );
}
