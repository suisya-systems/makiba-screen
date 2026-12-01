# makiba-screen

The person's screen for makiba: a herdr-app mod that runs the read-only verb
`makiba screen model` and draws the JSON it returns.

The screen is read-only, except that a press by the person may send a fixed
line with `makiba send secretary`. It reads with `makiba screen model`, with
a constant argument vector. When the person presses (click, Enter or Space)
one of four controls, "Ask the secretary to look" (`act.ask_look`),
"Discuss it first" (`answer.discuss`), "Ask to change it" (`range.change`)
or the ready part's "Ask to start", it runs `makiba send secretary <line>`
once. The line is a fixed template holding only a checked task id,
OWNER/NAME#N or number: "Please look at <task id>.", "Please take up
<OWNER/NAME>#<N>.", "Question <n>:" or "About approved work #<n>:". The
argument vector is the makiba program (through the same prefix and machine
as `makiba screen model`), then `send` and `secretary`, then the line as
one argument. It runs no other makiba verb that changes state, never sends
anything without a press (not on Refresh, the timer, focus or another key),
never builds a shell line, and never types into a terminal.

The conversation panel shows the secretary's terminal right below the
screen's pane. The secretary has no tab of its own: when the panel opens,
the secretary's own pane (if it has one) is parked and the terminal is kept
below the screen; when the panel closes, the terminal is parked again and
keeps running. Only the person opens it. To do so the screen runs only four
herdr-app layout commands, all on the secretary's terminal or its pane:
`terminal.park`, `terminal.keep`, `pane.focus` and `pane.resize`. It never
splits, closes or zooms a pane, never kills a terminal, and never sends or
types keys.

## Layout

