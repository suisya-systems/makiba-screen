# Ready part

The ready part (Issue #15). To see the ready part, use the stand-in
(stand-in.md) with `tests/fixtures/model-interface-2-answers-ranges.json`
(a recording of makiba's screen model with escalated entries, ranges and
95 ready rows). The part draws ten rows until you ask for the rest (Issue
#186, check 7). For checks 3, 4 and 6, press the button under the tenth
row first, so that every row is drawn.

1. Under the range rows, the model's heading for the part (for example
   "95 Issues, not yet approved"), then the first ten Issues in the model's
   order, one row each: "<ref> · <title> · <size>", its reason muted below, and a button
   with the model's words ("Ask to start"; the record name `ready.ask`
   where the model gives none). With more than six rows, the rows scroll
   in their own box, 320 px high (Issue #66); under it, the button of
   check 7, then the model's words
   for the entries not listed (for example "52 more entries not listed").
   `ready — not drawn yet` is no longer in the list of parts.
2. Pressing "Ask to start" opens nothing; it sends "Please take up
   <OWNER/NAME>#<N>." for that row to the secretary (see send.md, check
   1), the screen scrolls up to the secretary's line, and after the send
   the secretary's line reads "Secretary: conv.sent_only" as after an ask
   (cards-and-ranges.md, check 5).
3. Keyboard: the ready buttons come last in the order of
   cards-and-ranges.md, check 6, after the ranges' `range.change`, top to
   bottom, then the button of check 7. Shift-Tab twice from the first
   control reaches the last ready row:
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
6. The look of "Ask to start" (Issue #86), with the stand-in and the
   recording above, in herdr-app's light theme and then its dark one,
   first with the pane wider than 1200 px (three columns: the ready rows
   stand in the right-hand column) and then narrower than 1024 px (one
   column). On every ready row, "Ask to start" is an outlined rectangle with rounded corners: the
   card's own ground, the text in the theme's text colour and a thin
   border in ink (dark in the light theme, light in the dark one). Put the pointer
   over one "Ask to start": its ground turns a shade darker (light theme)
   or lighter (dark theme). Then, as in check 3, Shift-Tab twice from the
   first control onto the last ready row: its "Ask to start" has a 2 px border
   in the screen's green, and Enter on it sends its line as in check 2.
7. Ten rows and the rest (Issue #186), with the stand-in and the recording
   above, below 1024 px, then between 1024 and 1199 px, then wider. Open
   the screen again: ten rows have "Ask to start", the heading still
   counts all 95, and under the rows a button reads the model's words for
   the part and the number left out ("95 Issues, not yet approved · +85").
   Press it: every row is drawn, the button stands after the last one,
   highlighted, and nothing appears under the secretary's line (nothing
   was sent). Press it again: ten rows. Press **Refresh** with the rows
   opened: they stay opened. In columns, Tab onto the button and press
   Enter twice: after each press the button with the bold border is in
   view. With a project chosen in the left column, that project's rows are
   cut the same way.
8. With the real `makiba` program on a large model (some seventy ready
   Issues and a range with its merged group open, wide enough for three
   columns), leave the screen open for several minutes, through its timed
   re-reads: herdr-app's bar "This view could not be re-rendered; showing
   the last version that worked" does not appear.
