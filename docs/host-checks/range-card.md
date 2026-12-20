# The range card's open tasks and groups

The selected range's card below its open-tasks line (Issue #106): the
range's open tasks, then the model's groups of its other Issues, each a
button with its words and count that opens its Issues in place. With the
stand-in (stand-in.md) printing
`tests/fixtures/model-range-approve-eaa95bb-en.json` (and `-ja.json` for
check 5); there range 117 is selected, so press the line of range 114
first (other-ranges.md, check 2).

1. Range 114's card (ended), at one column: right under its quiet
   open-tasks line "2 tasks not closed", the two tasks being worked on,
   loom-2#1085 and loom-2#896, and no other Issue of the range. Then four
   buttons, in this order: "merged · 28", "closed, not merged · 4", "not
   started · 5", "skipped · 2". No line "36 more" or any other "N more"
   is drawn on the card, and no line in the blocked colour.
2. Press "merged · 28" (by mouse, or the keys: each of the four buttons is
   reached by the cursor like the other buttons). Its 28 Issues appear
   right under it, indented, above "closed, not merged · 4"; the button
   stays, drawn as selected. Press it again: the Issues fold away. The
   other groups open and fold the same way, each on its own.
3. Nothing is sent by these presses: the secretary's line and the line
   under it do not change, and makiba's ledger has no new message from
   the screen.
4. Widen the window to two or three columns (1440 px or more): the same
   card, the same two tasks, the same four buttons and counts; an opened
   group stays open across the change of width and across the screen's
   own re-read (reread.md).
5. With `-ja.json`: "未完了のタスク 2 件", the same two tasks, then the
   buttons with makiba's Japanese words: "マージ済み · 28", "マージせず終了
   · 4", "未着手 · 5", "見送り · 2".
6. Issue #265, with the stand-in printing `reference/makiba/model-en.json`
   (interface 3), where range 243 is selected: under each of its three open
   tasks (loom#2388, loom#2453, loom#2389) one grey, slightly indented line
   "Blocking Issues: none". Press "not started · 87": under
   "loom#501 · Title 58 · not started" two grey lines,
   "Waits for example-org/loom#432 · closed" then
   "Waits for example-org/loom#434 · closed"; under "loom#2435 · Title 100
   · not started" "Waits for example-org/loom#2431 · closed";
   "loom#940 · Title 77 · not started" has no such line. No line of the
   card is red. Widen to 1440 px: the same lines under the same Issues.
7. The same with `reference/makiba/model-ja.json`: under the open tasks
   "待ち先の Issue: なし"; after pressing "未着手 · 87", under loom#501
   "example-org/loom#432 待ち · 完了" then "example-org/loom#434 待ち · 完了".