- `makiba-screen/` — the mod folder (the mod's name is `makiba-screen`):
  - `mod.json` — where the panel opens and its palette entry;
  - `main.js` — the view;
  - `answer.js` — reading and checking the verb's answer, plain JavaScript with
    no herdr-app import (tested under node);
  - `frame.js` — reading the band of the whole organization (`model.band`)
    and the secretary's line (`model.conv`) at interface 2, also plain
    JavaScript tested under node;
  - `conversation.js` — the conversation panel: the secretary's terminal from
    `model.conv`, its herdr-app terminal and pane, the panel's states, the
    commands each press runs, how an open is followed on the timer and what
    the line draws, with the panel's whole view state machine
    (`panelReduce`: events in, state and commands out), plain JavaScript
    tested under node. `main.js` only reads herdr-app and runs the commands.
  - `cards.js` — the answer cards (`model.answers.entries`), the range rows
    (`model.ranges`), the fixed messages the four controls send (a task id,
    OWNER/NAME#N or a number only, never record text), the model's words
    for them, and the screen's Sent and Discussing memories, plain
    JavaScript tested under node.
  - `ready.js` — the ready part (`model.ready`): its rows in the model's
    order, each with an "Ask to start" button whose message `cards.js`
    builds, plain JavaScript tested under node.
  - `send.js` — sending on a press: the message re-checked against the four
    templates, the argument vector of `makiba send secretary`, one run per
    press, and what is shown after it, plain JavaScript tested under node.
  - `views.js` — the views band (`model.views`): each view's count and its
    failed or needs-you mark (failed in the theme's blocked colour,
    needs-you in its accent), its heading, names, issues lines and Task
    history entry in the model's words, with a visible mark for each word
    an older makiba does not send, and the rows the view draws with their
    colours, plain
    JavaScript tested under node; `views-view.js` draws those rows.
- `tests/` — `node --test` tests of `answer.js`, `frame.js`,
  `conversation.js`, `cards.js`, `ready.js`, `send.js` and `views.js`, with
  fixtures.

## Install

These steps are for herdr-app on Windows with makiba in WSL. herdr-app
keeps its files on the Windows side, in `%USERPROFILE%\.config\herdr-app`
(seen from WSL: `/mnt/c/Users/<user>/.config/herdr-app`, where `<user>` is
your Windows user name). Each step says which shell to type it in: a WSL
terminal, or Windows PowerShell.

Before you start, you need:

- herdr-app installed on Windows and opened at least once, so its folder
  `%USERPROFILE%\.config\herdr-app` exists;
- makiba installed in WSL, with its base running;
- the full path of the `makiba` program in WSL: in a WSL terminal,
  `command -v makiba` prints it (for example `/home/<you>/.local/bin/makiba`).
  herdr-app does not use your login `PATH`, so a bare `makiba` will not be
  found;
- a copy of this repository in WSL.

Then:

1. Tell your WSL shell where herdr-app keeps its files, so the commands of
   step 2 can be pasted as they are. In a WSL terminal, list the Windows
   user names:

   ```
   ls /mnt/c/Users
   ```

   then set the folder, typing your own Windows user name in place of
   `<user>`, and look into it:

   ```
   APP_HOME="/mnt/c/Users/<user>/.config/herdr-app"
   ls "$APP_HOME"
   ```

   You should see herdr-app's files, among them `AGENTS.md`, `keys.json`
   and `mods`. If `ls` says "No such file or directory", the user name is
   wrong, or herdr-app has not been opened yet.

2. Copy the mod into herdr-app's `mods` folder, so herdr-app can load it.
   In the same WSL terminal, from the top of this repository:

   ```
   mkdir -p "$APP_HOME/mods/makiba-screen"
   cp -R makiba-screen/. "$APP_HOME/mods/makiba-screen/"
   ls "$APP_HOME/mods/makiba-screen"
   ```

   You should see `mod.json`, `main.js` and the other `.js` files. The
   folder must keep the name `makiba-screen`. The first time herdr-app
   sees the folder it may already show the screen as a panel on the right
   of its window; that is expected.

3. Check that herdr-app accepts the mod. In Windows PowerShell:

   ```
   herdr-app.exe check "$env:USERPROFILE\.config\herdr-app\mods\makiba-screen"
   echo $LASTEXITCODE
   ```

   You should see no error and `0` on the last line. The mod sends nothing
   during the check.

4. Register makiba's session as a herdr machine, once, so herdr-app lists
   the base's terminals (the secretary's among them) for the conversation
   panel. In Windows PowerShell:

   ```
   hc.exe machine add wsl --name makiba --session makiba
   hc.exe machine ls
   ```

   You should see a machine with name `makiba`, target `wsl` and session
   `makiba`. If it is already listed from an earlier install, skip the
   `add` line. The same list should also show a machine for your own WSL
   environment, named `wsl`: that is the machine you pick in step 7, and
   the screen's **machine** list shows the machines of this list. If
   `hc.exe machine ls` shows no `wsl`, run `hc.exe machine add wsl` first
   (in Windows PowerShell), then the two lines above.

5. Open the screen in herdr-app: press **Ctrl+Shift+P** to open the command
   palette (the bottom bar shows "Ctrl+Shift+P commands"), type
   `makiba screen` and choose the entry **makiba screen**. You should see
   the screen open as a pane split to the right of the current pane, with
   the fields **makiba program**, **prefix** and **machine** and a
   **Refresh** button.

6. Tell the screen where makiba is: type the full path of the `makiba`
   program (from `command -v makiba` above) into the **makiba program**
   field.

7. Choose where the screen runs `makiba`: in the **machine** list, pick
   your own environment, the one where you run `makiba` yourself (here
   **wsl**, the machine for your WSL environment from step 4), and leave
   the **prefix** field empty. Do not pick **makiba** (the machine from
   step 4): a `makiba` run there runs inside the base's enclosure, cannot read your key, and makiba refuses every send ("denied:
   no valid key"). The conversation panel still finds the secretary in the
   makiba session (step 4), whatever machine is picked here.

8. Check that it works: press **Refresh**. You should see "Loading…", then
   the line "Secretary: …" and makiba's counts, not "Could not read makiba
   screen model". The screen remembers these settings the next time it
   opens.

To update the screen to a newer copy of this repository, run step 2 again
(after step 1's `APP_HOME=` line, in a new terminal) and step 3. herdr-app
reloads a mod when its files change, so an open screen picks up the new
copy; press **Refresh** and check step 8 again.

## What only the person can check

This list is what to look at after installing, to be sure the screen shows
makiba's state truly and does nothing on its own; each item says what you
should see. Some items need recorded data: see the stand-in at the end of
the list.

1. Install step 3 (`herdr-app.exe check` on
   `%USERPROFILE%\.config\herdr-app\mods\makiba-screen`, in Windows
   PowerShell) prints no error and `$LASTEXITCODE` is 0.
2. The screen opens from the command palette as Install step 5 says:
   Ctrl+Shift+P, then the entry **makiba screen**, and it opens as a pane
   split to the right of the current pane. `main.js` loads `answer.js` (a
   load error would show no panel).
3. With the makiba program empty or relative, the panel shows "Could not read
   makiba screen model" and why, and runs nothing.
4. With the right program, the panel shows, right under its title and
   Refresh, one top line: the organization's name, "Needs you N",
   "Failed N" (followed by "unattended N" only when N is above 0) and
   "Running · updated N s ago". "Needs you" is in the accent colour when N
   is above 0, "Failed" and "unattended" in the blocked colour when failed
   is above 0, and the running words in the blocked colour when makiba has
   stopped ("makiba has not responded for N min"); otherwise they are
   muted. No `key: value` line and no repository name is shown there; a word
   the model does not send shows as "not in the model: top.words.<name>".
   Below the settings come the secretary's line and the parts not drawn yet
   as "— not drawn yet". With no fault of the whole organization there is
   no band.
5. With a fault of the whole organization, a framed band in the blocked
   colour stands above the secretary's line: the heading ("Whole
   organization"), the rows the model marks as shown (makiba shows the first
   two; each "what it is · who is on it · age") and, when there are more,
   "and N more". No control or command line is drawn.
6. The secretary's line reads "Secretary: <state words>" with " · terminal
   <name>" and the count of questions with the secretary when there are any;
   it is in the blocked colour while the secretary waits for input or has no
   terminal, muted otherwise.
7. Refresh shows "Loading…" (the earlier data disappears) and then the new
   answer; pressing it again while a run is out starts no second run.
8. A wrong program path, an unreachable machine or a stopped base shows an
   error with "Ran: …" and no model data.
9. After closing and reopening the panel, the program, prefix and machine are
   still set.

The conversation panel (Issue #1), with the makiba base running, the
makiba session registered (Install step 4) and your own environment picked
(Install step 7). The screen looks for the secretary's terminal among
herdr-app's `terminals()` of every machine, so it finds the secretary in
the makiba core (an address such as `makiba/t7`) while it reads and sends
on your own environment. If terminals named like the secretary are on
several machines, the line names them ("several terminals are named
secretary (on makiba, wsl)") and the panel does not open:

10. herdr-app's `terminals()` lists the makiba session's terminals: the line
    under the secretary's line shows one button ("conv.open" until makiba's
    model carries the word). With the secretary's terminal not found, it
    shows "conv.in_terminal · terminal secretary" with no button, and nothing
    else changes. Refresh never opens the panel.
11. With the secretary in its own pane (another tab or space), pressing it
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
12. If the own pane does not go, or the kept pane does not appear, within 8
    looks, the line shows "the secretary's own pane did not go after 8
    looks" or "the secretary's pane did not appear after 8 looks" and runs
    nothing more.
13. Whole moves the border between the screen and the secretary's pane up
    (`pane.resize {direction: "up", pane, px}`, px = the screen's height
    less 120): the secretary fills nearly all of the tab, and the screen
    stays about 120 px tall with Half, Whole and Close at its top, so there
    is always a way back. Half moves the border back down by the same px
    (`pane.resize {direction: "down", pane, px}`). Nothing is zoomed. Before
    the screen has reported its height, or when it is already that small,
    Whole runs nothing and the line says why. After dragging the border
    while Whole, Half brings the screen back to its height before Whole.
14. Escape in the secretary's pane goes to the terminal (it interrupts the
    secretary's turn) and never closes the pane.
15. Keyboard only (`"focusable": true` in `mod.json`; Issue #12): open the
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
16. Close parks the secretary (`terminal.park {terminal}`): its pane below
    the screen goes and it keeps running, with no tab of its own; Open shows
    it again. Closing that pane with herdr-app's own controls, or moving it
    (or the screen) to another tab, turns the line back to Open at the next
    Refresh or press, with no command run.
17. While the panel is open (Half or Whole), Half, Whole and Close stay at
    the top of the screen through a failed Refresh, a Refresh whose model
    has no secretary, a settings change (machine, program or prefix) and
    "Loading…", and they still act on the shown secretary's pane.
18. While the panel is closed, the screen ticks every 250 ms but reads
    nothing and draws nothing.
19. No other terminal is ever shown, and nothing is typed into the
    secretary's terminal.

Answer cards and range rows (Issue #6). Where the model carries no words
for these controls (a makiba older than makiba #1175), they show their
record names:

20. Each escalated entry is a card under the secretary's line: its heading
    (bold), its question, and one button `answer.discuss`. A long question
    scrolls inside its box (about 96 px high); the heading and the button
    stay. No `makiba answer` line is drawn.
21. `answer.discuss` opens the conversation panel at half, like Open, and
    sends "Question <entry id>:" to the secretary (see 30); the card then
    shows `answer.discussing`. The mark goes when the panel is
    closed (Close, or its pane closed or moved with herdr-app's controls)
    and, at a Refresh, when the entry is no longer listed. With the panel
    already open, the press keeps the panel as it is and marks the card.
    With no secretary's terminal to show, nothing opens and nothing is
    marked; the line is still sent.
22. Each range is one row: "Approved work #N · <state> · <budget>", with a
    button `range.change` on a range that has not ended. It opens the
    panel at half, like Open, marks nothing, and sends "About approved
    work #<N>:" to the secretary (see 30).
23. A band row of a task (the row has a task id) has a button
    `act.ask_look`. Pressing it opens nothing and sends "Please look at
    <task id>." to the secretary (see 30). A band row with no task id (a
    fault of the whole organization) has no button.
24. After a send that went through, the secretary's line reads "Secretary:
    conv.sent_only"; after a Refresh that finds the secretary working,
    "Secretary: conv.sent"; after a Refresh where the secretary's state
    has changed and it is not working, the ordinary line again. Restarting
    the screen or changing a setting forgets it.
25. Keyboard: Tab, Shift-Tab and Left/Right move the bold border over every
    button drawn, top to bottom as drawn: while the panel is open, its line
    first, then the band's asks; while it is closed, the band's asks, then
    Open; then the cards' `answer.discuss` and the ranges' `range.change`.
    Enter presses the one under it, as a click does.

The ready part (Issue #15):

26. Under the range rows, the model's heading for the part (for example
    "95 Issues, not yet approved"), then one row per Issue in the model's
    order: "<ref> · <title> · <size>", its reason muted below, and a button
    with the model's words ("Ask to start"; the record name `ready.ask`
    where the model gives none). The rows scroll in their own box (about
    320 px high); under it, the model's words for the entries not listed
    (for example "52 more entries not listed"). `ready — not drawn yet` is
    no longer in the list of parts.
27. Pressing "Ask to start" opens nothing; it sends "Please take up
    <OWNER/NAME>#<N>." for that row to the secretary (see 30), the screen
    scrolls up to the secretary's line, and after the send the secretary's
    line reads "Secretary: conv.sent_only" as after an ask (24).
28. Keyboard: the ready buttons come last in the order of 25, after the
    ranges' `range.change`, top to bottom. Shift-Tab from the first
    control reaches the last ready row: the rows' box scrolls so that row
    and its bold border are in view, and Enter on it sends its line as in
    27. Tab and Left/Right through the rows keep the bordered row in view
    inside the box. The screen itself does not follow the cursor: with the
    box scrolled out of the screen, scroll the screen to see it.

To see the ready part, use the stand-in program below with
`tests/fixtures/model-interface-2-answers-ranges.json` in place of the
org-fault fixture (a recording of makiba's screen model with escalated
entries, ranges and 95 ready rows).

A range row's project and Issues (Issue #16):

29. Under each range row's line, a quiet line names the range's project
    (the project name alone), then one line per Issue of the range, in the
    model's order: "<ref> · <title> · <words>", the title as the model
    gives it (English titles untranslated). A range with more than five
    Issues shows the first five and a quiet line "N more". With the stand-in
    below printing `model-interface-2-answers-ranges.json`: "Approved work
    #66" shows `loom`, five lines from "loom#1076 · Stand-in title 71. ·
    merged" to "loom#790 · Stand-in title 79. · merged", and "2 more";
    "Approved work #67" shows `loom` and three lines, the first "loom#1160 ·
    Stand-in title 85. · in review", and no "more"; "Approved work #68"
    shows `loom-screen` and four lines. No new button is drawn: the
    keyboard (25, 28) still moves over the same buttons. An Issue whose
    ref, title or words is not text shows as one line in the blocked
    colour, "<ref> · unreadable: no <what is missing>" (or "item N" when
    the ref itself is missing), and the other Issues and ranges are drawn
    as usual; "Ranges unreadable" never appears for one bad Issue.

Sending to the secretary (Issue #17), with the real `makiba` program and
the base running:

30. Each press of `act.ask_look`, `answer.discuss`, `range.change` or "Ask
    to start" (click, Enter or Space on the bordered one) sends exactly one
    message, which the secretary receives once (see it in the secretary's
    terminal, or in the conversation panel): "Please look at <task id>.",
    "Question <entry id>:", "About approved work #<N>:" or "Please take up
    <OWNER/NAME>#<N>.". Pressing twice sends twice.
31. Under the secretary's line the screen then shows what was sent: the
    model's words ("Sent: <the message>") or, with a makiba older than
    makiba #1175, `conv.sent_text: <the message>`. The text matches what
    the secretary received.
32. A send that makiba refuses, with the real `makiba` program. In the
    **machine** list, pick **makiba** for a moment (the machine of Install
    step 4, which step 7 tells you not to keep). The screen says "Settings
    changed: press Refresh to read makiba with them."; press **Refresh**.
    Reading works on that machine, so the screen draws makiba's state and
    its buttons again. Press one send button, for example a ready row's
    "Ask to start" (it opens nothing). A `makiba` run on that machine runs
    inside the base's enclosure and cannot read your key, so makiba refuses
    the send. You should see, under the secretary's line, "Not sent: <the
    message>" in the blocked colour (in makiba's words: "送れませんでした:
    <the message>" in Japanese, or `conv.send_failed: <the message>` with a
    makiba older than makiba #1175), and under it one muted line, makiba's
    refusal, starting with "denied: no valid key". The secretary receives
    nothing: no new message shows in its terminal or in the conversation
    panel. Afterwards pick your own environment again (**wsl**, as in
    Install step 7) and press **Refresh**; a press then sends as in 30.

    The muted line says "exit <code>" when makiba printed nothing, and "the
    run did not complete: …" when the program could not start. To see both,
    use the failing stand-in described after this list. A machine that
    cannot be reached, or a run that times out, is not checked here (an
    unreachable machine also fails the Refresh, so no button is drawn to
    press): `tests/send-detail.test.js` checks those lines under node.
33. Refresh, Tab, Shift-Tab, Left/Right, moving onto the screen with
    `pane.go`, waiting (the timer) and `herdr-app check` send nothing: the
    secretary receives a message only after a press.
34. With makiba #1175's words, the buttons read the model's words in place
    of `answer.discuss`, `answer.discussing` and `range.change`, and the
    secretary's line reads them in place of `conv.sent_only` and
    `conv.sent`.
35. With enough on the screen to scroll (or with the panel made short),
    scroll the screen down: the title with Refresh and the top line (the
    organization, "Needs you N", "Failed N", the running words) stay at the
    top, and only the settings, the secretary's line and the parts below
    them scroll under it, in the same order as before. While the panel is
    open, Half, Whole and Close stay above the title too. "Ask to start"
    still scrolls the secretary's line into view. With Whole, the screen is
    so short that only these fixed lines may show; Half or Close gives the
    rest room again.
36. With a task failure, a framed failures band stands under the band of
    the whole organization. With makiba #1192's words its heading reads
    "Failures" (失敗 in Japanese) in the blocked colour, where it read
    "not in the model: fail.title" before. With more failures than makiba
    shows, under the rows a quiet line reads "N more" (ほか N 件) and, when
    some of the folded ones are stuck, a line in the blocked colour reads
    "N stuck (projects)" (停止中 N 件（projects）), in place of "and N more,
    M unattended". With all failures shown there is no such line. With an
    older makiba, the heading mark and "and N more, M unattended" still
    show.
37. With makiba at or after makiba#1192 (commit 3e1262d), the one-off tasks
    band reads the model's words in place of its marks: the heading reads
    "One-off tasks · N" (単発の作業 in Japanese) instead of "not in the
    model: tab.one_off · N", and with no one-off task the line under it
    reads "No one-off task" (単発の作業はありません) instead of "not in the
    model: the words for no one-off task". Each one-off row shows, under
    its words, a quiet line with its kind ("code task" or "document task";
    コードタスク or 文書タスク; nothing for another kind) and "Show its
    history" (経過を見る), in place of "not in the model: task.kind · Show
    its history". "Show its history" is a label only: pressing it does
    nothing and sends nothing. The row's words are in the blocked colour
    for a failed launch or an anomaly, in the accent colour when it needs
    you, and muted otherwise, and "not in the model: the row's state …" is
    gone. A row with no title still shows "not in the model: title". With
    an older makiba the band keeps all of these marks.
38. With makiba at or after makiba#1192 (commit 3e1262d), the views band
    reads the model's words in place of its marks: its heading reads
    "Views" (その他 in Japanese) instead of "not in the model: col.more";
    its entries read "Failures", "Issues to start", "One-off tasks" and
    "Pull requests" (失敗, 着手できる Issue, 単発の作業, プルリクエスト)
    instead of "not in the model: tab.failures", "… tab.issues", "…
    tab.one_off" and "… tab.prs", each with its count on the right as
    before. Under "Issues to start", "not ready N" (まだ着手できない N 件)
    and "projects not checked: N" (未確認のプロジェクト N 件) replace the
    lines "N · not in the model: …"; a line whose count is 0 is not shown.
    The band's last line reads "Task history" (作業の経過) with no count,
    instead of "not in the model: the Task history view". No entry is a
    button: pressing one does nothing and sends nothing. With an older
    makiba the band keeps all of these marks.
39. With makiba at or after 3e1262d, the pull requests band uses makiba's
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
40. With the real `makiba` rebuilt at or after makiba #1192 (3e1262d), the
    projects part starts with the model's heading ("All repositories", or
    すべてのリポジトリ in Japanese) in place of the line starting "not in the
    model: projects heading words". Each project's line reads its name, its
    repository and, when it has a range, the range's words, state and
    budget (for example "Approved work #84 · needs your approval · 0 of 9
    tasks started"). A project with no repository reads "No repository
    recorded for this project" (リポジトリが未登録) in place of "not in the
    model: words for a project with no repository recorded". When a project
    has work that needs you or failed, its line ends with words like "1 need
    you · 2 failed" in the accent colour; when a new range is proposed
    beside a running one, a line starting "↳" under the project names it
    and its state. No "not in the model" text is left in the part. With an
    older makiba the part looks as before, with its marks.
41. With makiba rebuilt at or after makiba commit 3e1262d (makiba #1192),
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

To see the band and a waiting secretary without making the organization
fail, point **makiba program** for a moment at a stand-in that prints a
recorded answer, for example an executable file `/abs/path/stand-in` holding

```
#!/bin/sh
cat /abs/path/makiba-screen/tests/fixtures/model-interface-2-org-fault.json
```

(the fixture is real output of makiba's screen model with one fault of the
whole organization and the secretary waiting for input). For the cards, the
range rows and the ready part (20–29), let the stand-in print
`tests/fixtures/model-interface-2-answers-ranges.json` instead. For the
views band's words (38), `tests/fixtures/model-10705f3-views-en.json` (or
`-ja.json`) holds only the views part of a recording, so the other parts
show as missing; the real program shows them all. With the
stand-in, a press runs `stand-in send secretary <line>`, which prints the
fixture and exits 0, so the screen shows the line as sent while nothing
reaches the secretary: check 30 and 31 with the real program. Set the
program back to the absolute path of `makiba` afterwards.

To see the other failed sends of check 32, make a stand-in that prints the
recorded model for `screen model`, and exits 1 without printing anything
for `send`. In a WSL terminal, from the top of this repository:

```
cat > ~/makiba-stand-in-fails <<EOF
#!/bin/sh
if [ "\$1" = send ]; then exit 1; fi
cat "$PWD/tests/fixtures/model-interface-2-answers-ranges.json"
EOF
chmod +x ~/makiba-stand-in-fails
realpath ~/makiba-stand-in-fails
```

The last line prints the stand-in's full path. Then:

1. Type that path into **makiba program**, keep your own environment
   picked in **machine**, and press **Refresh**. You should see the
   recording's cards, ranges and ready rows.
2. Press a ready row's "Ask to start". The send exits 1, so you should see
   `conv.send_failed: <the message>` in the blocked colour (the recording
   carries no words for it), and "exit 1" in a muted line under it.
   Nothing reaches the secretary.
3. Without pressing **Refresh**, remove the stand-in, so the next send
   cannot start:

   ```
   rm ~/makiba-stand-in-fails
   ```

   Then press "Ask to start" again. You should see
   `conv.send_failed: <the message>` again, with a muted line starting
   with "the run did not complete:" and herdr-app's reason.
4. Set **makiba program** back to the full path of `makiba` and press
   **Refresh**.

### Selecting another range (Issue #57)

With the real `makiba` and at least two ranges approved:

1. Each other range's line under the selected range is now a button
   (unlike item 41's "no new button"). Press one: the range part at the
   top now shows that range (its heading, state, budget, project, Issues
   and, if it has not ended, "Ask to change it"), and the range shown
   before is the first of the other lines. The number of other lines and
   the last line ("and N more", when there is one) stay as they were.
2. Nothing is sent: the secretary's line and the line under it do not
   change, and makiba's ledger has no new message from the screen.
3. Press **Refresh**: the range you chose is still shown at the top.
4. With that range no longer in makiba's model (or after changing the
   program, prefix or machine), the screen shows makiba's own selected
   range again after **Refresh**.
5. With more than three other ranges, the last line ("and N more") is a
   button. Press it: a box listing every range but the one shown takes the
   place of the other lines and scrolls when long. Press a line in it:
   that range is shown at the top and the box closes.
6. Keyboard only: Tab, Shift-Tab and Left/Right move the bold border onto
   each range line, the "and N more" button and each line of the open
   box (the box scrolls to the line under the border); Enter selects it
   as a press does.
7. A line marked as unreadable (for example "range N · not in the model")
   is not a button.

## Checks

```
git ls-files -z '*.js' | xargs -0 -r -n1 node --check
node --test "tests/*.test.js"
```

CI (`.github/workflows/ci.yml`) runs both on pull requests and pushes to
main. No dependency is installed.
