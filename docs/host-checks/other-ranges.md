# Range part: other ranges

The range part's other ranges and their tasks not closed.

1. With makiba rebuilt at or after makiba commit 3e1262d (makiba #1192),
   the range part no longer shows "not in the model: runs not closed
   (ranges[])" nor 'not in the model: words for "and N more ranges"'.
   Instead, under the selected range's project line and under each other
   range's line, a quiet line gives makiba's words for its tasks not
   closed, for example "2 tasks not closed" (in Japanese "未完了のタスク
   2 件"); a range with none open shows no such line. When makiba shows
   other ranges beyond the three listed, a quiet last line gives its words,
   for example "2 more" ("ほか 2 件"); with no more, no line. No word
   "ranges" is added to the screen, and no new button. With an older
   makiba the two marks show as before.
2. Selecting another range (Issue #57), with the real `makiba` and at
   least two ranges approved: each other range's line under the selected
   range is now a button (unlike check 1's "no new button"). Press one:
   the range part at the top now shows that range (its heading, state,
   budget, project, Issues and, if it has not ended, "Ask to change it"),
   and the range shown before is the first of the other lines. The number
   of other lines and the last line ("and N more", when there is one) stay
   as they were.
3. Nothing is sent by such a press: the secretary's line and the line
   under it do not change, and makiba's ledger has no new message from
   the screen.
4. Press **Refresh**: the range you chose is still shown at the top.
5. With that range no longer in makiba's model (or after changing the
   program, prefix or machine), the screen shows makiba's own selected
   range again after **Refresh**.
6. With more than three other ranges, the last line ("and N more") is a
   button. Press it: a box listing every range but the one shown takes
   the place of the other lines and scrolls when long. Press a line in
   it: that range is shown at the top and the box closes.
7. Pick a range from that box, then another line: the range picked from
   the box is now the first of the other lines.
8. Keyboard only: Tab, Shift-Tab and Left/Right move the bold border onto
   each range line, the "and N more" button and each line of the open box
   (the box scrolls to the line under the border); Enter selects it as a
   press does. After Enter on "and N more" the border is on the box's
   first line, and after Enter on a range line it is on the line of the
   range shown before, never on "Ask to start" or another button.
9. A line marked as unreadable (for example "range N · not in the model")
   is not a button.
