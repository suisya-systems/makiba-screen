// The control that puts a failure line away (Issue #125): its word.
//
// Plain JavaScript with no herdr-app import, so it runs under node (see
// tests/outcome-dismiss.test.js). The word is the model's
// (model.outcome_words.dismiss); from a makiba that sends none, English.

/** The word with no model word. */
export const DISMISS_WORD = "Dismiss";

/** The word of the Dismiss control for one model. */
export function dismissWord(model) {
  const words = model !== null && typeof model === "object" ? model.outcome_words : null;
  const w = words !== null && typeof words === "object" ? words.dismiss : null;
  return typeof w === "string" && w !== "" ? w : DISMISS_WORD;
}
