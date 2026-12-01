# Secretary's line and conversation panel

The secretary's line, and the conversation panel (Issue #1), with the
makiba base running, the makiba session registered (Install step 4) and
your own environment picked (Install step 7). The screen looks for the
secretary's terminal among herdr-app's `terminals()` of every machine, so
it finds the secretary in the makiba core (an address such as `makiba/t7`)
while it reads and sends on your own environment. If terminals named like
the secretary are on several machines, the line names them ("several
terminals are named secretary (on makiba, wsl)") and the panel does not
open. To see a waiting secretary, use the stand-in (stand-in.md) with
`tests/fixtures/model-interface-2-org-fault.json`.

1. The secretary's line reads "Secretary: <state words>" with " · terminal
   <name>" and the count of questions with the secretary when there are any;
   it is in the blocked colour while the secretary waits for input or has no
   terminal, muted otherwise.
2. herdr-app's `terminals()` lists the makiba session's terminals: the line
   under the secretary's line shows one button ("conv.open" until makiba's
   model carries the word). With the secretary's terminal not found, it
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
   space does not change; the secretary shows live below the screen, and
   the line shows Half (marked), Whole and Close.
4. If the own pane does not go, or the kept pane does not appear, within 8
   looks, the line shows "the secretary's own pane did not go after 8
   looks" or "the secretary's pane did not appear after 8 looks" and runs
   nothing more.
5. Whole moves the border between the screen and the secretary's pane up
   (`pane.resize {direction: "up", pane, px}`, px = the screen's height
   less 120): the secretary fills nearly all of the tab, and the screen
   stays about 120 px tall with Half, Whole and Close at its top, so there
   is always a way back. Half moves the border back down by the same px
   (`pane.resize {direction: "down", pane, px}`). Nothing is zoomed. Before
   the screen has reported its height, or when it is already that small,
   Whole runs nothing and the line says why. After dragging the border
   while Whole, Half brings the screen back to its height before Whole.
6. Escape in the secretary's pane goes to the terminal (it interrupts the
   secretary's turn) and never closes the pane.
7. Keyboard only (`"focusable": true` in `mod.json`; Issue #12): open the
   panel, then move back onto the screen with herdr-app's pane keys
   (`pane.go` up). The panel line's first control (Half) gets a bold
   border. Left/Right (or h/l) move the border among Half, Whole and Close,
   and Enter (or Space) presses the control under it: Whole, then Half,
   then Close, all without the mouse. After Close the Open button has the
   border; Enter opens the panel again, and the keyboard goes to the
   secretary below (come back with `pane.go` up). On the screen, Tab and
   Shift-Tab move the bold border only among the buttons drawn: Half, Whole
   and Close while the panel is open; on Open alone (it stays there) while
   it is closed. The keyboard never goes to anything not drawn. Clicking
   the program or prefix field gives it the keyboard (no bold border then);
   there, typing, Enter, Space, h, l or the arrows press no panel control,
   and Tab brings the keyboard back to the screen, where the bold border
   shows again. Leave the screen with `pane.go`.
8. Close parks the secretary (`terminal.park {terminal}`): its pane below
   the screen goes and it keeps running, with no tab of its own; Open shows
   it again. Closing that pane with herdr-app's own controls, or moving it
   (or the screen) to another tab, turns the line back to Open at the next
   Refresh or press, with no command run.
9. While the panel is open (Half or Whole), Half, Whole and Close stay at
   the top of the screen through a failed Refresh, a Refresh whose model
   has no secretary, a settings change (machine, program or prefix) and
   "Loading…", and they still act on the shown secretary's pane.
10. While the panel is closed, the screen ticks every 250 ms but reads
    nothing and draws nothing.
11. No other terminal is ever shown, and nothing is typed into the
    secretary's terminal.
