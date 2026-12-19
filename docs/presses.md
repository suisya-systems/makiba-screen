# What each press runs

The rules the screen keeps: what it reads on its own, and what each press of the person runs.
The screen's code and its tests under `tests/` hold them.

## Reading

The screen only reads on its own: makiba's state changes only on a press by
the person, as listed here. It reads with `makiba screen model`, with a
constant argument vector: when it opens, on Refresh, once every 15 s while
open (it waits while an act is under way or the window is hidden, and reads
as soon as that ends), and once after an act or a restart ends. When the person presses a task in the Task history view, or "Show its
history" on a one-off task or a failure, it reads with
`makiba screen history --task <id>` (a checked task id, through the same
prefix and machine), and again on Refresh while that history is shown.

## Sending a line to the secretary

When the person presses (click, Enter or Space) one of four controls, "Ask
the secretary to look" (`act.ask_look`), "Discuss it first"
(`answer.discuss`), "Ask to change it" (`range.change`) or the ready part's
"Ask to start", it runs `makiba send secretary <line>` once. The line is a
fixed template holding only a checked task id, OWNER/NAME#N or number:
"Please look at <task id>.", "Please take up <OWNER/NAME>#<N>.", "Question
<n>:" or "About approved work #<n>:". The last two ("Discuss it first", "Ask
to change it") are sent only with the person's own text after them (Issue
#137): the press opens a field and sends nothing; only the field's Send,
with a text of at most 2,000 characters in it, sends, and only with an empty
prefix or one that is `wsl.exe` up to `-e` (no shell may read the text). The
argument vector is the makiba program (through the same prefix and machine
as `makiba screen model`), then `send` and `secretary`, then the line as one
argument.

## Restart

Beside the binary_replaced fault of the band of the whole organization, a
"Restart" control opens a confirmation; only the person's press of its
"Restart now" runs `makiba restart` (the makiba program through the same
prefix and machine, then `restart`, nothing else) once, one run at a time
and never retried; while it runs, no new answer, approval, registration,
update, resume, mark of landings or setting change starts, and a
confirmation of an answer or approval that is open when "Restart now" is
pressed closes (one already running then goes on); when it ends, the screen
shows makiba's first line and reads `makiba screen model` once.

## Answering

