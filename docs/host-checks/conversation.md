# Secretary's line and conversation panel

The secretary's line, and the conversation panel (Issue #1), with the
makiba base running, the makiba session registered (Install step 4) and
your own environment picked (Install step 7). The screen looks for the
secretary's terminal among herdr-app's `terminals()` of every machine, so
it finds the secretary in the makiba core (an address such as `makiba/t7`)
while it reads and sends on your own environment. If terminals named like
the secretary are on several machines, the line says so ("several
terminals are named secretary (on makiba, wsl)") and the panel does not
open. The failure texts quoted here and in checks 3 and 4 are what shows
until makiba's model carries its own words for them (makiba#1522; checks
16 to 19). To see a waiting secretary, use the stand-in (stand-in.md) with
`tests/fixtures/model-interface-2-org-fault.json`.

1. The secretary's line reads "Secretary: <state words>" with " · terminal
   <name>" and the count of questions with the secretary when there are any;
   it is in the blocked colour while the secretary waits for input or has no
   terminal, muted otherwise.
2. herdr-app's `terminals()` lists the makiba session's terminals: the line
   under the secretary's line shows two buttons: Open ("conv.open" until
   makiba's model carries the word) and "Open beside" (横に開く in
   Japanese; Issue #205, checks 23 to 29). With the secretary's terminal not found, it
   shows "conv.in_terminal · terminal secretary" with no button, and nothing
   else changes. Refresh never opens the panel.
