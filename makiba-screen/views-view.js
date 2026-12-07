// Drawing the views band (Issue #31): the rows views.js viewsRows() lays
// out, one element per row, the count on the right in plain figures. The
// rows are plain text (never markdown) and are not controls (no id, no
// click), except the lines that open a list (Issue #107). This is the one column's drawing; in columns the sidebar draws
// the views as controls (Issue #63, main.js renderViewEntries).
import { div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { viewsRows } from "./views.js";
import { theme as hostTheme } from "herdr";
import { screenTheme } from "./look.js";
import { SPACE, roundLabel } from "./parts.js";

function theme() {
  return screenTheme(hostTheme());
}
import { lookOf, markColor } from "./look.js";

// Issue #65: a needs-you mark is the filled round label; another
// state's words follow its mark in the state's colour.
function text(p) {
  const t = theme();
  if (p.look === "needs_you") {
    return roundLabel(div(), t, "filled").child(String(p.text));
  }
  const look = p.look ? lookOf(p.look) : null;
  const words = div().min_w(0).text_color(p.color).child(String(p.text));
  if (look === null) return words;
  return h_flex().min_w(0).gap(SPACE.rows).child(div().flex_none().text_color(markColor(p.look, t)).child(look.mark)).child(words);
}

/**
 * @param {object} views what views.js readViews() returned
 * @param {Record<string, string>} t herdr's theme() colours
 * @param {(row: object) => object} drawList draws a row that opens a list
 */
export function viewsElement(views, t, drawList) {
  return v_flex()
    .gap(SPACE.lines)
    .children(
      viewsRows(views, t).map((r) => {
        if (r.heading) return div().font_family("Geist Mono").text_xs().font_weight(600).text_color(theme().foreground).child(String(r.left.text));
        if (r.list) return drawList(r);
        if (r.right === null) return text(r.left);
        return h_flex().justify_between().gap(SPACE.pieces).child(text(r.left)).child(text(r.right));
      }),
    );
}
