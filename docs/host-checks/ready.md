# Ready part

The ready part (Issue #15). To see the ready part, use the stand-in
(stand-in.md) with `tests/fixtures/model-interface-2-answers-ranges.json`
(a recording of makiba's screen model with escalated entries, ranges and
95 ready rows).

1. Under the range rows, the model's heading for the part (for example
   "95 Issues, not yet approved"), then one row per Issue in the model's
   order: "<ref> · <title> · <size>", its reason muted below, and a button
   with the model's words ("Ask to start"; the record name `ready.ask`
   where the model gives none). The rows scroll in their own box (about
   320 px high); under it, the model's words for the entries not listed
   (for example "52 more entries not listed"). `ready — not drawn yet` is
   no longer in the list of parts.
2. Pressing "Ask to start" opens nothing; it sends "Please take up
   <OWNER/NAME>#<N>." for that row to the secretary (see send.md, check
   1), the screen scrolls up to the secretary's line, and after the send
   the secretary's line reads "Secretary: conv.sent_only" as after an ask
   (cards-and-ranges.md, check 5).
3. Keyboard: the ready buttons come last in the order of
   cards-and-ranges.md, check 6, after the ranges' `range.change`, top to
   bottom. Shift-Tab from the first control reaches the last ready row:
   the rows' box scrolls so that row and its bold border are in view, and
   Enter on it sends its line as in 2. Tab and Left/Right through the rows
   keep the bordered row in view inside the box. The screen itself does
   not follow the cursor: with the box scrolled out of the screen, scroll
   the screen to see it.
