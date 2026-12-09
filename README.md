# makiba-screen

The person's screen for makiba: a herdr-app mod that runs the read-only verb
`makiba screen model` and draws the JSON it returns.

The screen is read-only, except that a press by the person may send a
line with `makiba send secretary`. It reads with `makiba screen model`, with
a constant argument vector, and, when the person presses a task in the Task
history view, with the read verb `makiba screen history --task <id>` (a
checked task id, through the same prefix and machine). When the person presses (click, Enter or Space)
one of four controls, "Ask the secretary to look" (`act.ask_look`),
"Discuss it first" (`answer.discuss`), "Ask to change it" (`range.change`)
or the ready part's "Ask to start", it runs `makiba send secretary <line>`
once. The line is a fixed template holding only a checked task id,
OWNER/NAME#N or number: "Please look at <task id>.", "Please take up
<OWNER/NAME>#<N>.", "Question <n>:" or "About approved work #<n>:". The last
two ("Discuss it first", "Ask to change it") are sent only with the person's
own text after them (Issue #137): the press opens a field and sends nothing;
only the field's Send, with a text of at most 2,000 characters in it, sends,
and only with an empty prefix or one that is `wsl.exe` up to `-e` (no shell
may read the text). The
argument vector is the makiba program (through the same prefix and machine
as `makiba screen model`), then `send` and `secretary`, then the line as
one argument. Beside the binary_replaced fault of the band of the whole
organization, a "Restart" control opens a confirmation; only the person's
press of its "Restart now" runs `makiba restart` (the makiba program through
the same prefix and machine, then `restart`, nothing else) once, one run at
a time and never retried; while it runs, no new answer, approval,
registration or update starts, and a confirmation of an answer or approval
that is open when "Restart now" is pressed closes (one already running then
goes on); when it ends, the screen shows makiba's first line
and reads `makiba screen model` once. On an answer card whose model line
for an answer is exactly `makiba answer <id> yes` (or `no`), an "Answer yes"
(or "Answer no") control opens a confirmation in the card; only the
person's press of its "Send yes" (or "Send no") runs `makiba answer <id>
yes|no` (the makiba program through the same prefix and machine, then
`answer`, the entry's checked id and the constant answer, then, only when
the person typed a note in the confirmation's field (Issue #100), `--note`
and that one-line text as one argument, nothing else)
once, one run at a time and never retried; when it ends, the screen reads
`makiba screen model` once and shows makiba's first line in the answered
card under its buttons (at the top of the answers part once the card is no
longer drawn) and in the foot (unless the settings changed while it ran:
then nothing is shown or read). On a proposed range whose model `approve`
control is readable (Issue #96), an "Approve exactly this" control opens a
confirmation in the range's card among the answer cards, Issue #131 (the read, the merge approval mode, the
Issues that would start, a field for the id); only the person's press of
its "Send approval" runs, through the same prefix and machine with the
settings copied at the press, first the read-only `makiba screen confirm
--control <C> --typed <text>` (C built by the screen from what was shown),
then, only when its line is exactly `makiba range approve <id> --read <r>
--mode <m>` for what was shown, those words with the one constant `--yes`,
once, one run at a time and never retried; when it ends, the screen reads
`makiba screen model` once and shows "Approved range <id>." or makiba's
first error line in the card while the range still waits, else under the
range's row (at the top of the ranges part once the range is no longer
drawn), and in the foot. On a pending merge card whose
model `approve` control and fields are readable (Issue #103), an "Approve
exactly this" control opens a confirmation in the card (the pull request,
the full head, the method, the gate's verdict and reason, every warning,
the approval text to sign, a field for the id); only the person's press of
its "Send approval" runs, through the same prefix and machine with the
settings copied at the press, first the read-only `makiba screen confirm
--control <C> --typed <text>` (C built by the screen from the entry's id),
then, only when its line is exactly `makiba merge approve <id>` for that
entry, those words with the one constant `--yes`, once, one run at a time
(with the answer and the range approval too) and never retried; when it
ends, the screen reads `makiba screen model` once and shows "Approved
merge entry <id>." or makiba's first error line in the card (at the head of
the merge cards once the card is no longer drawn) and in the foot. It
never shows what `makiba merge approve` prints on stdout. On a new
repository's registration proposal (Issue #112), the model's approve control
opens a confirmation in the proposal's card; only the person's press of its
"Register" runs, through the same prefix and machine with the settings
copied at the press, first the read-only `makiba screen confirm --control
<C>` (C built by the screen from the proposal's slug and read; nothing is
typed), then, only when its line is exactly `makiba setup <repo> --slug
<slug> --read <read>` for what was shown, those words with the one constant
`--yes`, once and never retried, with no other approval, answer or restart
at the same time; when it ends, the screen reads `makiba screen model` once
and shows "Registered <repo>." or makiba's first error line under the
proposal and in the foot. When the model's `update` names a newer release
(Issue #111), an "Update to the latest release" control stands next to
Restart, or in a card of its own at the band's place when no Restart is
drawn; it opens a confirmation with a field for the version. Only the
person's press of its "Update now" runs, through the same prefix and
machine with the settings copied at the press, first the read-only `makiba
screen confirm --control <C> --typed <text>` (C built by the screen from the
version shown), then, only when its line is exactly `makiba upgrade
--version <version>` for that version, those words and nothing else, once,
never retried, with no answer, approval or restart at the same time; when it
ends, the screen reads `makiba screen model` once and shows, where Restart's
outcome stands, that the update finished with the build now running, or
makiba's first error line. On an answer card of a paused range whose model
`resume` also says what a resume replaces (`resume.replaces_words`, Issue
#183), the model's control stands in the place of "Answer yes" and "Answer
no" and opens a confirmation in the card with a field for the range's
number. Only the person's press of its send runs, through the same prefix
and machine with the settings copied at the press, first the read-only
`makiba screen confirm --control <C> --typed <text>` (C built by the screen
from the range shown), then, only when its line is exactly `makiba range
resume <n>` for that range, those words with the one constant `--yes`, once,
never retried, with no answer, approval, update or restart at the same
time; when it ends, the screen reads `makiba screen model` once and shows
that new tasks start again, or makiba's first error line, in the card (at
the top of the answers once the card is no longer drawn) and in the foot.
On the card of a project whose model `unseen` is not null (Issue #193), the
person's one press of the model's mark control runs the model's line once,
only when it is exactly `makiba config set phase_seen <n> --project <slug>`
for that project (the makiba program through the same prefix and machine,
then those words), never retried and not while a restart or an update runs;
when it ends, the screen reads `makiba screen model` once, and a failure
shows makiba's first error line in the card.
In the Settings dialog (Issue #197), only the person's press of its "Set"
changes a setting of makiba, once, never retried and not while a restart or
an update runs: a choice runs `makiba config set <key> <value> [--project
<slug>]`, only when the model's line is exactly that; a typed value runs
first the read-only `makiba screen confirm --control <C> --typed <text>`,
then, only when its line is exactly `config set` of that key, text and
project, those words (the text as one argument, and only with an empty
prefix or one that is `wsl.exe` up to `-e`). A setting that loosens what is
asked of the person says so above "Set". When it ends, the screen reads
`makiba screen model` once.
It runs no other
makiba verb that changes state, never sends, restarts, updates, answers or approves anything
without a press (not on Refresh, the timer, focus or another key), never
builds a shell line, and never types into a terminal.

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
  - `mod.json` — its palette entry, which opens the screen in a tab of its
    own (`tab.new`), and `"place": "none"`, so herdr-app docks no copy of
    it by itself;
  - `main.js` — the view;
  - `phase.js` — each project's phase and its landings not marked seen
    (Issue #193): what is drawn of them, the argument vector of the mark's
    line, one run per press and its state, plain JavaScript tested under
    node;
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
    (`model.ranges`), the fixed templates the four controls send (a task id,
    OWNER/NAME#N or a number only, never record text), the model's words
    for them, and the screen's Sent and Discussing memories, plain
    JavaScript tested under node.
  - `parts.js` — the shared parts every module draws with: cards, round
    labels, the corners of what can be pressed, and the spacing (Issue #139).
  - `confirm-space.js` — the spacing of every confirmation.
  - `card-actions.js` — where a card's buttons stand: at the right end of
    the label's line, or in a row at the card's foot (Issue #126).
  - `ready.js` — the ready part (`model.ready`): its rows in the model's
    order, each with an "Ask to start" button whose message `cards.js`
    builds, plain JavaScript tested under node. The screen draws the first
    ten rows and one button that draws the rest and folds them again (Issue
    #186, `reveal.js`): herdr-app interrupts a re-render that runs too long.
    That press sends nothing.
  - `settings.js` — the settings a person may change (Issue #197): what
    `model.settings` offers, the argument vectors of `makiba config set` and
    `makiba screen confirm`, and the state of a change, which the screen
    keeps. Plain JavaScript tested under node.
  - `settings-view.js` — the Settings dialog, a second copy of the mod in a
    herdr-app overlay: it draws that state and the screen's own program,
    prefix and machine.
  - `send.js` — sending on a press: the message re-checked against the four
    templates (two of them with the person's own text, Issue #137), the
    argument vector of `makiba send secretary`, one run per
    press, and what is shown after it, plain JavaScript tested under node.
  - `issue.js` — the Issue an answer card or a merge card is about (Issue
    #117): its line `Issue OWNER/NAME#N · title`, read from the entry's
    `issue`, with a mark for each field that cannot be read. Plain
    JavaScript tested under node.
  - `summary.js` — the fold of an entry whose title makiba put in the
    person's words (Issue #167): its `summary` and `original`, the button's
    word and the fold's id. A press only opens or closes it. Plain
    JavaScript tested under node.
  - `talk.js` — the field under "Discuss it first" and "Ask to change it"
    (Issue #137): its words, its state (open, sending, the unsent texts
    kept) and what is drawn. Plain JavaScript tested under node.
  - `restart.js` — the constant line shown under a binary_replaced row of
    the organization band, telling the person to type `makiba down`, then
    `makiba up`, in their login shell, and the Restart control under it:
    the argument vector of `makiba restart`, one run per confirmed press,
    the control's state (confirmation, run, outcome, the one read after) and
    what it draws. Plain JavaScript tested under node.
  - `update.js` — updating makiba to the latest release on the person's
    press (Issue #111): what `model.update` offers, the argument vectors of
    `makiba screen confirm` and `makiba upgrade --version`, one check and one
    run per confirmed press, the act's state (confirmation, run, outcome, the
    one read after) and what is drawn. Plain JavaScript tested under node.
  - `resume.js` — starting a paused range's new tasks again from its answer
    card on the person's press (Issue #183): which entries offer it, the
    argument vectors of `makiba screen confirm` and `makiba range resume`,
    one check and one run per confirmed press, the act's state and what is
    drawn. Plain JavaScript tested under node.
  - `acts.js` — answering a pending entry on the person's press (Issue
    #95): which answers each entry offers (its model line exactly `makiba
    answer <id> yes|no`), the argument vector of `makiba answer`, one run
    per confirmed press, the act's state (confirmation, run, outcome, the
    one read after) and what an answer card draws for it. Plain JavaScript
    tested under node.
  - `answer-note.js` — the optional note of an answer (Issue #100): which
    text is sent, the one addition it makes to the argument vector and its
    gate, the line under its field, and the note kept when its answer
    failed. Plain JavaScript tested under node.
  - `answer-words.js` — the words of an answer's confirmation (Issue #182),
    its card's buttons, running line and outcome lines (Issue #184):
    makiba's, in the model's language (`answers.confirm_words`), the
    screen's English when the model sends none, and a mark for a word that
    cannot be read. Plain JavaScript tested under node.
  - `outcome.js` — the word of the "Dismiss" control that puts away a failed
    answer's, restart's or merge approval's line (Issue #125): makiba's
    (`outcome_words.dismiss`), "Dismiss" when the model sends none. Plain
    JavaScript tested under node.
  - `range-approve.js` — approving a proposed range on the person's press
    (Issue #96): which ranges offer it (their approve control and proposal
    readable within the bounds the act runs, else a visible mark), the
    argument vectors of `makiba screen confirm` and `makiba range approve
    … --yes`, one check and one run per confirmed press, the act's state
    (snapshot, settings revision, stale check results dropped, outcome, the
    one read after) and what a range draws for it. Plain JavaScript
    tested under node.
  - `range-waiting.js` — the ranges that wait for the person's approval
    (Issue #131): one card per proposed range, with the model's status
    words, its id, project and how many Issues it would start, drawn with
    the answer cards and holding the approve act. Plain JavaScript tested
    under node.
  - `hand-merges.js` — the pull requests the person merges by hand on
    GitHub (`model.hand_merges`, Issue #129): one card per entry, drawn
    after the answer cards, with what to merge, why, what follows (what
    merging and not merging do in makiba's words where it sends them, Issue
    #173; else the screen's sentence), and "Open on GitHub", which opens the
    page as a pull request row does and runs nothing. Plain JavaScript
    tested under node.
  - `views.js` — the views band (`model.views`): each view's count and its
    failed or needs-you mark (failed in the theme's blocked colour,
    needs-you in its accent), its heading, names, issues lines and Task
    history entry in the model's words, with a visible mark for each word
    an older makiba does not send, and the rows the view draws with their
    colours, plain
    JavaScript tested under node; `views-view.js` draws those rows.
  - `project-filter.js` — the project filter (Issue #69): at every width
    "All repositories" and the project entries are
    controls that filter the parts carrying a project to one repository
    (the band of the whole organization and the top line never), the
    screen's own state that sends nothing; the parts drawn and pressed are
    read through one derivation (`shownParts`), plain JavaScript tested
    under node.
  - `project-menu.js` — the project dropdown (Issue #108): the one control
    that stands for the project entries, which entry it shows, when its
    list scrolls and what the keys do while it is open. Plain JavaScript
    tested under node.
  - `merges.js` — the pending merges (`model.merges`, Issue #97): each
    open merge entry read into a card drawn after the answer cards (the
    model's row, OWNER/NAME#N · method, the gate's reason, each warning,
    and the model's "Approve exactly this", a control where the entry
    offers the approval, else a label that presses nothing), with a visible
    mark for each field that cannot be read, plain JavaScript tested under
    node.
  - `merge-approve.js` — approving a pending merge on the person's press
    (Issue #103): which entries offer it (every field the confirmation
    shows readable, one card per id, else a visible mark), the argument
    vectors of `makiba screen confirm` and `makiba merge approve <id>
    --yes`, one check and one run per confirmed press, the act's state
    (snapshot, settings revision, stale check results dropped, outcome, the
    one read after) and what a merge card draws for it. Plain JavaScript
    tested under node.
  - `setup.js` — registering a new repository on the person's press (Issue
    #112): the proposals (`model.setups`) read into cards, with a visible
    mark for each field that cannot be read, the argument vectors of `makiba
    screen confirm` and `makiba setup … --yes`, the act's state (snapshot,
    stale check results dropped, outcome, the one read after) and what a
    card draws. Plain JavaScript tested under node.
  - `merge-card.js` — a pending merge in makiba's plain words
    (`model.merges[].card`, Issue #123): the words the card and its
    confirmation show, what approving and refusing do among them (the
    confirmation only, each beside makiba's label, Issue #168), and the ids
    of its two folds. Plain JavaScript tested under node.
  - `layout.js` — the screen's columns at its width (three columns from
    1200 px, two from 1024 px, one below), which part goes in which column
    and the order they are built in, plain JavaScript tested under node.
  - `history.js` — the Task history view: the task ids the model names,
    the argument vector of `makiba screen history --task <id>`, one read
    per press, the reading of its answer (every row, every field) and what
    the view draws, plain JavaScript tested under node.
  - `reread.js` — the screen's own re-read of `makiba screen model` once
    every 90 s while open (Issue #101) and the in-place read it shares with
    the read after an answer, a restart or a range approval (Issue #104):
    when a tick reads (never while a read is out, the settings changed, or
    an act is open, running or owed its read), whether a read is drawn
    (only a changed answer) and how the keys' cursor is kept. A tick only
    reads. Plain JavaScript tested under node.
- `docs/host-checks/` — what only the person can check, one file per part.
- `reference/` — herdr-app's mod API files (`AGENTS.md` as
  `herdr-app-AGENTS.md`, `herdr.d.ts`, `gpui-kit.d.ts`, with herdr-app's
  licence) and recordings of `makiba screen model` in English and Japanese
  with placeholder names, each pinned to a version by a manifest, and how to
  replace them after an update (`reference/README.md`).
- `tests/` — `node --test` tests of `answer.js`, `frame.js`,
  `conversation.js`, `cards.js`, `ready.js`, `send.js`, `views.js` and
  `history.js`, with
  fixtures.

## Install

The screen runs inside herdr-app, so you need three things: herdr-app,
makiba, and a copy of this repository.

- **herdr-app**: get it from <https://github.com/herdrdev/herdr-app>. It is
  offered for Linux (x86-64 and ARM64; it needs a desktop session and a
  working Vulkan driver), macOS (Apple silicon; on an Intel Mac you build it
  from source) and x64 Windows. The install commands below are the ones its
  README gave on 2026-12-09; if they differ there now, follow its README.
- **makiba**: install it and start its base as its start page says:
  <https://github.com/suisya-systems/makiba/blob/main/docs/start-on-your-own-repository.md>.
  It runs on Linux and macOS, and on Windows through WSL. makiba installs
  its own pinned herdr-core for its base: nothing here asks you to replace
  it.
- **this repository**: `git clone`, in the steps below.

Follow the part for your system:

- [Windows with WSL](#windows-with-wsl): herdr-app on Windows, makiba in
  WSL. Where other documents here say "Install step N", they mean these
  steps.
- [Linux and macOS](#linux-and-macos): herdr-app and makiba on the same
  computer. **These steps are untried: nobody has yet followed them on a
  real Linux or macOS host.**

### Windows with WSL

herdr-app keeps its files on the Windows side, in
`%USERPROFILE%\.config\herdr-app` (seen from WSL:
`/mnt/c/Users/<user>/.config/herdr-app`, where `<user>` is your Windows user
name). Each step says which shell to type it in: a WSL terminal, or Windows
PowerShell.

Before you start, you need:

- herdr-app installed on Windows and opened at least once, so its folder
  `%USERPROFILE%\.config\herdr-app` exists. To install it, in Windows
  PowerShell (x64 Windows 10 1803 or newer, with `curl` and `tar`):

  ```
  irm https://releases.herdr.dev/app/install.ps1 | iex
  ```

  Then open **Herdr** from the Start menu. The installer adds herdr-app to
  your user `PATH`: open a new PowerShell window for the steps below;
- makiba installed in WSL, with its base running;
- the full path of the `makiba` program in WSL: in a WSL terminal,
  `command -v makiba` prints it (for example `/home/<you>/.local/bin/makiba`).
  herdr-app does not use your login `PATH`, so a bare `makiba` will not be
  found;
- a copy of this repository in WSL. In a WSL terminal:

  ```
  git clone https://github.com/suisya-systems/makiba-screen
  cd makiba-screen
  ```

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
   folder must keep the name `makiba-screen`. herdr-app does not show the
   screen by itself: it opens from the command palette (step 5).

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
   the screen open in a new tab of its own, across the tab's whole width
   (wide enough for its three columns on a window of about 1440 px or
   more), with a **Refresh** and a **Settings** button.

6. Tell the screen where makiba is: press **Settings** and type the full
   path of the `makiba` program (from `command -v makiba` above) into the
   **makiba program** field.

7. Choose where the screen runs `makiba`: in the **machine** list, pick
   your own environment, the one where you run `makiba` yourself (here
   **wsl**, the machine for your WSL environment from step 4), and leave
   the **prefix** field empty. Do not pick **makiba** (the machine from
   step 4): a `makiba` run there runs inside the base's enclosure, cannot read your key, and makiba refuses every send ("denied:
   no valid key"). The conversation panel still finds the secretary in the
   makiba session (step 4), whatever machine is picked here.

8. Check that it works: close the dialog and press **Refresh**. You should see "Loading…", then
   the line "Secretary: …" and makiba's counts, not "Could not read makiba
   screen model". The screen remembers these settings the next time it
   opens.

To update the screen to a newer copy of this repository, run `git pull` in
your copy, then step 2 again (after step 1's `APP_HOME=` line, in a new
terminal) and step 3. herdr-app reloads a mod when its files change, so an
open screen picks up the new copy; press **Refresh** and check step 8
again.

### Linux and macOS

**Untried**: these steps come from herdr-app's documents and from this
screen's code, and nobody has yet followed them on a real Linux or macOS
host. herdr-app and makiba run on the same computer, and every command is
typed in a terminal there. herdr-app keeps its files in
`~/.config/herdr-app`.

Before you start, you need:

- herdr-app installed and opened at least once, so its folder
  `~/.config/herdr-app` exists. To install it on Linux or on a Mac with
  Apple silicon (for an Intel Mac, see the end of this item):

  ```
  curl -fsSL https://releases.herdr.dev/app/install.sh | sh
  ```

  The installer adds Herdr to your apps and puts the `herdr-app` command in
  `~/.local/bin`; add that folder to your `PATH` if the installer asks. On
  macOS the app is then in `~/Applications/Herdr.app`. On Apple silicon you
  can instead drag Herdr from
  <https://releases.herdr.dev/app/Herdr.dmg> to Applications, or run
  `brew install --cask herdr-app`; open the installed app (not the copy on
  the disk image) once, and it makes `~/.local/bin/herdr-app`. On an Intel
  Mac, build herdr-app from source as its repository says;
- makiba installed, with its base running;
- `git`.

Then:

1. Get this repository and go into it:

   ```
   git clone https://github.com/suisya-systems/makiba-screen
   cd makiba-screen
   ```

2. Copy the mod into herdr-app's `mods` folder, from the top of this
   repository:

   ```
   APP_HOME="$HOME/.config/herdr-app"
   ls "$APP_HOME"
   ```

   You should see herdr-app's files, among them `AGENTS.md` and `keys.json`.
   If `ls` says "No such file or directory", open herdr-app once and try
   again. Then:

   ```
   mkdir -p "$APP_HOME/mods/makiba-screen"
   cp -R makiba-screen/. "$APP_HOME/mods/makiba-screen/"
   ls "$APP_HOME/mods/makiba-screen"
   ```

   You should see `mod.json`, `main.js` and the other `.js` files. The
   folder must keep the name `makiba-screen`.

3. Check that herdr-app accepts the mod:

   ```
   "$HOME/.local/bin/herdr-app" check "$HOME/.config/herdr-app/mods/makiba-screen"
   echo $?
   ```

   You should see no error and `0` on the last line. The mod sends nothing
   during the check.

4. Find the full path of the `makiba` program, and keep it for step 6:

   ```
   command -v makiba
   ```

5. Open the screen in herdr-app: press **Ctrl+Shift+P** (**Cmd+Shift+P** on
   macOS) to open the command palette, type `makiba screen` and choose the
   entry **makiba screen**. You should see the screen open in a new tab of
   its own, with a **Refresh** and a **Settings** button.

6. Tell the screen where makiba is: press **Settings**, type the full path
   from step 4 into the **makiba program** field (a bare `makiba` may not be found), leave the
   **prefix** field empty, and for **machine** pick **this computer**.

7. Close the dialog and press **Refresh**. You should see "Loading…", then the line
   "Secretary: …" and makiba's counts, not "Could not read makiba screen
   model". The screen remembers these settings the next time it opens.

The conversation panel (the secretary's terminal below the screen) needs
herdr-app to list the terminals of makiba's herdr-core session. How to set
that up on Linux or macOS is not established yet, so there is no step for it
here: while herdr-app does not list the secretary's terminal, the screen
shows no button to open the conversation.

To update the screen to a newer copy of this repository, run `git pull` in
your copy, then steps 2 and 3 again.

## Host checks

What only the person can check after installing (that the screen shows
makiba's state truly and does nothing on its own) is in
[`docs/host-checks/`](docs/host-checks/README.md): one file per part of
the screen, each with its own numbered checks, and `stand-in.md` for
showing a recorded answer. Go through every part's file.

## Checks

```
git ls-files -z '*.js' | xargs -0 -r -n1 node --check
node --test "tests/*.test.js"
```

CI (`.github/workflows/ci.yml`) runs both on pull requests and pushes to
main. No dependency is installed.

## License

makiba-screen is under the MIT License: see [`LICENSE`](LICENSE).

The herdr-app and gpui-shell files carried in `reference/herdr-app/` are not
under it. They keep their own licence, the Apache License 2.0: the text is in
[`reference/herdr-app/LICENSE`](reference/herdr-app/LICENSE), and
`reference/herdr-app/manifest.json` says where each file comes from and whom
it is attributed to.
