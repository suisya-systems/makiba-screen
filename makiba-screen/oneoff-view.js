// The one-off tasks part's view (Issue #29): draws what oneoff.js
// readOneOff() returns. It reads nothing and runs nothing; the history
// control of a row is the screen's own, passed in (Issue #207).
import { div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { theme as hostTheme } from "herdr";
import { screenTheme } from "./look.js";
import { SPACE } from "./parts.js";

function theme() {
  return screenTheme(hostTheme());
}
import { TONE_COLORS } from "./oneoff.js";
import { lookOf, markColor, oneOffLook } from "./look.js";

// Issue #65: the state's mark before the words.
function marked(key, el, t) {
  const look = lookOf(key);
  if (look === null) return el;
  return h_flex().min_w(0).gap(SPACE.rows).child(div().flex_none().text_color(markColor(key, t)).child(look.mark)).child(el);
}

// Model text as plain text (never markdown), wrapping in the panel's width.
function line(text, color) {
  return div().text_color(color).child(String(text));
}

/**
 * The heading with the count, then each row in the model's order: ref ·
 * title · task_id, the words in the tone's colour (needs you in the theme's
 * accent, else the foreground) with the age at the right, the kind's words
 * as a quiet label, the history control's words as `history(row)` gives
 * them (the control, and what stands under the row), and the marks of what
 * the model does not send; an empty list is said by the model's words or its
 * mark, an unreadable part by its error. `under(i, el)` puts row i's summary
 * fold at the end of its first line (Issue #167).
 */
export function renderOneOff(oneOff, under = (_i, el) => [el], history = (r) => ({ control: line(r.history, theme().muted), lines: [] })) {
  const t = theme();
  if (!oneOff || oneOff.ok !== true) {
    return line(`one_off: ${oneOff && typeof oneOff.error === "string" ? oneOff.error : "unreadable"}`, t.blocked);
  }
  return v_flex()
    .gap(SPACE.rows)
    .child(div().font_family("Geist Mono").text_xs().font_weight(600).text_color(t.foreground).child(String(oneOff.heading)))
    .when(oneOff.empty !== null, (el) => el.child(line(oneOff.empty, t.muted)))
    .children(
      oneOff.rows.map((r, i) => {
        // The summary fold's control first, then the history's: the keys walk
        // the controls in the order they are made, which is the drawn order.
        const first = under(i, line(r.text, r.words === null ? (t[TONE_COLORS[r.tone]] ?? t.foreground) : t.foreground));
        const past = r.history === null ? null : history(r);
        return v_flex()
          .gap(SPACE.lines)
          .children(first)
          .when(r.words !== null, (el) =>
            el.child(
              h_flex()
                .gap(SPACE.pieces)
                .justify_between()
                .child(marked(oneOffLook(r.tone), line(r.words, (t[TONE_COLORS[r.tone]] ?? t.foreground)), t))
                .when(r.age !== null, (row) => row.child(line(r.age, t.muted))),
            ),
          )
          .when(r.kind !== null || r.history !== null, (el) =>
            el.child(
              h_flex()
                .gap(SPACE.pieces)
                .when(r.kind !== null, (row) => row.child(line(r.kind, t.muted)))
                .when(past !== null, (row) => row.child(past.control)),
            ),
          )
          .children(past === null ? [] : past.lines)
          .children(r.marks.map((m) => line(m, t.muted)));
      }),
    );
}