3. With the secretary in its own pane (another tab or space), pressing it
   parks that pane (`terminal.park {terminal}`: the pane goes, the
   secretary keeps running) and, once herdr-app lists it without a pane,
   keeps the terminal right below the screen
   (`terminal.keep {terminal, place: "down"}`). With no pane of its own, it
   keeps it at once. Once the kept pane is listed, the input moves to it
   (`pane.focus {pane}`). herdr-app finishes park and keep in the
   background, so the screen follows them on one `cx.timer.every` (250 ms;
   herdr-app mods have no `setTimeout`), up to 8 looks for each step. The
   space does not change; the secretary shows live below the screen at the
   half. One look later the screen reads its own height and moves the
   border down by half of it (`pane.resize {direction: "down", pane, px}`;
   Issue #120), so the secretary's pane is about a quarter of the height,
   and the line shows Quarter (marked), Half, Whole and Close
   ("conv.size_quarter" until makiba's model carries the word,
   makiba#1446). If the screen's height is not known within 8 looks, the
   panel stays at the half (Half marked) and the line says "the screen's
   height is not known yet".
4. If the own pane does not go, or the kept pane does not appear, within 8
   looks, the line shows "the secretary's own pane did not go after 8
   looks" or "the secretary's pane did not appear after 8 looks" and runs
   nothing more.
5. Whole moves the border between the screen and the secretary's pane up
   (`pane.resize {direction: "up", pane, px}`, px = the screen's height
   less 120): the secretary fills nearly all of the tab, and the screen
   stays about 120 px tall with Quarter, Half, Whole and Close at its top,
   so there is always a way back. Half and Quarter move the border back
   down to their own place (`pane.resize {direction: "down", pane, px}`),
   and from each other Quarter and Half move it by a quarter of the
   height, up or down. Nothing is zoomed. Before the screen has reported
   its height, or when it is already that small, Whole runs nothing and the
   line says why. After dragging the border while Whole, Half brings the
   screen back to the half and Quarter back to its Quarter height, counted
   from where the screen was before Whole; if the drag already left the
   screen taller than that, nothing moves.
6. Escape in the secretary's pane goes to the terminal (it interrupts the
   secretary's turn) and never closes the pane.
7. Keyboard only (`"focusable": true` in `mod.json`; Issue #12): open the
   panel, then move back onto the screen with herdr-app's pane keys
   (`pane.go` up). The panel line's first control (Quarter) gets a bold
   border. Left/Right (or h/l) move the border among Quarter, Half, Whole
   and Close,
   and Enter (or Space) presses the control under it: Whole, then Half,
   then Close, all without the mouse. After Close the Open button has the
   border; Enter opens the panel again, and the keyboard goes to the
   secretary below (come back with `pane.go` up). On the screen, Tab and
   Shift-Tab move the bold border only among the buttons drawn: Quarter,
   Half, Whole and Close while the panel is open; between Open and Open
   beside while it is closed. The keyboard never goes to anything not drawn. Clicking
   the program or prefix field gives it the keyboard (no bold border then);
   there, typing, Enter, Space, h, l or the arrows press no panel control,
   and Tab brings the keyboard back to the screen, where the bold border
   shows again. Leave the screen with `pane.go`.
8. Close parks the secretary (`terminal.park {terminal}`): its pane below
   the screen goes and it keeps running, with no tab of its own; Open shows
   it again. Closing that pane with herdr-app's own controls, or moving it
   (or the screen) to another tab, turns the line back to Open at the next
   Refresh or press, with no command run.
9. While the panel is open (Quarter, Half or Whole), Quarter, Half, Whole
   and Close stay at the top of the screen through a failed Refresh, a
   Refresh whose model has no secretary, a settings change (machine,
   program or prefix) and "Loading…", and they still act on the shown
   secretary's pane.
10. While the panel is closed, the screen ticks every 250 ms but reads
    nothing and draws nothing.
11. No other terminal is ever shown, and nothing is typed into the
    secretary's terminal.
12. Open the panel: the secretary's pane rests below the screen at about a
    quarter of the tab's height (the screen keeps about three quarters),
    with Quarter marked. Then press, in turn, Half, Quarter, Whole,
    Quarter, Half, Whole, Half: each press moves the border once
    (`pane.resize`), to about a half, a quarter, or the screen at about
    120 px, and marks the size pressed. Nothing is zoomed and no pane is
    split.
13. From Quarter press Whole, drag the border a little, then press Quarter:
    the screen returns to its Quarter height. Again, but press Half after
    the drag: the screen returns to the half. Drag the border at Quarter,
    then press Half: the screen goes to the half (not past it); drag it at
    Half, then press Quarter: the panel goes to about a quarter. A drag at
    any size is never undone by itself.
14. With the secretary in its own pane in the screen's own tab, press Open:
    its pane is parked and the screen grows, the kept pane appears below
    it, and the panel still rests at about a quarter of the tab's height.
15. The buttons' words (Issue #130), with a makiba that carries makiba#1446.
    Point **makiba program** at an executable file holding the two lines
    `#!/bin/sh` and `exec /abs/path/makiba screen model --lang ja`, press
    Refresh, then press 会話を開く under the secretary's line. The first line
    of the screen reads クォーター (marked), ハーフ, 全体, 閉じる, with no
    Latin letter; press 閉じる. With `--lang en` in the file, Refresh and
    press "Open the conversation": the line reads Quarter (marked), Half,
    Whole, Close; press Close. A label starting with `conv.` is a word that
    makiba does not send. Set the program back afterwards.
16. A failure's words with a makiba that does not carry makiba#1522 (Issue
    #132): press Open, then Half. Drag the border above the secretary's
    pane up until the screen is as low a strip as it goes, at most 120 px
    (the buttons and little more), and press Whole. Nothing moves and the
    line under the buttons reads "the screen is already small", in a
    Japanese model too. Press Half: the line goes and the screen is back at
    the half. If herdr-app does not let the border go that far, Whole moves
    it and no line shows: make the window lower at Half and try again.
17. Nothing else changed, with any makiba: Open, Half, Whole, Quarter and
    Close in turn do what checks 3, 5 and 8 say, and no line shows under
    the buttons.
18. The same failure in Japanese, with a makiba that carries makiba#1522.
    Point **makiba program** at the file of check 15 with `--lang ja`, press
    Refresh, then 会話を開く and ハーフ. Drag the border up as in check 16
    and press 全体: the line reads 会話の表示はこれ以上大きくできません。 and is
    not cut off. Without pressing anything on the panel, set `--lang en` in
    the file and press Refresh (drag the border down first to reach it): the
    line now reads "The conversation can't get any bigger." Press Half: it
    goes. Press Close and set the program back.
19. With a makiba that carries makiba#1522, whenever one of these happens:
    Open fails (check 4, or the pane comes up in another tab): "The
    conversation didn't open here. Try again, or use the secretary's
    terminal." / ここに会話を開けませんでした。もう一度開くか、窓口の端末を使ってください。
    A size or Close fails: "That didn't work. Try again." /
    うまくいきませんでした。もう一度試してください。 Another terminal has the
    secretary's name: "Other terminals have the secretary's name. Close them
    to open the conversation here." /
    窓口と同じ名前の端末がほかにもあります。それを閉じると、ここで会話を開けます。
    Nothing makes these on purpose; the tests pin them.
20. The green border follows a click (Issue #164). Click Open under the
    secretary's line, then in turn Half, Whole, Quarter and Half: after each
    click the green border is on the button just clicked. Click Close: the
    border is on Open.
21. The chosen size is plain to see (Issue #164). Click Open, then Half:
    Half has a thick bar along its bottom edge, under its words (black in a
    light theme, near-white in a dark one); Quarter, Whole and Close have
    none. Press the Right arrow twice: the green border goes to Whole, then
    Close, and the bar stays under Half. Point at Half with the mouse: the
    bar still shows, and the button keeps its size. Press Enter: the
    conversation closes and the border is on Open. Do this once in a light
    and once in a dark theme.
22. Open by keyboard (Issue #164). With the conversation closed and the
    green border on Open, press Enter. Come back onto the screen with
    `pane.go` up: the border and the bar are both on Quarter. Press Enter:
    nothing moves.
23. Open beside (Issue #205), with the secretary in no pane of its own:
    click Open beside. The secretary's terminal appears right of the
    screen, in the screen's tab (`terminal.keep {terminal, place:
    "right"}`), and the keyboard goes to it (`pane.focus {pane}`). Nothing
    is resized. The line under the secretary's line shows only Close.
24. The two halves are of equal width, as keep leaves them; with another
    pane already in the screen's tab, the screen's own pane is split in
    half, and the other pane keeps its width.
25. At half width the screen draws its narrower layout (one column below
    1024 px, two columns from 1024 px) and reads well: nothing cut off,
    every button reachable.
26. Close parks the secretary (`terminal.park {terminal}`): the pane on the
    right goes and the screen has its full width again. Then Open: the
    conversation opens below at a quarter, as before.
27. With the secretary in its own pane in another tab or space, click Open
    beside: that pane goes, then the secretary appears right of the screen.
28. Keyboard only: with the conversation closed and the green border on
    Open, press Right (or Tab), then Enter: it opens beside. Come back onto
    the screen with `pane.go` left: the border is on Close; Enter closes it.
29. With the secretary in its own pane elsewhere, click Open beside and at
    once click another pane of the screen's tab: nothing is kept beside that
    pane. Click back on the screen within 2 s: the secretary appears right
    of the screen. Stay away longer: the line says "the screen was not
    focused after 8 looks" (or the model's words for a failed open), and
    nothing more is run.
