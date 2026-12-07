# A note with an answer

The optional note in an answer's confirmation (Issue #100). Send runs
`makiba answer <id> yes|no` as before when the field is empty; with a note,
exactly `--note` and the text, as one argument, follow. A note with a line
break, or that starts with "-", is not sent: nothing runs.

Checks 1 to 7 use a stand-in (stand-in.md says what one is) that writes down
each argument it was given. Save this as `/abs/path/stand-in-note`, with your
own absolute path in place of each `/abs/path`, and make it executable
(`chmod +x /abs/path/stand-in-note`):

```
#!/bin/sh
case "$1" in
  answer)
    { echo "$# arguments"; for a in "$@"; do printf '[%s]\n' "$a"; done; } >> /abs/path/note-args.txt
    if [ -e /abs/path/note-fails ]; then echo "makiba: stand-in refused" >&2; exit 1; fi
    exit 0 ;;
  *) cat /abs/path/makiba-screen/tests/fixtures/model-interface-2-answers-ranges.json ;;
esac
```

Type its absolute path into **makiba program**, leave **prefix** empty, pick
the **wsl** machine and press **Refresh**. The one answer card is "A question
· Stand-in title 2." (entry 307). Below, "the log" is what `cat
/abs/path/note-args.txt` prints in a WSL terminal; start each check with
`rm -f /abs/path/note-args.txt /abs/path/note-fails`. Checks 8 and 9 use the
real `makiba`.

1. The field looks like a field. Click **Answer yes**. Under "Note
   (optional)" is an empty box as wide as the confirmation's text: a grey
   border on all four sides, slightly rounded corners, and inside it a
   slightly different ground from the card's. Nothing touches: there is a
   small space between "Note (optional)" and the box, a wider one, about the
   same each time, above and below the dividing line, above "Note
   (optional)" and between the box and the buttons, and **Cancel** and
   **Send yes** stand clearly apart. Click at the box's right end:
   its border turns bold, in the text's colour (near-black in a light theme,
   near-white in a dark one), and the text cursor blinks at the left. Type
   `a`: it stands inside the box, not touching the border. Press **Tab**:
   the border is thin and grey again. Click **Cancel**. Look at this in a
   dark and in a light theme, in one column and in three columns.
2. With the window narrow (one column), click **Answer yes**. Between the
   question ("Stand-in question 5.", in the quiet colour) and **Cancel**, a
   line reads "Note (optional)" and under it is the empty field of check 1.
   Press **Enter** without clicking anything: the confirmation closes (the
   cursor is on Cancel, as before) and there is no log. Look at the same
   with the window wide (three columns), in a light and in a dark theme.
3. Click **Answer yes**, leave the field empty, click **Send yes**. The log
   reads "3 arguments", `[answer]`, `[307]`, `[yes]`.
4. Click **Answer no**, click into the field and type (or paste) this whole
   line: `it's "two" $(id); a \ b 日本語`. While you type, a line under the
   field reads "Sent with the note: " and the same text. Press **Enter** in
   the field: nothing is sent. Click **Send no**. The log reads "5
   arguments", `[answer]`, `[307]`, `[no]`, `[--note]` and then, as one line
   in one pair of brackets, exactly what you typed.
5. Click **Answer yes**, click into the field and type a note longer than the field is wide. The
   "Sent with the note: " line shows all of it, on several lines. Press
   **Tab**: the keyboard leaves the field. Click **Cancel**: there is no log.
   Click **Answer yes** again: the field is empty.
6. With **Answer yes** still open, type `-h` in the field. A line in the
   blocked colour reads "This note cannot be sent. Use one line that does
   not start with “-”." Click **Send yes**: the confirmation stays open and
   there is no log. Then copy two lines of text from an editor and paste
   them into the emptied field: either the same line in the blocked colour
   is shown, or the field made one line of them and "Sent with the note: "
   shows that one line. Click **Cancel**.
7. In a WSL terminal, `touch /abs/path/note-fails`. Click **Answer yes**,
   type `keep me`, click **Send yes**. The card reads "Answer failed: makiba:
   stand-in refused"; the log holds one answer and stays so for two minutes.
   Click **Answer no**: the field is empty; click **Cancel**. Press
   **Refresh**, then click **Answer yes**: the field holds `keep me` and
   "Sent with the note: keep me" is under it. Click **Cancel**, then **Answer
   yes**: it is still there. In the terminal, `rm -f /abs/path/note-fails`,
   then click **Send yes**: the card reads "Answered entry 307: yes." Click
   **Answer yes** once more: the field is empty. Click **Cancel**.
8. Before a real answer, in your login shell in WSL, write down what `makiba
   --version` prints, then run `makiba answer 999999 yes --note 'it'\''s "two"
   $(id); a \ b 日本語'` on one line. It must say there is no pending entry
   999999, not that `--note` is unknown.
9. Set **makiba program** back to the real `makiba` and press **Refresh**. On
   a pending entry you mean to answer, click **Answer yes** (or no), type the
   answer's real note with a pair of double quotes and a `;` in it, read the
   "Sent with the note: " line, and click **Send**. "Answered entry <id>:
   yes." (or "no.") is shown. Ask the secretary for the answer it received to
   that entry, word for word: it is your yes or no, and the note is exactly
   what the screen showed.
