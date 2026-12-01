// The one-off tasks part's view (Issue #29): draws what oneoff.js
// readOneOff() returns. It reads nothing, runs nothing and adds no control.
import { div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { theme } from "herdr";
import { TONE_COLORS } from "./oneoff.js";

// Model text as plain text (never markdown), wrapping in the panel's width.
function line(text, color) {
  return div().text_color(color).child(String(text));
}

/**
 * The heading with the count, then each row in the model's order: ref ·
 * title · task_id, the words in the tone's colour (needs you in the theme's
 * accent, else the foreground) with the age at the right, the kind's words
 * and the history control's words as quiet labels (no press, no send), and
 * the marks of what the model does not send; an empty list is said by the
 * model's words or its mark, an unreadable part by its error.
 */
export function renderOneOff(oneOff) {
  const t = theme();
  if (!oneOff || oneOff.ok !== true) {
    return line(`one_off: ${oneOff && typeof oneOff.error === "string" ? oneOff.error : "unreadable"}`, t.blocked);
  }
  return v_flex()
    .gap(4)
    .child(div().font_semibold().child(String(oneOff.heading)))
    .when(oneOff.empty !== null, (el) => el.child(line(oneOff.empty, t.muted)))
    .children(
      oneOff.rows.map((r) =>
        v_flex()
          .gap(2)
          .child(line(r.text, r.words === null ? (t[TONE_COLORS[r.tone]] ?? t.foreground) : t.foreground))
          .when(r.words !== null, (el) =>
            el.child(
              h_flex()
                .gap(8)
                .justify_between()
                .child(line(r.words, (t[TONE_COLORS[r.tone]] ?? t.foreground)))
                .when(r.age !== null, (row) => row.child(line(r.age, t.muted))),
            ),
          )
          .when(r.kind !== null || r.history !== null, (el) =>
            el.child(
              h_flex()
                .gap(8)
                .when(r.kind !== null, (row) => row.child(line(r.kind, t.muted)))
                .when(r.history !== null, (row) => row.child(line(r.history, t.muted))),
            ),
          )
          .children(r.marks.map((m) => line(m, t.muted))),
      ),
    );
}
