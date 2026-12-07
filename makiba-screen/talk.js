// Writing to the secretary (Issue #137): "Discuss it first" on an answer
// card and "Ask to change it" on a range open a field under them; only its
// Send, with a text in the field, sends.
//
// Plain JavaScript with no herdr-app import, so it runs under node. main.js
// feeds talkReduce its events, draws what talkDraw returns and sends what
// it gives through send.js, which checks the message again.
import { bodyMessage, cleanBody, BODY_CAP } from "./send.js";

/** The screen's own words (the model sends none for these). */
export const TALK_WORDS = Object.freeze({
  en: Object.freeze({ send: "Send", cancel: "Cancel", empty: "Write your message first.", long: "Too long: at most 2,000 characters.", sending: "Sending…" }),
  ja: Object.freeze({ send: "送る", cancel: "キャンセル", empty: "先に本文を書いてください。", long: "長すぎます。2,000 文字までです。", sending: "送っています…" }),
});

/** No field open; `gone`: the target left the model while its message is out; `drafts` holds what was written for a target left for another. */
export const TALK_START = Object.freeze({ phase: "idle", target: null, note: null, gone: false, n: 0, drafts: Object.freeze({}) });

const keyOf = (t) => `${t.kind}:${t.n}`;

/** The press of a drawn control of the field, or null. */
export function talkAction(id) {
  return id === "talk-send" ? "send" : id === "talk-cancel" ? "cancel" : null;
}

// Closed, with the drafts but the target's own.
function closed(s) {
  const drafts = { ...s.drafts };
  if (s.target !== null) delete drafts[keyOf(s.target)];
  return { ...s, phase: "idle", target: null, note: null, drafts };
}

/**
 * The field's memory (lost on restart). Events:
 * - open {target: {kind, n}, text}: the field under that control; `text`, in
 *   the field now, is kept as the draft of the target it leaves. `fill` is
 *   the text to put in the field, or null when it is already open there.
 * - send {template, text}: the one message to send, or a note and nothing.
 * - done {n, ok}: sent closes the field and gives `sent`, its target; not
 *   sent leaves it open with its text, unless its target is gone.
 * - leave {text}: closes it and keeps `text` as its target's draft.
 * - cancel: closes it and drops its text.
 * - read {live}: a model was read; closes it when live(target) is false (while
 *   its message is out: at that message's end, if it was not sent).
 * - settings_changed: closes it and drops every draft.
 * @returns {{state: object, message: object|null, fill: string|null, sent: object|null}}
 */
export function talkReduce(state, event) {
  const s = state;
  const out = (next, more = {}) => ({ state: next, message: null, fill: null, sent: null, ...more });
  switch (event.type) {
    case "open": {
      if (s.phase === "sending") return out(s);
      if (s.target !== null && keyOf(s.target) === keyOf(event.target)) return out(s);
      const drafts = { ...s.drafts };
      if (s.target !== null) drafts[keyOf(s.target)] = event.text;
      const k = keyOf(event.target);
      return out({ ...s, phase: "confirming", target: event.target, note: null, drafts }, { fill: Object.hasOwn(drafts, k) ? drafts[k] : "" });
    }
    case "leave":
      if (s.phase !== "confirming") return out(s);
      return out({ ...s, phase: "idle", target: null, note: null, drafts: { ...s.drafts, [keyOf(s.target)]: event.text } });
    case "send": {
      if (s.phase !== "confirming") return out(s);
      const body = cleanBody(event.text);
      if (body === "") return out({ ...s, note: "empty" });
      if (body.length > BODY_CAP) return out({ ...s, note: "long" });
      const message = bodyMessage(event.template, body);
      if (message === null) return out(s);
      return out({ ...s, phase: "sending", note: null, gone: false, n: s.n + 1 }, { message });
    }
    case "done":
      if (s.phase !== "sending" || event.n !== s.n) return out(s);
      return event.ok === true ? out(closed(s), { sent: s.target }) : out(s.gone ? closed(s) : { ...s, phase: "confirming" });
    case "cancel":
      return s.phase === "confirming" ? out(closed(s)) : out(s);
    case "read":
      if (s.phase === "sending") return out({ ...s, gone: !event.live(s.target) });
      return s.phase === "confirming" && !event.live(s.target) ? out(closed(s)) : out(s);
    case "settings_changed":
      return out({ ...TALK_START, n: s.n });
    default:
      return out(s);
  }
}

/** What is drawn under one control: null, the line while a send is out, or the field. */
export function talkDraw(state, kind, n, lang) {
  if (state.target === null || state.target.kind !== kind || state.target.n !== n) return null;
  const w = TALK_WORDS[lang];
  if (state.phase === "sending") return { kind: "line", text: w.sending };
  return {
    kind: "field",
    note: state.note === null ? null : w[state.note],
    controls: [
      { id: "talk-cancel", words: w.cancel },
      { id: "talk-send", words: w.send },
    ],
  };
}
