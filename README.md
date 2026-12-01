# makiba-screen

The person's screen for makiba: a herdr-app mod that runs the read-only verb
`makiba screen model` and draws the JSON it returns.

The screen is read-only. It runs only `makiba screen model` with a constant
argument vector, never builds a shell line, and never types into a terminal.

The conversation panel shows the secretary's terminal in the panel's own
herdr-app pane, split below the screen's pane in the screen's tab. Only the
person opens it. To do so the screen runs only five herdr-app layout
commands: `pane.split` on the screen's pane, and `terminal.show`,
`pane.focus`, `pane.zoom` and `pane.close` on the panel's own pane. The
secretary's own pane, in its own space, is never focused, zoomed or closed,
and the screen never kills or parks a terminal, sends, or types keys.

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
    `model.conv`, its herdr-app terminal, the screen's own pane and the
    panel's new pane, the panel's states, the commands each press runs and
    what the line draws, plain JavaScript tested under node.
- `tests/` — `node --test` tests of `answer.js`, `frame.js` and
  `conversation.js`, with fixtures.

## Install

herdr-app runs on the host, outside makiba's sandbox; only the person can
install and try the mod.

1. Copy the folder `makiba-screen/` of this repository to
   `<app home>/mods/makiba-screen/` (the folder name must stay
   `makiba-screen`; `mod.json` names it in its palette entry).
2. Run `herdr-app check <app home>/mods/makiba-screen`. It must exit 0. The
   mod runs nothing during the check.
3. Open the panel from the palette ("makiba screen") beside the secretary's
   terminal.
4. In the panel, set **makiba program** to the absolute path of the `makiba`
   program (herdr runs a program without the person's login `PATH`, so a bare
   `makiba` is refused; makiba's runbook herdr-app.md section 4.1).
5. The way to the base: pick the **machine** the base runs on ("this
   computer" when it is local), and, when the base is reached through a
   program such as WSL, set **prefix** to a JSON array, for example
   `["wsl.exe", "-e"]`. The run is then `wsl.exe -e <makiba program> screen model`.
6. For the conversation panel, the makiba session must be a herdr machine:
   register it once on the host with
   `hc machine add wsl --name makiba --session makiba`, and pick the machine
   **makiba** in the panel. The secretary's terminal is then listed by
   herdr-app as `makiba/<id>`, and the panel finds it only on that machine.
7. Press **Refresh**. The settings are kept in the panel's local storage.

## What only the person can check

On the host, with the mod installed as above:

1. `herdr-app check <app home>/mods/makiba-screen` exits 0.
2. The panel opens from the palette; `main.js` loads `answer.js` (a load error
   would show no panel).
3. With the makiba program empty or relative, the panel shows "Could not read
   makiba screen model" and why, and runs nothing.
4. With the right program, the panel shows the secretary's line, then the
   `top` entries as `key: value`, and the parts not drawn yet as
   "— not drawn yet". With no fault of the whole organization there is no
   band.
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

The conversation panel (Issue #1), with the makiba base running and the
machine **makiba** picked (Install step 6):

10. First, with a throwaway terminal instead of the secretary: a terminal
    shown in another pane by `terminal.show {terminal, pane}` keeps running
    when that pane is closed with `pane.close {pane}` (herdr-app's AGENTS.md
    says closing a pane ends the terminals in it; whether that includes a
    terminal only shown there is not written down). If it ends, stop here:
    Close would end the secretary.
11. herdr-app's `terminals()` lists the makiba session's terminals: the line
    under the secretary's line shows one button ("conv.open" until makiba's
    model carries the word). With the secretary's terminal not found, it
    shows "conv.in_terminal · terminal secretary" with no button, and nothing
    else changes. Refresh never opens the panel.
12. Pressing it splits a new pane below the screen's pane, in the screen's
    tab (`pane.split {direction: "down", pane: <screen's pane>}`). herdr-app
    lists the new pane only after `run` returns, so the screen looks for it
    in `panes()` up to 8 times, 250 ms apart (one `cx.timer.every` the
    screen starts when it opens; herdr-app mods have no `setTimeout`); if it
    is still not listed, the line shows "the panel's new pane is not one
    pane (0) after 8 looks" and nothing more runs (the
    split's shell pane is then closed by hand). Once seen, it shows the
    secretary's terminal in it (`terminal.show {terminal, pane: <new pane>}`)
    and moves the input there (`pane.focus {pane: <new pane>}`). The space
    does not change, and the secretary's own pane in the makiba space stays
    where it is, unfocused. The line shows Half (marked), Whole and Close.
13. The screen's pane is found as the one `panes()` entry with
    `mod: "makiba-screen"`; with two screens open, Open shows an error and
    splits nothing.
14. Whole fills the tab with the panel's pane (`pane.zoom {pane}`); Half
    brings it back. Neither touches the secretary's own pane.
15. Escape in the panel's pane goes to the terminal (it interrupts the
    secretary's turn) and never closes the pane.
16. Keyboard only: open the panel, move the focus back to the screen with
    herdr-app's pane keys (`pane.go`), reach Close and Half/Whole, and close.
17. Close removes only the panel's pane (`pane.close {pane: <new pane>}`).
    The secretary keeps running and its own pane stays in the makiba space.
    Closing the panel's pane with herdr-app's own controls turns the line
    back to Open at the next Refresh or press.
18. No other terminal is ever shown, and nothing is typed into the
    secretary's terminal.

To see the band and a waiting secretary without making the organization
fail, point **makiba program** for a moment at a stand-in that prints a
recorded answer, for example an executable file `/abs/path/stand-in` holding

```
#!/bin/sh
cat /abs/path/makiba-screen/tests/fixtures/model-interface-2-org-fault.json
```

(the fixture is real output of makiba's screen model with one fault of the
whole organization and the secretary waiting for input). Set the program back
to the absolute path of `makiba` afterwards.

## Checks

```
git ls-files -z '*.js' | xargs -0 -r -n1 node --check
node --test "tests/*.test.js"
```

CI (`.github/workflows/ci.yml`) runs both on pull requests and pushes to
main. No dependency is installed.
