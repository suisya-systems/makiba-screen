# The issues entry's lists

The two lines under "Issues to start" (Issue #107): each is a button that
opens, in place, the Issues or the projects it counts. With the stand-in
(stand-in.md) printing
`tests/fixtures/model-range-approve-eaa95bb-en.json` (and `-ja.json` for
check 6). Make the screen about 1440 px wide first, as layout.md says.

1. In the left column, under "Issues to start", "not ready 10" and
   "projects not checked: 3" are two bordered buttons, a little to the
   right of the entry above them. No list is open, and no red line is
   near them.
2. Press "not ready 10": ten Issues appear right under it, above "projects
   not checked: 3", from "loom-2#169 · Title 104 · Waits for another Issue"
   to "loom-2#809 · Title 113 · built_by_merged_pr", each with its reason
   in grey under it ("Text 105" to "Text 114"). They are text, not
   buttons, and wrap inside the column. The button is highlighted. The left
   column is longer and scrolls. Press it again: the list folds away.
3. Press "projects not checked: 3": three projects appear under it, loom-4,
   loom-5 and loom-3, each with its words and its reason in grey. Open
   "not ready 10" too: both stay open. Press Refresh: both are still open.
4. Keyboard (see conversation.md for moving onto the screen): Tab stops on
   each of the two buttons, right after "Issues to start"; Enter opens and
   folds its list, and the bold border stays on the button.
5. Choose a project in the left column's dropdown, so that the screen is filtered
   (project-filter.md): the two counts and both lists stay the same. Then
   make the window narrower than 1024 px: near the bottom of the one column
   the same two buttons open and fold the same lists, and the names of the
   views there are still plain text.
6. With `-ja.json`: the buttons read "まだ着手できない 10 件" and
   "未確認のプロジェクト 3 件" and open the same lists, with makiba's
   Japanese words.
7. With the real `makiba` program: the number of entries under each button
   is the number on it, and there is no red line near them. Nothing is sent
   by these presses: the secretary's line and the line under it do not
   change.
