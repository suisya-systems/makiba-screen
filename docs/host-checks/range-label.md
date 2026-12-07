# The label of an ended range with open tasks

A range that ended takes no new Issue, but tasks it started may still be
open (Issue #150): it reads "finishing started tasks" with ●, and "ended"
with a grey ○ only once its last task is closed. It still has no **Ask to
change it**.

For checks 1 to 3, use the stand-in (stand-in.md) with
`tests/fixtures/model-range-approve-eaa95bb-ja.json`; for check 4, with
`-en.json`. There range 114 ("Title 91", "Text 80" in the sidebar) is ended
with 2 open tasks, and range 116 ("Title 96", "Text 89" in the sidebar) is
ended with none. The presses run nothing.

1. Press **Refresh** with the window wide (three columns, 1440 px or more).
   In the centre column's ranges, the round label above "Title 91" reads
   "● 着手分のみ進行中", whole, not cut, with the bar of thin cells on the
   same line or the one under it. The label above "Title 96" reads
   "○ 終了", its ○ grey. In the left sidebar "Text 80" has ● before it and
   "Text 89" a grey ○. Switch herdr-app between a light and a dark theme:
   the ● is black in the light one and near-white in the dark one.
2. Click "Text 80" in the left sidebar. The range's card opens in the
   centre: its label reads "● 着手分のみ進行中", and "未完了のタスク 2 件"
   stands under its title. There is no **変更を頼む** on the card.
3. Narrow the window to one column (below 1024 px). The card of "Title 91"
   has the same label, whole; "Title 96" still reads "○ 終了".
4. With the English recording, press **Refresh**: "Title 91" reads
   "● finishing started tasks", whole at both widths, and "Title 96" reads
   "○ ended".
5. With the real `makiba` program, when a range was replaced while its
   tasks still run: it reads 着手分のみ進行中. After its last task is
   closed, it reads 終了 (or is gone) at the next read.
