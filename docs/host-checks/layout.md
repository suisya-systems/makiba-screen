# Layout

The screen's columns (Issue #58), with the real `makiba` program. The
screen chooses its layout from its own width, divided by herdr-app's zoom:
three columns from 1200 px, two from 1024 px, and today's one column below
1024 px. The palette opens the screen in a tab of its own (Issue #62), as
wide as herdr-app's tab area; with herdr-app's window as wide as your
display allows (about 1440 px or more) it opens in three columns. To reach
the narrower layouts, make herdr-app's window narrower. Zooming herdr-app
in makes the same pane narrower in these units, and zooming out makes it
wider, so zoom also moves the screen between the layouts.

1. Below 1024 px (a narrow window, or zoomed in) the screen looks as before
   #58: one column, the Settings button at the top of the area that scrolls, then
   the band, the failures, the secretary's line and the rest under it.
2. Widened to about 1440 px, the screen shows, across its whole width,
   the header (makiba screen, Refresh), the top line, and the band of the
   whole organization when there is a fault. Under them stand three
   columns: on the left a narrow column (about 248 px) with the project
   dropdown (project-menu.md), the views (each name
   with its count on the right) and, at its foot, the **Settings** button
   (settings.md); on the right a column of about 360 px with the failures
   band and, under it, the ready part with its "Ask to start" buttons; in
   the middle the answer cards and the ranges, and at the middle column's
   foot the secretary's line, what was sent, and the panel's Open. The
   one-off tasks and the pull requests are reached from the left column's
   views (sidebar.md); their counts stand there. Nothing else that check 1
   shows is missing.
3. In check 2's layout, each of the three columns scrolls on its own when
   its content is taller than the screen; the middle column's foot (the
   secretary's line and Open) stays in view while the middle column
   scrolls. The header, the top line and the band do not scroll.
4. Narrowed to about 1100 px (between 1024 and 1199), the right column is
   gone and its parts are not lost: the failures band and the ready part
   stand in the middle column, under the ranges. The left column and the
   top line, with both its counts (needs you, failed), are as in check 2.
5. Narrowed below 1024 px, the screen goes back to check 1's one column;
   widened again, the columns come back. Nothing is sent while the width
   changes.
6. Keyboard, in check 2's and check 4's layouts (see conversation.md for
   moving onto the screen): Tab and Shift-Tab move the bold border over the
   controls in this order: the band's "Ask the secretary to look", the
   left column's range and view entries (sidebar.md), the panel's Open, "Discuss it first", the range part's controls (each "Ask
   to change it", each other range's line and the "and N more" line, as
   other-ranges.md says), the failures band's buttons, then the "Ask to
   start" buttons, last. Pressing another range's line selects it in the
   middle column, as in the one column, and sends nothing. With the panel
   open, Half, Whole and Close come first. Enter presses the control under
   the border, as in the one column. The machine buttons are reached by
   the mouse, as before.
7. In check 2's layout, Open, Half, Whole and Close work as in the one
   column: the secretary's terminal opens below the screen's whole pane
   (not inside the middle column), Half, Whole and Close stay at the top of
   the screen while it is open, and Close parks it again.
8. In check 2's layout, a press of "Ask to start" sends as before and what
   was sent shows at the middle column's foot, without the middle column
   scrolling.
9. The keys' cursor in the columns (Issue #66), with the stand-in
   (stand-in.md) and `tests/fixtures/model-interface-2-answers-ranges.json`
   (95 ready rows). In check 2's layout the ready rows stand in the right
   column without a box of their own and scroll with that column. Press the
   button under the tenth row first (ready.md, check 7). Tab and
   Shift-Tab through the "Ask to start" buttons, one key at a time and then
   holding Tab down: after every key the row with the bold border is fully
   in view in the right column. Scroll the column with the wheel so a row
   is cut by the column's bottom edge and Tab onto it, then so a row is cut
   by the top edge and Shift-Tab onto it: each time the row comes fully
   into view. In check 4's layout the same holds in the middle column.
10. Make herdr-app's window low, so the right column is shorter than about
    400 px, and repeat check 9: each bordered row that is not taller than
    the column is fully in view after each key. A row taller than the
    column (a long title or reason wrapped in a very low window) shows its
    near edge. Below 1024 px (check 1's layout) the rows are in their box
    again, as ready.md checks 3 and 4 say.
