# Pull requests band

The pull requests band (Issue #44).

1. With makiba at or after 3e1262d, the pull requests band uses makiba's
   words in its language (Issue #44). Its heading reads "Pull requests · N"
   (in Japanese "プルリクエスト · N") in the ordinary text colour, in place
   of "not in the model: tab.prs · N". Under an open pull request that
   GitHub will not merge you see "GitHub blocks its merge" (or "can merge",
   "behind its base", "conflicts with its base", "not yet known whether it
   can merge", "draft"), quiet, in place of "not in the model:
   merge_state words · …". A pull request merged after another one shows
   "after pull request #N · merged" (or "after Issue #N"), with no event
   number, author or reason, in place of "not in the model: merge_order
   words · …". A pull request that belongs to more than one project shows
   "also under <project>"; one that belongs to its own project only shows
   no such line and no "not in the model: shared.also" mark. With no pull
   request the band says "No pull request". With an older makiba these
   "not in the model" marks still show.
Checks 2 to 4 (Issue #134) use the stand-in (stand-in.md); check 5 uses the
real `makiba` program. The bar is the thin scroll bar at the right edge of
the part that scrolls. In one column it must be there without moving the
pointer; in the middle column it shows only while the column is scrolled or
the pointer is over it (Issue #229), and the grey words "More below ↓" under
the column say that more lies below.

2. Room for every row, in the middle column.
   - Load: point the stand-in at
     `tests/fixtures/model-interface-2-rows-en.json` (12 pull requests) and
     press **Refresh**.
   - Make herdr-app's window as large as a display of about 2560 x 1440
     allows, with the conversation panel closed. On a smaller display, zoom
     herdr-app out until the twelve rows fit.
   - Choose **All repositories** in the left column's project dropdown, then press **Pull requests**
     with 12 at its right.
   - See: the card "Pull requests 12" holds all twelve rows, "Title 1" to
     "Title 12", and ends under the last one. No row is in a box of its own.
   - Look at the right edge of the middle column, and at each row's **Open
     on GitHub**: no bar is needed here. If one is drawn, write it down; it
     must not cover a button. "More below ↓" is not drawn.
3. No room, in the middle column.
   - Load: keep the same recording and the same view.
   - Make the window about 1440 px wide and about 600 px high.
   - See, with the pointer off the middle column: the card is cut by the
     middle column's lower edge, no bar stands at its right edge, and the
     grey words "More below ↓" stand under the column, above the
     secretary's card.
   - Put the pointer over the rows: the bar shows at the middle column's
     right edge, part way down it. It covers no text and no button.
   - Turn the wheel until it stops. "Title 12" comes fully into view, the
     bar moves to the bottom, and "More below ↓" goes within about a
     quarter of a second. Turn the wheel up a little: it comes back. The
     secretary's card under the column stays where it is.
   - Move the pointer off the column and wait: the bar goes.
   - Make the window about 1100 px wide (two columns): the same.
   - Do this once in a dark theme (graphite) and once in the light theme
     (paper): the bar and the words can be seen in both.
4. One column.
   - Load: keep the same recording. Make the window narrower than 1024 px.
   - See, without touching the mouse: the bar stands at the screen's right
     edge, below the top line.
   - Turn the wheel down to the card "Pull requests 12": its twelve rows
     follow each other with no box, and the cards of the views and the
     projects come after "Title 12".
   - Point the stand-in at
     `tests/fixtures/model-interface-2-answers-ranges.json` (53 pull
     requests; many names read "not in the model: …", which is expected) and
     press **Refresh**: the 53 rows can be scrolled through to the last,
     "loom#1171". Then set the program back.
5. With the conversation panel (the real `makiba`, with more than four pull
   requests listed).
   - Make the window about 1440 px wide or more, choose **All repositories**
     in the project dropdown, then press **Pull requests** in the left
     column.
   - Press **Open** in the card at the foot of the middle column. The panel
     opens at a quarter of the height. Then press **Half** at the top of the
     screen, then **Close**.
   - See, at the quarter, at the half and closed: when the rows fit they are
     all shown; when they do not, "More below ↓" stands under the column, the
     bar shows with the pointer over the rows, and the wheel reaches the
     last row.
   - At **Whole** the screen keeps about 120 px and shows no list, as before.
