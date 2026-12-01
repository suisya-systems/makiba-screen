# Answer cards and range rows

Answer cards and range rows (Issue #6). Where the model carries no words
for these controls (a makiba older than makiba #1175), they show their
record names. To see them, use the stand-in (stand-in.md) with
`tests/fixtures/model-interface-2-answers-ranges.json`.

1. Each escalated entry is a card under the secretary's line: its heading
   (bold), its question, and one button `answer.discuss`. A long question
   scrolls inside its box (about 96 px high); the heading and the button
   stay. No `makiba answer` line is drawn.
2. `answer.discuss` opens the conversation panel at half, like Open, and
   sends "Question <entry id>:" to the secretary (see send.md, check 1);
   the card then shows `answer.discussing`. The mark goes when the panel
   is closed (Close, or its pane closed or moved with herdr-app's controls)
   and, at a Refresh, when the entry is no longer listed. With the panel
   already open, the press keeps the panel as it is and marks the card.
   With no secretary's terminal to show, nothing opens and nothing is
   marked; the line is still sent.
3. Each range is one row: "Approved work #N · <state> · <budget>", with a
   button `range.change` on a range that has not ended. It opens the
   panel at half, like Open, marks nothing, and sends "About approved
   work #<N>:" to the secretary (see send.md, check 1).
4. A band row of a task (the row has a task id) has a button
   `act.ask_look`. Pressing it opens nothing and sends "Please look at
   <task id>." to the secretary (see send.md, check 1). A band row with no
   task id (a fault of the whole organization) has no button.
5. After a send that went through, the secretary's line reads "Secretary:
   conv.sent_only"; after a Refresh that finds the secretary working,
   "Secretary: conv.sent"; after a Refresh where the secretary's state
   has changed and it is not working, the ordinary line again. Restarting
   the screen or changing a setting forgets it.
6. Keyboard: Tab, Shift-Tab and Left/Right move the bold border over every
   button drawn, top to bottom as drawn: while the panel is open, its line
   first, then the band's asks; while it is closed, the band's asks, then
   Open; then the cards' `answer.discuss` and the ranges' `range.change`.
   Enter presses the one under it, as a click does.
