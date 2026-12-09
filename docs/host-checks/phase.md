# Phase and unseen landings

Each project's phase and the landings it let through that are not marked
seen (Issue #193), with what the card is and links to each landing and
file (Issue #202). These checks need the real `makiba` rebuilt at or after
makiba #1545 (checks 5 to 7: at or after makiba #1765), set in the screen's
settings; there is no recording of these fields. Checks 3 to 8 need a
project with unseen landings; check 8 changes that mark for good, so do it
last.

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
5. The card's first line says what the card is, in makiba's words
   (en: "Changes that landed without you looking at them, in this
   project's early phase."). Each landing's OWNER/NAME#N is a button with
   the pull request's title beside it; each file is a button, with the
   reason beside it where makiba recorded one ("a test file changed" or "a
   test helper file changed", in Japanese on a Japanese screen). Nothing
   opened in the browser while the screen opened, refreshed or waited.
6. Press one landing's OWNER/NAME#N button: the browser opens exactly that
   pull request (the address in `makiba screen model`'s `url` of the row).
   Press a file's button: the browser opens that pull request's Files
   changed page at that file's diff (the file's `url`). Each press opens one
   page; Tab to a button and press Enter: the same.
7. Narrow the screen to one column: a long OWNER/NAME#N and a long path
   wrap inside the card, and every button stays inside it.
8. Press "Mark seen" once. The button goes at once; no confirmation opens;
   the card goes after the screen reads the model again, and
   `makiba screen model` has `unseen` null for that project. If the card
   stays, a red line in it says why in makiba's words: report that line.
