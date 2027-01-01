# File layout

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
    and the secretary's line (`model.conv`) at interface 3, also plain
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
  - `cost.js` — what the work costs (Issue #274): `model.usage` read by day
    and by task, the amounts' words, and the cost window's own state. Every
    amount is one makiba gives, but for two that are worked out of makiba's:
    a task's work after its first review, and what the review of a round under
    way cost so far. The amounts side by side on a task add up to the task's,
    in cents as drawn, or the card says by how much they do not (Issue #285).
    Plain JavaScript tested under node.
  - `cost-view.js` — the cost window, a second copy of the mod in a herdr-app
    overlay: it draws the model the screen has read and runs nothing.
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
  - `range-end.js` — turning down a proposed range from its card on the
    person's two presses (Issue #213): the read that checks the range is
    still proposed as shown, the argument vector of `makiba range end`, one
    run per confirmed press, the act's state, its words and what the card
    draws for it. Plain JavaScript tested under node.
  - `range-waiting.js` — the ranges that wait for the person's approval
    (Issue #131): one card per proposed range, with the model's status
    words, its id, project and how many Issues it would start, drawn with
    the answer cards and holding the approve act. Plain JavaScript tested
    under node.
  - `range-report.js` — a paused or ended range's report
    (`ranges[].report`, Issue #221): what the selected range's card draws
    after its Issues and before its footer (the heading, the reason, what
    landed, what did not and what waits on the person), each Issue's number
    opening the Issue on GitHub as in a waiting range's statement. Plain
    JavaScript tested under node.
  - `hand-merges.js` — the pull requests the person merges by hand on
    GitHub (`model.hand_merges`, Issue #129): one card per entry, drawn
    after the answer cards, with what to merge, why, what follows (what
    merging and not merging do in makiba's words where it sends them, Issue
    #173; else the screen's sentence), and "Open on GitHub", which opens the
    page as a pull request row does and runs nothing. Plain JavaScript
    tested under node.
  - `views.js` — the views band (`model.views`): each view's count and its
    failed or needs-you mark (failed in the theme's blocked colour,
    needs-you in its accent; a failed mark followed by the pull requests
    it counts, `mark_names`, when makiba sends them, Issue #257), its
    heading, names, issues lines and Task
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
    model's row, OWNER/NAME#N · method, the gate's reason and each warning,
    folded where the model sends the card's plain words,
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
    every 15 s while open (Issues #101, #220) and the in-place read it shares
    with the read after an answer, a restart or a range approval (Issue #104):
    when a tick reads (never while a read is out, the settings changed, the
    window is hidden, or an act is open, running or owed its read), whether a read is drawn
    (only a changed answer) and how the keys' cursor is kept. A tick only
    reads. Plain JavaScript tested under node.
  - `failures.js`, `failures-view.js` — the failures band and its drawing;
  - `oneoff.js`, `oneoff-view.js` — the one-off tasks part and its drawing;
  - `prs.js`, `prs-view.js` — the pull requests band and its drawing;
    `pr-open.js` — "Open on GitHub", its address built from the row;
  - `projects.js`, `projects-view.js` — the projects band and its drawing;
  - `others.js`, `range-card.js`, `range-label.js`, `range-pick.js` — the
    selected range and the other ranges, a range's tasks, the label of a range
    that ended with tasks open, and the person's choice of range;
  - `sidebar.js` — what the sidebar's entries select; `top.js` — the top line;
  - `issue-lists.js` — the lists of Issues not ready and projects not checked;
  - `structure.js`, `look.js`, `row-words.js` — rows drawn from the model's
    fields, the colour and mark of each state, and the words kept under a row;
  - `boxes.js`, `reveal.js` — long contents in a box that scrolls, and the
    ready rows' fold.
- `docs/host-checks/` — what only the person can check, one file per part.
- `reference/` — herdr-app's mod API files (`AGENTS.md` as
  `herdr-app-AGENTS.md`, `herdr.d.ts`, `gpui-kit.d.ts`, with herdr-app's
  licence) and recordings of `makiba screen model` in English and Japanese
  with placeholder names, each pinned to a version by a manifest, and how to
  replace them after an update ([`reference/README.md`](../reference/README.md)).
- `docs/presses.md` — what each press runs; `docs/screenshot/` — the README's
  picture, the made-up data and the stand-in that show it again.
- `tests/` — `node --test` tests of the modules and of `main.js` drawn under
  stand-ins of herdr-app, with fixtures. Tests made for Windows are
  `tests/windows/*.test.js`, run by CI's Windows job.
- `install.ps1`, `install.sh` — install the screen into herdr-app or update
  it: on Windows by one line of PowerShell, and on Linux, macOS and Windows
  with WSL by the script.
- `tools/preview.js`, `tools/preview/` — a preview of the screen or of one
  part, drawn by `main.js` under a stand-in of herdr-app and written as an
  HTML page ([`preview.md`](preview.md)).
