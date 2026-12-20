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
8. Issue #264, with the stand-in printing `reference/makiba/model-en.json`
   (interface 3): press "not ready 25". Right under
   "loom-2#81 · Title 164 · Waits for another Issue" one grey line reads
   "Waits for loom-2#105 · open · only this holds it", with no grey
   reason line between them (Issue #270: the model's reason, "held by …
   still open", says the same); under "loom-2#93" two lines,
   "Waits for loom-2#86 · closed" then
   "Waits for loom-2#123 · open · only this holds it";
   "loom#2333" has nine such lines, all shown. No blocker line names
   "example-org/": a blocker of the entry's own organization is written
   as the entry's own line writes it. "loom#940" keeps its grey reason,
   then "Blocking Issues: not read"; "loom-8#204" keeps its reason, then
   "Blocking Issues: none". Long lines wrap inside the column, at about
   1440 px and narrower than 1024 px alike. "projects not checked: 3"
   opens with no such line and every reason. No line is red.
9. The same with `reference/makiba/model-ja.json`: the lines read
   "loom-2#105 待ち · 未完了 · 止めているのはこれだけ",
   "loom-2#86 待ち · 完了", "待ち先の Issue: 未読" and
   "待ち先の Issue: なし", and only "loom#940" and "loom-8#204" have a
   grey reason line. A file at interface 2 is refused: the screen
   shows its read error ("interface 2, this screen reads 3") and no list.
