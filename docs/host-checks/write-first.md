# Writing before sending

"Discuss it first" and "Ask to change it" open a field and send nothing
(Issue #137). Only the field's **Send**, with a text in it, sends, once.

Checks 1 to 6 use a stand-in that writes down each argument it was given.
Save this as `/abs/path/stand-in-write`, with your own absolute path in place
of each `/abs/path`, and make it executable (`chmod +x
/abs/path/stand-in-write`):

```
#!/bin/sh
case "$1" in
  send)
    { echo "$# arguments"; for a in "$@"; do printf '[%s]\n' "$a"; done; } >> /abs/path/write-args.txt
    if [ -e /abs/path/write-fails ]; then echo "makiba: stand-in refused" >&2; exit 1; fi
    exit 0 ;;
  *) cat /abs/path/makiba-screen/tests/fixtures/model-interface-2-rows-en.json ;;
esac
```

Type its absolute path into **makiba program**, leave **prefix** empty, pick
the **wsl** machine and press **Refresh**. Below, "the log" is what `cat
/abs/path/write-args.txt` prints in a WSL terminal; start each check with
`rm -f /abs/path/write-args.txt /abs/path/write-fails`. Check 7 uses the real
`makiba`.

1. With the window about 1440 px wide, click **Discuss it first** at the foot
   of the answer card. Under the buttons come a dividing line, "Question
   402:" in grey, an empty box with a border, and at the right **Cancel**
   (outlined) and **Send** (filled). The box has the keyboard: its border is
   bold. The conversation panel does not open and there is no log. Click
   **Send**: "Write your message first." in red, and still no log. Type
   `abc` and click **Cancel**: the field goes; no log. Click **Discuss it
   first** again: the box is empty. Click **Cancel**. Do the same with **Ask
   to change it** of "Approved work #90" (the box is headed "About approved
   work #90:"). Look at both in one column too (below 1024 px), and in a
   dark and a light theme.
2. Click **Discuss it first**, type `it's $(echo no); "x" $HOME` and press
   **Enter**: nothing is sent. Click **Send**. The log reads "3 arguments",
   `[send]`, `[secretary]` and, as one line in one pair of brackets,
   `[Question 402: it's $(echo no); "x" $HOME]`. The screen shows "Sent: "
   and the same text.
3. Click **Discuss it first** and type Japanese with your input method,
   pressing **Enter** to accept its words: the text stands in the box and
   nothing is sent. Press **Tab**: the bold border is on **Send**. Press
   **Enter**. The log has the Japanese text once, after "Question 402: ".
4. In a WSL terminal, `touch /abs/path/write-fails`. Click **Discuss it
   first**, type `keep me`, click **Send**. The screen shows "Not sent:
   Question 402: keep me" and "makiba: stand-in refused"; the box still holds
   `keep me`. Leave it for two minutes: the log still has one message.
   `rm -f /abs/path/write-fails`, click **Send**: it goes, and the box closes.
5. Click **Discuss it first** and type `one`; click **Ask to change it** of
   "Approved work #90": the field moves there, empty. Click **Discuss it
   first**: `one` is back. Click **Cancel**.
6. In **makiba program**'s stand-in, put `-ja` in place of `-en` in the
   fixture's name and press **Refresh**. The same buttons read 送る and
   キャンセル, and 送る with no text says 先に本文を書いてください。
7. Set **makiba program** back to the real `makiba` and press **Refresh**. On
   a question you mean to discuss, click **Discuss it first**, write a real
   question with a pair of double quotes in it and click **Send**. The
   secretary receives one message, "Question <id>: " and your words exactly;
   the conversation panel opens and the card is marked as being discussed.
8. With the recording of acts.md, check 12 (three questions, recommended
   yes, no and neither), **Answer yes** of the first card is filled. Click
   its **Discuss it first**: **Answer yes** is outlined and only **Send** is
   filled in that card; the second card's **Answer no** stays filled. Click
   **Cancel**: **Answer yes** is filled again.
9. The conversation's place after a send (Issue #244), with the real
   `makiba` as in check 7. With the conversation closed, press **Open
   beside** on the secretary's line: the conversation stands right of the
   screen. Click **Discuss it first** on a card, write a question and click
   **Send**: the conversation stays right of the screen, at the same width,
   and the message shows in it; nothing closes and nothing opens below.
10. Close the conversation. Give the secretary's terminal a pane right of
    the screen with herdr-app's own controls (its terminal menu's keep, or
    the pane's grip dropped on the screen's right edge), so the screen's
    line still shows **Open** and **Open beside**. Click **Discuss it
    first** on a card, write a question and click **Send**: that pane stays
    right of the screen, with the conversation in it and the keyboard
    there; it is not closed and opened again below.
11. Close the conversation. Press **Open** on the secretary's line: it
    opens below the screen at a quarter. Click **Discuss it first**, write
    a question and click **Send**: it stays below at the same size. Close
    it, and with the conversation closed and no pane of the secretary's
    beside the screen, send from **Discuss it first** again: it opens below
    the screen at a quarter, as before, and the card is marked as being
    discussed.
12. Do 9 and 11 again with **Ask to change it** on a range row: the same.
