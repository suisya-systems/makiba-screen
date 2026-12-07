# Answer cards and range rows

Answer cards and range rows (Issue #6). Where the model carries no words
for these controls (a makiba older than makiba #1175), they show their
record names. To see them, use the stand-in (stand-in.md) with
`tests/fixtures/model-interface-2-answers-ranges.json`.

1. Each escalated entry is a card under the secretary's line: its heading
   (bold), its question, and one button `answer.discuss`. A question of
   more than 160 characters stands in a box about 96 px high that scrolls
   (check 7); a shorter one is plain text. No `makiba answer` line is
   drawn.
2. `answer.discuss` opens a field (write-first.md) and sends nothing. Write
   a text and press its Send: the screen sends "Question <entry id>:
   <your text>" to the secretary and, once that went through, opens the
   conversation panel at a quarter, like Open;
   the card then shows `answer.discussing`. The mark goes when the panel
   is closed (Close, or its pane closed or moved with herdr-app's controls)
   and, at a Refresh, when the entry is no longer listed. With the panel
   already open, the send keeps the panel as it is and marks the card.
   With no secretary's terminal to show, nothing opens and nothing is
   marked; the message is still sent.
3. Each range is one row: "Approved work #N · <state> · <budget>", with a
   button `range.change` on a range that has not ended. It opens a
   field in the same way; its Send sends "About approved work #<N>: <your
   text>", then opens the panel at a quarter, like Open, and marks nothing.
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
7. A long question (Issue #74). Make a copy of the recording whose card
   asks a 612-character question. In a WSL terminal, from the top of this
   repository:

   ```
   node -e 'const fs=require("fs");const [src,dst]=process.argv.slice(1);const a=JSON.parse(fs.readFileSync(src,"utf8"));a.model.answers.entries[0].question="A long question. ".repeat(36);fs.writeFileSync(dst,JSON.stringify(a))' tests/fixtures/model-interface-2-answers-ranges.json "$HOME/stand-in-long-question.json"
   ```

   Point the stand-in at `$HOME/stand-in-long-question.json` and press
   **Refresh**. The question stands in a box about 96 px high under the
   card's heading; turn the wheel over it: the text moves inside the box
   to its last words, while the heading and `answer.discuss` stay. Check
   it in one column and in three columns (layout.md, check 2). With the
   recording itself the question ("Stand-in question 5.") is plain text
   with no box and no empty space under it. Afterwards remove the copy
   (`rm "$HOME/stand-in-long-question.json"`) and set the program back.
