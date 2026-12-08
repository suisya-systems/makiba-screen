# Phase and unseen landings

Each project's phase and the landings it let through that are not marked
seen (Issue #193). These checks need the real `makiba` rebuilt at or after
makiba #1545, set in the screen's settings; there is no recording of these
fields. Checks 3 to 5 need a project with unseen landings; check 5 changes
that mark for good, so do it last.

1. Open the screen and open the project dropdown. Under each project that
   has a phase is one quiet line, "Phase: early" or "Phase: stable"
   (段階: 初期 / 段階: 安定 in Japanese). Close the list.
2. With no unseen landing in any project, the opening screen shows no card
   for it and looks as before.
3. With unseen landings, a card per such project stands after the other
   cards: the project's name and phase, "N to look at later" (あとで見る N
   件), each landing as OWNER/NAME#N with its files under it, and at the
   foot a "Mark seen" (見たことにする) button. Check at a wide and a narrow
   width that long file lists wrap inside the card. With more than ten
   landings, ten are drawn and a button labelled with the same count words
   draws the rest and folds them again; the screen stays up (no "This view
   could not be re-rendered").
4. Pick another project in the dropdown: the card goes. Pick its own: the
   card is back. Wait two minutes and press Refresh: nothing was marked
   (`makiba screen model` still lists the same `unseen`).
5. Press "Mark seen" once. The button goes at once; no confirmation opens;
   the card goes after the screen reads the model again, and
   `makiba screen model` has `unseen` null for that project. If the card
   stays, a red line in it says why in makiba's words: report that line.