On an answer card whose model line for an answer is exactly
`makiba answer <id> yes` (or `no`), an "Answer yes" (or "Answer no") control
opens a confirmation in the card; only the person's press of its "Send yes"
(or "Send no") runs `makiba answer <id> yes|no` (the makiba program through
the same prefix and machine, then `answer`, the entry's checked id and the
constant answer, then, only when the person typed a note in the
confirmation's field (Issue #100), `--note` and that one-line text as one
argument), then always `--via screen --control <C>` (Issue #259), nothing
else, once, one run at a time and never retried. C names the control that was
actually pressed: `button:act-yes` for a click on "Send yes|no", or
`key:enter:act-yes` or `key:space:act-yes` for that key on the keys' cursor;
there is no default, so a press that came by neither runs nothing, and Enter
on the opened confirmation (the cursor is on Cancel) sends nothing. The
model's own line stays plain `makiba answer <id> yes|no`; when it
ends, the screen reads `makiba screen model` once and shows makiba's first
line in the answered card under its buttons (at the top of the answers part
once the card is no longer drawn) and in the foot (unless the settings
changed while it ran: then nothing is shown or read).

Likewise (Issue #243), on an answer card whose model line `lines.explain` is
exactly `makiba answer <id> explain`, an "Explain more" control opens a
confirmation with the same optional note; only the person's press of its
"Ask for more" runs `makiba answer <id> explain`, with `--note` and the text
only when a note was typed, the same way. The entry stays open: the card
then shows, while the model says the entry waits for the explanation, that
it is awaited and what the person asked, and still offers yes and no.

## Approving a range

On a proposed range whose model `approve` control is readable (Issue #96),
an "Approve exactly this" control opens a confirmation in the range's card
among the answer cards, Issue #131 (the read, the merge approval mode, the
Issues that would start, a field for the id); only the person's press of its
"Send approval" runs, through the same prefix and machine with the settings
copied at the press, first the read-only
`makiba screen confirm --control <C> --typed <text>` (C built by the screen
from what was shown), then, only when its line is exactly
`makiba range approve <id> --read <r> --mode <m>` for what was shown, those
words with the one constant `--yes`, once, one run at a time and never
retried; when it ends, the screen reads `makiba screen model` once and shows
"Approved range <id>." or makiba's first error line in the card while the
range still waits, else under the range's row (at the top of the ranges part
once the range is no longer drawn), and in the foot.

## Turning down a proposed range

On a proposed range's card among the answer cards (Issue #213), also one
makiba is still reading, a "Turn it down" control opens a confirmation in the
card with the command it stands for, and runs nothing; only the person's
press of its "Turn down now" runs, through the same prefix and machine with
the settings copied at the first press, first the read-only
`makiba screen model`, then, only when the range is still proposed there with
the read the card was drawn from,
`makiba range end <id> --reason turned-down-by-the-person-on-the-screen --if-proposed`,
once, one run at a time and never retried; when it ends, the screen reads
`makiba screen model` once and shows "Turned down range <id>.", makiba's
first error line, or that nothing was run and why, in the card while the
range still waits, else at the top of the ranges part, and in the foot.

`--if-proposed` (Issue #216) makes makiba end the range only while it is still
proposed: a range approved between that read and the run is not ended, and
makiba's refusal is shown as the failure line. A makiba older than the one
that has the flag rejects it and ends nothing.

## Approving a merge

On a pending merge card whose model `approve` control and fields are
readable (Issue #103), an "Approve exactly this" control opens a
confirmation in the card (the pull request, the head, the method, the
gate's verdict, its reason, the warnings, the approval text to sign, a field
for the id). Where the model sends the entry's `card` in plain words (Issue
#123), the confirmation shows the card's first line, the first 12 characters
of the head and the card's gate line for the verdict, and the warnings and
the gate's reason are two folds that a press opens; without `card` it shows
the full head, and the verdict, the reason and every warning in full. Only
the person's press of its "Send approval" runs, through
the same prefix and machine with the settings copied at the press, first the
read-only `makiba screen confirm --control <C> --typed <text>` (C built by
the screen from the entry's id), then, only when its line is exactly
`makiba merge approve <id>` for that entry, those words with the one
constant `--yes`, once, one run at a time (with the answer and the range
approval too) and never retried; when it ends, the screen reads
`makiba screen model` once and shows "Approved merge entry <id>." or
makiba's first error line in the card (at the head of the merge cards once
the card is no longer drawn) and in the foot. It never shows what
`makiba merge approve` prints on stdout.

## Registering a repository

On a new repository's registration proposal (Issue #112), the model's
approve control opens a confirmation in the proposal's card; only the
person's press of its "Register" runs, through the same prefix and machine
with the settings copied at the press, first the read-only
`makiba screen confirm --control <C>` (C built by the screen from the
proposal's slug and read; nothing is typed), then, only when its line is
exactly `makiba setup <repo> --slug <slug> --read <read>` for what was
shown, those words with the one constant `--yes`, once and never retried,
with no other approval, answer or restart at the same time; when it ends,
the screen reads `makiba screen model` once and shows "Registered <repo>."
or makiba's first error line under the proposal and in the foot.

## Updating makiba

When the model's `update` names a newer release (Issue #111), an "Update to
the latest release" control stands next to Restart, or in a card of its own
at the band's place when no Restart is drawn; it opens a confirmation with a
field for the version. Only the person's press of its "Update now" runs,
through the same prefix and machine with the settings copied at the press,
first the read-only `makiba screen confirm --control <C> --typed <text>` (C
built by the screen from the version shown), then, only when its line is
exactly `makiba upgrade --version <version>` for that version, those words
and nothing else, once, never retried, with no answer, approval or restart
at the same time; when it ends, the screen reads `makiba screen model` once
and shows, where Restart's outcome stands, that the update finished with the
build now running, or makiba's first error line.

## Resuming a paused range

On an answer card of a paused range whose model `resume` also says what a
resume replaces (`resume.replaces_words`, Issue #183), the model's control
stands in the place of "Answer yes" and "Answer no" and opens a confirmation
in the card with a field for the range's number. Only the person's press of
its send runs, through the same prefix and machine with the settings copied
at the press, first the read-only
`makiba screen confirm --control <C> --typed <text>` (C built by the screen
from the range shown), then, only when its line is exactly
`makiba range resume <n>` for that range, those words with the one constant
`--yes`, once, never retried, with no answer, approval, update or restart at
the same time; when it ends, the screen reads `makiba screen model` once and
shows that new tasks start again, or makiba's first error line, in the card
(at the top of the answers once the card is no longer drawn) and in the
foot.

## Marking landings seen

On the card of a project whose model `unseen` is not null (Issue #193), the
person's one press of the model's mark control runs the model's line once,
only when it is exactly `makiba config set phase_seen <n> --project <slug>`
for that project (the makiba program through the same prefix and machine,
then those words), never retried and not while a restart or an update runs;
when it ends, the screen reads `makiba screen model` once, and a failure
shows makiba's first error line in the card.

## Changing a setting

In the Settings dialog (Issue #197), only the person's press of its "Set"
changes a setting of makiba, once, never retried and not while a restart or
an update runs: a choice runs
`makiba config set <key> <value> [--project <slug>]`, only when the model's
line is exactly that; a typed value runs first the read-only
`makiba screen confirm --control <C> --typed <text>`, then, only when its
line is exactly `config set` of that key, text and project, those words (the
text as one argument, and only with an empty prefix or one that is `wsl.exe`
up to `-e`). A setting that loosens what is asked of the person says so
above "Set". When it ends, the screen reads `makiba screen model` once.

## Everything else

It runs no other makiba verb that changes state, never sends, restarts,
updates, answers or approves anything without a press (not on Refresh, the
timer, focus or another key), never builds a shell line, and never types
into a terminal.

"Open on GitHub" (on a pull request, a range's open task or a pull request
to merge by hand) and the links of a project's landings open that page on
github.com in the browser; nothing is sent and no verb runs. Filtering by
repository, choosing a view or a range, folding and unfolding (an answer
card's "Background and why" too), and Dismiss change only what the screen
draws.

## The conversation panel

The conversation panel shows the secretary's terminal right below the screen's
pane, or, with "Open beside", to the right of it (that one has no size buttons,
only Close). The secretary has no tab of its own: when the panel opens, the
secretary's own pane (if it has one) is parked and the terminal is kept below or
beside the screen; when the panel closes, the terminal is parked again and keeps
running. Only the person opens it. To do so the screen runs only four herdr-app
layout commands, all on the secretary's terminal or its pane: `terminal.park`,
`terminal.keep`, `pane.focus` and `pane.resize`. It never splits, closes or
zooms a pane, never kills a terminal, and never sends or types keys.
