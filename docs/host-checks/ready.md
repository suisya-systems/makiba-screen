# Ready part

The ready part (Issue #15). To see the ready part, use the stand-in
(stand-in.md) with `tests/fixtures/model-interface-2-answers-ranges.json`
(a recording of makiba's screen model with escalated entries, ranges and
95 ready rows).

1. Under the range rows, the model's heading for the part (for example
   "95 Issues, not yet approved"), then one row per Issue in the model's
   order: "<ref> · <title> · <size>", its reason muted below, and a button
   with the model's words ("Ask to start"; the record name `ready.ask`
   where the model gives none). With more than six rows, the rows scroll
   in their own box, 320 px high (Issue #66); under it, the model's words
   for the entries not listed (for example "52 more entries not listed").
   `ready — not drawn yet` is no longer in the list of parts.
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
4. The rows' box (Issue #66), at the opening width: put the pointer over
   the ready rows and turn the wheel down. The rows move inside the box
   while the heading above it stays put, and the box keeps its 320 px
   height. A row cut by the box's bottom edge comes into view as the wheel
   turns. Wheel the box back to its top, then Tab onto the row cut by its
   bottom edge and on to the next row: by that key at the latest, the
   bordered row is fully in view inside the box.
5. With the real `makiba` program, at a moment when it lists six ready
   rows or fewer (no recording holds such a model): the rows stand under
   the heading with no box of their own and no empty space below them,
   all of them shown; the screen itself scrolls to reach them.
